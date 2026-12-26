// Each 16-tile district has an unbroken perimeter shared with its neighbors.
// Flood from that perimeter so even the last tile of a pocket is accounted for.
G.Routes = (()=>{
  const districts=new Map(), arenas=[], H=G.U.hash
  const layouts={
    plains:['ruin','pillar'], tides:['reef','coral'],
    bog:['roots','corrupt'], peaks:['fissure','obsidian'], wilds:['hedge','trunk']
  }
  let seed,id,rank,empty
  function reset(plane,mapSeed,openFloor=false) {
    empty=openFloor
    seed=mapSeed
    id=plane.id
    rank=G.Regions.ALL.indexOf(plane)
    arenas.length=0
    districts.clear()
  }
  function generate(cx,cy) {
    const cells=Array(256).fill(null), [wall,cap]=layouts[id]
    const ox=cx*16-8,oy=cy*16-8
    const depth=G.Chests.depthLevel(Math.hypot(cx,cy)*512)
    const pressure=Math.min(3,Math.floor(depth/5))
    const rand=n=>H(cx,cy,seed+700+n)
    function place(i,j,kind) {
      if(i<1 || i>14 || j<1 || j>14) return
      const x=(i+ox)*32+16,y=(j+oy)*32+16
      // Keep a guaranteed site on either side of the starting district.
      if(Math.abs(cx)+Math.abs(cy)===1 && Math.abs(i-7.5)<3 &&
         (Math.abs(j-7.5)<3 || i===8 && j<8)) return
      cells[i+j*16]={kind,x,y}
    }
    if(!cx && !cy) {
      // Leave a wide practice floor, then intercept the four radial approaches.
      for(const side of [1,14]) for(const vertical of [true,false]) {
        const n=side+(vertical?20:0),start=rand(n)<.5?5:6
        const length=10-start+Math.floor(rank/2)
        for(let k=0;k<length;k++) {
          const along=start+k
          const kind=k===(side===1?0:length-1)?cap:wall
          place(vertical?side:along,vertical?along:side,kind)
        }
      }
    } else {
      // Broken runs and elbows. Deeper regions get longer, more numerous runs.
      const rows=({plains:3,tides:7,bog:5,peaks:7,wilds:7})[id]+pressure
      for(let j=0;j<rows;j++) {
        const i=j*6, vertical=rand(i)<.5
        const length=3+Math.floor(rand(i+1)*3)+Math.floor(rank/2)+pressure
        const start=1+Math.floor(rand(i+2)*(15-length))
        const side=1+Math.floor(rand(i+3)*14)
        const tip=rand(i+4)<.5?0:length-1
        const bend=side>7?-1:1
        const tile=(k,across,kind=wall)=>{
          const a=start+k,b=side+across*bend
          place(vertical?b:a,vertical?a:b,kind)
        }
        for(let k=0;k<length;k++) {
          // Stagger reefs around a pass and run fault lines diagonally.
          const step=id==='peaks'?Math.floor(k/2):0
          if(id==='tides' && k===Math.floor(length/2)) continue
          if(step && k%2===0) tile(k,step-1)
          tile(k,step,k===tip?cap:wall)
        }
        const turn=1+Math.floor(rand(i+5)*3)
        if(id==='tides') tile(tip,1)
        if(id==='bog') {
          // Tangled roots fork off the main run into sunken pools.
          const fork=Math.floor(length/2)
          for(let k=1;k<=turn;k++) tile(fork,k)
          tile(fork+1,turn,'pool')
        }
        if(id==='wilds') {
          for(let k=1;k<=turn+1;k++) tile(tip,k)
          for(let k=1;k<length/2;k++) tile(tip?tip-k:k,turn+1)
        }
      }
      // Keep natural outcrops and pools inside the connected road network.
      if(id!=='tides') for(let i=1;i<15;i+=2) for(let j=1;j<15;j+=2) {
        const natural=G.Terrain.terrain(id,i+ox,j+oy,seed,G.Terrain.fbm)
        if(!natural) continue
        for(let k=0;k<3;k++) {
          const a=i+(k&1),b=j+(k>>1)
          if(!cells[a+b*16]) place(a,b,natural===2?'pool':'rock')
        }
      }
    }
    const queue=[0],seen=new Uint8Array(256)
    seen[0]=1
    for(let n=0;n<queue.length;n++) {
      const i=queue[n]
      for(const j of [i-16,i+16,i-1,i+1]) {
        if(j<0 || j>255 || seen[j] || cells[j]) continue
        seen[j]=1
        queue.push(j)
      }
    }
    for(let i=0;i<256;i++) if(!seen[i] && !cells[i])
      cells[i]={x:(ox+i%16)*32+16,y:(oy+(i>>4))*32+16,kind:wall}
    return cells
  }
  function district(cx,cy) {
    const key=cx+','+cy
    if(!districts.has(key)) {
      if(districts.size>=256) districts.delete(districts.keys().next().value)
      districts.set(key,generate(cx,cy))
    }
    return districts.get(key)
  }
  const cleared=(x,y)=>arenas.some(a=>G.U.dist2(a.x,a.y,x,y)<a.r*a.r)
  function obstacle(i,j) {
    if(empty) return null
    const cells=district((i+8)>>4,(j+8)>>4)
    const block=cells[((j+8)&15)*16+((i+8)&15)]
    return block && !cleared(block.x,block.y)?block:null
  }
  function nearby(x,y,r) {
    const blocks=[]
    for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)
      for(let j=Math.floor((y-r)/32);j<=Math.floor((y+r)/32);j++) {
        const block=obstacle(i,j)
        if(block) blocks.push(block)
      }
    return blocks
  }
  function open(site) {
    if(site.encounterId) close(site.encounterId)
    if(arenas.length>=32) arenas.shift()
    arenas.push({x:site.x,y:site.y,r:site.r+(site.encounterId?24:118),id:site.encounterId})
  }
  function close(id) {
    const i=arenas.findIndex(a=>a.id===id)
    if(i>=0) arenas.splice(i,1)
  }

  // Distance to the nearest island in a jittered lattice, in world units.
  // The still core is always exposed. Two shelves move with the tide.
  const tide=t=>Math.round(16*Math.sin(t*Math.PI/12)/4)*4+(G.Game.st?.shoals?.rise||0)
  function shelf(x,y) {
    const i=Math.round(x/352),j=Math.round(y/288),d=H(i,j,seed+998)
    const dx=x-i*352-(i||j?(H(i,j,seed+996)-.5)*92:0)
    const dy=y-j*288-(i||j?(H(i,j,seed+997)-.5)*64:0)
    const rock=d<.34 && !!(i||j)
    const radius=rock?50:!i&&!j?105:72
    const distance=Math.hypot(dx*.81,dy+dx*(d-.5)*.65)-radius
      +6*Math.sin(x*.042+y*.019)+4*Math.sin(y*.085-x*.023)
    return {distance,rock}
  }
  function water(x,y,level) {
    if(empty || cleared(x,y)) return 'sandbar'
    const {distance,rock}=shelf(x,y)
    return distance+level<=0?(rock?'outcrop':'sandbar'):distance+level<=55?'shallow':'deep'
  }
  return {reset,obstacle,nearby,open,close,cleared,water,tide,shelf}
})()
