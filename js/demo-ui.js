G.DemoUI=({element,button,icon,main})=>{
  let demo,card,art,caption,title,description,reading,action,next,progress,number,meter
  function mount(session) {
    demo=session
    main.replaceChildren()
    main.className='demo'
    const bar=element('div',main,null,'demo-bar')
    const track=element('div',bar,null,'demo-track')
    const name=element('strong',track,'Plane & Kit Demo')
    icon(name,'best')
    number=element('b',track)
    progress=element('div',track)
    demo.beats.forEach(()=>element('i',progress))
    const skipButton=button(bar,'Skip Demo',skip,'demo-skip')
    skipButton.setAttribute('aria-keyshortcuts','Escape')
    element('kbd',skipButton,'Esc')

    card=element('div',main,null,'demo-card')
    art=element('img',card)
    art.alt=''
    const text=element('div',card,null,'demo-copy')
    text.setAttribute('aria-live','polite')
    text.setAttribute('aria-atomic','true')
    caption=element('small',text)
    title=element('strong',text)
    description=element('div',text)
    meter=element('progress',card)
    meter.max=100
    meter.setAttribute('aria-label','Ultimate charge')
    reading=element('div',card,null,'demo-reading')
    const controls=element('div',card,null,'demo-controls')
    action=button(controls,null,()=>fire(),'demo-fire')
    next=button(controls,null,()=>advance(),'demo-next')
    // A fast steering swipe can suppress the browser's next synthetic
    // click. Accept a release on the same button and prevent a second click.
    for(const b of [skipButton,action,next]) b.addEventListener('touchend',e=>{
      if(!e.cancelable || e.changedTouches.length!==1) return
      const {clientX,clientY}=e.changedTouches[0]
      e.preventDefault()
      if(b.contains(document.elementFromPoint(clientX,clientY))) b.click()
    },{passive:false})
    show()
    G.Game.draw()
  }
  function show() {
    const {beat,index,beats,hero,plane}=demo
    const kit=index<beats.findIndex(b=>b.id==='terrain')
    main.dataset.beat=beat.id
    number.textContent=(index+1)+' / '+beats.length
    for(const [i,part] of [...progress.children].entries()) part.classList.toggle('lit',i<=index)
    card.style.setProperty('--accent',G.U.TYPE_COLOR[(kit?hero.colors[0]:plane.color).toLowerCase()])
    art.src=kit?G.Sprites.portraitSrc(hero.dex):'assets/regions/'+plane.id+'.png'
    caption.textContent=(kit?'I · '+hero.name:'II · '+plane.name)+'  /  '+beat.label
    title.textContent=beat.title
    description.textContent=beat.text
    action.hidden=!demo.waiting
    if(demo.waiting) {
      action.disabled=false
      action.textContent=beat.action
      element('kbd',action,beat.key)
      action.setAttribute('aria-keyshortcuts',beat.key)
    }
    next.textContent=beat.id==='wild'?'Start Run':'Next ›'
    meter.hidden=beat.id!=='ult'
    update()
  }
  function update() {
    const value=demo.reading()
    if(value!==reading.textContent) reading.textContent=value
    if(!meter.hidden) meter.value=Math.floor(G.Game.player.ultimate.charge*100)
  }
  function render(previous) {
    if(demo.done) {
      delete main.dataset.beat
      demo=null
    } else if(previous!==demo.index) show()
    else update()
    G.Game.draw()
  }
  function advance() {
    if(!demo) return
    demo.next()
    render()
  }
  function skip() {
    if(!demo) return
    demo.finish()
    render()
  }
  function fire(axis) {
    if(!demo?.waiting) return
    demo.fire(axis)
    action.disabled=true
    action.textContent='✓ '+demo.beat.action
  }
  function keydown(e) {
    if(e.ctrlKey || e.altKey || e.metaKey || !demo.waiting) return
    if(e.code!==(demo.beat.key==='Space'?'Space':'Key'+demo.beat.key)) return
    e.preventDefault()
    if(!e.repeat) fire()
  }
  function frame(dt,axis) {
    if(document.hidden || G.DevMode.paused) return
    if(demo.waiting && demo.beat.key==='D' && axis.some(Boolean)) fire(axis)
    const index=demo.index
    for(let left=dt;left>0 && index===demo.index && !demo.done;left-=1/60)
      demo.tick(Math.min(1/60,left))
    render(index)
  }
  return {mount,skip,keydown,frame}
}
