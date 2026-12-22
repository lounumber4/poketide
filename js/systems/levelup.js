G.LevelUp = {
  offer(pl) {
    const rows=G.Moves.poolFor(pl.creature).flatMap(def=>{
      const m=pl.moves.find(x=>x.id===def.id)
      if(m?.ascended || pl.banned.has(def.id) || (!m && pl.moves.length>=6)) return []
      const next=m?.lvl===5
      return [{id:def.id,title:next?def.ascended.name:def.name, color:def.color,
        label:next?'Ascend':m?'Level '+(m.lvl+1):'Learn',
        desc:next?'Ascend this spell for a surge of power.':m?def.ladder[m.lvl-1].t:def.desc,
        apply:()=>m?G.Moves.levelUp(m):pl.moves.push(G.Moves.instance(def.id))}]
    })
    const stats=[['Resolve','+18 maximum HP',{hp:18}],['Focus','+12% damage',{dmg:.12}],
      ['Footwork','+10% speed',{spd:.1}],['Cadence','+10% cast speed',{atkSpd:.1}],
      ['Shelter','+6 armor',{armor:6}],['Renewal','+1 health per second',{regen:1}]]
    // Reserve a choice for a learned spell so a wide pool cannot bury an ascension.
    const learned=rows.filter(row=>pl.moves.some(m=>m.id===row.id))
    const ready=learned.filter(row=>row.label==='Ascend')
    const choices=G.U.pickN(ready.length?ready:learned,1)
    choices.push(...G.U.pickN(rows.filter(row=>!choices.includes(row)),pl.choices-1-choices.length))
    for(const [title,desc,mods] of G.U.pickN(stats,pl.choices-choices.length)){
      choices.push({title,desc,label:'Blessing',apply(){ G.Stats.add(pl.mods.cards,mods); pl.refreshStats() }})
    }
    return choices
  }
}
