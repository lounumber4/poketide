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
    const c=image.getContext('2d')
    for(let y=1;y<tiles;y++) for(let x=0;x<tiles;x++){
      const i=cx*tiles+x,j=cy*tiles+y, h=G.U.hash(i,j,seed)
      if(h>plane.tree+plane.grass || kind(i,j) || path(i,j) || Math.hypot(i,j)<3) continue
      const sprite=G.Tiles.propSprite(biome,h<plane.tree?'tree':'grass')
      c.drawImage(sprite,x*16+8-Math.floor(sprite.width/2),y*16+16-sprite.height)
    }
    if(cache.size>=64) cache.delete(cache.keys().next().value)
    cache.set(k,image)
    return image
  }
  function draw(c,x,y,w,h) {
    for(let i=Math.floor(x/size);i*size<x+w;i++) for(let j=Math.floor(y/size);j*size<y+h;j++)
      c.drawImage(chunk(i,j),i*size,j*size,size,size)
  }
  return {reset,move,floor,draw}
})()
