G.UI = (() => {
  const $=s=>document.querySelector(s)
  const main=$('main'), hud=$('#hud'), credits=$('#credits')
  const save=G.DB.save, game=G.Game
  let screen, previews=[], bossPanel, depthBadge
  const color=id=>G.Colors.find(x=>x.id===id)
  const capitalize=s=>s[0].toUpperCase()+s.slice(1)
  const rarity=['#d7cebb','#92da96','#80d4ff','#db9fff','#ffc15e']
  const paths={
    up:'M4 12L12 4L20 12M4 20L12 12L20 20',
    longbow:'M3 3Q21 3 21 21ZM6 18L20 4M14 4H20V10M6 15V18H9',
    breath:'M12 2C12 9 4 9 4 15A8 8 0 0 0 20 15Q20 10 16 7L15 12Q16 6 12 2ZM12 13Q6 21 12 22Q18 21 12 13Z',
    scythe:'M4 21L16 3M6 6Q18 1 22 15Q15 8 6 10Z',
    sword:'M8 13L16 4L22 2L20 8L11 16ZM5 11L13 19M9 15L4 20M2 19L5 22M16 12H21M12 3V7',
    channel:'M12 2V22M3 7L21 17M3 17L21 7M9 4L12 7L15 4M9 20L12 17L15 20M7 9V5M7 9H3M17 15H21M17 15V19',
    branch:'M12 22V14L4 6M4 11V4H11M12 14L20 6M13 4H20V11',
    projectile:'M3 21L18 6M10 6L22 2L18 14M5 14L2 17M10 19L7 22',
    melee:'M3 19Q16 18 21 3Q22 19 3 19ZM3 6L11 14M3 11L8 6',
    cone:'M4 20L7 3Q17 6 21 17ZM5 19L14 10',
    dash:'M5 4L13 12L5 20M13 4L21 12L13 20M2 12H6',
    boomerang:'M3 20L7 4L21 2L11 9Z',
    beam:'M2 16L18 6M6 18L22 8M4 7H10M7 4V10M15 18H21M18 15V21',
    chain:'M14 2L4 14H11L10 22L20 10H13Z',
    meteor:'M3 14L12 4M20 12L12 21M8 16L21 3M3 14Q1 23 12 21',
    mine:'M12 2L15 9L22 6L18 13L22 18H2L6 13L2 6L9 9ZM7 21H17',
    turret:'M4 21H20M7 20L8 12L5 9V4H9V7H15V4H19V9L16 12L17 20M8 12H16',
    orbit:'M3 17C-1 11 17 1 21 7S7 23 3 17ZM10 12A2 2 0 1 0 14 12A2 2 0 1 0 10 12M5 5H7M17 19H19',
    nova:'M12 1V6M12 18V23M1 12H6M18 12H23M5 5L8 8M16 16L19 19M5 19L8 16M16 8L19 5M9 12L12 9L15 12L12 15Z',
    aura:'M3 6Q-1 12 3 18M21 6Q25 12 21 18M7 8Q4 12 7 16M17 8Q20 12 17 16M10 12H14',
    buff:'M12 2L21 6V11Q20 18 12 22Q4 18 3 11V6ZM8 12H16M12 8V16',
    heart:'M12 21L4 13C-3 5 7 0 12 7C17 0 27 5 20 13Z',
    trail:'M2 17C2 11 10 14 10 10S1 6 6 3M7 21C21 15 10 6 22 3',
    relic:'M3 8L7 3H17L21 8L12 21ZM3 8H21M12 3L8 8L12 21L16 8Z',
    best:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
    summon:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z',
    sanctum:'M2 9L12 3L22 9ZM5 12V18M12 12V18M19 12V18M2 21H22',
    missions:'M5 22V3L19 6L15 10L19 15L5 12',
    settings:'M3 6H9M13 6H21M9 4V8H13V4ZM3 17H14M18 17H21M14 15V19H18V15Z',
    leaderboards:'M8 20H2V11H8M8 20V4H16V20ZM16 14H22V20H16',
    mastery:'M3 6L8 11L12 4L16 11L21 6L18 17H6ZM6 20H18',
    skull:'M8 2H16L20 5L21 10L19 13V16L16 17V21H14V18H13V22H11V18H10V21H8V17L5 16V13L3 10L4 5Z'+
      'M6 9L11 11L10 13H7L6 12ZM18 9L13 11L14 13H17L18 12ZM12 13L10.5 16H13.5ZM12 4L10.5 6L12 8L13.5 6Z',
    credits:'M12 2L21 5V11Q21 17 12 22Q3 17 3 11V5ZM12 8V8.2M12 12V16',
    mail:'M2 5H22V19H2ZM2 6L12 13L22 6',
    lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 15V17',
    user:'M8 7A4 4 0 1 0 16 7A4 4 0 1 0 8 7M4 21V19A8 5 0 0 1 20 19V21Z',
    on:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
    off:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9'
  }
  function icon(parent,key) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
    const path=document.createElementNS(ns,'path')
    svg.setAttribute('viewBox','0 0 24 24')
    svg.setAttribute('aria-hidden','true')
    path.setAttribute('d',paths[key])
    svg.append(path)
    parent.prepend(svg)
  }
  const icons={heart:'♥',fist:'⚔︎',boot:'➤',clock:'◷',shield:'⬟',sprout:'♧',magnet:'∩',book:'▤',coin:'◉',cards:'▥',star:'★',up:'↑',ban:'⊘',spark:'✦',flag:'⚑',vault:'▣'}
  const element=(tag,parent,text,cls)=>{
    const e=document.createElement(tag)
    if(cls) e.className=cls
    if(text!=null) e.textContent=text
    parent.append(e)
    return e
  }
  function button(parent,label,fn,id,cls='') {
    const b=element('button',parent,label,cls)
    if(id) b.id=id
    b.onclick=()=>{
      G.Audio.unlock()
      if(!b.matches('#mute,#sound,#shop,[id^="summon-"],[id^="upgrade-"],.relics .grid button'))
        G.Audio.ui(id==='back'?'back':cls==='primary'?'confirm':'click')
      fn()
    }
    return b
  }
  function page(id,title,back=menu) {
    screen=id
    game.active=false
    G.DevPanel.refresh()
    document.body.classList.toggle('reduced',G.Settings.get('reduceMotion'))
    main.hidden=false
    main.className=id
    main.replaceChildren()
    main.scrollTop=0
    hud.hidden=true
    previews=[]
    const panel=element('section',main)
    if(back) button(panel,'← Back',back,'back','back')
    if(title) element('h2',panel,title)
    return panel
  }
  function portrait(parent,c,scale=1) {
    const cv=element('canvas',parent)
    cv.width=96; cv.height=96
    // Leave room for the Seraph's highest wing beat in the 96 px preview.
    const foot=c.art.source==='bespoke' ? 88 : 81
    previews.push({cv,foot,anim:new G.Sprites.Animator(c.dex,scale,save.foil.includes(c.dex))})
  }
  function animate(dt) {
    for(const {cv,foot,anim} of previews){
      const ctx=cv.getContext('2d')
      ctx.clearRect(0,0,96,96)
      ctx.imageSmoothingEnabled=false
      if(!G.Settings.get('reduceMotion')) anim.update(dt)
      G.Sprites.drawShadow(ctx,anim.dex,48,Math.min(foot,85),anim.scale)
      anim.draw(ctx,48,foot,{color:G.U.TYPE_COLOR[G.getCreature(anim.dex).types[0]]})
    }
  }
  function balance(parent) {element('div',parent,'✦  '+save.shards+' Mana Shards','gold balance')}
  function titleScreen(id) {
    game.leavePractice()
    $('#field').hidden=true
    hud.replaceChildren()
    bossPanel=null
    const p=page(id,null,null)
    p.append($('#crest').content.cloneNode(true))
    element('h1',p,'ManaTide')
    element('small',p,'Five colours   ·   One quest')
    return p
  }
  function auth() {
    const p=titleScreen('auth')
    const card=element('div',p,null,'auth-card')
    const tabs=element('div',card,null,'auth-tabs')
    let registering=false
    const login=button(tabs,'Sign In',()=>select(false),'auth-tab-login')
    const register=button(tabs,'Create Account',()=>select(true),'auth-tab-register')
    const form=element('form',card)
    function field(name,label,placeholder,glyph) {
      const row=element('label',form,label,'auth-field')
      const box=element('span',row)
      icon(box,glyph)
      const input=element('input',box)
      input.name=input.type=name
      input.id='auth-'+name
      input.required=true
      input.placeholder=placeholder
      return input
    }
    const email=field('email','Email','you@example.com','mail')
    email.autocomplete='email'
    email.maxLength=254
    const password=field('password','Password','','lock')
    password.minLength=8
    password.maxLength=128
    const optIn=element('label',form,null,'marketing')
    const marketing=element('input',optIn)
    marketing.id='auth-marketing'
    marketing.type='checkbox'
    optIn.append('Send me ManaTide updates and future release news')
    const error=element('div',form)
    error.id='auth-error'
    error.setAttribute('role','alert')
    error.setAttribute('aria-live','polite')
    const submit=element('button',form,null,'primary')
    submit.id='auth-submit'
    submit.type='submit'
    element('p',form,'Your email saves your progress across devices. We never sell your address.')
    icon(button(p,'Credits',()=>credits.showModal(),'auth-credits'),'credits')
    function select(create) {
      registering=create
      login.setAttribute('aria-pressed',!create)
      register.setAttribute('aria-pressed',create)
      password.autocomplete=create?'new-password':'current-password'
      password.placeholder=create?'At least 8 characters':'Enter your password'
      optIn.hidden=!create
      error.textContent=''
      submit.textContent=create?register.textContent:login.textContent
    }
    select(false)
    form.onsubmit=async e=>{
      e.preventDefault()
      if(submit.disabled) return
      error.textContent=''
      submit.disabled=login.disabled=register.disabled=true
      submit.textContent=registering?'Creating account…':'Signing in…'
      const credentials={email:email.value.trim(),password:password.value}
      try {
        if(registering) await G.Auth.register({...credentials,marketingOptIn:marketing.checked})
        else await G.Auth.login(credentials)
      } catch(err) {
        submit.disabled=login.disabled=register.disabled=false
        select(registering)
        error.textContent=err.message
        return
      }
      G.Audio.ui('confirm')
      menu()
    }
  }
  const records=G.RecordsUI({element,button,page,color,portrait,menu})
  const runUI=G.RunUI({element,button,hud})
  const demoUI=G.DemoUI({element,button,icon,main})
  const arenaUI=G.BestiaryUI({element,button,icon,page,hud,menu,color,pause,resume})
  function menu() {
    if(game.st) game.st.hearts.length=0
    if(G.DevMode.sandbox && !G.DevMode.enabled) return location.reload()
    const user=G.Auth.getUser()
    if(!user && !G.DevMode.enabled) return auth()
    const p=titleScreen('menu')
    const bar=element('div',p,null,'account-bar')
    icon(bar,'user')
    const email=element('span',bar,G.DevMode.enabled?'Dev Sandbox · Not saved':user.email)
    email.id='account-email'
    email.title=email.textContent
    if(!G.DevMode.enabled) button(bar,'Sign Out',async()=>{
      p.inert=true
      await G.Auth.logout()
      auth()
    },'sign-out')
    p.prepend(bar)
    const cast=element('div',p,null,'cast')
    for(const c of G.STARTERS) portrait(cast,c)
    const actions=element('div',p,null,'menu-actions')
    const modes=element('div',actions,null,'play-modes')
    button(modes,'Begin a run',pick,'play','primary')
    const practice=button(modes,null,()=>arenaUI.picker(),'bestiary')
    icon(practice,'best')
    const label=element('span',practice,'Bestiary')
    element('span',label,'1v1 Practice','practice-hint')
    const nav=element('nav',actions)
    const {leaderboards,mastery}=records
    for(const [id,fn] of Object.entries({best,summon,sanctum,missions,leaderboards,mastery,settings})){
      const entry=button(nav,['leaderboards','mastery'].includes(id)?capitalize(id):G.L(id),fn,id)
      entry.hidden=!['leaderboards','mastery','settings'].includes(id)
      entry.disabled=entry.hidden // Gamepad navigation cycles through enabled buttons.
      icon(entry,id)
    }
    button(nav,G.L('credits'),()=>credits.showModal(),'credits')
  }
  function champion(parent,c,fn,still=false) {
    const b=fn?button(parent,null,fn):element('article',parent)
    b.dataset.dex=c.dex
    const mana=color(c.colors[0])
    b.style.setProperty('--ink',mana.palette.primary)
    b.style.setProperty('--second',color(c.colors.at(-1)).palette.primary)
    const info=element('div',b,null,'cardinfo')
    if(!fn) {
      const unlocked=save.owned.includes(c.dex)
      b.className=unlocked?'owned':'locked'
      element('b',info,'#'+String(c.dex).padStart(3,'0'))
      element('span',info,unlocked?'Unlocked':'Locked','status')
    }
    if(save.foil.includes(c.dex)) element('b',info,'✦ Foil','foil')
    element('span',info,'Rank '+c.rarity,'rank')
    const art=element('div',b,null,'art')
    if(still){
      const img=element('img',art,null,'portrait')
      img.alt=''
      img.decoding='async'
      img.src=G.Sprites.portraitSrc(c.dex,save.foil.includes(c.dex))
    } else portrait(art,c,c.art.size==='large' ? .85 : 1)
    element('strong',b,c.name)
    element('span',b,c.title,'subtitle')
    element('small',b,mana.glyph+' '+c.colors.map(id=>color(id).name).join(' / ')+' · '+capitalize(c.role),'affinity')
    const strip=element('div',b,null,'stats')
    for(const key of ['hp','spd','atk']){
      const stat=element('div',strip,key.toUpperCase()+' ')
      element('b',stat,c[key])
    }
    const spell=G.Moves.BY_ID[c.starterSpell]
    const box=element('div',b,null,'spell')
    element('b',box,'✧  '+spell.name)
    if(fn) element('span',box,spell.desc)
    traits(b,c)
    return b
  }
  function traits(parent,c) {
    const group=element('div',parent,null,'traits')
    for(const k of c.keywords) {
      const row=element('div',group)
      element('b',row,k)
      element('span',row,G.Keywords.traits[k].summary)
    }
  }
  function pick(selected=G.STARTERS[0]) {
    const p=page('pick',G.L(save.owned.length?'pick':'choose'))
    const grid=element('div',p,null,'grid lineup')
    grid.setAttribute('role','group')
    grid.setAttribute('aria-label','Champions')
    const detail=element('div',p,null,'profile')
    detail.setAttribute('aria-live','polite')
    element('p',p,G.L('hint'),'pick-hint')
    const choose=button(p,'Choose plane',()=>planes(selected.dex),'choose-champion','primary')
    const cards=G.STARTERS.map(c=>{
      const mana=color(c.colors[0])
      const b=button(grid,null,()=>select(c))
      b.dataset.dex=c.dex
      b.setAttribute('aria-label',c.name+' · '+mana.name+' · '+c.archetype)
      b.style.setProperty('--ink',mana.palette.primary)
      const label=element('small',b,mana.glyph+' ')
      element('span',label,c.colors.map(id=>color(id).name).join(' / '))
      const img=element('img',b,null,'portrait')
      img.alt=c.name
      img.src=G.Sprites.portraitSrc(c.dex)
      element('strong',b,c.name)
      element('span',b,c.archetype)
      return b
    })
    function select(c) {
      selected=c
      cards.forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.dex)===c.dex))
      detail.replaceChildren()
      detail.style.setProperty('--ink',color(c.colors[0]).palette.primary)
      const story=element('div',detail,null,'story')
      const head=element('div',story,null,'profile-head')
      const hero=element('img',head)
      hero.src=G.Sprites.portraitSrc(c.dex)
      hero.alt=''
      const title=element('div',head)
      element('small',title,color(c.colors[0]).name+' · '+c.archetype)
      element('strong',title,c.name)
      element('b',title,c.title)
      element('p',story,c.flavor)
      const ability=element('div',detail,null,'signature')
      element('small',ability,'✦ '+c.signature.name)
      element('p',ability,c.signature.desc)
      const stats=element('div',ability,null,'badges')
      for(const [label,value] of [['HP',c.hp],['Speed',c.spd],['Attack',c.atk+'×']]) {
        const badge=element('span',stats,label+' ')
        element('b',badge,value)
      }
      element('b',ability,c.identity)
      choose.setAttribute('aria-label','Choose plane for '+c.name)
    }
    select(selected)
  }
  function planes(id) {
    const p=page('planes',G.L('plane'),()=>pick(G.STARTERS.find(c=>c.dex===id)))
    element('p',p,G.getCreature(id).name+' · Endless waves until you fall.')
    let replay=false
    if(G.getCreature(id).signature) {
      const bar=element('div',p,null,'demo-option')
      const toggle=button(bar,'Plane & Kit Demo',()=>{
        replay=!replay
        toggle.setAttribute('aria-pressed',replay)
        hint.textContent=replay?'Replay when you choose a plane':'Automatic for new champions or planes'
      },'plane-demo')
      toggle.setAttribute('aria-pressed','false')
      icon(toggle,'best')
      const hint=element('span',bar,'Automatic for new champions or planes')
    }
    const grid=element('div',p,null,'grid')
    G.Regions.ALL.forEach((plane,i)=>{
      const b=button(grid,null,()=>{
        if(!G.Regions.open(i)) return
        const launch=()=>{
          if(!save.owned.includes(id)) save.owned.push(id)
          G.DB.commit()
          game.start(id,plane)
        }
        if(!G.getCreature(id).signature || (!replay && !G.PlaneDemo.needed(id,plane))) return launch()
        screen='demo'
        previews=[]
        G.Input.reset()
        demoUI.mount(new G.PlaneDemo(id,plane,launch))
        G.DevPanel.refresh()
      },({tides:'island',bog:'swamp',peaks:'mountain',wilds:'forest'})[plane.id]||plane.id)
      const card=element('img',b)
      card.alt=''
      card.src='assets/regions/'+plane.id+'.png'
      b.disabled=!G.Regions.open(i)
      b.style.setProperty('--ink',color(plane.color).palette.primary)
      const title=element('strong',b,plane.name)
      if(plane.id!==b.id) title.id=plane.id
      element('span',b,plane.flavor)
      element('small',b,'✦ '+plane.blessing.name,'blessing')
      element('span',b,plane.blessing.desc)
      const depth=save.bestDepthByPlane[plane.id]
      element('b',b,'Best: '+(depth?'Lv. '+depth:'—'),'record')
      if(b.disabled) {
        const {prevPlane,depth}=G.Regions.requirement(i)
        const cta=element('span',b,null,'cta')
        const label=element('span',cta)
        icon(element('b',label,'Locked','lock-badge'),'lock')
        label.append(' · Reach Depth Lv. '+depth+' on '+prevPlane.name)
      } else element('span',b,'Enter →','cta')
    })
  }
  function best() {
    const p=page('bestiary',G.L('best'))
    balance(p)
    const bar=element('div',p,null,'filters')
    const select=element('select',bar)
    select.setAttribute('aria-label','Colour or guild')
    select.add(new Option('All colours and guilds',''))
    for(const c of G.Colors) select.add(new Option(c.name,c.id))
    for(const g of G.Guilds) select.add(new Option(g.id+' · '+g.name,g.id))
    const role=element('select',bar)
    role.setAttribute('aria-label','Role')
    role.add(new Option('All roles',''))
    for(const value of [...new Set(G.DEX.map(c=>c.role))].sort()) role.add(new Option(capitalize(value),value))
    const ownership=element('select',bar)
    ownership.setAttribute('aria-label','Collection')
    for(const value of ['all','unlocked','locked']) ownership.add(new Option(capitalize(value),value))
    const tally=element('small',bar)
    tally.setAttribute('aria-live','polite')
    const note=element('p',p)
    const grid=element('div',p,null,'grid')
    function render(){
      const id=select.value,guild=G.GUILD_BY[id]
      const rows=G.DEX.filter(c=>(!id||c.colors.includes(id)||c.guild===id) &&
        (!role.value||role.value===c.role) &&
        (ownership.value==='all'||save.owned.includes(c.dex)===(ownership.value==='unlocked')))
      tally.textContent=rows.filter(c=>save.owned.includes(c.dex)).length+' / '+rows.length+' unlocked'
      note.textContent=guild?'“'+guild.motto+'” '+guild.mechanic:'Recruit champions through battle, ascension or summoning.'
      const frag=document.createDocumentFragment()
      for(const c of rows){
        const b=champion(frag,c,null,true)
        element('span',b,c.creatureTypes.join(' · '),'types')
        if(c.guild) element('small',b,G.GUILD_BY[c.guild].name,'guild')
        const tags=element('div',b,null,'tags')
        for(const plane of c.planes) element('span',tags,G.Regions.BY[plane].name)
        element('em',b,c.flavor)
      }
      if(!rows.length) element('p',frag,'No champions match these filters.','empty')
      grid.replaceChildren(frag)
      main.scrollTop=0
    }
    select.onchange=role.onchange=ownership.onchange=render
    render()
  }
  function meter(parent,value,max) {
    const bar=element('progress',parent)
    bar.max=max
    bar.value=value
    bar.setAttribute('aria-label','Progress')
  }
  function summon() {
    const p=page('pools',G.L('summon'))
    balance(p)
    const {price,guarantee}=G.Summon
    element('p',p,price+' shards per summon  ·  +25 for a duplicate echo  ·  4% foil chance','rules')
    element('p',p,'Each plane guarantees Rank 4 or higher within '+guarantee+' pulls.')
    const grid=element('div',p,null,'grid')
    for(const [i,plane] of G.Regions.ALL.entries()) {
      if(!G.Regions.open(i)) continue
      const b=button(grid,null,()=>{
        const r=G.Summon.pull(plane)
        if(!r) return
        const view=page('reveal',r.foil?'Foil champion':r.duplicate?'Champion echo':'New champion',summon)
        balance(view)
        champion(view,r.creature,()=>planes(r.creature.dex))
        if(r.duplicate) element('p',view,'Echo refund  ·  +25 Mana Shards','gold')
        element('p',view,'Choose this champion to enter a plane.')
      },'summon-'+plane.id)
      b.disabled=save.shards<price
      b.style.setProperty('--ink',color(plane.color).palette.primary)
      const img=element('img',b)
      img.alt=''
      img.src='assets/regions/'+plane.id+'.png'
      element('strong',b,plane.name)
      const misses=save.pity[plane.id]||0
      element('span',b,'Rank 4+  ·  '+misses+' / '+guarantee,'pity')
      meter(b,misses,guarantee)
      element('b',b,(misses===guarantee-1?'Guaranteed':'Summon')+'  ·  ✦ '+price,'cta')
    }
  }
  // Read the actual perk at each rank so that previews track balance changes.
  const bonuses={
    hp:['Vitality','hp',' HP'],atk:['Power','dmg','% damage'],spd:['Agility','spd','% speed'],
    cd:['Casting','cdr','% cooldown'],def:['Defense','reduce','% less damage'],regen:['Recovery','regen',' HP/s'],
    magnet:['Gathering','pickup','% pickup'],xp:['Growth','xp','% XP'],coins:['Wealth','gold','% gold'],
    moves:['Casting','startMoves',' spells'],crit:['Precision','crit','% critical chance'],
    reroll:['Choices','rerolls',' rerolls'],ban:['Choices','bans',' bans'],luck:['Treasure','luck',' luck'],
    skip:['Choices','skips',' skips'],choice4:['Choices','choices',' cards'],revive:['Recovery','revive',' revives'],
    archive:['Treasure','archive',' slots']
  }
  function bonus(id,rank) {
    const [,key,unit]=bonuses[id],perks=G.Upgrades.perks({[id]:rank})
    const value=perks.sanctum[key]??perks[key]
    const amount=unit.startsWith('%')?100*value:key==='choices'?3+value:value
    const suffix=amount===1 && unit.endsWith('s') && unit!==' HP/s'?unit.slice(0,-1):unit
    return (key==='cdr' && amount?'−':'')+Number(amount.toFixed(1))+suffix
  }
  function sanctum(bought) {
    const scroll=main.scrollTop
    const p=page('upgrades',G.L('sanctum'))
    balance(p)
    const list=G.Upgrades.LIST
    const rank=u=>G.U.clamp(Math.floor(+save.levels[u.id]||0),0,u.max)
    const summary=element('div',p,null,'summary')
    element('span',summary,list.reduce((s,u)=>s+rank(u),0)+' / '+list.reduce((s,u)=>s+u.max,0)+' ranks invested')
    button(summary,'Relic archive  →',archive,'archive')
    const grid=element('div',p,null,'grid')
    for(const u of list){
      const n=rank(u),cost=G.Upgrades.cost(u.id,n),maxed=n===u.max
      const b=button(grid,null,()=>{
        if(G.Eco.spend(cost,()=>save.levels[u.id]=n+1)){
          G.Audio.ui('upgrade')
          sanctum(u.id)
        }
      },'upgrade-'+u.id)
      element('small',b,icons[u.icon]+'  '+bonuses[u.id][0]+'  ·  '+n+' / '+u.max)
      element('strong',b,u.name)
      const pips=element('div',b,null,'pips')
      for(let i=0;i<u.max;i++) element('i',pips,null,i<n?'filled':'empty')
      element('span',b,u.unit,'unit')
      element('span',b,bonus(u.id,n)+(maxed?'':'  →  '+bonus(u.id,n+1)),'preview')
      element('b',b,maxed?'MAXED':'✦ '+cost+' shards','cta')
      b.disabled=maxed || save.shards<cost
      if(bought===u.id) b.classList.add('purchased')
    }
    if(bought) main.scrollTop=scroll
  }
  function archive() {
    const p=page('archiveView','Relic archive',sanctum)
    balance(p)
    const cap=G.Upgrades.perks(save.levels).archive
    const archived=G.Items.LIST.filter(it=>save.archive.includes(it.id)).length
    element('p',p,'Exclude relics from your runs · '+archived+' / '+cap+' slots')
    const grid=element('div',p,null,'grid')
    for(const it of G.Items.LIST){
      const l=it.locked, locked=!G.RunItems.unlocked(save,it), held=save.archive.includes(it.id)
      const b=button(grid,null,()=>{
        if(locked) G.Eco.spend(l.shards,()=>save.itemsUnlocked[it.id]=true)
        else if(held) save.archive=save.archive.filter(id=>id!==it.id)
        else save.archive.push(it.id)
        G.DB.commit()
        archive()
      })
      b.style.setProperty('--ink',rarity[G.Items.RARITIES.indexOf(it.rarity)])
      const glyph=element('img',b)
      glyph.alt=''
      glyph.src='assets/items/'+it.id+'.png'
      element('strong',b,it.name)
      element('span',b,it.desc)
      element('em',b,it.flavor)
      const counter=locked?({runs:'Runs',orbsOpened:'Orbs',totalKills:'Foes',bestTime:'Seconds',bestLevel:'Level',ascensions:'Ascensions',burned:'Burns',slowed:'Slows',bossesTotal:'Bosses',wins:'Wins'})[l.stat]:''
      element('small',b,locked?counter+' ' +Math.floor(save.stats[l.stat]||0)+'/'+l.n+' · '+l.shards+' shards':held?'Restore':'Archive')
      b.disabled=locked?!(save.stats[l.stat]>=l.n && save.shards>=l.shards):!held&&archived>=cap
    }
  }
  function missions() {
    const p=page('goals',G.L('missions'))
    element('p',p,'Complete these missions to earn Mana Shards.')
    balance(p)
    const grid=element('div',p,null,'grid')
    for(const [title,key,n,award] of G.Eco.goals){
      const objective={runs:'runs',totalKills:'foes defeated',ascensions:'ascensions',bossesTotal:'bosses defeated',orbsOpened:'Soul Orbs',wins:'victories'}[key]
      const done=save.claimed.includes(title)
      const b=button(grid,null,()=>{
        save.shards+=award; save.claimed.push(title); G.DB.commit(); missions()
      })
      element('strong',b,title)
      const value=Math.min(save.stats[key]||0,n)
      element('span',b,value+' / '+n+' '+objective)
      meter(b,value,n)
      element('b',b,done?'Claimed':'+ ✦ '+award,'cta')
      b.disabled=done||value<n
    }
  }
  function controls(parent) {
    const group=element('div',parent,null,'controls')
    function toggle(key,label) {
      const b=button(group,null,()=>{
        G.Settings.toggle(key)
        document.body.classList.toggle('reduced',G.Settings.get('reduceMotion'))
        show()
        if(key==='sound') G.Audio.ui('click')
      },key)
      function show(){
        const on=G.Settings.get(key)
        b.setAttribute('aria-pressed',on)
        b.textContent=label
        element('b',b,on?'On':'Off')
      }
      show()
    }
    toggle('sound','Master sound')
    for(const [key,name] of [['sfxVolume','SFX volume'],['musicVolume','Music volume'],
      ['dangerOpacity','Hostile effects opacity'],['effectOpacity','Attacks opacity']]){
      const opacity=key.endsWith('Opacity')
      const label=element('label',group,name)
      const range=element('input',label)
      range.id=key
      range.type='range'
      range.min=opacity?10:0;range.max=100
      range.value=Math.round(G.Settings.get(key)*100)
      const value=element('output',label,range.value+'%')
      range.setAttribute('aria-label',name)
      range.setAttribute('aria-valuetext',value.value)
      range.oninput=()=>{
        G.Settings.set(key,range.value/100)
        value.value=range.value+'%'
        range.setAttribute('aria-valuetext',value.value)
        if(opacity && screen==='paused') game.draw()
      }
      range.onchange=()=>G.Audio.ui('click')
      if(key==='effectOpacity') {
        const hint=element('div',group,'Adjust hostile effects and your own spells separately.','effect-hint')
        hint.id='effect-hint'
        range.setAttribute('aria-describedby',hint.id)
        element('span',hint,'Adjust Attacks during play with [ and ].')
      }
    }
    toggle('reduceMotion','Reduce motion')
  }
  function settings() {
    const p=page('options',G.L('settings'))
    controls(p)
    element('p',p,G.L('hint')+' Use 1–5 for wards during combat or a numbered key to choose a card. Esc pauses or cancels a puzzle.')
    const tips=button(p,'Replay tips',()=>{
      save.onboardingSeen=false
      G.DB.commit()
      tips.textContent='Tips on next run'
    },'replay-tips')
    element('small',p,'ManaTide 3.0 · Cloud saves · English')
    button(p,G.L('credits'),()=>credits.showModal(),'credits')
  }
  function muteIcon(b) {
    const on=G.Settings.get('sound')
    b.replaceChildren()
    icon(b,on?'on':'off')
    b.title=on?'Mute audio':'Unmute audio'
    b.setAttribute('aria-label',b.title)
    b.setAttribute('aria-pressed',!on)
  }
  function resume() {
    screen='run'
    previews=[]
    G.Input.reset()
    G.DevPanel.refresh()
    main.hidden=true
    main.replaceChildren()
    hud.hidden=false
    hud.replaceChildren()
    bossPanel=null
    if(game.st.arena) {
      screen='arena'
      arenaUI.mount()
      game.active=true
      return updateHud()
    }
    const vitals=element('div',hud,null,'vitals')
    element('b',vitals)
    element('div',vitals)
    element('i',vitals,null,'xp').setAttribute('aria-label','XP')
    const bank=element('div',vitals,null,'xp-bank')
    element('span',bank)
    element('i',bank,null,'bank-meter')
    bank.hidden=true
    const plane=game.st.plane
    if(plane.id==='tides') {
      const air=element('div',vitals,null,'breath')
      air.setAttribute('role','meter')
      air.setAttribute('aria-label','Breath')
      air.setAttribute('aria-valuemax','100')
      const reading=element('div',air,null,'water-reading')
      element('span',reading)
      element('span',reading,null,'water-drag')
      element('i',air)
    }
    const blessing=element('small',vitals,color(plane.color).glyph+' '+plane.blessing.name,'blessing')
    blessing.style.color=color(plane.color).palette.primary
    blessing.title=plane.blessing.desc
    const dock=element('div',hud,null,'run-dock')
    const hp=element('div',dock,null,'hp')
    hp.setAttribute('role','meter')
    hp.setAttribute('aria-label','Health')
    element('span',hp)
    element('i',hp)
    if(game.player.signature) {
      const summary=element('div',vitals,null,'build')
      summary.style.setProperty('--ink',color(game.player.creature.colors[0]).palette.primary)
      element('div',summary,null,'weapon-name')
      element('div',summary,null,'pair-state')
      element('div',summary,null,'slots')
      const ult=element('div',dock,null,'ult-meter')
      ult.setAttribute('role','meter')
      ult.setAttribute('aria-label','Ultimate charge from damage dealt')
      element('span',ult)
      element('i',ult)
      if(game.player.tierFlash) {
        if(!G.Settings.get('reduceMotion')) summary.classList.add('transform')
        game.player.tierFlash=false
      }
    }
    const badge=element('div',hud)
    badge.id='depth-badge'
    badge.setAttribute('role','group')
    badge.setAttribute('aria-label','Depth level, zone and Soul Orb multiplier')
    icon(badge,'skull')
    const title=element('b',badge),info=element('span',badge)
    const danger=element('div',badge,null,'depth-danger')
    danger.setAttribute('role','status')
    element('strong',danger,'! UNDER-LEVELED')
    depthBadge={box:badge,title,info,danger,gap:element('div',danger)}
    const orb=button(hud,'',()=>{
      if(game.active) G.Chests.ping(game.player,G.Chests.price())
    },'shop')
    orb.title='Ping the nearest Reliquary'
    const mute=button(hud,null,()=>{
      G.Settings.toggle('sound')
      muteIcon(mute)
      G.Audio.ui('click')
    },'mute')
    muteIcon(mute)
    button(hud,'Ⅱ Pause',pause,'pause')
    const row=element('div',hud,null,'action-row')
    const actions=element('div',row,null,'run-actions')
    const moves=button(actions,'Moves',moveTree,'moves')
    moves.title='Live move tree (T)'
    moves.setAttribute('aria-keyshortcuts','T')
    moves.setAttribute('aria-haspopup','dialog')
    moves.setAttribute('aria-expanded','false')
    icon(moves,'branch')
    element('kbd',moves,'T')
    runUI.mount(actions)
    game.active=true
    updateHud()
  }
  function hudBottom() {
    return Math.max(hud.getBoundingClientRect().bottom,bossPanel?.box.getBoundingClientRect().bottom||0,
      $('.run-actions')?.getBoundingClientRect().bottom||0)
  }
  function moveTree() {
    if(game.st?.puzzle) return
    if(screen==='moves') return $('#move-tree')?.close()
    if(!game.active || screen!=='run') return
    const toggle=$('#moves')
    const dialog=element('dialog',document.body)
    dialog.id='move-tree'
    dialog.setAttribute('aria-labelledby','move-title')
    screen='moves'
    game.active=false
    G.Input.reset()
    const panel=element('section',dialog)
    const head=element('header',panel)
    // Keep the same toggle within reach and in the modal focus order on phones.
    if(innerWidth<700) head.append(toggle)
    toggle.setAttribute('aria-expanded','true')
    element('h2',head,'Live move tree').id='move-title'
    element('span',head,'Paused')
    button(head,'Close ×',()=>dialog.close(),'close-moves').autofocus=true
    G.MoveTree.live(panel,game.player,{element,icon,color})
    dialog.onclick=e=>{if(e.target===dialog) dialog.close()}
    dialog.onclose=()=>{
      dialog.remove()
      if(screen!=='moves') return
      if(!hud.contains(toggle)) $('.run-actions').prepend(toggle)
      toggle.setAttribute('aria-expanded','false')
      toggle.focus({preventScroll:true})
      G.Input.reset()
      screen='run'
      game.active=true
      G.DevPanel.refresh()
    }
    dialog.showModal()
  }
  function depthHud(p) {
    const dist=Math.hypot(p.x,p.y),level=G.Chests.depthLevel(dist)
    game.trackDepth(level)
    if(game.st.unlockedPlane) {
      const banner=element('div',hud,'✦ Plane Unlocked: '+game.st.unlockedPlane.name+'!','plane-unlock')
      banner.setAttribute('role','status')
      game.st.unlockedPlane=null
      G.Audio.ui('summon')
      setTimeout(()=>banner.remove(),4000)
    }
    const scale=G.Chests.scaleForDistance(dist),zone=G.Chests.ringForLevel(level)
    const {box,title,info,danger,gap}=depthBadge
    danger.hidden=p.level>=level
    const warning='LVL '+p.level+' vs DEPTH '+level
    if(!danger.hidden && gap.textContent!==warning) gap.textContent=warning
    if(level!==depthBadge.level) {
      title.textContent='Lv. '+level
      depthBadge.pulse?.cancel()
      if(depthBadge.level && level>depthBadge.level && !G.Settings.get('reduceMotion'))
        depthBadge.pulse=box.animate([{transform:'scale(1.05)',filter:'brightness(1.55)'},{}],
          {duration:360,easing:'ease-out'})
      depthBadge.level=level
    }
    if(box.dataset.zone!==zone.roman) box.dataset.zone=zone.roman
    const text=zone.name+' · '+G.Chests.lootLabel(scale)
    if(info.textContent!==text) info.textContent=text
  }
  function bossHud() {
    // When encounters overlap, announce the newcomer and return to the closest threat.
    const site=game.st.landing
    const focus=G.BossEffects.focus(game.st,game.player)
    if(focus!==bossPanel?.boss) {
      bossPanel?.box.remove()
      bossPanel=null
      if(!focus) return
      const art=G.Sprites.bossKey(focus.dex)
      if(site) G.Sprites.preload([art])
      const box=element('div',hud,null,'boss-hud')
      box.classList.toggle('titan',focus.slot===4)
      const img=element('img',box)
      img.alt=''
      img.src=G.Sprites.portraitSrc(art)
      const text=element('div',box,null,'boss-title')
      element('strong',text,focus.c.name)
      element('span',text,focus.signature.name)
      const badge=element('small',box)
      const health=element('span',box,null,'boss-hp')
      const meter=element('div',box,null,'boss-meter')
      const track=element('div',meter,null,'boss-track')
      element('i',track)
      const pip=element('b',track,color(focus.signature.color).glyph)
      pip.title=color(focus.signature.color).name
      const cue=element('small',meter,null,'boss-cue')
      bossPanel={box,badge,health,cue,boss:focus}
    }
    if(!focus) return
    const {box,badge,health,cue}=bossPanel,phone=innerWidth<=580
    box.style.setProperty('--accent',G.BossEffects.hue(focus))
    box.classList.toggle('countdown',!!site)
    // Give a high approach room to animate beneath the desktop meter.
    const view=game.viewport()
    box.classList.toggle('overhead',!site && Math.abs(focus.x-game.player.x)<view.w*.3 &&
      focus.y-game.player.y-focus.bodyH < -view.h*.34)
    box.classList.toggle('enraged',focus.phase===2)
    box.classList.toggle('exposed',!!focus.exposed)
    const rite=G.BossRites.cue(focus)
    const attack=focus.encounter?.plan.wordless?'':focus.encounter?(site?focus.encounter.profile.sfxProfile.enter.action:focus.exposed?'EXPOSED +50%':''):focus.age-focus.rageAt<(rite?.55:1.5)?'FRENZY':
      focus.exposed?'EXPOSED +50% DAMAGE':focus.figure?.name.toUpperCase()||rite
    if(cue.textContent!==attack) cue.textContent=attack
    const label=site?'BOSS ARRIVAL · '+G.BossCombat.seconds(site,game.st.time)+'s':
      focus.encounter?.stage?.name==='ashes'?'REBIRTH':focus.phase===3?'PHASE III':
      focus.ascended?'ASCENDED · '+(focus.wave-G.Enemies.BOSS_SLOTS.length):
      focus.phase===2?'PHASE II':'PHASE I'
    if(badge.textContent!==label) badge.textContent=label
    const total=focus.bodies?focus.encounter.health():focus
    const numbers=phone && !site?Math.ceil(total.hp)+' / '+Math.ceil(total.maxHp):''
    if(health.textContent!==numbers) health.textContent=numbers
    const hp=site?G.BossCombat.remaining(site,game.st.time)/(site.duration??G.BossCombat.countdown):total.hp/total.maxHp
    box.style.setProperty('--life',100*hp+'%')
    box.style.setProperty('--trail',100*Math.max(hp,focus.trail||0)+'%')
  }
  function updateHud() {
    if(!game.active && !G.DevMode.paused) return
    if(game.st?.arena) {
      runUI.bossItem(game.player,hud)
      return arenaUI.update()
    }
    const p=game.player
    const box=$('.vitals')
    const title=p.creature.name+' · Lv '+p.level
    const souls=p.moves[0]?.kind==='scythe' && p.moves[0].lvl>=2?p.wisps.length:p.souls
    const extra=souls?' · '+souls+(souls===1?' soul':' souls'):''
    const stats=G.U.mmss(game.st.time)+' · '+p.kills+(p.kills===1?' kill':' kills')+extra
    if(box.firstChild.textContent!==title) box.firstChild.textContent=title
    if(box.children[1].textContent!==stats) box.children[1].textContent=stats
    const hp=$('.run-dock .hp'),life=Math.max(0,Math.ceil(p.hp))
    const health='HP '+life+' / '+p.maxHp
    if(hp.firstChild.textContent!==health) {
      hp.firstChild.textContent=health
      hp.setAttribute('aria-valuenow',life)
      hp.setAttribute('aria-valuemax',p.maxHp)
    }
    hp.style.setProperty('--hp',100*Math.max(0,p.hp)/p.maxHp+'%')
    box.style.setProperty('--xp',Math.min(100,100*p.xp/p.need)+'%')
    const air=box.querySelector('.breath')
    if(air) {
      const used=Math.floor(p.drowning*100)
      const terrain={sandbar:'Sandbar',outcrop:'Rock',shallow:'Shallow',deep:'Deep'}[p.water]
      const rate=p.attackRate
      const drag=rate<1?'ATK SPD '+Math.round(rate*100)+'%':''
      const label=used===100?'Drowning!':'Breath '+(100-used)+'% · '+terrain
      const [gauge,badge]=air.firstChild.children
      if(gauge.textContent!==label || badge.textContent!==drag) {
        gauge.textContent=label
        badge.textContent=drag
        air.setAttribute('aria-valuenow',100-used)
        air.setAttribute('aria-valuetext',label+(drag?' · Attack speed '+Math.round(rate*100)+'%':''))
        air.classList.toggle('low',used>=70)
        air.style.setProperty('--used',used+'%')
      }
    }
    const locked=G.BossEncounter.locked(game.st),bank=box.querySelector('.xp-bank')
    bank.hidden=!locked
    if(locked) {
      const {bankedXp,grants}=game.st,queued=p.queuedLevels(bankedXp,grants)
      const label='Banked XP · '+Number(bankedXp.toFixed(1))+(queued?' · '+queued+' queued':'')
      if(bank.firstChild.textContent!==label) {
        bank.firstChild.textContent=label
        bank.title=queued+' level-ups waiting for the boss to fall'
      }
      const fill=queued?100:100*bankedXp/(p.need-p.xp)
      bank.style.setProperty('--bank',fill+'%')
    }
    if(p.signature) {
      const summary=box.querySelector('.build')
      const lines=[weaponName(p),pairState(p),slotCount(p)]
      lines.forEach((line,i)=>{
        if(summary.children[i].textContent!==line) summary.children[i].textContent=line
      })
      const meter=$('.ult-meter'),label=ultLabel(p)
      if(meter.firstChild.textContent!==label) {
        const percent=Math.floor(100*p.ultimate.charge)
        meter.firstChild.textContent=label
        meter.classList.toggle('ready',percent===100)
        meter.style.setProperty('--charge',percent+'%')
        meter.setAttribute('aria-valuenow',percent)
        meter.setAttribute('aria-valuetext',label)
      }
    }
    depthHud(p)
    const orb=$('#shop'),cost=G.Chests.price(),ready=!locked && p.gold>=cost
    const text=locked?'Soul Orb '+p.gold+'/'+cost+'\nLocked':
      'Soul Orb · '+p.gold+' / '+cost+(ready?' · Seek Chest':'')
    if(orb.textContent!==text) {
      orb.replaceChildren()
      for(const part of text.split(/( · )/)) element('span',orb,part,part===' · '?'orb-divider':'orb-part')
    }
    orb.classList.toggle('ready',ready)
    bossHud()
    runUI.update(game.st)
  }
  function weaponName(p) {
    const m=p.moves[0]
    return (m.evolved?'✦ Evolved':'T'+m.lvl)+' · '+m.name
  }
  function pairState(p) {
    const m=p.moves[0],pair=p.creature.relics[0]
    if(!p.stacks(pair.id)) return 'Paired relic · Unbound'
    if(m.evolved) return pair.name+' · Bound'
    return pair.name+(m.lvl===3?(game.st.bossChests?' · Seek boss chest':' · Seek 2nd boss chest'):' · Paired')
  }
  function slotCount(p) {
    return 'Skills '+(p.moves.length-1)+'/3 · Relics '+Object.keys(p.items).length+'/4'
  }
  function ultLabel(p) {
    return p.ultimate.charge>=1?'ULT READY':'Ult '+Math.floor(100*p.ultimate.charge)+'%'
  }
  function buildStrip(panel,p) {
    if(!p.signature) return
    const box=element('div',panel,null,'build-strip')
    box.style.setProperty('--ink',color(p.creature.colors[0]).palette.primary)
    const img=element('img',box)
    img.alt=p.creature.name
    img.src=G.Sprites.portraitSrc(p.dex)
    const current=element('div',box)
    element('b',current,weaponName(p))
    element('div',current,pairState(p))
    const build=element('div',box)
    element('b',build,slotCount(p)+' · '+ultLabel(p))
    element('div',build,G.Moves.slots.map(k=>k+(p.moves.some(m=>G.Moves.slot(m)===k)?' ✓':' ○')).join('  ·  '))
  }
  function pause() {
    if(game.st?.arena) return arenaUI.controls()
    G.Wilderness.cancel()
    const panel=page('paused',G.L('pause'),null)
    const pl=game.player,{plane,time}=game.st
    element('p',panel,[plane.name,G.U.mmss(time),pl.kills+' foes',pl.gold+' Soul Orbs'].join('  ·  '))
    button(panel,'Resume',resume,'resume','primary')
    const columns=element('div',panel,null,'columns')
    const details=element('div',columns,null,'loadout')
    details.style.setProperty('--ink',color(pl.creature.colors[0]).palette.primary)
    element('strong',details,pl.creature.name+' · Lv '+pl.level)
    if(pl.signature) {
      const m=pl.moves[0],u=pl.ultimate
      element('small',details,pl.creature.identity)
      element('small',details,weaponName(pl))
      element('span',details,m.evolved?G.LevelUp.evolutionText(pl):m.def.tiers[m.lvl-1].desc)
      if(m.branch) element('span',details,m.branch.name+' · '+m.branch.t)
      element('span',details,pairState(pl)+(m.evolved?'':' · Tier 3 requires Lv 5. Evolve with a paired relic at boss chest 2 or later.'))
      element('small',details,'Ultimate · '+u.name)
      const remaining=Math.ceil((1-u.charge)*G.Signatures.ultCost(pl))
      element('span',details,u.desc+' '+ultLabel(pl)+(remaining?' · About '+remaining+' more damage at the current charge rate.':'.')+
        ' Auto-casts near enemies.')
      element('small',details,'Supporting skills · '+(pl.moves.length-1)+'/3')
      for(const slot of G.Moves.slots) {
        const skill=pl.moves.find(s=>G.Moves.slot(s)===slot)
        element('span',details,slot+' · '+(skill?skill.name+(skill.ascended?' ✦':' · Rank '+skill.lvl):'Empty'))
      }
    } else traits(details,pl.creature)
    element('small',details,plane.blessing.name,'blessing')
    element('span',details,plane.blessing.desc)
    if(!pl.signature) {
      element('small',details,'Spells')
      element('span',details,pl.moves.map(m=>m.name+' · '+(m.ascended?'Ascended':'Lv '+m.lvl)).join('  /  '))
    }
    element('small',details,'Relics'+(pl.ultimate?' · '+Object.keys(pl.items).length+'/4':''))
    element('span',details,Object.entries(pl.items).map(([id,n])=>G.Items.BY[id].name+' ×'+n).join('  /  ')||'None yet')
    controls(columns)
    button(panel,'Surrender · 0 HP',()=>game.surrender(),'retire')
  }
  function shortcut(b) {
    const n=b.parentNode.childElementCount
    if(n<=9) element('kbd',b,n)
  }
  function dismissTips() {
    if(screen!=='run' || !game.active) return false
    const action=$('#got-it')
    if(!action) return false
    action.click()
    return true
  }
  window.addEventListener('keydown',e=>{
    if(screen==='demo') return demoUI.keydown(e)
    if(!e.repeat && (e.code==='Space' || e.key===' ' || e.key==='Enter') &&
       !e.ctrlKey && !e.altKey && !e.metaKey && dismissTips()) return e.preventDefault()
    if(e.code==='KeyE' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey &&
       !e.target.matches?.('input,textarea,[contenteditable]')) {
      if(G.BossItems.activate()) updateHud()
      return
    }
    if(game.st?.arena) {
      if(e.code==='KeyP' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault()
        escape()
      }
      return
    }
    if(game.active && screen==='run' && /^[1-5]$/.test(e.key) && !e.repeat &&
       !e.ctrlKey && !e.altKey && !e.metaKey && !document.querySelector('dialog[open]') &&
       !e.target.matches?.('input,textarea,[contenteditable]')) {
      G.Wilderness.use(G.Wilderness.colors[Number(e.key)-1].id)
      return
    }
    if(e.code==='KeyT' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey &&
       !e.target.matches?.('input,textarea,[contenteditable]') && !credits.open) {
      if(screen==='moves') $('#move-tree')?.close()
      else if(game.active) $('#moves')?.click()
      return
    }
    if(game.active && (e.key==='[' || e.key===']') && !e.ctrlKey && !e.altKey && !e.metaKey &&
       !e.target.matches?.('input,textarea,[contenteditable]') && !credits.open) {
      e.preventDefault()
      const percent=Math.round(G.Settings.get('effectOpacity')*100)+(e.key==='['?-5:5)
      const next=G.Settings.set('effectOpacity',percent/100)
      const toast=$('.effect-toast')||element('output',hud,null,'effect-toast')
      toast.value='Effect Opacity · '+Math.round(next*100)+'%'
      clearTimeout(toast.timer)
      toast.timer=setTimeout(()=>toast.remove(),1100)
      return
    }
    if(!G.UI.choosingReward || e.ctrlKey || e.altKey || e.metaKey || credits.open) return
    if(screen==='levelup' && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) {
      e.preventDefault()
      const tiles=[...main.querySelectorAll('.tree-node.choice')].sort((a,b)=>a.ariaKeyShortcuts-b.ariaKeyShortcuts)
      const i=tiles.indexOf(document.activeElement),step=/Up|Left/.test(e.key)?-1:1
      tiles[i<0?0:(i+step+tiles.length)%tiles.length]?.focus()
      return
    }
    if(!/^[1-9]$/.test(e.key) || e.repeat) return
    if(screen==='levelup') {
      const tile=main.querySelector('.choice[aria-keyshortcuts="'+e.key+'"]')
      tile?.click()
      tile?.closest('.touch')?.querySelector('.offer-pick[aria-keyshortcuts="'+e.key+'"]')?.click()
    } else main.querySelectorAll('.grid button')[Number(e.key)-1]?.click()
  })
  function relicIcon(b,item) {
    if(item.owner) icon(element('div',b,null,'sigil'),'relic')
    else {
      const glyph=element('img',b)
      glyph.alt=''
      glyph.src='assets/items/'+item.id+'.png'
    }
  }
  function card(b,row,chest=false) {
    shortcut(b)
    const {category,item}=row
    b.dataset.category=category
    const hero=game.player.creature
    const ink=item?rarity[G.Items.RARITIES.indexOf(item.rarity)]:
      category==='EVOLUTION'?'#ffdb83':row.color?color(row.color).palette.primary:'#eac485'
    b.style.setProperty('--ink',ink)
    const tag=(chest && item?item.rarity+' · ':'')+category+(row.label?' · '+row.label:'')
    element('small',b,tag)
    if(item) b.title=item.desc
    if(item) relicIcon(b,item)
    else if(category==='EVOLUTION') {
      const heroImage=element('img',b,null,'laureate')
      heroImage.src=G.Sprites.portraitSrc(hero.dex)
      heroImage.alt=hero.name
    } else {
      const mark=element('div',b,null,'sigil')
      icon(mark,row.icon||'summon')
    }
    element('strong',b,row.title)
    const change=element('span',b,null,'change')
    element('b',change,row.before,'before')
    element('i',change,' → ')
    element('b',change,row.after,'after')
    if(row.hint) element('span',b,row.hint,'trade')
  }
  function level(choices,banning=false) {
    if(screen==='relics' || game.st.falls.length || game.st.rewards.length || G.BossEncounter.locked(game.st)) return
    choices??=G.LevelUp.offer(game.player)
    const pl=game.player,panel=page('levelup',null,null)
    const ready=()=>panel.isConnected && !G.BossEncounter.locked(game.st)
    function select(row) {
      if(!ready()) return
      if(banning) {pl.banned.add(row.id); pl.bans--; level()}
      else {row.apply(); resume()}
    }
    const actions=G.MoveTree.progress(panel,pl,choices,{element,icon,button,select,banning})
    if(pl.rerolls) button(actions,'Reroll · '+pl.rerolls,()=>{
      if(ready()) {pl.rerolls--;level(G.LevelUp.offer(pl,true))}
    })
    if(pl.skips) button(actions,'Skip · '+pl.skips,()=>{
      if(ready()) {pl.skips--;resume()}
    })
    if(pl.bans && choices.some(c=>c.id)) button(actions,banning?'Cancel':'Ban · '+pl.bans,()=>{
      if(ready()) level(choices,!banning)
    })
  }
  function shop(free,chest,evolution) {
    if(game.st?.falls.length || (!free && game.st?.rewards.length)) return
    const pl=game.player,st=game.st
    if(!game.active || st.puzzle || G.BossEncounter.locked(st)) return
    if(free) {
      // The queue consumes one reward per offer, including a declined one.
      if(!st.bossChests || st.lastBossOffer===st.bossChests) return
      st.lastBossOffer=st.bossChests
    } else if(chest?.sealed || !G.Chests.canOpen(chest,pl,st)) return
    const tier=free?{name:'Boss Relic Chest',boost:st.highestEndlessWave?3:2,minTier:2,extraChoices:0}:chest.tier
    showChest({pl,st,free,tier,chest:free?{}:chest,evolution},true)
  }
  function chestPanel(title) {
    const panel=page('relics',title,null)
    // A queued chest can appear under the second click of a double-click.
    panel.addEventListener('click',e=>{
      if(!panel.isConnected || e.detail>1) e.stopPropagation()
    },true)
    return panel
  }
  function pickSacrifice(session) {
    const {pl,st,chest,free}=session
    const panel=chestPanel('Remove a relic')
    main.classList.add('sacrifice')
    element('p',panel,'Choose one relic to permanently remove all its stacks. Leaving afterward won’t return it.','sacrifice-warning')
    element('p',panel,'One free re-roll · '+(free?'Boss loot stays free':'Your next pick still costs '+G.Chests.costOf(chest,pl,st)+' Soul Orbs'))
    const list=element('div',panel,null,'sacrifice-list')
    const cancel=button(panel,'Cancel',()=>{if(panel.isConnected) showChest(session)},'cancel-sacrifice')
    cancel.focus({preventScroll:true})
    for(const [id,count] of Object.entries(pl.items)) {
      const it=G.Items.BY[id]
      const b=button(list,null,()=>{
        if(!panel.isConnected || game.st!==st || st.over || chest.rerolled || pl.items[id]!==count ||
           G.BossEncounter.locked(st) || (!free && !G.Chests.canOpen(chest,pl,st))) return
        const price=G.Chests.price(pl,st)
        if(!G.RunItems.sacrifice(pl,id)) return
        chest.rerolled=true
        if(!free) chest.quote=price
        delete chest.choices
        showChest(session)
      })
      b.dataset.relic=id
      b.style.setProperty('--ink',rarity[G.Items.RARITIES.indexOf(it.rarity)])
      relicIcon(b,it)
      const label=element('div',b)
      element('small',label,it.rarity+' · ×'+count)
      element('strong',label,it.name)
      const perStack=count>1 && !it.hook && !/stack/i.test(G.LevelUp.summary(it))
      element('span',b,(perStack?'Per stack · ':'')+G.LevelUp.summary(it))
      if(it.paired) element('b',b,'Paired · Lose synergy. '+(pl.signature?.evolved?'Evolution stays.':'Required to evolve.'))
    }
  }
  function showChest(session,opening=false) {
    const {pl,st,free,tier,chest,evolution}=session
    const panel=chestPanel(tier.name)
    if(free) {
      main.classList.add('boss-loot')
      const art=element('canvas',panel,null,'prize')
      art.width=64;art.height=36
      const ctx=art.getContext('2d')
      ctx.imageSmoothingEnabled=false
      ctx.translate(32,22)
      G.BossEffects.chest(ctx,1)
      panel.prepend(art)
      if(opening) G.Audio.bossChest()
    } else if(opening) G.Audio.chest()
    if(free && evolution) {
      main.classList.add('evolution')
      element('p',panel,st.slain+' defeated · Signature Evolution')
      const grid=element('div',panel,null,'grid')
      card(button(grid,null,()=>{
        if(panel.isConnected && evolution.apply()) resume()
      }),evolution)
      return
    }
    const slots=3+pl.S.choices+tier.extraChoices
    const choices=free?(chest.choices??=G.RunItems.roll(pl,slots,tier)):G.Chests.choices(chest,pl)
    const boons=G.ChestBoons.offer(pl,tier,free,slots,choices.length)
    if(free) element('p',panel,st.slain+' defeated · '+(!choices.length?'No relic fits · Choose one free boon':
      boons.length?'Choose one free relic or boon':'Choose one free relic'))
    else {
      panel.querySelector('h2').style.color=tier.color
      const fallback=tier.maxTier!=null && choices.some(id=>G.Items.RARITIES.indexOf(G.Items.BY[id].rarity)>tier.maxTier)
      const loot=!choices.length?'No relic fits · Choose a boon':fallback?'Starter relics exhausted · Reserve relics':tier.loot
      const details=element('p',panel,Math.floor(chest.dist).toLocaleString('en-US')+'m from origin · '+loot)
      element('span',details,(boons.length?'Any pick costs ':'Costs ')+G.Chests.costOf(chest,pl,st)+' Soul Orbs','chest-cost')
      if(tier.bonusHeal) {
        const perks='Restore '+Math.round(tier.bonusHeal*100)+'% max HP · +'+Math.round(tier.bonusXpPct*100)+'% level XP'
        const line=element('span',details,perks,'chest-perks')
        if(tier.bonusGold) element('span',line,pl.goldPayout(tier.bonusGold*G.Spawner.scale(chest.dist).reward,1).coins+' Soul Orb rebate','chest-rebate')
      }
    }
    buildStrip(panel,pl)
    const grid=element('div',panel,null,'grid')
    const claim=()=>panel.isConnected && !G.BossEncounter.locked(st) && (free || G.Chests.claim(chest,pl,st))
    for(const id of choices){
      const it=G.Items.BY[id]
      const b=button(grid,null,()=>{
        if(!G.RunItems.canAdd(pl,it) || !claim()) return
        G.RunItems.add(pl,id)
        G.Audio.relic()
        resume()
      })
      card(b,G.LevelUp.relic(pl,it),true)
    }
    for(const boon of boons) card(button(grid,null,()=>{
      if(!claim()) return
      resume()
      boon.apply()
      G.Audio.relic()
      updateHud()
    }),boon)
    if(!chest.rerolled && Object.keys(pl.items).length===4) {
      const swap=element('div',panel,null,'swap-action')
      button(swap,'Remove a relic & re-roll',()=>{
        if(panel.isConnected && !chest.rerolled && !G.BossEncounter.locked(st) &&
           Object.keys(pl.items).length===4) pickSacrifice(session)
      },'swap-relic')
    }
    button(panel,'Leave permanently',()=>{
      if(!panel.isConnected) return
      if(!free && !G.Chests.burn(chest)) return
      resume()
    })
  }
  function escape() {
    if(screen==='demo') return demoUI.skip()
    if(screen==='relics') return $('#cancel-sacrifice')?.click()
    if(dismissTips()) return
    if(game.active && G.Wilderness.cancel()) return
    if(game.active) pause()
    else if(screen==='paused' || screen==='arena-pause') resume()
    else $('#back')?.click()
  }
  credits.onclick=e=>{if(e.target===credits) credits.close()}
  return {auth,menu,pause,resume,escape,level,shop,end:records.end,animate,demoFrame:demoUI.frame,hud:updateHud,hudBottom,
    get choosingReward(){return screen==='levelup' || screen==='relics'},
    actionBounds:()=>$('.run-actions')?.getBoundingClientRect(),
    dockBounds:()=>$('.run-dock').getBoundingClientRect(),
    depthBounds:()=>G.DevPanel.reserve(depthBadge.box.getBoundingClientRect()),get screen(){return screen}}
})()
G.DevMode.checkLocation()
for(const event of ['popstate','pageshow','focus'])
  window.addEventListener(event,G.DevMode.checkLocation)
