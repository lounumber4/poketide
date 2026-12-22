G.Summon = {
  price:60,
  pull(plane) {
    const pool=G.REGION_DEX[plane.id].map(G.getCreature)
    const weight=c=>1/Math.sqrt(c.rarity)
    let roll=Math.random()*pool.reduce((s,c)=>s+weight(c),0)
    const creature=pool.find(c=>(roll-=weight(c))<=0) || pool.at(-1)
    const s=G.DB.save
    const duplicate=s.owned.includes(creature.dex)
    const foil=G.Sprites.hasShiny(creature.dex) && Math.random()<.04
    if(!G.Eco.spend(this.price,()=>{
      if(!duplicate) s.owned.push(creature.dex)
      else s.shards+=25
      if(foil && !s.foil.includes(creature.dex)) s.foil.push(creature.dex)
    })) return
    G.Audio.tone(660,.6)
    return {creature,duplicate,foil}
  }
}
