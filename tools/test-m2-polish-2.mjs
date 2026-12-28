import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {browser} from './browser.mjs'

const output=resolve(process.argv[2]||process.env.MANATIDE_ARTIFACTS||'../MTG Auto Battler-logs/m2-polish-2')
mkdirSync(output,{recursive:true})
process.env.MANATIDE_ARTIFACTS=output
assert.match(readFileSync('tools/browser.mjs','utf8'),/spawn\(exe,\['--headless=new','--mute-audio'/)

function fixture() {
  const {Game:game,Audio,Settings,Moves,FX,Combat,EnemyMgr,Environment:env,Hazards:h,UI}=G
  const $=s=>document.querySelector(s)
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const close=(a,b)=>check(Math.abs(a-b)<1e-5,a+' != '+b)
  let p,m,st
  function start(i=0,plane='plains') {
    game.start(G.STARTERS[i].dex,G.Regions.BY[plane])
    p=game.player
    m=p.signature
    st=game.st
    st.spawn=st.nextFormation=999
    p.S.dodge=0
  }
  function enemy(x,y,dex=12) {
    const e=new G.Enemy(G.getCreature(dex),x,y,{hp:490,dmg:12,xp:1,spd:1})
    Object.assign(e,{role:'chase',speed:0,cool:99})
    EnemyMgr.list.push(e)
    return e
  }
  // A staged encounter clears the hazards this legacy warning fixture measures.
  function landing() {
    G.Encounters.disabled.add(10)
    try {return G.BossCombat.warn(G.getCreature(10),0,p,st.time)}
    finally {G.Encounters.disabled.delete(10)}
  }
  function hazards() {
    const c=document.createElement('canvas').getContext('2d')
    let arcs=[],blits=0
    c.arc=(x,y,r)=>arcs.push(r)
    c.drawImage=()=>blits++
    const names=[]
    for(const plane of G.Regions.ALL) {
      start(0,plane.id)
      const hp=p.hp,key=plane.color.toLowerCase()
      h.zone(p,-10,0,60,10,key,1)
      names.push(h.zones[0].theme.name)
      for(const time of [.01,.5,.99]) {
        arcs=[];blits=0
        h.zones[0].age=time
        h.ground(c);h.draw(c)
        check(!arcs.length && blits===1 && p.hp===hp,'windup '+key)
      }
      h.update(.02,p,st)
      check(p.hp<hp && h.aftermath.length===1 && !h.zones.length,'hit '+key)
      h.ground(c);h.draw(c)
      check(blits===2 && (key!=='w'||arcs.includes(60)),'aftermath '+key)
      check(({r:p.vx>0,w:h.movement(p,0)?.speed===.8,u:p.chill>0,b:p.venom && p.snag,g:p.snag})[key],'mechanic '+key)
    }
    start(0,'peaks')
    env.update(2.91,p,st,[0,0])
    arcs=[];blits=0
    G.Scenery.ground(c);G.Scenery.danger(c)
    check(blits===3 && !arcs.length,'barrage art')
    env.update(1.06,p,st,[0,0])
    check(p.hp<p.maxHp && env.embers[0].elapsed===0,'barrage hit')
    start()
    h.zone(p,60,0,62,10)
    h.draw(c)
    check(arcs.includes(62) && arcs.includes(56),'zoner warning')
    arcs=[]
    const site=landing()
    G.BossCombat.warning(c,site,st.time,p)
    check(arcs.includes(site.r) && arcs.includes(site.r-8),'boss countdown')
    arcs=[]
    env.death({role:'bomber',x:p.x,y:p.y})
    G.Scenery.ground(c);G.Scenery.danger(c)
    check(!arcs.length,'trap countdown')
    env.update(.95,p,st,[0,0])
    check(env.traps[0].armed && p.hp<p.maxHp,'armed trap hit')
    const heal=[]
    c.fillText=value=>{if(String(value).startsWith('+')) heal.push(c.fillStyle)}
    p.restoreHealth(.1,1)
    FX.drawLabels(c)
    check(heal.includes('#7cfaff'),'aqua healing number')
    game.active=false
    return names
  }
  function audio() {
    start()
    Audio.unlock()
    const keys=new Set(),profiles=new Set()
    const proto=AudioContext.prototype,osc=proto.createOscillator
    let notes=0
    proto.createOscillator=function(){notes++;return osc.call(this)}
    try {
      function play(move,event='cast') {
        const v=Audio.profile(move,event)
        const params=[v.wave,v.hz,v.end,v.length,v.band,v.partial,v.accent,v.ult].join('/')
        check(!profiles.has(params) && !keys.has(v.key),'duplicate voice '+v.key)
        keys.add(v.key);profiles.add(params)
        // Flush already scheduled voices without resetting the rate limiter.
        Settings.set('sfxVolume',0)
        Settings.set('sfxVolume',.42)
        const before=notes
        check(Audio.cast(move,event)===v.key && Audio.inspect().last.key===v.key && notes>before,'silent '+v.key)
        const after=notes
        check(!Audio.cast(move,event) && notes===after,'throttle '+v.key)
      }
      for(const hero of G.STARTERS) {
        const base=Moves.instance(hero.starterSpell)
        play(base)
        play(base,'ult')
        for(const branch of base.def.branches) {
          const a=Moves.instance(base.id)
          Moves.levelUp(a)
          Moves.specialize(a,branch)
          play(a)
          Moves.levelUp(a)
          a.evolved=true
          play(a)
        }
        play({...base,evolved:true})
      }
      const kinds=new Set()
      for(const def of G.Spells) {
        kinds.add(def.kind)
        const a=Moves.instance(def.id)
        play(a)
        for(let i=0;i<5;i++) Moves.levelUp(a)
        play(a)
      }
      for(const event of ['block','soul','drain','blink','crit','hit']) play('c',event)
      const before=notes
      Audio.ascend(p.signature);Audio.heal(true)
      check(notes>before && Audio.inspect().last.key.startsWith('ascend.'),'evolution and heal')
      for(let i=0;i<100;i++) Audio.ui('summon')
      check(Audio.inspect().voices===Audio.inspect().limit,'polyphony cap')
      Settings.set('sound',false)
      const muted=notes
      Audio.cast(m);Audio.hit('r');Audio.cue('block');Audio.heal(false)
      check(notes===muted && !Audio.inspect().voices && !Audio.inspect().music,'mute')
      Settings.set('sound',true)
      close(Audio.inspect().sfx,.42)
      Settings.set('musicVolume',.27)
      close(Audio.inspect().music,.27)
      Settings.set('sfxVolume',0)
      Audio.cast(m)
      check(notes===muted,'zero volume')
      Settings.set('sfxVolume',.75)
      Settings.set('musicVolume',.45)
      return {voices:keys.size,archetypes:kinds.size}
    } finally {proto.createOscillator=osc;game.active=false}
  }
  function routing() {
    const cast=Audio.cast,events=[]
    Audio.cast=(move,event='cast')=>events.push(Audio.profile(move,event).key)
    try {
      for(let i=0;i<5;i++) {
        start(i)
        const e=enemy(72,0)
        e.hp=e.maxHp=5000
        Moves.levelUp(m)
        Moves.specialize(m,m.def.branches[1])
        Moves.levelUp(m)
        m.evolved=true
        p.ultimate.charge=1
        Combat.tick(.01,p,0)
        for(const event of ['cast','ult']) check(events.includes(Audio.profile(m,event).key),'signature '+m.id+' '+event+' '+events)
      }
      for(const def of G.Spells) {
        start()
        enemy(24,0)
        const a=Moves.instance(def.id)
        p.moves=[a]
        events.length=0
        Combat.tick(0,p,0)
        check(events.includes(Audio.profile(a).key),'spell '+a.id)
      }
    } finally {Audio.cast=cast;game.active=false}
  }
  function slider(key,value) {
    const range=$('#'+key)
    check(range?.type==='range' && range.offsetWidth>45,'missing slider '+key)
    range.value=value
    range.dispatchEvent(new Event('input',{bubbles:true}))
    close(JSON.parse(localStorage['manatide.save']).settings[key],value/100)
  }
  function opacity() {
    check(Settings.get('effectOpacity')===.47 && Settings.get('dangerOpacity')===.73,'reload sliders')
    start(0,'wilds')
    enemy(145,60)
    Combat.tick(.14,p,1)
    h.zone(p,15,0,50,10,'g',0)
    h.update(0,p,st)
    h.zone(p,-120,80,60,10)
    Combat.danger(60,35,55,5)
    st.landing=landing()
    FX.damage(p,9)
    const c=$('#field').getContext('2d')
    const alpha={},undo=[]
    for(const [obj,key] of [[Combat,'drawDanger'],[G.HazardArt,'paint'],[h,'draw'],[G.SignatureArt,'arrow'],
      [G.BossCombat,'warning'],[p,'draw'],[FX,'drawLabels'],[FX,'draw'],[G.Scenery,'ground']]) {
      const old=obj[key]
      obj[key]=function(...args) {alpha[obj===p?'sprite':obj===FX && key==='draw'?'particles':key]=c.globalAlpha;return old.apply(this,args)}
      undo.push(()=>obj[key]=old)
    }
    try {
      UI.pause()
      for(const [danger,attack] of [[73,47],[19,47],[19,89]]) {
        slider('dangerOpacity',danger)
        slider('effectOpacity',attack)
        for(const key of ['ground','draw','paint','drawDanger','warning']) close(alpha[key],danger/100)
        close(alpha.arrow,attack/100)
        close(alpha.particles,attack*.0045)
        close(alpha.sprite,1);close(alpha.drawLabels,1)
      }
      slider('dangerOpacity',100);slider('effectOpacity',80)
    } finally {for(const fn of undo) fn()}
  }

  function equip(id,rank) {
    check(Moves.learn(p,Moves.BY_ID[id]),'learn '+id)
    const a=p.moves.at(-1)
    for(let i=1;i<rank;i++) Moves.levelUp(a)
  }
  function evolve() {
    Moves.levelUp(m)
    Moves.specialize(m,m.def.branches[0])
    Moves.levelUp(m)
    G.RunItems.add(p,p.creature.relics[0].id)
    st.bossChests=2
    st.rewards.push('boss')
    G.LevelUp.evolution(p,st).apply()
    st.rewards=[]
  }
  async function scene(name) {
    const peak=name==='hazards',fight=name==='damage',live=name==='moves'
    start(live?2:fight?1:0,peak?'peaks':fight?'wilds':live?'bog':'plains')
    G.World.reset(st.plane,722)
    G.Chests.reset(st.plane)
    for(let j=0;j<(live?11:name==='level'?3:5);j++) p.levelUp()
    Object.assign(st,{time:live?172:85,boss:live?1:0,orbs:2})
    Object.assign(p,{hp:p.maxHp-34,xp:Math.floor(p.need*.57),kills:live?305:132,gold:36})
    p.ultimate.charge=.62
    if(live) {
      evolve()
      equip('murk-siphon',6)
      equip('flint-sweep',2)
      equip('mire-choir',1)
      p.wisps=[{x:54,y:8},{x:-54,y:-8}]
    } else {
      Moves.levelUp(m)
      if(!fight) {
        equip('briar-loop',2)
        G.RunItems.add(p,'oak-heart')
      }
    }
    for(const a of p.moves) a.t=4
    FX.clear()
    for(const [x,y,id] of [[-282,-56,68],[250,-92,13],[-95,157,25],[314,143,51],[-196,-170,20],[108,-138,15]])
      enemy(x,y,id)
    if(peak) {
      // Cast ahead of the player, then move out of the landing spots.
      p.x=-115;p.y=36
      env.update(2.91,p,st,[0,0])
      p.x=p.y=0
      env.update(.74,p,st,[0,0])
      h.zone(p,182,126,60,10,'r')
      h.zones[0].age=.92
    }
    if(name==='hud') {
      const b=G.Spawner.boss(G.getCreature(50),127,337,0)
      Object.assign(b,{age:9,hp:b.maxHp*.64,trail:.72})
      EnemyMgr.list.push(b)
      st.bankedXp=38
    }
    if(fight) {
      const first=enemy(-134,-5,12),second=enemy(137,38,70)
      // Resolve two actual projectile collisions with controlled crit rolls.
      for(const [e,crit] of [[first,false],[second,true]]) {
        p.S.crit=crit?1:-.05
        G.Projectiles.spawn({x:e.x,y:e.y,m:G.Stats.moveFor(p,m),hits:new Set()})
        Combat.tick(0,p,st.time)
        check(e.hp<e.maxHp,'target hit')
      }
      p.S.dodge=0
      p.hurt(18,null,first)
      p.update(.14,[0,0])
      for(const e of [first,second]) {e.dot=.5;e.update(.14,p)}
      FX.tick(.14)
      const c=$('#field').getContext('2d'),fill=c.fillText,stroke=c.strokeText,labels=[],outline=[]
      c.fillText=function(v){if(typeof v==='number') labels.push([this.fillStyle,this.font])}
      c.strokeText=function(v){if(typeof v==='number' && this.strokeStyle==='#090812') outline.push(this.lineWidth)}
      try {FX.drawLabels(c)} finally {c.fillText=fill;c.strokeText=stroke}
      check(labels.length===3 && labels[0][0]==='#4bff89' && labels[1][0]==='#88ff53' &&
        labels[2][0]==='#ff515e' && labels[1][1].includes('900 26px') && labels[0][1].includes('17px') &&
        outline[1]>outline[0] && outline[2]>=5,'damage '+JSON.stringify({labels,outline}))
    }
    game.active=false
    await Promise.all([p,...EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
    await document.fonts.ready
    game.active=true
    game.draw()
    game.active=false
    await Promise.all([...document.images].map(img=>img.decode()))
    if(name==='level') {
      p.choices=4
      const choices=G.LevelUp.offer(p)
      UI.level(choices)
      checkTree(choices)
    }
  }
  function checkTree(choices) {
    const tree=$('.upgrade-tree')
    check(tree.querySelector('.tree-root') && tree.querySelectorAll('.tree-track').length>=6 &&
      tree.querySelectorAll('.active .tree-node.choice').length===choices.length,'missing paths')
    const locked=[...tree.querySelectorAll('.tree-node.locked')]
    check(tree.querySelector('.taken.tree-node') && locked.length>0,'missing owned or locked nodes')
    check(locked.every(el=>el.ariaDisabled==='true' && !el.ariaKeyShortcuts),'selectable locked tile')
    const links=[...tree.querySelectorAll('.tree-node kbd')].flatMap(k=>k.textContent.split(' / '))
    check(choices.every((_,i)=>links.includes(String(i+1))),'unlinked offers '+links)
    const phone=innerWidth<=900
    check(!tree.innerText.includes(m.def.evolution.name),'future details visible before inspection')
    const evo=tree.querySelector('[aria-label=Signature] .tree-slot:last-child .locked')
    if(phone) evo.click()
    else evo.focus()
    const detail=tree.querySelector('.offer-detail.locked')
    check(detail.querySelector('strong').textContent===m.def.evolution.name &&
      detail.querySelector('.offer-effect').textContent===G.LevelUp.evolutionText(p) &&
      detail.querySelector('.offer-unlock').textContent.includes(p.creature.relics[0].name),'evolution preview')
    check(!tree.querySelector('.offer-pick') && UI.screen==='levelup' && !m.evolved,'evolution claim')
    if(phone) tree.querySelector('.choice[aria-keyshortcuts="1"]').click()
    else evo.blur()
    check($('main').scrollWidth<=innerWidth && $('.levelup section').scrollWidth<=$('.levelup section').clientWidth+1,'horizontal clipping')
    if(innerWidth>1000) check($('.levelup section').scrollHeight<=innerHeight,'desktop fit')
  }
  function previews() {
    for(let i=0;i<5;i++) {
      start(i)
      for(let step=0;step<4;step++) {
        if(step===1) Moves.levelUp(m)
        if(step===2) Moves.specialize(m,m.def.branches[1])
        if(step===3) Moves.levelUp(m)
        for(const reroll of [false,true]) {
          const rows=G.LevelUp.offer(p,reroll)
          UI.level(rows)
          checkTree(rows)
        }
      }
    }
  }
  function bounds() {
    const boxes=[]
    for(const el of document.querySelectorAll('.vitals,#hud button,.boss-hud,.run-dock,#depth-badge,#dev-dock')) {
      const r=el.getBoundingClientRect(),name=el.id||el.className
      check(r.width && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight && el.scrollWidth<=el.clientWidth+1,'bounds '+name)
      for(const b of boxes) check(r.left>=b.right || r.right<=b.left || r.top>=b.bottom || r.bottom<=b.top,'overlap '+name+' and '+b.name)
      boxes.push({...r.toJSON(),name})
    }
    for(const sel of ['.hp','.ult-meter']) {
      const box=$(sel).getBoundingClientRect()
      check(Math.abs(box.left+box.right-innerWidth)<4 && box.top>innerHeight*.78 && box.bottom<innerHeight,sel)
    }
    const b=$('#moves').getBoundingClientRect()
    check(b.left<innerWidth*.05 && b.height>=44 && b.bottom<innerHeight*.55,'left control')
    for(const x of [.12,.88]) check(document.elementFromPoint(innerWidth*x,innerHeight*.94)===$('#field'),'blocked touch area')
    check($('.boss-hud') && $('.xp') && $('#shop'),'missing HUD')
  }
  function inspect() {
    const dialog=$('#move-tree'),text=dialog.innerText
    check(!game.active && dialog.open,'not paused')
    const button=$('#moves').getBoundingClientRect()
    check(button.width>0 && button.x<innerWidth*.12,'hidden move toggle')
    const before=st.time
    game.tick(.2,[1,0])
    check(st.time===before,'simulation leaked')
    for(const a of p.moves) {
      const e=G.Stats.moveFor(p,a)
      check(text.includes(a.name) && text.includes(+(e.dmg*p.atk).toFixed(2)+'') && text.includes(+e.cd.toFixed(2)+'s'),'stats '+a.name)
    }
    for(const label of [m.name+' + '+p.moves[1].name,'Branch A','Boss drain','Evolved','Ascended','Crit',p.ultimate.name])
      check(text.toLowerCase().includes(label.toLowerCase()),'missing '+label)
    check(dialog.scrollWidth<=dialog.clientWidth+1 && $('.move-body').scrollWidth<=$('.move-body').clientWidth+1,'panel overflow')
    return st.time
  }
  function otherPair() {
    start(3)
    evolve()
    equip('helio-thread',6)
    $('#moves').click()
    const t=$('#move-tree').innerText
    check(t.includes(m.name+' + '+p.moves[1].name) && t.includes('21s') && t.includes('0.18s'),'shield synergy')
    $('#close-moves').click()
  }
  return {scene,hazards,audio,routing,slider,opacity,previews,bounds,inspect,otherPair}
}

await browser(async({send,evaluate:ev,wait})=>{
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  const setup=async()=>ev('window.polish=('+fixture+')();true')
  const until=async expr=>{
    for(let i=0;i<100;i++) {
      if(await ev(expr)) return
      await wait(30)
    }
    throw Error('Timeout '+expr+' on '+await ev('G.UI.screen'))
  }
  const key=async(key,code=key)=>{
    for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:key==='Escape'?27:key.toUpperCase().charCodeAt(0)})
  }
  async function tap(selector,phone) {
    const point=await ev(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    if(phone) {
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    } else {
      for(const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1})
    }
  }
  for(const phone of [false,true]) {
    const width=phone?390:1440,height=phone?844:900,device=phone?'phone':'desktop'
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:phone})
    await send('Emulation.setTouchEmulationEnabled',{enabled:phone})
    async function capture(name) {
      await ev('Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())]).then(()=>true)')
      await wait(160)
      const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height])
      writeFileSync(join(output,name+'.png'),png)
    }
    await setup()
    if(!phone) {
      assert.deepEqual(await ev(`['dangerOpacity','effectOpacity'].map(k=>G.Settings.get(k))`),[1,.8])
      await ev(`document.querySelector('#settings').click()
        polish.slider('dangerOpacity',73);polish.slider('effectOpacity',47)`)
      await capture('settings-opacity')
      await ev('window.wasHere=true;G.Auth.syncNow()')
      await send('Page.reload')
      await until("!window.wasHere && window.G?.UI?.screen==='menu'")
      await setup()
      await ev('polish.opacity()')
      console.log('PASS persisted sliders and independent live canvas layers')
      console.log('PASS hazards, barrage and hostile tells',await ev('polish.hazards()'))
      console.log('PASS distinct muted Web Audio voices, mixer and limits',await ev('polish.audio()'))
      await ev('polish.routing()')
      console.log('PASS combat routing for all five signatures, ultimates and 45 spells')
      await ev("polish.scene('hazards')")
      await capture('hazards-peaks-clean')
      await ev("polish.scene('damage')")
      await capture('damage-numbers')
      console.log('PASS outgoing, crit and incoming canvas text')
    }
    await ev("polish.scene('hud')")
    await ev('polish.bounds()')
    if(phone) {
      await capture('hud-phone')
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:30,y:785}]})
      await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:78,y:785}]})
      await until('G.Input.axis()[0]>.9')
      await wait(170) // Hold the stick, then release without a swipe.
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await until('G.Input.axis()[0]===0')
      await ev('G.UI.pause();polish.slider("dangerOpacity",100);polish.slider("effectOpacity",80)')
      assert(await ev("document.querySelector('#effectOpacity').getBoundingClientRect().bottom<innerHeight"))
    }
    await ev("polish.scene('moves')")
    await ev('G.Game.active=true')
    await tap('#moves',phone)
    await until("G.UI.screen==='moves'")
    const time=await ev('polish.inspect()')
    await capture('live-move-tree-'+device)
    assert.equal(await ev('G.Game.st.time'),time)
    await tap('#close-moves',phone)
    await until('G.Game.active && G.Game.st.time>'+time)
    await key('t','KeyT')
    await until("G.UI.screen==='moves'")
    await key('Escape')
    await until('G.Game.active')
    await key('t','KeyT')
    await until("G.UI.screen==='moves'")
    await key('t','KeyT')
    await until('G.Game.active')
    await ev("document.querySelector('#moves').click()")
    for(const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,x:2,y:2,button:'left',clickCount:1})
    await until('G.Game.active')
    await ev('polish.otherPair()')
    await until('G.Game.active')
    console.log('PASS '+device+' HUD, live stats, synergies, pause and dismiss')
    await ev('polish.previews()')
    await ev("polish.scene('level')")
    await capture('levelup-tree-'+device)
    if(phone) {
      await tap('.choice[aria-keyshortcuts="1"]',true)
      await tap('.offer-pick',true)
    }
    else await key('1','Digit1')
    await until('G.Game.active && !!G.Game.player.signature.branch')
    console.log('PASS '+device+' locked previews, all 5 champions, rerolls, numbered and touch selection')
  }
  await ev(`history.pushState(null,'','/?dev=1');G.DevMode.checkLocation();polish.scene('hud')`)
  await ev('polish.bounds()')
  console.log('PASS Dev Mode HUD clearance')
})
