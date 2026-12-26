G.DemoUI=({element,button,icon,main})=>{
  let demo,card,art,caption,title,description,reading,action,next,tabs,selector,steps,status,observer
  function mount(session) {
    demo=session
    main.replaceChildren()
    main.className='demo'
    const bar=element('div',main,null,'demo-bar')
    const sections=element('div',bar,null,'demo-sections')
    sections.setAttribute('role','group')
    sections.setAttribute('aria-label','Plane & Kit Demo')
    tabs=demo.sections.map((section,i)=>{
      const tab=button(sections,null,()=>advance(section.current??section.start))
      tab.dataset.section=section.id
      tab.setAttribute('aria-controls','demo-steps')
      element('b',tab,i+1)
      tab.append(section.label)
      return tab
    })
    status=element('span',bar,null,'demo-status')
    const skipButton=button(bar,'Skip Demo',skip,'demo-skip')
    skipButton.setAttribute('aria-keyshortcuts','Escape')
    element('kbd',skipButton,'Esc')

    selector=element('div',bar,null,'demo-steps')
    selector.id='demo-steps'
    selector.setAttribute('role','group')
    const icons={attack:demo.hero.signature.kind,upgrade:'up',evolve:'summon',move:'dash',
      ult:'nova',terrain:'trail',outer:'skull',wild:'relic'}
    steps=demo.beats.map((beat,i)=>{
      const b=button(selector,beat.step||beat.label,()=>advance(i))
      icon(b,icons[beat.id])
      b.dataset.step=beat.id
      b.title=beat.title
      return b
    })
    card=element('div',main,null,'demo-card')
    art=element('img',card)
    art.alt=''
    const text=element('div',card,null,'demo-copy')
    text.setAttribute('aria-live','polite')
    text.setAttribute('aria-atomic','true')
    caption=element('small',text)
    title=element('strong',text)
    description=element('div',text)
    reading=element('div',card,null,'demo-reading')
    const controls=element('div',card,null,'demo-controls')
    action=button(controls,null,()=>fire(),'demo-fire')
    next=button(controls,null,()=>advance(),'demo-next')
    next.setAttribute('aria-keyshortcuts','N')
    // A fast steering swipe can suppress the browser's next synthetic
    // click. Accept a release on the same button and prevent a second click.
    for(const b of [skipButton,...tabs,...steps,action,next]) b.addEventListener('touchend',e=>{
      if(!e.cancelable || e.changedTouches.length!==1) return
      const {clientX,clientY}=e.changedTouches[0]
      e.preventDefault()
      if(b.contains(document.elementFromPoint(clientX,clientY))) b.click()
    },{passive:false})
    show()
    function measure() {
      session.stage={top:bar.getBoundingClientRect().bottom,bottom:card.getBoundingClientRect().top}
    }
    measure()
    observer=new ResizeObserver(measure)
    for(const panel of [main,bar,card]) observer.observe(panel)
    G.Game.draw()
  }
  function show() {
    const {beat,index,beats,hero,plane,section,confirmed}=demo
    const kit=section.id==='abilities'
    const last=index===beats.length-1
    main.dataset.beat=beat.id
    if(selector.dataset.section!==section.id) {
      selector.dataset.section=section.id
      selector.setAttribute('aria-label',section.label)
      selector.replaceChildren(...steps.slice(section.start,section.end))
      tabs.forEach(tab=>tab.setAttribute('aria-pressed',tab.dataset.section===section.id))
    }
    steps.forEach((b,i)=>{
      b.setAttribute('aria-current',i===index?'step':'false')
      b.classList.toggle('confirmed',confirmed.has(i))
      b.setAttribute('aria-label',b.textContent+(confirmed.has(i)?', confirmed':''))
    })
    status.textContent=beat.action?'Repeat anytime':last?'Looping until Start':'Looping until Next'
    card.style.setProperty('--accent',G.U.TYPE_COLOR[(kit?hero.colors[0]:plane.color).toLowerCase()])
    art.src=kit?G.Sprites.portraitSrc(hero.dex):'assets/regions/'+plane.id+'.png'
    caption.textContent=(kit?hero.name:plane.name)+'  /  '+beat.label
    title.textContent=beat.title
    description.textContent=beat.text
    action.hidden=!beat.action
    if(beat.action) {
      action.textContent=beat.action
      element('kbd',action,beat.key)
      action.setAttribute('aria-keyshortcuts',beat.key)
    }
    if(last) next.textContent='Start Run'
    else if(index===section.end-1) next.textContent=demo.sections[1].label
    else next.textContent=kit?'Next Ability':'Next Mechanic'
    update()
  }
  function update() {
    const value=demo.reading()
    if(value!==reading.textContent) reading.textContent=value
    if(action.disabled===demo.waiting) action.disabled=!demo.waiting
    next.classList.toggle('ready',!demo.beat.action || demo.fired)
  }
  function advance(index) {
    if(!demo) return
    if(index===undefined) demo.next()
    else demo.select(index)
    if(demo.done) return unmount()
    show()
    G.Game.draw()
  }
  function unmount() {
    observer.disconnect()
    delete main.dataset.beat
    demo=null
    G.Game.draw()
  }
  function skip() {
    if(!demo) return
    demo.finish()
    unmount()
  }
  function fire(axis) {
    if(!demo?.waiting) return
    demo.fire(axis)
    update()
  }
  function keydown(e) {
    if(e.ctrlKey || e.altKey || e.metaKey) return
    if(e.repeat && (e.key==='Enter' || e.code==='Space')) return e.preventDefault()
    if(e.code==='KeyN' || (e.key==='Enter' && !e.target.matches?.('button'))) {
      e.preventDefault()
      if(!e.repeat) next.click()
    } else if(demo.beat.action && e.code===(demo.beat.key==='Space'?'Space':'Key'+demo.beat.key)) {
      // Keep Space reserved while Dash recharges, even with Next focused.
      e.preventDefault()
      if(!e.repeat) fire()
    }
  }
  function frame(dt,axis) {
    if(document.hidden || G.DevMode.paused) return
    if(demo.waiting && demo.beat.key==='D' && axis.some(Boolean)) fire(axis)
    for(let left=dt;left>0;left-=1/60) demo.tick(Math.min(1/60,left))
    update()
    G.Game.draw()
  }
  return {mount,skip,keydown,frame}
}
