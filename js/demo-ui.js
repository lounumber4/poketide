G.DemoUI=({element,button,icon,main})=>{
  let demo,card,art,caption,title,description,reading,action,next,steps,number,status,observer
  function mount(session) {
    demo=session
    main.replaceChildren()
    main.className='demo'
    const bar=element('div',main,null,'demo-bar')
    const track=element('div',bar,null,'demo-track')
    const name=element('strong',track,'Plane & Kit Demo')
    icon(name,'best')
    number=element('b',track)
    status=element('span',track,null,'demo-status')
    const skipButton=button(bar,'Skip Demo',skip,'demo-skip')
    skipButton.setAttribute('aria-keyshortcuts','Escape')
    element('kbd',skipButton,'Esc')

    const selector=element('div',bar,null,'demo-steps')
    selector.setAttribute('role','group')
    selector.setAttribute('aria-label','Demo steps')
    steps=demo.beats.map((beat,i)=>{
      const b=button(selector,beat.step||beat.label,()=>advance(i))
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
    for(const b of [skipButton,...steps,action,next]) b.addEventListener('touchend',e=>{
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
    const {beat,index,beats,hero,plane}=demo
    const kit=index<beats.findIndex(b=>b.id==='terrain')
    const last=index===beats.length-1
    main.dataset.beat=beat.id
    number.textContent=(index+1)+' / '+beats.length
    steps.forEach((b,i)=>b.setAttribute('aria-current',i===index?'step':'false'))
    status.textContent=beat.action?'Repeat anytime':last?'Looping until Start Run':'Looping until Next'
    card.style.setProperty('--accent',G.U.TYPE_COLOR[(kit?hero.colors[0]:plane.color).toLowerCase()])
    art.src=kit?G.Sprites.portraitSrc(hero.dex):'assets/regions/'+plane.id+'.png'
    caption.textContent=(kit?'I · '+hero.name:'II · '+plane.name)+'  /  '+beat.label
    title.textContent=beat.title
    description.textContent=beat.text
    action.hidden=!beat.action
    if(beat.action) {
      action.textContent=beat.action
      element('kbd',action,beat.key)
      action.setAttribute('aria-keyshortcuts',beat.key)
    }
    next.textContent=last?'Start Run':kit && beat.id!=='ult'?'Next Ability':'Next'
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
