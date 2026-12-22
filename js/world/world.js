G.World = (() => {
  const tiles=12, size=tiles*32, cache=new Map()
  let plane, biome, seed
  function reset(p) {
    cache.clear()
    plane=p
    biome=G.Tiles.REGION_BIOMES[p.id]
    seed=G.U.randInt(1,100000)
  }
  const kind=(x,y)=>G.Terrain.terrain(plane.id,x,y,seed,G.Terrain.fbm)
  const path=(x,y)=>G.Terrain.path(plane,x,y,seed,G.Terrain.fbm)
  const floor=(x,y)=>kind(Math.floor(x/32),Math.floor(y/32))===0
  function move(unit,dx,dy) {
    if (unit.hover || floor(unit.x+dx,unit.y)) unit.x+=dx
    if (unit.hover || floor(unit.x,unit.y+dy)) unit.y+=dy
  }
  function chunk(cx,cy) {
    const k=cx+','+cy
    if (cache.has(k)) return cache.get(k)
    const image=G.Tiles.paintChunk(cx,cy,tiles,(x,y)=>['floor','wall','liquid'][kind(x,y)],
      (x,y)=>Number(path(x/16,y/16)),biome,seed)
    const props=[]
    for(let y=1;y<tiles;y++) for(let x=0;x<tiles;x++){
      const i=cx*tiles+x,j=cy*tiles+y, h=G.U.hash(i,j,seed)
      if(h>plane.tree+plane.grass || kind(i,j) || path(i,j) || Math.hypot(i,j)<3) continue
      const sprite=G.Tiles.propSprite(biome,h<plane.tree?'tree':'grass',Number(h<plane.tree*.5))
      props.push({sprite,x:i*32+16-sprite.width,y:j*32+32-sprite.height*2})
    }
    if(cache.size>=64) cache.delete(cache.keys().next().value)
    const record={image,props}
    cache.set(k,record)
    return record
  }
  function draw(c,x,y,w,h) {
    const visible=[]
    for(let i=Math.floor(x/size);i*size<x+w;i++) for(let j=Math.floor(y/size);j*size<y+h;j++){
      const entry=chunk(i,j)
      c.drawImage(entry.image,i*size,j*size,size,size)
      visible.push(...entry.props)
    }
    for(const p of visible) c.drawImage(p.sprite,p.x,p.y,p.sprite.width*2,p.sprite.height*2)
  }
  return {reset,move,floor,draw}
})()
