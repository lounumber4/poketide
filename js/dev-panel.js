G.DevPanel = (() => {
  const dev=G.DevMode
  const fields=[
    ['enemyXp','Enemy XP','Regular and elite shards, applied at pickup.'],
    ['enemyHp','Enemy HP','Keeps current health percentages when changed.'],
    ['enemyDamage','Enemy damage','Contact, shots, beams, blasts and hostile zones.'],
    ['enemySpeed','Enemy movement speed','Regular, elite and boss steering. Attack timing stays fixed.'],
    ['bossRate','Boss frequency'],
    ['bossXp','Boss XP','Boss drops and burst shards only, applied at pickup.'],
    ['bossDamage','Boss damage','Contact, strikes, shots, poison and landing impact.'],
    ['playerSpeed','Player speed','Scales steering, keeping knockback and pulls intact.'],
    ['depthStats','Stats per depth','New spawns · HP, enemy damage and boss damage.'],
    ['depthXp','XP per depth','New spawns · Regular and elite XP growth.'],
    ['spawnGrowth','Spawn growth','Spawn rate bonus above the center rate.'],
    ['gapDamage','Level gap','Extra damage per missing level squared. Set to 0 to disable.'],
    ['contactDamage','Contact hit','Body collisions only. Capped at 45% of max HP per hit.'],
    ['contactGrace','Contact guard','Scales the 0.55s protection after contact, before Ward.']
  ]
  let layer,dock,badge,pill,backdrop,panel,status,pause,copy,manual,timer,feedback,exitButton,confirmTimer
  const rows={}
  function add(tag,parent,text,cls) {
    const el=document.createElement(tag)
    if(cls) el.className=cls
    if(text) el.textContent=text
    parent.append(el)
    return el
  }
  function button(parent,text,id,action) {
    const b=add('button',parent,text)
    b.id=id
    b.onclick=action
    return b
  }
  const fmt=n=>String(Number(n.toFixed(4)))
  function live() {
    if(panel && !panel.hidden && G.UI?.screen==='run') {
      const top=Math.ceil(G.UI.hudBottom())+10
      panel.style.setProperty('--hud-clearance',top+'px')
    }
    const st=G.Game.st,pl=G.Game.player,running=st && !st.over
    const select=rows.bossRate.select
    select.hidden=!running || !st.devSandbox || G.UI?.screen!=='run'
    select.disabled=!!(st?.landing || st?.echo || st?.falls?.length || (running && G.BossEncounter.locked(st)))
    const slot=running?st.boss:0
    const due=running?G.BossEncounter.dueAt(st,slot):G.Enemies.BOSS_SLOTS[0].at/dev.values.bossRate
    const interval=(slot>=G.Enemies.BOSS_SLOTS.length?G.BossEncounter.cadence:G.Enemies.BOSS_SLOTS[0].at)/dev.values.bossRate
    const remaining=running && st.landing?'Landing in '+Math.ceil(st.landing.at-st.time)+'s':
      'Next warning in '+Math.ceil(due-(running?st.time:0))+'s'
    rows.bossRate.note.textContent='Every '+fmt(interval)+'s · '+remaining+' · '+(st?.landing?.duration??G.BossCombat.countdown)+'s warning'
    const rates=G.Chests.growthPerLevel(running?Math.hypot(pl.x,pl.y):0)
    const outer=G.Chests.growthPerLevel(Infinity)
    for(const key of ['depthStats','depthXp']) {
      const keys=key==='depthStats'?['hpMult','dmgMult','bossDmgMult']:['xpMult']
      const gains=(slopes,k)=>keys.map(id=>'+'+fmt(slopes[id]*k)).join(' / ')
      const k=dev.values[key]
      rows[key].detail.textContent='Here '+gains(rates,k)+(k===1?' · Outer '+gains(outer,1):' · Default '+gains(rates,1))
    }
  }
  function render(editing) {
    let modified=false
    for(const [key] of fields) {
      const {row,num,slider}=rows[key],value=dev.values[key]
      const changed=value!==dev.defaults[key]
      modified ||= changed
      row.classList.toggle('modified',changed)
      if(num!==editing) num.value=value
      slider.value=value
      slider.style.setProperty('--fill',100*(slider.value-slider.min)/(slider.max-slider.min)+'%')
    }
    status.textContent=!dev.saved?'Unsaved':modified?'Modified':'Defaults'
    status.classList.toggle('modified',modified)
    pill.classList.toggle('modified',modified)
    live()
  }
  function refresh() {
    if(!dev.enabled) return
    mount()
    badge.hidden=!G.Game.st?.devSandbox || G.Game.st.over
    if(!panel || panel.hidden) return
    dev.pause(pause.checked && !badge.hidden)
    live()
  }
  function toggle() {
    panel.hidden=!panel.hidden
    backdrop.hidden=panel.hidden
    pill.setAttribute('aria-expanded',String(!panel.hidden))
    clearInterval(timer)
    if(panel.hidden) {
      cancelExit()
      dev.pause(false)
      manual.hidden=true
      pill.focus({preventScroll:true})
    } else {
      render()
      refresh()
      document.getElementById('dev-close').focus({preventScroll:true})
      timer=setInterval(live,250)
    }
  }
  function keydown(e) {
    if(!dev.enabled) return
    const backtick=e.code==='Backquote'||e.key==='`'
    if(!backtick && (panel.hidden || e.key!=='Escape')) return
    if(panel.hidden && e.target.matches?.('input,textarea,[contenteditable]')) return
    // Capture before the game's Escape handler, including from a focused field.
    e.preventDefault()
    e.stopImmediatePropagation()
    if(!e.repeat) toggle()
  }
  async function copySettings() {
    const json=JSON.stringify(dev.values,null,2)
    let ok=false
    try {
      await navigator.clipboard.writeText(json)
      ok=true
    } catch {
      manual.value=json
      manual.hidden=false
      manual.focus()
      manual.select()
      try {ok=document.execCommand('copy')} catch {}
    }
    manual.hidden=ok
    copy.textContent=ok?'Copied!':'Select & copy'
    clearTimeout(feedback)
    feedback=setTimeout(()=>copy.textContent='Copy Settings JSON',2200)
  }
  function field(list,[key,label,help]) {
    const row=add('div',list,null,'dev-row')
    const name=add('label',row,label)
    const slider=add('input',row),box=add('div',row,null,'dev-value'),num=add('input',box)
    const {min,max,step,ceiling}=dev.limits(key)
    Object.assign(slider,{type:'range',min,max,step,id:'dev-'+key+'-slider'})
    Object.assign(num,{type:'number',min,max:ceiling,step:'any',inputMode:'decimal',id:'dev-'+key})
    name.htmlFor=num.id
    slider.setAttribute('aria-label',label+' multiplier')
    add('span',box,'×')
    add('span',row,'Default '+dev.defaults[key]+'×','dev-default')
    const note=add('div',row,help,'dev-note')
    const detail=key.startsWith('depth')?add('div',row,null,'dev-growth'):null
    rows[key]={row,slider,num,note,detail}
    slider.oninput=()=>{dev.set({[key]:slider.valueAsNumber});render()}
    num.oninput=()=>{
      if(!num.validity.valid || !num.value) return
      dev.set({[key]:num.valueAsNumber})
      render(num)
    }
    num.onblur=()=>{num.value=dev.values[key]}
    num.onkeydown=e=>{if(e.key==='Enter') num.blur()}
  }
  function cancelExit() {
    clearTimeout(confirmTimer)
    confirmTimer=null
    exitButton.textContent='Exit Dev Mode'
    exitButton.classList.remove('confirm')
  }
  function exit() {
    if(!confirmTimer) {
      exitButton.textContent='Confirm Exit?'
      exitButton.classList.add('confirm')
      confirmTimer=setTimeout(cancelExit,3500)
      return
    }
    cancelExit()
    clearTimeout(feedback)
    clearInterval(timer)
    panel.hidden=backdrop.hidden=true
    pill.setAttribute('aria-expanded','false')
    layer.remove()
    dev.exit()
  }
  function build() {
    layer=add('div',document.body)
    layer.id='dev-layer'
    backdrop=add('div',layer)
    backdrop.id='dev-backdrop'
    backdrop.hidden=true
    backdrop.onclick=toggle
    dock=add('div',layer)
    dock.id='dev-dock'
    badge=add('div',dock,'DEV SANDBOX · Not saved')
    badge.id='dev-sandbox'
    pill=button(dock,'DEV','dev-toggle',toggle)
    pill.title='Toggle Dev Mode (`)'
    pill.setAttribute('aria-controls','dev-panel')
    pill.setAttribute('aria-expanded','false')
    panel=add('aside',layer)
    panel.id='dev-panel'
    panel.hidden=true
    panel.setAttribute('aria-label','Dev Mode tuning')
    panel.addEventListener('keydown',e=>{
      if(e.target.matches('input,textarea') || /^[1-9]$/.test(e.key)) e.stopPropagation()
    })
    const header=add('header',panel)
    add('strong',header,'✦ Dev Mode')
    status=add('span',header,null,'dev-status')
    const label=add('label',header)
    pause=add('input',label)
    pause.id='dev-pause'
    pause.type='checkbox'
    pause.checked=true
    pause.onchange=refresh
    label.append('Pause while open')
    button(header,'Hide','dev-close',toggle).title='Hide panel and keep the DEV button'
    const list=add('div',panel,null,'dev-list')
    for(const item of fields) field(list,item)
    manual=add('textarea',panel)
    manual.readOnly=true
    manual.hidden=true
    manual.setAttribute('aria-label','Select and copy settings JSON')
    const footer=add('footer',panel)
    button(footer,'Reset Defaults','dev-reset',()=>{dev.set(dev.defaults);render()})
    copy=button(footer,'Copy Settings JSON','dev-copy',copySettings)
    copy.setAttribute('aria-live','polite')
    const leave=add('div',panel,null,'dev-leave')
    add('span',leave,'Exiting removes the DEV button.')
    const menu=rows.bossRate.select=add('select',leave)
    menu.id='dev-challenge'
    menu.setAttribute('aria-label','Test a boss')
    add('option',menu,'Test a boss…').value=''
    for(const b of Object.values(G.Bosses)) add('option',menu,b.dex+' · '+G.getCreature(b.dex).name).value=b.dex
    menu.onchange=()=>{
      const {st,player}=G.Game,dex=Number(menu.value)
      menu.value=''
      if(!dev.enabled || !st?.devSandbox || st.over || G.UI.screen!=='run' || !G.Bosses[dex] ||
        st.falls.length || G.BossEncounter.locked(st)) return
      st.landing=G.BossCombat.warn(G.getCreature(dex),Math.min(st.boss,4),player,st.time)
      if(!st.landing.encounter) G.World.openArena(st.landing)
      toggle()
    }
    exitButton=button(leave,'Exit Dev Mode','dev-exit',exit)
    exitButton.setAttribute('aria-live','polite')
    window.addEventListener('keydown',keydown,true)
    document.addEventListener('fullscreenchange',mount)
    // A native modal makes every sibling inert regardless of z-index.
    const dialogs=new MutationObserver(mount)
    for(const dialog of document.querySelectorAll('dialog'))
      dialogs.observe(dialog,{attributes:true,attributeFilter:['open']})
    badge.hidden=!G.Game.st?.devSandbox || G.Game.st.over
    render()
  }
  function mount() {
    if(!dev.enabled) return
    if(!layer) build()
    if(!layer.isConnected) render()
    const fullscreen=document.fullscreenElement
    const host=document.querySelector('dialog[open]') ||
      (fullscreen && fullscreen!==document.documentElement ? fullscreen : document.body)
    if(layer.parentNode!==host) host.append(layer)
    // Fullscreen makes siblings inert, and a canvas normally hides its
    // DOM children. A manual popover inside it stays visible and clickable.
    if(host.tagName==='CANVAS' && layer.showPopover) {
      if(layer.popover!=='manual') layer.popover='manual'
      if(!layer.matches(':popover-open')) layer.showPopover()
    } else if(layer.hasAttribute('popover')) layer.removeAttribute('popover')
    for(const child of [backdrop,dock,panel]) if(child.parentNode!==layer) layer.append(child)
    if(badge.parentNode!==dock) dock.prepend(badge)
    if(pill.parentNode!==dock) dock.append(pill)
    if(layer.hidden || dock.hidden || pill.hidden) layer.hidden=dock.hidden=pill.hidden=false
  }
  // Share the Depth badge exclusion rectangle with the chest compass.
  function reserve(rect) {
    if(!dev.enabled || !dock?.isConnected || badge.hidden) return rect
    const box=dock.getBoundingClientRect()
    return {width:rect.width,height:rect.height,top:box.top,left:Math.min(box.left,rect.left)}
  }
  return {mount,refresh,reserve}
})()
