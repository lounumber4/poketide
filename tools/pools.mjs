// These exact dex lists drive the browser, the reachability audit and summons.
export function pools({creatures,world:{waves,planes}}){
  const ids=list=>list.map(c=>c.dex)
  const tiers=waves.TIERS.map((_,i)=>creatures.filter(c=>!c.boss&&c.tier===i))
  const bosses=waves.BOSS_SLOTS.map(({bst:[lo,hi]})=>creatures.filter(c=>c.boss&&c.bst>=lo&&c.bst<=hi))
  const byPlane=fn=>Object.fromEntries(planes.map((p,i)=>[p.id,fn(p,i)]))
  const regions=byPlane(p=>ids(creatures.filter(c=>c.planes.includes(p.id))))
  const enemies=byPlane((p,i)=>{
    function local(list){
      const home=list.filter(c=>c.planes.includes(p.id)||c.colors.includes(p.color))
      if(home.length) return ids(home)
      for(let d=1;d<=Math.floor(planes.length/2);d++){
        const neighbours=[planes[(i+d)%planes.length],planes[(i-d+planes.length)%planes.length]]
        const nearby=list.filter(c=>neighbours.some(n=>c.planes.includes(n.id)||c.colors.includes(n.color)))
        if(nearby.length) return ids(nearby)
      }
      return []
    }
    return {tiers:tiers.map(local),bosses:bosses.map(local)}
  })
  return {regions,enemies}
}
