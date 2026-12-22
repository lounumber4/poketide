G.Summon = {
  price:60,
  weights:[12,8,5,2,1],
  guarantee:8,
  pull(plane) {
    const s=G.DB.save
    const misses=s.pity[plane.id]||0
    const pool=G.REGION_DEX[plane.id].map(G.getCreature).filter(c=>misses<this.guarantee-1||c.rarity>=4)
    const weight=c=>this.weights[c.rarity-1]
    let roll=Math.random()*pool.reduce((s,c)=>s+weight(c),0)
    const creature=pool.find(c=>(roll-=weight(c))<=0) || pool.at(-1)
    const duplicate=s.owned.includes(creature.dex)
    // Foil is a collectible frame, including for forms without alternate sheets.
    const foil=Math.random()<.04
    if(!G.Eco.spend(this.price,()=>{
      s.pity[plane.id]=creature.rarity>=4?0:misses+1
      if(!duplicate) s.owned.push(creature.dex)
      else s.shards+=25
      if(foil && !s.foil.includes(creature.dex)) s.foil.push(creature.dex)
    })) return
    G.Audio.ui('summon')
    return {creature,duplicate,foil}
  }
}
