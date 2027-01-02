G.BestiaryUI=({element:el,button,icon,page,hud,menu,color,pause,resume})=>{
  const B=G.Bestiary, game=G.Game
  const short=c=>c.name.split(/[ ,]/)[0]
  const div=(parent,cls,text)=>el('div',parent,text,cls)
  const ink=(box,id)=>box.style.setProperty('--ink',color(id).palette.primary)
  const pressed=(b,on)=>b.setAttribute('aria-pressed',on)
  const tags={chase:'Pursuit',charger:'Rush',jumper:'Leaping strike',healer:'Healing pulse',
    shielder:'Shield',ranged:'Ranged shots',beamer:'Line beam',fan:'Spread shots',summoner:'Calls allies',
    zoner:'Area strike',tank:'Armored guard',bomber:'Close pursuit',
    charge:'Lane charge',rally:'Rallies allies',thrust:'Piercing thrust',link:'Links allies',
    prints:'Burning tracks',ignite:'Timed explosion',pumice:'Rock toss',plates:'Armor plates',
    blocks:'Linked craters',kiln:'Calls fuse runners',shed:'Crawling bombs',fanfall:'Rock volley',
    fuse:'Death burst',summon:'Raises guards',reanimate:'Returns after death',
    shockwave:'Expanding ring',rootline:'Root snare',flank:'Flanking rush'}
  function tag(c) {
    const plan=c.boss&&G.Encounters.profile(c.dex)
    if(plan) return plan.sfxProfile.a.action+' · '+plan.sfxProfile.b.action
    const moves=c.boss?G.Bosses[c.dex].phase1:c.mechanics?.map(m=>m.kind)
    if(!moves) return tags[c.role]
    return moves.slice(0,2).map(s=>tags[s]||s.replace(/([A-Z])/g,' $1').replaceAll('-',' ')
      .replace(/^./,v=>v.toUpperCase())).join(' · ')
  }
  function image(parent,src) {
    const img=el('img',parent)
    img.alt=''
    img.src=src
  }
  function portrait(parent,c) {
    const key=c.miniBoss?'elite-'+c.dex:c.boss?G.Sprites.bossKey(c.dex):c.dex
    image(parent,G.Sprites.portraitSrc(key))
  }
  function tabs(parent,labels,initial,onChange) {
    const bar=div(parent,'arena-tabs')
    for(const label of labels) {
      const b=button(bar,label,()=>{
        for(const tab of bar.children) pressed(tab,tab===b)
        onChange(label)
      })
      pressed(b,label===initial)
    }
    return bar
  }
  const groupFor=(groups,c)=>Object.keys(groups).find(name=>groups[name].includes(c))
  function roster(panel,groups,selected,choose,category=groupFor(groups,selected),resident) {
    panel.replaceChildren()
    const categories=Object.keys(groups)
    tabs(panel,categories,category,show)
    const list=div(panel,'arena-list')
    function show(name) {
      list.replaceChildren()
      list.classList.toggle('arena-bosses',name==='Bosses')
      if(!groups[name].includes(selected)) {
        selected=name==='Bosses' && resident?resident:groups[name][0]
        choose(selected,name)
      }
      for(const c of groups[name]) {
        const b=button(list,null,()=>{
          for(const card of list.children) pressed(card,card===b)
          selected=c
          choose(c,name)
        })
        b.dataset.monster=c.dex
        pressed(b,c===selected)
        portrait(b,c)
        const info=div(b,'arena-info')
        el('b',info,c.name)
        const home=c.boss && (c.planes.length===1?G.Regions.BY[c.planes[0]].name:'Wandering')
        el('span',info,home||tag(c))
        if(home) b.title=tag(c)
        const tally=el('span',b,B.total(c.dex),'arena-kills')
        tally.title='Total killed across all planes'
        icon(tally,'skull')
      }
      list.scrollTop=0
      const active=list.querySelector('[aria-pressed=true]')
      if(active) list.scrollTop=active.offsetTop-4
    }
    show(category)
  }
  function picker(plane=G.Regions.ALL[0],hero=G.STARTERS[0],monster) {
    game.leavePractice()
    hud.replaceChildren()
    const panel=page('arena-picker','Bestiary')
    const all=G.Regions.ALL.reduce((n,r)=>n+B.planeTotal(r),0)
    const record=div(panel,'arena-count',all+' total killed')
    icon(record,'skull')
    div(panel,'arena-sub','1v1 practice  ·  Each victory adds 10% enemy health and damage.')
    el('h3',panel,'Choose a plane')
    const maps=div(panel,'arena-maps')
    el('h3',panel,'Choose a champion')
    const champs=div(panel,'arena-champs')
    el('h3',panel,'Choose an opponent')
    const ledger=div(panel,'arena-roster')
    const footer=el('footer',panel)
    const summary=div(footer,'arena-summary')
    let category
    function describe() {
      summary.replaceChildren()
      el('b',summary,short(hero)+'  vs  '+monster.name)
      el('span',summary,'Practice kills stay on this device.')
    }
    button(footer,'Enter arena',()=>game.practice(plane,hero,monster),'enter-arena','primary')
    // Show the whole boss roster together. A resident selects its home
    // plane, while the wanderer can be practised on the current plane.
    const bosses=G.Regions.ALL.flatMap(r=>B.roster(r).Bosses).concat(B.roster(plane).Wandering)
    function selectPlane(r,opponent) {
      plane=r
      ink(panel,r.color)
      for(const card of maps.children) pressed(card,card.dataset.plane===r.id)
      const groups=B.roster(r)
      const resident=groups.Bosses[0]
      if(category==='Bosses') {
        monster=opponent??resident
        describe()
      }
      groups.Bosses=bosses
      delete groups.Wandering
      category??=groupFor(groups,monster)??'Regulars'
      roster(ledger,groups,monster,(c,name)=>{
        category=name
        if(c.boss && !c.planes.includes(r.id)) return selectPlane(G.Regions.BY[c.planes[0]],c)
        monster=c
        describe()
      },category,resident)
    }
    for(const r of G.Regions.ALL) {
      const b=button(maps,null,()=>selectPlane(r))
      ink(b,r.color)
      b.dataset.plane=r.id
      image(b,'assets/regions/'+r.id+'.png')
      el('strong',b,r.name)
      el('span',b,B.planeTotal(r)+' killed')
    }
    for(const c of G.STARTERS) {
      const b=button(champs,null,()=>{
        hero=c
        for(const card of champs.children) pressed(card,card===b)
        describe()
      })
      b.dataset.champion=c.dex
      b.title=c.name+' · '+c.signature.name
      pressed(b,c===hero)
      ink(b,c.colors[0])
      portrait(b,c)
      const text=div(b,'arena-info')
      el('strong',text,short(c))
      el('span',text,c.archetype)
    }
    if(monster) describe()
    selectPlane(plane)
  }
  function buildPanel(panel,a) {
    const {hero}=a, signature=hero.signature
    let tab='Signature'
    const head=div(panel,'arena-hero')
    portrait(head,hero)
    const info=div(head,'arena-info')
    const title=el('strong',info)
    const stats=el('span',info)
    const levels=div(panel,'arena-levels')
    const change=(node,value)=>{
      a.build=B.edit(hero,a.build,node,value)
      game.restartDuel()
      render()
    }
    const down=button(levels,'−1 Level',()=>change('level',-1),'level-down')
    const up=button(levels,'+1 Level',()=>change('level',1),'level-up')
    button(levels,'Max level',()=>change('max'),'level-max').title='Level '+B.maxLevel+' with a complete move tree'
    button(levels,'Reset to Lv. 1',()=>change('reset'),'level-reset')
    div(panel,'arena-note','Edit any rank at any level. Changes restart this duel.')
    tabs(panel,['Signature','Skills','Training'],tab,label=>{tab=label;render();nodes.scrollTop=0})
    const nodes=div(panel,'arena-nodes')
    function stepper(row,node,value,min,max,display=value) {
      const group=div(row,'arena-step')
      for(const n of [-1,1]) {
        if(n===1) el('b',group,display)
        const b=button(group,n===1?'+':'−',()=>change(node,n))
        b.disabled=n===1?value===max:value===min
        b.setAttribute('aria-label',(n===1?'Increase ':'Decrease ')+node)
      }
    }
    function toggle(node,label,detail,on,value) {
      const b=button(nodes,null,()=>change(node,value))
      b.dataset.node=node
      pressed(b,on)
      el('b',b,label)
      el('span',b,detail)
    }
    function row(label,desc) {
      const box=div(nodes,'arena-node')
      const info=div(box,'arena-info')
      el('b',info,label)
      el('span',info,desc)
      return box
    }
    function render() {
      const b=a.build,p=game.player
      const scroll=nodes.scrollTop,focus=document.activeElement
      const index=[...nodes.querySelectorAll('button,select')].indexOf(focus)
      nodes.replaceChildren()
      title.textContent=hero.name+' · Lv. '+b.level
      stats.textContent=p.maxHp+' HP  ·  '+p.atk.toFixed(2)+'× attack  ·  '+Math.round(p.S.armor)+' armor'
      down.disabled=b.level===1
      up.disabled=b.level===B.maxLevel
      if(tab==='Signature') {
        const core=row(signature.name,signature.tiers[b.tier-1].desc)
        stepper(core,'tier',b.tier,1,3,'T'+b.tier)
        signature.branches.forEach((branch,i)=>toggle('branch',branch.name,branch.t,b.branch===i,i))
        toggle('evolved',signature.evolution.name,'Evolve · Tier 3 + '+hero.relics[0].name,b.evolved)
        toggle('quick',p.ultimate.name,'+50% ultimate charge',b.quick)
        hero.relics.forEach((r,i)=>toggle('relic',r.name,r.desc,b.relics[i],i))
      } else if(tab==='Skills') {
        for(const slot of G.Moves.slots) {
          const s=b.skills[slot],rank=s?.rank||0
          const r=div(nodes,'arena-node')
          const label=el('label',r,slot+(rank===6?' · Ascended':rank?' · Rank '+rank:' · Empty'))
          const select=el('select',label)
          select.setAttribute('aria-label',slot)
          select.add(new Option('Choose skill',''))
          for(const def of B.options(hero,slot)) select.add(new Option(def.name,def.id))
          select.value=s?.id||''
          select.onchange=()=>select.value?change(slot,select.value):change(slot,-6)
          stepper(r,slot,rank,0,6,rank===6?'✦':rank)
          if(s) {
            const def=G.Moves.BY_ID[s.id]
            el('span',r,rank===6?def.ascended.name+' · '+G.LevelUp.ascension(def):
              rank===1?def.desc:def.ladder[rank-2].t)
          }
        }
      } else {
        for(const [name,desc] of G.LevelUp.stats)
          stepper(row(name,desc),name,b.training[name]||0,0,B.maxLevel-1)
      }
      if(index!==-1) nodes.querySelectorAll('button,select')[index]?.focus({preventScroll:true})
      nodes.scrollTop=scroll
    }
    render()
  }
  function controls() {
    const a=game.st.arena
    const panel=page('arena-pause',null,null)
    G.Input.reset()
    hud.replaceChildren()
    ui=null
    ink(panel,a.plane.color)
    const header=el('header',panel)
    const title=div(header,'arena-info')
    el('strong',title,'Practice paused')
    el('span',title,a.plane.name)
    button(header,'Change plane',()=>picker(a.plane,a.hero,a.monster),'change-plane')
    button(header,'Main menu',menu,'arena-menu')
    const start=button(header,'Resume',resume,'resume','primary')
    tabs(panel,['Monsters','Champion'], 'Monsters',label=>{panel.dataset.view=label})
    panel.dataset.view='Monsters'
    const left=div(panel,'arena-library')
    const right=div(panel,'arena-build')
    ink(right,a.hero.colors[0])
    const selected=div(left,'arena-hero')
    const ledger=div(left,'arena-roster')
    const note=div(left,'arena-note','Changing opponents resets your streak.')
    function describe() {
      selected.replaceChildren()
      portrait(selected,a.monster)
      const info=div(selected,'arena-info')
      el('strong',info,a.monster.name)
      el('span',info,'Streak '+a.streak+' · +'+a.streak*10+'%  ·  Total killed: '+B.total(a.monster.dex))
    }
    describe()
    roster(ledger,a.groups,a.monster,c=>{
      a.monster=c
      a.streak=0
      game.restartDuel()
      start.textContent='Start duel'
      note.textContent='Press Start duel or Esc to fight '+c.name+'.'
      describe()
    })
    buildPanel(right,a)
  }
  let ui
  function mount() {
    const a=game.st.arena
    const root=div(hud,'arena-hud')
    ink(root,a.plane.color)
    const location=div(root,'arena-place')
    el('small',location,'Bestiary · 1v1')
    el('strong',location,a.plane.name)
    const tools=div(root,'arena-tools')
    const stop=button(tools,'Ⅱ  Pause / Monsters',pause,'pause')
    // Chromium can suppress the synthetic click immediately after a fast
    // drag. Accept a touch released over this button exactly once.
    stop.addEventListener('touchend',event=>{
      const t=event.changedTouches[0]
      if(!t || document.elementFromPoint(t.clientX,t.clientY)!==stop) return
      event.preventDefault()
      stop.click()
    },{passive:false})
    stop.setAttribute('aria-keyshortcuts','Escape P')
    stop.title='Pause / Monsters (Esc or P)'
    function meter(c,cls) {
      const box=div(root,cls+' arena-meter')
      portrait(box,c)
      const details=div(box,'arena-info')
      const title=el('strong',details)
      const life=el('span',details)
      const bar=div(details,'arena-bar')
      const note=el('span',details)
      return {title,life,bar,note}
    }
    const enemy=meter(a.monster,'arena-foe'),hero=meter(a.hero,'arena-self')
    const record=div(root,'arena-record')
    const streak=el('strong',record)
    const tally=el('span',record)
    div(root,'arena-hint',innerWidth<700?'Drag to move':'WASD / arrows to move  ·  P to pause')
    const banner=div(root,'arena-banner')
    banner.setAttribute('role','status')
    ui={hero,enemy,streak,tally,banner}
  }
  function update() {
    const p=game.player,a=game.st.arena,e=a.target
    const text=(node,label)=>{if(node.textContent!==label) node.textContent=label}
    function read(m,unit,title,note) {
      text(m.title,title)
      text(m.life,Math.max(0,Math.ceil(unit.hp))+' / '+Math.ceil(unit.maxHp)+' HP')
      m.bar.style.setProperty('--life',Math.max(0,unit.hp/unit.maxHp)*100+'%')
      text(m.note,note)
    }
    const cue=game.st.landing?.encounter?.profile.sfxProfile.enter.action??(e.boss?(e.exposed?'Exposed · +50% damage':e.figure?.name||G.BossRites.cue(e)):
      e.dead && !a.result?'Reanimating…':'')
    const detail=game.st.encounter?.plan.wordless?'':cue||(e.encounter?'':tag(e.c))
    read(ui.enemy,e.bodies?e.encounter.health():e,e.c.name,[e.boss&&'Phase '+(e.phase===3?'III':e.phase===2?'II':'I'),detail].filter(Boolean).join(' · '))
    const air=100-Math.floor(p.drowning*100)
    const wet=p.drowning>0||p.water==='deep'
    ui.hero.note.style.color=wet?(air<=30?'#ffd37a':'#91f6ec'):''
    read(ui.hero,p,short(a.hero)+' · Lv. '+p.level,wet?
      (air?'Breath '+air+'%':'Drowning!')+'  ·  Ult '+Math.floor(p.ultimate.charge*100)+'%':
      (p.signature.evolved?'✦ ':'T'+p.signature.lvl+' · ')+
      p.signature.name+'  ·  Ult '+Math.floor(p.ultimate.charge*100)+'%')
    text(ui.streak,'Streak '+a.streak+'  ·  +'+a.streak*10+'%')
    text(ui.tally,'Total killed: '+B.total(e.dex))
    ui.banner.hidden=!a.result
    text(ui.banner,a.result==='loss'?'Respawning · Streak reset':a.result==='win'?
      'Victory · Next foe +'+a.streak*10+'%':'Restarting duel')
  }
  return {picker,controls,mount,update}
}
