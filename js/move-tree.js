// A paused snapshot uses the same effective moves as the next combat tick.
// Never instantiate a future upgrade just to populate a tree position.
G.MoveTree=(()=>{
  const n=x=>String(+x.toFixed(2))
  const pct=x=>n(100*x)+'%'
  const branchName=m=>m.def.branches[0]===m.branch?'A':'B'
  const ink=(box,c)=>box.style.setProperty('--ink',c.palette.primary)
  function facts(p,m) {
    const s=p.S,pair=G.Signatures.drainPair(p),damage=m.dmg*p.atk
    const rows=[]
    function add(label,value){rows.push([label,value])}
    if(m.dmg) add('Damage',m.kind==='channel'?n(damage)+'–'+n(damage*3.1):n(damage))
    add(m.kind==='orbit'?'Rehit':'Cooldown',n(m.cd)+'s')
    if(m.range) add('Range',n(m.range))
    if(m.radius) add(['beam','dash','boomerang'].includes(m.kind)?'Range':m.kind==='chain'?'Jump':'Radius',n(m.radius))
    if(m.life && m.speed) add('Range',n(m.life*m.speed))
    if(m.width) add('Width',n(m.width))
    if(m.size) add('Diameter',n(2*m.size))
    if(m.arc) add('Arc',n(m.arc*180/Math.PI)+'°')
    if(m.count) add(m.kind==='chain'?'Targets':'Count',m.count)
    if(m.pierce) add('Pierce',m.pierce)
    if(m.dur) add('Duration',n(m.dur)+'s')
    if(m.rate) add('Interval',n(m.rate)+'s')
    if(m.amount) add('Guard',pct(m.amount)+' × '+m.stacks)
    if(m.guard) add('Guard',pct(m.guard)+' · 1.25s')
    if(m.kind==='longbow') {
      add('Arrows',m.lvl>=2?'1 + 2 split':'1 piercing')
      if(m.lvl===3) add('5th shot','5 · root 1.5s')
    }
    if(m.kind==='breath') {
      add('Pulses',m.evolved?5:3)
      if(m.lvl>=2) add('Trail',n(damage*.48)+' / tick')
    }
    if(m.kind==='channel') {
      add('Beams',(m.evolved?3:m.lvl>1?2:1)+' × 7 hits')
      if(m.lvl>1) add('Fork damage',m.evolved?'72%':'53%')
    }
    if(m.kind==='lunge') {
      add('Thrusts',m.evolved?'Up to 2':1)
      add('Block',(pair?.blockCooldown??6)+'s')
      if(m.lvl>=2) add('Trail',n(damage*.19)+' / tick')
      if(m.lvl===3) add('3rd slash',n(damage*.85))
      if(m.evolved) {
        add('Protection',(pair?.hitProtection??.06)+'s')
        add('Return shield',(pair?.returnShield??.2)+'s')
      }
    }
    if(m.kind==='scythe' && m.lvl>=2) {
      add('Wisps',p.wisps.length+' / 6')
      if(m.lvl===3) add('Soul nova',n(damage*.8)+' · R182')
    }
    const drain=m.kind==='longbow' && m.evolved?1:m.drain
    if(drain) {
      const amount=drain*Math.sqrt(p.atk)*p.healFactor()
      add('Drain',n(amount)+' HP · 35% after hit 2')
      add('Shared cap',n(p.drainLimit)+' HP/s')
      if(pair?.bossDrain) add('Boss drain',n(amount*pair.bossDrain)+' HP')
    }
    if(m.burn) add('Burn',n(3*m.burn*s.burnPower*Math.sqrt(p.atk))+' / tick · 3s')
    if(m.poison) add('Poison',n(2*m.poison*s.poisonPower*Math.sqrt(p.atk))+' / tick · 4s')
    if(m.slow) add('Slow',pct(Math.min(.85,m.slow*s.slowPower))+' · 1.2s')
    if(m.execute) add('Execute',pct(Math.min(1,m.execute+s.execute)))
    if(m.hex) add('Hex',n(m.hex)+'×')
    return rows
  }
  function live(panel,p,{element,icon,color}) {
    const s=p.S,m=p.signature,pair=G.Signatures.drainPair(p)
    const body=element('div',panel,null,'move-body')
    const intro=element('div',body,null,'move-hero')
    const img=element('img',intro)
    img.alt=''
    img.src=G.Sprites.portraitSrc(p.dex)
    const title=element('div',intro)
    element('strong',title,p.creature.name+' · Lv '+p.level)
    element('div',title,'Damage per hit before enemy modifiers','move-note')
    const stats=element('div',intro,null,'move-stats')
    const modifiers=[['Attack',n(p.atk)+'×'],['Cast speed',n(s.atkSpd)+'×'],
      ['Crit',pct(G.U.clamp(s.crit+.05,0,1))+' · '+n(1.75*s.critDmg)+'×']]
    for(const key of ['lifesteal','burn','poison','slow','stun']) if(s[key]) modifiers.push([key,pct(s[key])])
    function metrics(box,rows) {
      for(const [label,value] of rows) {
        const cell=element('span',box,label+' ')
        element('b',cell,value)
      }
    }
    metrics(stats,modifiers)
    const tree=element('div',body,null,'live-tree')
    function card(parent,move,tag,name,rows,desc,mark) {
      const box=element('div',parent,null,'live-node')
      ink(box,color(move.def.color))
      const head=element('div',box,null,'node-head')
      icon(head,mark)
      const title=element('div',head)
      element('small',title,tag)
      element('strong',title,name)
      if(desc) element('div',box,desc,'move-note')
      metrics(element('div',box,null,'move-stats'),rows)
      return box
    }
    if(m) {
      const top=element('div',tree,null,'live-core')
      const move=G.Stats.moveFor(p,m)
      const tag='Signature · T'+m.lvl+(m.evolved?' · Evolved':'')
      const detail=m.evolved?G.LevelUp.evolutionText(p,true):m.def.tiers[m.lvl-1].desc
      const root=card(top,m,tag,m.name,facts(p,move),detail,m.kind)
      if(m.branch) element('div',root,'Branch '+branchName(m)+' · '+m.branch.name+' · '+m.branch.t,'branch-note')
      const u=p.ultimate,{damage,radius,hits,blast}=G.Signatures.ultStats(move)
      const rows=[['Damage',n(damage*p.atk)],['Radius',radius],['Hits',hits]]
      if(blast) rows.push(['Blast radius',blast])
      rows.push(['To ready',Math.ceil((1-u.charge)*G.Signatures.ultCost(p))+' damage'])
      card(top,m,'Ultimate · '+Math.floor(u.charge*100)+'%'+(u.quick?' · +50% charge':''),u.name,rows,u.desc,'summon')
      if(pair) {
        const support=p.moves.find(a=>a.id===pair.drainSupport)
        element('div',tree,'✦  '+m.name+' + '+support.name,'synergy')
      }
    }
    const skills=p.moves.filter(a=>a!==m)
    if(skills.length) {
      const row=element('div',tree,null,'live-skills')
      for(const a of skills) {
        const rank=G.Moves.slot(a)+' · Rank '+a.lvl+(a.ascended?' · Ascended':'')
        card(row,a,rank,a.name,facts(p,G.Stats.moveFor(p,a)),null,'summon')
      }
    }
    const relics=element('div',body,null,'live-relics')
    const blessing=G.Game.st.plane.blessing
    for(const [name,desc] of [[blessing.name,blessing.desc],...Object.entries(p.items).map(([id,count])=>{
      const it=G.Items.BY[id]
      return [it.name+(count>1?' ×'+count:'')+(it.paired?' · Paired':''),it.desc]
    })]) {
      const row=element('div',relics)
      icon(row,'relic')
      element('b',row,name)
      element('span',row,desc)
    }
  }

  function progress(panel,p,choices,{element,icon,color}) {
    const m=p.signature
    const tree=element('div',panel,null,'upgrade-tree')
    const header=element('div',tree,null,'tree-key')
    if(m) {
      ink(tree,color(m.def.color))
      icon(header,m.kind)
    }
    element('strong',header,m?.def.name||p.creature.name)
    element('span',header,'Owned','taken')
    element('span',header,'Offered','offered')
    element('span',header,'?  Locked')
    // Only position numbers flow into a locked slot. No hidden previews,
    // title attributes, IDs, icons or copies of the upgrade definitions.
    function slot(parent,owned,match,label,effect) {
      const offered=choices.flatMap((row,i)=>match(row)?[i+1]:[])
      const state=owned?'taken':offered.length?'offered':'mystery'
      const node=element('div',parent,null,'tree-node '+state)
      if(state==='mystery') {
        node.textContent='?'
        return node
      }
      if(label) element('b',node,label)
      if(owned && effect) element('span',node,effect)
      if(offered.length) element('kbd',node,offered.join(' / '))
      return node
    }
    if(m) {
      const line=element('div',tree,null,'signature-path')
      function tier(i) {
        const owned=m.lvl>=i
        slot(line,owned,r=>r.category==='MILESTONE' && i===m.lvl+1,'T'+i,owned && m.def.tiers[i-1].desc)
      }
      tier(1)
      tier(2)
      const fork=element('div',line,null,'tree-fork')
      for(const [i,letter] of ['A','B'].entries()) {
        const owned=m.branch && branchName(m)===letter
        slot(fork,owned,r=>r.category==='BRANCH' && r.branch===m.def.branches[i],
          letter+(owned?' · '+m.branch.name:''),owned && m.branch.desc)
      }
      tier(3)
      slot(line,m.evolved,r=>r.category==='EVOLUTION',m.evolved && m.name,
        m.evolved && G.LevelUp.evolutionText(p,true))
    }
    const tracks=element('div',tree,null,'tree-tracks')
    const skills=element('div',tracks,null,'skill-tracks')
    const lanes=m?G.Moves.slots:[1,2,3,4]
    for(const lane of lanes) {
      const a=m?p.moves.find(a=>G.Moves.slot(a)===lane):p.moves[lane-1]
      const row=element('div',skills,null,'rank-path')
      const info=element('div',row)
      element('b',info,a?a.name:m?lane:'Spell '+lane)
      if(a) {
        icon(info,'summon')
        const effect=a.ascended?G.LevelUp.ascension(a.def):a.lvl===1?a.def.desc:a.def.ladder[a.lvl-2].t
        element('span',info,effect)
      }
      const steps=element('div',row,null,'rank-steps')
      for(let i=1;i<=6;i++) {
        const owned=i===6?a?.ascended:a?.lvl>=i
        const node=slot(steps,owned,r=>r.id && i===(a?.lvl||0)+1 &&
          (a?r.id===a.id:m?G.Moves.slot(G.Moves.BY_ID[r.id])===lane:lane===p.moves.length+1),
          owned?(i===6?'✦':i):null)
        if(owned) node.title=i===6?G.LevelUp.ascension(a.def):i===1?a.def.desc:a.def.ladder[i-2].t
      }
    }
    const extras=element('div',tracks,null,'tree-extras')
    if(m) {
      const ult=element('div',extras,null,'tree-ult')
      element('b',ult,p.ultimate.name)
      slot(ult,p.ultimate.quick,r=>r.category==='ULTIMATE',p.ultimate.quick?'+50% charge':null)
    }
    const items=Object.keys(p.items)
    const relics=element('div',extras,null,'tree-relics')
    element('b',relics,'Relics')
    for(let i=0;i<(m?4:items.length);i++) {
      const id=items[i],it=G.Items.BY[id]
      const box=slot(relics,it,r=>r.item && (id?r.item.id===id:i===items.length),it && it.name)
      if(it) {
        icon(box,'relic')
        box.title=it.desc
      }
    }
    const training=G.LevelUp.training(p)
    if(training.length || choices.some(r=>r.label==='Training')) {
      const row=element('div',extras,null,'training')
      for(const {name,count,effect} of training) slot(row,true,()=>false,name+' ×'+count,effect)
      if(choices.some(r=>r.label==='Training')) slot(row,false,r=>r.label==='Training','Training')
    }
  }
  return {live,progress}
})()
