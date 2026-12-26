G.World = (() => {
  const tiles=12, size=tiles*32, cache=new Map()
  let plane, biome, seed, particles, arena
  function reset(p,mapSeed=G.U.randInt(1,100000),openFloor=false) {
    cache.clear()
    arena=openFloor
    plane=p
    biome=G.Tiles.REGION_BIOMES[p.id]
    seed=mapSeed
    G.Routes.reset(p,seed,openFloor)
    G.Environment.reset(p)
    particles=Array.from({length:40},(_,i)=>({
      kind:p.ambient[i%3?0:1],x:G.U.hash(i,1,seed),y:G.U.hash(i,2,seed),
      speed:G.U.hash(i,3,seed)+.6,phase:G.U.hash(i,4,seed)*Math.PI*2
    }))
  }
  const kind=(x,y)=>G.Routes.obstacle(x,y)?.kind
  const path=(x,y)=>G.Terrain.path(plane,x,y,seed,G.Terrain.fbm)
  function floor(x,y) {
    const edge=arena && G.Game.st?.arena?.bounds
    if(edge && (Math.abs(x)>edge.x || Math.abs(y)>edge.y)) return false
    return !kind(Math.floor(x/32),Math.floor(y/32)) && !G.Environment.blocked(x,y) && !G.Cairns.blocked(x,y)
  }
  function openArena(site) {
    G.Routes.open(site)
    // Temporarily lift plane blockers without changing the seeded map.
    if(site.encounter) G.Environment.suspendCourt(site.encounter)
    else G.Environment.clearThreats()
    cache.clear()
  }
  function closeArena(id,p) {
    G.Environment.restoreCourt(id)
    G.Routes.close(id)
    cache.clear()
    // A suppressed obstacle may reappear under grounded feet.
    if(p.hover||floor(p.x,p.y)) return
    for(let r=8;r<=448;r+=8) for(let i=0;i<32;i++) {
      const q=G.Encounters.at(p,i*Math.PI/16,r)
      if(floor(q.x,q.y)) {Object.assign(p,q);return}
    }
  }
  // Ease a grazing player toward a passable corner. Check both legs of
  // the turn so even a diagonal gap between two solids stays closed.
  function slide(unit,axis,step,across) {
    if(Math.abs(across)>.25*Math.abs(step)) return false
    const other=axis==='x'?'y':'x',v=unit[other]
    const edge=Math.round(v/32)*32,offset=edge-v+(v<edge ? .01 : -.01)
    if(Math.abs(offset)>5 || across*offset<0) return false
    const open=(u,v)=>axis==='x'?floor(u,v):floor(v,u)
    if(!open(unit[axis],v+offset) || !open(unit[axis]+step,v+offset)) return false
    unit[other]+=Math.sign(offset)*Math.min(Math.abs(step),Math.abs(offset))
    return true
  }
  function move(unit,dx,dy,steering=false) {
    // Subdivide large impulses and accelerated movement so a single update
    // cannot skip an entire wall.
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/16))
    dx/=steps;dy/=steps
    let blocked=false
    for(let i=0;i<steps;i++) {
      if (unit.hover || floor(unit.x+dx,unit.y)) unit.x+=dx
      else if(!steering || !slide(unit,'x',dx,dy)) blocked=true
      if (unit.hover || floor(unit.x,unit.y+dy)) unit.y+=dy
      else if(!steering || !slide(unit,'y',dy,dx)) blocked=true
      if(G.Game.st?.encounter && G.Encounters.contain(unit)) blocked=true
    }
    if(arena && G.Game.st?.arena && G.ArenaFloor.contain(unit,G.Game.st.arena.bounds)) return true
    return blocked
  }
  // At most one large prop per chunk. Keep the footprint off roads and out of
  // the starting clearing. Scenery never participates in collision queries.
  function landmark(cx,cy){
    if(arena) return
    if(G.U.hash(cx,cy,seed+16)<.14) return
    for(let i=0;i<14;i++){
      const x=cx*tiles+2+Math.floor(G.U.hash(cx,cy,seed+100+i)*8)
      const y=cy*tiles+4+Math.floor(G.U.hash(cx,cy,seed+200+i)*7)
      if(Math.hypot(x,y)<4 || kind(x,y) || path(x,y)||path(x-1,y)||path(x+1,y)) continue
      const index=Math.floor(G.U.hash(cx,cy,seed+46)*plane.landmarks.length)
      return {x,y,type:plane.landmarks[index]}
    }
  }
  function chunk(cx,cy) {
    const k=cx+','+cy
    if (cache.has(k)) return cache.get(k)
    if(arena) {
      const image=G.Tiles.paintChunk(cx,cy,tiles,()=> 'floor',()=>0,biome,seed)
      const entry={image,props:[]}
      cache.set(k,entry)
      return entry
    }
    const image=G.Tiles.paintChunk(cx,cy,tiles,(x,y)=>({rock:'wall',pool:'liquid'}[kind(x,y)]||'floor'),
      (x,y)=>Number(path(x/16,y/16)),biome,seed)
    const props=[], mark=landmark(cx,cy)
    for(let y=1;y<tiles;y++) for(let x=0;x<tiles;x++){
      const i=cx*tiles+x,j=cy*tiles+y, h=G.U.hash(i,j,seed)
      if(h>plane.tree+plane.grass || kind(i,j) || path(i,j) || Math.hypot(i,j)<3) continue
      if(h<plane.tree && G.Routes.nearby(i*32+16,j*32+16,55).length) continue
      if(mark && Math.abs(i-mark.x)<=2 && j>=mark.y-4 && j<=mark.y+1) continue
      const sprite=G.Tiles.propSprite(biome,h<plane.tree?'tree':'grass',Number(h<plane.tree*.5))
      props.push({sprite,x:i*32+16-sprite.width,y:j*32+32-sprite.height*2})
    }
    if(mark){
      const sprite=G.Tiles.propSprite(biome,mark.type)
      props.push({sprite,x:mark.x*32+16-sprite.width,y:mark.y*32+32-sprite.height*2})
    }
    if(cache.size>=64) cache.delete(cache.keys().next().value)
    const shore=plane.id==='tides'?G.Scenery.coast(cx*size,cy*size,size,seed):null
    const record={image,props,shore}
    cache.set(k,record)
    return record
  }
  function draw(c,x,y,w,h) {
    const visible=[]
    for(let i=Math.floor((x-32)/size);i*size<x+w+32;i++) for(let j=Math.floor(y/size);j*size<y+h+64;j++){
      const entry=chunk(i,j)
      c.drawImage(entry.image,i*size,j*size,size,size)
      if(entry.shore) entry.shore(c,G.Routes.tide(G.Game.st.time))
      visible.push(...entry.props)
    }
    for(const p of visible) {
      const d=G.Game.st?.encounter
      if(d && G.U.dist(p.x+p.sprite.width,p.y+p.sprite.height*2,d.anchor.x,d.anchor.y)<d.radius+36) continue
      if(plane.id==='tides' && p.sprite.width>=32) continue
      if(p.sprite.width===64) {
        c.fillStyle='#100d193f'
        c.beginPath(); c.ellipse(p.x+64,p.y+130,54,10,0,0,Math.PI*2); c.fill()
      }
      c.drawImage(p.sprite,p.x,p.y,p.sprite.width*2,p.sprite.height*2)
    }
    if(!arena) G.Scenery.draw(c,x,y,w,h,G.Game.st.time,seed)
  }
  const wrap=(p,n)=>Math.round((p%n+n)%n)
  function ambient(c,w,h,time) {
    if(G.Settings.get('reduceMotion')) return
    c.save()
    c.resetTransform()
    const alpha=c.globalAlpha
    for(const p of particles){
      const t=time*p.speed+p.phase,pulse=.5+.5*Math.sin(t*2)
      const rising=p.kind==='embers'||p.kind==='spores',falling=['petals','leaves','ash'].includes(p.kind)
      const vx=falling?25:p.kind==='motes'?14:p.kind==='ripples'?0:6
      const x=wrap(p.x*w+vx*t+(vx?Math.sin(t)*8:0),w)
      const y=wrap(p.y*h+(rising?-22:falling?14:0)*t+Math.cos(t)*4,h)
      c.globalAlpha=alpha*(.26+.42*pulse)
      switch(p.kind){
        case 'wisps': case 'spray':
          c.fillStyle=p.kind==='wisps'?'#c986ff':'#abebff'
          c.globalAlpha=alpha*(.035+.05*pulse)
          for(let j=-1;j<=1;j++) c.fillRect(x-24+j*8,y+4*j,48-j*6,5)
          break
        case 'ripples': {
          const k=(t*.37)%1
          c.globalAlpha=alpha*.38*(1-k)
          c.lineWidth=1.5; c.strokeStyle='#a6f9ff'
          c.beginPath(); c.ellipse(x,y,22*k,9*k,0,0,Math.PI*2); c.stroke()
          break
        }
        case 'petals': case 'leaves': case 'ash':
          c.fillStyle=p.kind==='ash'?'#120e1b':p.kind==='leaves'?'#a9d956':'#ffcd87'
          c.fillRect(x,y,5,2);c.fillRect(x+Math.round(3*Math.cos(t)),y+2,3,2)
          break
        default:
          c.fillStyle=p.kind==='embers'?'#ff8230':p.kind==='spores'?'#e69aff':
            p.kind==='fireflies' && p.speed>1?'#66ff94':'#ffe074'
          c.fillRect(x,y,2,3)
          c.globalAlpha*=.35
          c.fillRect(x-2,y-1,6,5)
          c.globalAlpha*=.44
          c.fillRect(x-4,y-3,10,9)
      }
    }
    c.restore()
  }
  return {reset,move,floor,openArena,closeArena,draw,ambient,landmark,get seed(){return seed}}
})()