document.addEventListener('visibilitychange',G.DevMode.checkLocation)
window.navigation?.addEventListener('currententrychange',G.DevMode.checkLocation)
// Some browsers don't emit currententrychange for pushState/replaceState.
// Also repair detached controls in a long-running, continuously focused tab.
setInterval(()=>{
  if(G.DevMode.enabled || location.search.includes('dev')) G.DevMode.checkLocation()
},1000)
const restoring=G.Auth.restore()
if(G.DevMode.enabled) G.UI.menu()
else if(G.Auth.isSignedIn()) {
  G.UI.menu()
  restoring.then(({authenticated,online})=>{
    if(!authenticated && !G.Auth.isSignedIn()) G.UI.auth()
    else if(online && G.UI.screen==='menu') G.UI.menu()
  })
} else G.UI.auth()
let lastTime=performance.now()
function frame(now) {
  const dt=G.U.clamp((now-lastTime)/1000,0,.065)
  lastTime=now
  const axis=G.Input.axis(G.Input.pad())
  if(G.UI.screen==='demo') G.UI.demoFrame(dt,axis)
  else if(G.Game.active) {
    for(let left=dt;left>0;left-=1/60) G.Game.frameStep(Math.min(1/60,left),axis)
    G.Game.draw()
  } else if(G.UI.choosingReward) G.Audio.update(G.Game.st.plane,G.Game.st,dt)
  G.UI.animate(dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if ('serviceWorker' in navigator && location.protocol!=='file:') {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{
    document.body.dataset.cache='unavailable'
  })
}
