// These exact dex lists drive the browser, the reachability audit and summons.
export function pools({creatures,foes,world:{waves,planes}}){
  const ids=list=>list.map(c=>c.dex)
  const cast=creatures.concat(foes)
  const bosses=waves.BOSS_SLOTS.map(({bst:[lo,hi]},i)=>creatures.filter(c=>
    c.boss && (c.bossSlots?c.bossSlots.includes(i+1):c.bst>=lo && c.bst<=hi)))
  const byPlane=fn=>Object.fromEntries(planes.map((p,i)=>[p.id,fn(p,i)]))
  const regions=byPlane(p=>ids(cast.filter(c=>!c.enemyOnly&&c.planes.includes(p.id))))
  const enemies=byPlane((p,i)=>{
    // Scripted bosses keep their legacy eligibility and slot fallback.
    function bossSlot(list){
      const home=list.filter(c=>c.planes.includes(p.id)||c.colors.includes(p.color))
      if(home.length) return ids(home)
      for(let d=1;d<=Math.floor(planes.length/2);d++){
        const neighbours=[planes[(i+d)%planes.length],planes[(i-d+planes.length)%planes.length]]
        const nearby=list.filter(c=>neighbours.some(n=>c.planes.includes(n.id)||c.colors.includes(n.color)))
        if(nearby.length) return ids(nearby)
      }
      return []
    }
    const home=cast.filter(c=>!c.boss && c.planes[0]===p.id)
    const rings=waves.RINGS.map(({tiers},i)=>ids(home.filter(c=>!c.miniBoss &&
      (c.enemyOnly?c.ring===i:tiers.includes(c.tier)))))
    return {rings,hunters:ids(home.filter(c=>c.miniBoss)),bosses:bosses.map(bossSlot)}
  })
  return {regions,enemies}
}
