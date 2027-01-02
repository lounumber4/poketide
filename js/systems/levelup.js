G.LevelUp = (() => {
  const stats=[['Resolve','+18 maximum HP',{hp:18}],['Focus','+12% damage',{dmg:.12}],
    ['Footwork','+10% speed',{spd:.1}],['Cadence','+10% cast speed',{atkSpd:.1}],
    ['Shelter','+6 armor',{armor:6}],['Renewal','+1 health per second',{regen:1}]]
  // Compact versions for narrow chest cards. The complete rules stay in the tooltip.
  const summaries={
    'quiet-pendulum':'+4% damage every 10s unharmed, up to +40% per stack.',
    'vein-chime':'Heal 1% of direct spell damage per stack, up to 4% HP/s.',
    'amber-reserve':'Below 30% HP, heal 35%. Cooldown is 45s ÷ stacks.',
    'mist-mantle':'25% chance per stack to block hits for 1.5s after a hit (max 75%).',
    'kiln-bead':'5% chance per stack to burn on hit for 3s.',
    'mire-bead':'5% chance per stack to poison on hit for 4s.',
    'frost-bead':'6% chance per stack to slow foes by 35% for 1.2s.',
    'mercy-cup':'+15% relic healing per stack, except Springwater Chime.',
    'still-hammer':'6% chance per stack to halt normal movement for 0.5s.',
    'mint-phial':'Heal 20% HP every 30s ÷ stacks.',
    'ash-relay':'Burning foes explode on death for 20 + 6 damage per level.',
    'hail-relay':'Slowed foes explode on death for 20 + 6 damage per level.',
    'burr-cape':'Deal 5 damage per second per stack to nearby foes.'
  }
  const summary=it=>summaries[it.id]||it.desc
  function relic(pl,it) {
    const n=pl.stacks(it.id)
    return {category:'RELIC',title:it.name,item:it,before:n?'×'+n:'Empty slot',
      after:(n?'×'+(n+1)+' · ':'')+summary(it),
      hint:it.paired?'Pairs with Signature for Evolution':it.owner?'Champion exclusive':null,
      apply:()=>G.RunItems.add(pl,it.id)}
  }
  function signature(pl) {
    const m=pl.moves[0],{tiers,branches,color}=m.def,rows=[]
    if((m.lvl===1 && pl.level>=2) || (m.lvl===2 && pl.level>=5)) {
      const tier=m.lvl
      rows.push({category:'MILESTONE',title:m.name,color,label:'T'+tier+' → T'+(tier+1),
        before:tiers[tier-1].desc,after:tiers[tier].desc,hint:'+15% signature damage',
        apply(){
          if(m.lvl===tier && G.Moves.levelUp(m)) pl.tierFlash=true
        }})
    }
    const [pair,other]=pl.creature.relics.map(r=>G.Items.BY[r.id])
    // Prioritize the key once T3 is owned. Rotate the fork when a player
    // passes on a branch and only has room for one champion card.
    if(m.lvl===3 && G.RunItems.canAdd(pl,pair)) rows.push(relic(pl,pair))
    if(m.lvl>=2 && !m.branch) {
      for(const branch of pl.level%4===2?[...branches].reverse():branches) rows.push({
        category:'BRANCH',branch,title:branch.name,color,before:'Balanced',after:branch.desc,
        hint:branch.t,apply:()=>G.Moves.specialize(m,branch)})
    }
    if(m.lvl<3 && G.RunItems.canAdd(pl,pair)) rows.push(relic(pl,pair))
    const ult=pl.ultimate
    if(m.lvl===3 && !ult.quick) rows.push({
      category:'ULTIMATE',title:ult.name,color,before:'Charge by dealing damage',after:'+50% charge per damage dealt',
      hint:ult.desc,apply(){ult.quick=true}})
    if(m.lvl===3 && G.RunItems.canAdd(pl,other)) rows.push(relic(pl,other))
    return rows
  }
  function ascension(def) {
    const label={dmg:'damage',radius:'reach',width:'width',count:'shots',pierce:'pierce',
      size:'size',spread:'spread',rate:'shot interval',amount:'guard',stacks:'stacks',cd:'cooldown',dur:'duration',arc:'arc'}
    return Object.entries(def.ascended.mods).map(([k,v])=>{
      if(k==='arc') return '360° sweep'
      const flat=['count','pierce','stacks'].includes(k)
      const n=flat?v:Math.round((v-1)*100)
      return (n>0?'+':'')+n+(flat?'':'%')+' '+(label[k]||k)
    }).join(' · ')
  }
  function rerollSignature(pl,rows) {
    const draw=Math.random()*rows.length,row=rows[Math.floor(draw)]
    if(!row.item) return row
    // Keep the original chance of a relic slot. Reuse its draw within the
    // relics so equally weighted heirlooms and subsequent rolls stay identical.
    const relics=rows.filter(r=>r.item)
    const roll=(relics.indexOf(row)+draw%1)/relics.length
    return relics[G.RunItems.pickIndex(pl,relics.map(r=>r.item),roll)]
  }
  function offer(pl,reroll=false) {
    const rows=G.Moves.poolFor(pl.creature).flatMap(def=>{
      const m=pl.moves.find(x=>x.id===def.id)
      if(def.tiers || m?.ascended || pl.banned.has(def.id) || (!m && !G.Moves.canLearn(pl,def))) return []
      const next=m?.lvl===5,slot=G.Moves.slot(def)
      return [{id:def.id,category:'SKILL',title:next?def.ascended.name:def.name,color:def.color,owned:!!m,
        label:next?'Ascend':m?'Rank '+(m.lvl+1):slot,
        before:next?m.name:m?'Rank '+m.lvl:'Empty '+slot+' slot',
        after:next?ascension(def):m?def.ladder[m.lvl-1].t:def.desc,
        apply(){
          if(!m) return G.Moves.learn(pl,def)
          G.Moves.levelUp(m)
          if(next) G.Audio.ascend(m)
        }}]
    })
    const hero=pl.signature
    // Every other level, starting at Lv 2. Reserve two slots for skills.
    const slots=Math.min(2,Math.max(0,pl.choices-2))
    const choices=[]
    if(hero && slots && (reroll || pl.level%2===0)) {
      const eligible=signature(pl)
      if(!reroll) choices.push(...eligible.slice(0,slots))
      else if(eligible.length) choices.push(rerollSignature(pl,eligible))
    }
    const learned=rows.filter(row=>row.owned),ready=learned.filter(row=>row.label==='Ascend')
    const budget=hero?pl.choices:pl.choices-1
    if(choices.length<budget) choices.push(...G.U.pickN(ready.length?ready:learned,1))
    choices.push(...G.U.pickN(rows.filter(row=>!choices.includes(row)),budget-choices.length))
    for(const [title,after,mods] of G.U.pickN(stats,pl.choices-choices.length)){
      choices.push({title,category:'SKILL',before:'Current stats',after,label:'Training',mods,
        apply(){G.Stats.add(pl.mods.cards,mods); pl.refreshStats()}})
    }
    return choices
  }
  function training(pl,includeEmpty=false) {
    return stats.flatMap(([name,effect,mods])=>{
      const [key]=Object.keys(mods)
      const count=Math.round((pl.mods.cards[key]||0)/mods[key])
      return count || includeEmpty?[{name,count,effect,mods}]:[]
    })
  }
  function evolutionText(pl,brief=false) {
    const evo=pl.signature.def.evolution
    // The second sentence group names a specific ascended support skill.
    const paired=pl.moves.some(m=>m.ascended && m.id===evo.drainSupport)
    return paired && !brief?evo.desc:evo.desc.split(' With ')[0]
  }
  // Only the game reward queue requests this card, before consuming a fallen boss.
  function evolution(pl,st) {
    const m=pl.signature,pair=pl.creature.relics?.[0]
    const ready=()=>m && !m.evolved && m.lvl===3 && pl.stacks(pair.id) &&
      st.bossChests>=2 && !G.BossEncounter.locked(st)
    if(!st.rewards.length || !ready()) return
    const evo=m.def.evolution
    return {category:'EVOLUTION',title:evo.name,before:m.name+' · T3',after:evolutionText(pl),
      hint:pair.name+' · Evolve signature',color:m.def.color,
      apply(){
        if(!ready() || G.Game.player!==pl || st.over) return false
        evolve(m)
        pl.tierFlash=true
        G.FX.ascend(pl.x,pl.y,'EVOLVED!')
        G.Audio.ascend(m)
        return true
      }}
  }
  function evolve(m) {
    if(m.evolved || m.lvl!==3) return
    m.evolved=true
    m.name=m.def.evolution.name
    m.dmg*=1.2
    if(m.kind==='channel') m.range*=1.5
    m._eff=null
  }
  return {offer,relic,summary,evolution,evolve,ascension,evolutionText,training,stats}
})()
