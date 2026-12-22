// hp, movement speed, attack multiplier. Keep the ten original builds intact.
const base=[[100,104,1.09],[109,108,1.17],[122,110,1.29],[133,114,1.4],[149,116,1.49]]
const offset={
  chase:[3,0,0], charger:[-9,9,.02], ranged:[-7,3,.03], tank:[15,-9,-.02],
  healer:[6,-4,-.03], shielder:[10,-6,-.02], bomber:[0,2,.03], summoner:[-3,-1,.01],
  beamer:[-5,-2,.04], zoner:[2,-3,.01], fan:[-4,1,.02], jumper:[-6,7,0]
}
export function budget(rarity,role,tier,titan=false) {
  const [hp,spd,power]=base[rarity-1].map((n,i)=>n+offset[role][i])
  const score=[302,341,393,451,496,533][tier]+(rarity-1)*11+Math.round((power-1)*10)
  // The last tank form must still gain power over the original Orchard Ancient.
  const atk=role==='tank'&&rarity===5?1.53:Number(power.toFixed(2))
  return {stats:{hp,spd,atk},bst:score+(titan?30:0)}
}
