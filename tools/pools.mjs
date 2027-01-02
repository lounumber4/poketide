// These exact dex lists drive the browser, the reachability audit and summons.
export function pools({creatures,foes,world:{waves,planes}}){
  const ids=list=>list.map(c=>c.dex)
  const cast=creatures.concat(foes)
  // The last slot of each cycle is the wandering finale. Every other
  // slot belongs to the resident of this plane, regardless of its BST.
  const bosses=creatures.filter(c=>c.boss)
  const byPlane=fn=>Object.fromEntries(planes.map(p=>[p.id,fn(p)]))
  const regions=byPlane(p=>ids(cast.filter(c=>!c.enemyOnly&&c.planes.includes(p.id))))
  const enemies=byPlane(p=>{
    const slots=waves.BOSS_SLOTS.map((_,i)=>{
      const color=i===waves.BOSS_SLOTS.length-1?'C':p.color
      const pool=ids(bosses.filter(c=>c.colors[0]===color))
      if(pool.length!==1) throw Error('Expected one boss for '+color)
      return pool
    })
    const home=cast.filter(c=>!c.boss && c.planes[0]===p.id)
    const rings=waves.RINGS.map(({tiers},i)=>ids(home.filter(c=>!c.miniBoss &&
      (c.enemyOnly?c.ring===i:tiers.includes(c.tier)))))
    return {rings,hunters:ids(home.filter(c=>c.miniBoss)),bosses:slots}
  })
  return {regions,enemies}
}
