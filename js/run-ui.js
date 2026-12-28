// Mounted inside the pointer-transparent HUD. Only the buttons intercept
// touches, leaving the battlefield available for drag movement.
G.RunUI = ({element,button,hud}) => {
  const {colors,use,cancel,answer}=G.Wilderness
  let stock,slots,notice,cipher,current,lastNotice,feedback,points
  let actions,chip
  function mount(row) {
    const st=G.Game.st
    actions=row
    chip=null
    stock=element('div',hud,null,'ward-stock')
    slots=colors.map(({name,id,palette,glyph},i)=>{
      const b=button(stock,null,()=>use(id),'ward-'+id)
      b.title='Protection from '+name+' · 10 seconds'
      b.setAttribute('aria-label',b.title)
      b.setAttribute('aria-keyshortcuts',i+1)
      b.style.setProperty('--ward',palette.primary)
      element('b',b,glyph)
      element('kbd',b,i+1)
      return b
    })
    notice=element('aside',hud,null,'run-notice')
    notice.setAttribute('role','status')
    cipher=element('aside',hud,null,'cipher')
    cipher.setAttribute('aria-label','Puzzle chest')
    current=lastNotice=null
    points=element('span',hud,null,'run-points')
    update(st)
  }
  function bossItem(p,row=actions) {
    const special=G.BossItems.special(),burst=!special && p.burst,item=special||burst?.item||p.heldBossItem
    if(!item) {
      chip?.remove()
      chip=null
      return
    }
    if(chip?.item!==item || chip.player!==p || !chip.isConnected) {
      chip?.remove()
      const b=chip=button(row,null,()=>{
        if(b.isConnected && p===G.Game.player && G.BossItems.activate()) bossItem(p)
      },'boss-item')
      b.item=item
      b.player=p
      b.setAttribute('aria-keyshortcuts','E')
      b.style.setProperty('--gem',item.color)
      const image=element('canvas',b)
      image.width=image.height=48
      G.BossItemArt.icon(image.getContext('2d'),item)
      element('strong',b,item.name)
      element('span',b,special?item.label:item.label+' · '+item.seconds+'s')
      element('kbd',b,'E')
      b.title='Rare · '+item.name+' · Press E or tap to unleash'
    }
    const disabled=!!burst || !!G.Game.st.puzzle || (!!special && ['ashes','relocate'].includes(G.Game.st.encounter.stage.name))
    if(chip.disabled!==disabled) chip.disabled=disabled
    chip.classList.toggle('active',!!burst)
    const timer=burst?(Math.ceil(burst.left*10)/10).toFixed(1)+'s':'E'
    if(chip.lastChild.textContent!==timer) chip.lastChild.textContent=timer
    if(burst) chip.style.setProperty('--left',100*burst.left/item.seconds+'%')
  }
  function coach(st) {
    // Leave the defeat banner clear and keep new achievements queued.
    if(st.falls.length || st.encounter) {
      notice.hidden=true
      lastNotice=null
      return
    }
    const cross=st.time<st.crossingUntil
    const tips=st.time<st.tipsUntil
    const p=G.Game.player
    if(p.bossItemNotice && !p.burst && !cross && !tips && !st.puzzle) {
      p.bossItemNotice=false
      st.toast=st.heldNotice='Held · '+p.heldBossItem.name+' · Press E or tap to unleash!'
      st.toastUntil=st.time+3.2
    }
    if(!cross && !tips && !st.puzzle && !hud.querySelector('.plane-unlock') &&
       !(st.time<st.toastUntil) && st.alerts.length) {
      st.toast=st.alerts.shift()
      st.toastUntil=st.time+3.2
    }
    const text=st.puzzle?'':cross?'cross':tips?'tips':st.time<st.toastUntil?st.toast:''
    if(text===lastNotice) return
    lastNotice=text
    notice.hidden=!text
    notice.replaceChildren()
    notice.dataset.kind=(cross||tips)?text:'toast'
    if(!text) return
    const line=(label,hint)=>{
      const p=element('div',notice)
      element('b',p,label+' ')
      p.append(hint)
    }
    if(cross) {
      element('strong',notice,'Deep Wilderness ('+G.Realm.label+')')
      line('Tougher foes.','Puzzle Chests unlocked.')
      element('div',notice,'Solo endless build — shared PvP realms coming in a future update.')
    } else if(tips) {
      line('Move outward.','Higher Depth Lv. means deadlier foes and richer rewards.')
      line('Follow chest arrows.','Spend Soul Orbs at Exploration Chests. '+G.Realm.label+' Puzzle Chests hold you still.')
      line('Watch your bottom bar.','Damage charges Ult. Bosses keep coming until you fall.')
    } else {
      element('b',notice,text)
      return
    }
    const footer=tips?element('footer',notice,'Paused · Move or confirm to start'):notice
    const action=button(footer,cross?'Dismiss':'Got it',()=>{
      st.crossingUntil=st.tipsUntil=0
      coach(st)
    },cross?'dismiss-crossing':'got-it')
    if(tips) action.setAttribute('aria-keyshortcuts','Space Enter Escape')
  }
  function puzzle(st) {
    const q=st.puzzle
    if(q!==current) {
      current=q
      cipher.replaceChildren()
      cipher.hidden=!q
      if(!q) return
      const head=element('header',cipher)
      element('small',head,'◈  '+q.title)
      button(head,'Cancel',()=>{cancel();puzzle(st)},'cancel-puzzle')
      element('strong',cipher,q.prompt)
      const tiles=element('div',cipher,null,'cipher-tiles')
      tiles.dataset.kind=q.ch.kind
      for(const [i,tile] of q.tiles.entries()) {
        const b=button(tiles,tile,()=>{
          if(q!==st.puzzle) return
          answer(tile)
          puzzle(st)
        })
        if(q.ch.kind===2) b.style.color=colors[i].palette.primary
      }
      feedback=element('div',cipher,null,'cipher-feedback')
      feedback.setAttribute('aria-live','polite')
    }
    if(q) {
      const progress=q.wrong?'Try again':q.step+' / '+q.code.length
      const hint=progress+'  ·  '+G.Chests.price()+' Orbs  ·  Live combat  ·  Move to flee'
      if(feedback.textContent!==hint) feedback.textContent=hint
    }
  }
  function update(st) {
    bossItem(G.Game.player)
    points.hidden=st.falls.length>0
    const label='Score '+st.runScore.toLocaleString('en-US')+
      (st.highestEndlessWave?' · Endless '+st.highestEndlessWave:'')
    if(points.textContent!==label) points.textContent=label
    let visible=false
    for(const [i,b] of slots.entries()) {
      const id=colors[i].id,ready=!!st.wardStock[id]
      const left=Math.ceil(st.wards[id]-st.time)
      const active=left>0
      visible||=ready || active
      if(b.disabled!==(!ready || active)) b.disabled=!ready || active
      b.classList.toggle('lit',active)
      const value=active?left+'s':String(i+1)
      if(b.lastChild.textContent!==value) b.lastChild.textContent=value
    }
    if(!visible && stock.isConnected) stock.remove()
    else if(visible && !stock.isConnected) hud.append(stock)
    coach(st)
    puzzle(st)
  }
  return {mount,update,bossItem}
}
