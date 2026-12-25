G.Input = (() => {
  const keys=new Set()
  let drag, stick=[0,0], buttons=[]
  const field=document.querySelector('#field')
  function reset() { keys.clear(); drag=null; stick=[0,0] }
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !e.repeat && !document.querySelector('dialog[open]')) G.UI.escape()
    keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{ reset(); if(G.Game?.active) G.UI.pause() })
  field.onpointerdown=e=>{
    // A fullscreen canvas also hosts the Dev Mode popover. Capturing a
    // control's pointer here would redirect its release to the field.
    if(e.target!==field) return
    field.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY]
  }
  field.onpointermove=e=>{if(drag) stick=[e.clientX-drag[0], e.clientY-drag[1]]}
  field.onlostpointercapture=reset
  function pad() {
    const p=navigator.getGamepads?.()[0]
    if(!p) return
    const down=p.buttons.map(b=>b.pressed)
    const pressed=i=>down[i]&&!buttons[i]
    const modal=document.querySelector('dialog[open]')
    const list=[...(modal||document.querySelector('main')).querySelectorAll('button:enabled')]
    if(pressed(9)||pressed(1)) {if(modal) modal.close(); else G.UI.escape()}
    else if(G.Game.active && pressed(2)) document.querySelector('#shop')?.click()
    else if(pressed(0)) (list.find(e=>e===document.activeElement)||list.find(e=>e.id==='play')||list[0])?.click()
    else if(list.length && [12,13,14,15].some(pressed)) {
      const step=pressed(12)||pressed(14)?-1:1
      list[(list.indexOf(document.activeElement)+step+list.length)%list.length].focus()
    }
    buttons=down
    return p.axes
  }
  function axis(axes) {
    if(Math.hypot(...stick)>8) return G.U.norm(...stick)
    if(axes && Math.hypot(axes[0],axes[1])>.2) return G.U.norm(axes[0],axes[1])
    const held=(a,b)=>Number(keys.has('Key'+a)||keys.has('Arrow'+b))
    return G.U.norm(held('D','Right')-held('A','Left'),held('S','Down')-held('W','Up'))
  }
  return {reset,axis,pad}
})()
