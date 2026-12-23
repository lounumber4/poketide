import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Run synchronously against the real pickup, collision and spawn paths. The
// expectations below are independent f00415fd values, including operation order.
function simulation(tuned) {
  const {Game:game,DevMode:dev,Spawner:spawn,Chests:ch,BossEncounter:enc,BossCombat:boss}=G
  const eq=(a,b,label)=>{if(a!==b) throw Error(label+' | '+a+' !== '+b)}
  const set=changes=>{if(tuned) dev.set(changes)}
  const idle=[0,0],creature=G.getCreature(12),hydra=G.getCreature(10)
  const wave={hp:54,dmg:10,xp:7,spd:66}
  const reset=()=>dev.set(dev.defaults)
  function start() {
    reset()
    game.start(9,G.Regions.BY.plains)
    const p=game.player
    p.moves=[]
    p.hover=true
    Object.assign(p.S,{reduce:1,contactLess:1,armor:0,dodge:0,regen:0,xp:1.25})
    game.st.spawn=999
    return p
  }
  let p=start()
  eq(p.need,7,'first threshold')
  p.levelUp()
  eq(p.need,11,'second threshold')
  eq(ch.levelSize,2500,'ring size')
  eq(ch.depthLevel(2499),1,'inside ring')
  eq(ch.depthLevel(2500),2,'next ring')
  eq(ch.underlevelMult(7.5*2500,2),1+.2*3.5**2,'underlevel')
  for(const [u,h,d,b,x] of [
    [0,.85,.85,1,.72],
    [2.25,.85+.5*(1.18-.85),.85+.5*(1.15-.85),1,.72+.5*(1.30-.72)],
    [4.5,1.18,1.15,1,1.30],
    [7,1.18+.5*(1.55-1.18),1.15+.5*(1.45-1.15),1+.5*(1.22-1),1.30+.5*(1.95-1.30)],
    [9.5,1.55,1.45,1.22,1.95],
    [16,2.05,1.85,1.5,2.75],
    [18.5,2.05+2.5*.12,1.85+2.5*.07,1.5+2.5*.044,2.75+2.5*.16]
  ]) {
    const scale=ch.scaleForDistance(u*2500)
    eq(scale.hpMult,h,'depth HP')
    eq(scale.dmgMult,d,'depth damage')
    eq(scale.bossDmgMult,b,'depth boss damage')
    eq(scale.xpMult,x,'depth XP')
  }
  const foe=x=>spawn.foe(creature,x,0,wave)
  const random=Math.random
  Math.random=()=>0
  let elite
  try {elite=foe(40000)} finally {Math.random=random}
  const bonus=1/3
  eq(elite.elite,true,'elite roll')
  eq(elite.hp,54*(2.05*1.35*(1+2.1*bonus)),'elite HP')
  eq(elite.damage,10*1.15*(1.85*1.2),'elite damage')
  eq(elite.xp,7*(2.75*2*(1+.65*bonus)),'elite XP')

  // 3ad5da5d: with an unobstructed target 300 units to the right, a
  // 125 ms step moves these three bodies 7.755, 9.9 and 8.5 units.
  const walker=foe(0),leader=spawn.boss(hydra,0,0,0)
  G.EnemyMgr.list.push(walker,elite,leader)
  p.x=300
  function step(e) {
    Object.assign(e,{x:0,y:0,cool:10,hover:true})
    e.update(.125,p)
    return e.x
  }
  eq(dev.values.enemySpeed,1,'default enemy speed')
  for(const enemySpeed of [1,.5,2,1]) {
    set({enemySpeed})
    const k=tuned?enemySpeed:1
    eq(step(walker),7.755*k,'existing regular movement')
    eq(step(elite),9.9*k,'existing elite movement')
    eq(step(foe(0)),7.755*k,'new regular movement')
    eq(step(leader),8.5,'boss speed excluded')
    eq(walker.speed,66*.94,'base speed retained')
  }
  set({enemySpeed:2})
  Object.assign(walker,{vx:8,slow:1,chill:.25})
  eq(step(walker),(66*.94*.75*(tuned?2:1)+8)*.125,'slow scales, knockback does not')
  Object.assign(elite,{rush:.55,charge:[350,0]})
  eq(step(elite),350*.125,'rush excluded')
  p=start()
  const grunt=foe(0),titan=spawn.boss(hydra,0,0,0)
  eq(grunt.maxHp,54*.85,'regular HP')
  eq(grunt.damage,10*1.15*.85,'regular damage')
  eq(grunt.xp,7*.72,'regular XP')
  eq(titan.damage,22*1.15,'boss damage')
  eq(titan.xp,300,'boss XP')
  G.EnemyMgr.list.push(grunt,titan)
  grunt.hp/=2
  set({enemyHp:2})
  eq(grunt.hp,54*.85/2*(tuned?2:1),'existing wound')
  eq(grunt.maxHp,54*.85*(tuned?2:1),'existing maximum')
  eq(foe(0).hp,54*.85*(tuned?2:1),'spawn HP')
  eq(titan.hp,2350,'boss HP excluded')
  set({depthStats:0,depthXp:2})
  const far=ch.scaleForDistance(40000),farBoss=spawn.boss(hydra,40000,0,0)
  eq(far.hpMult,tuned?.85:2.05,'stat slope HP')
  eq(far.dmgMult,tuned?.85:1.85,'stat slope damage')
  eq(farBoss.damage,22*1.15*(tuned?1:1.5),'stat slope boss')
  eq(far.xpMult,tuned?.72+(2.75-.72)*2:2.75,'XP slope')
  eq(farBoss.xp,300*2.84,'boss XP slope excluded')
  eq(grunt.xp,7*.72,'spawn snapshot')
  G.EnemyMgr.list=[]
  grunt.die(null,true)
  titan.die(null,true)
  eq(game.st.drops.length,12,'two kills and ten burst shards')
  set({enemyXp:2,bossXp:3})
  for(const d of game.st.drops) Object.assign(d,{x:0,y:0,burst:0})
  p.need=1e6
  game.tick(0,idle)
  let xp=0
  for(let i=0;i<10;i++) xp+=300*.025*1.25*(tuned?3:1)
  xp+=300*1.25*(tuned?3:1)
  xp+=7*.72*1.25*(tuned?2:1)
  eq(p.xp,xp,'payout at collection')

  p=start()
  const enemy=foe(0),e=spawn.boss(hydra,0,0,0)
  function hit(amount,label,action) {
    p.invuln=0
    p.hp=p.maxHp=1024
    action()
    eq(p.hp,1024-amount,label)
  }
  enemy.shoot(0,1)
  G.Combat.danger(0,0,42,enemy.damage*2)
  G.Hazards.zone(p,0,0,50,enemy.damage)
  const factor=tuned?2:1,damage=10*1.15*.85
  set({enemyDamage:2,bossDamage:.5})
  hit(damage*.8*factor,'shot in flight',()=>G.Combat.tick(0,p,0))
  hit(damage*2*factor,'delayed blast',()=>G.Combat.tick(.85,p,0))
  hit(damage*factor,'zoner',()=>G.Hazards.update(1.3,p,game.st))
  hit(damage*factor,'contact',()=>enemy.update(0,p))
  hit(10,'plane hazard excluded',()=>p.hurt(10,null,{planeHazard:true,x:0,y:0}))
  const k=tuned?.5:1,D=22*1.15
  hit(1024*.6*k,'landing',()=>boss.land(boss.warn(hydra,0,p,0),e,p))
  hit(D*.86*k,'signature',()=>{boss.cast(e,p);boss.update(e,p,1.8)})
  hit(D*k,'boss contact',()=>p.hurt(e.damage,e))
  G.Projectiles.spawn({friendly:false,boss:e,dmg:e.damage*.63})
  hit(D*.63*k,'boss shot',()=>G.Combat.tick(0,p,0))
  hit(D*k,'poison strike',()=>boss.strike(e,p,e.damage,'poison'))
  set({bossDamage:2})
  hit(D*.12*.1*factor,'active venom',()=>p.update(.1,idle))
  set({playerSpeed:2})
  p.chill=1
  p.update(.125,[1,0])
  eq(p.x,p.creature.spd*p.S.spd*1.6*.68*factor*.125,'chilled movement')

  p=start()
  const st=game.st
  st.time=60
  set({bossRate:2})
  const due=tuned?120:180
  eq(enc.dueAt(st,0),due,'pending timer')
  eq(enc.lastAt(st),tuned?480:900,'final warning')
  st.time=due-.01
  spawn.update(.01,p,st)
  eq(st.boss,0,'before warning')
  st.time=due
  spawn.update(.01,p,st)
  eq(st.spawnPace,.32,'horde slowdown')
  eq(st.landing.at,due+3,'first warning')
  set({bossRate:4})
  eq(st.landing.at,due+3,'landing unchanged')
  eq(enc.dueAt(st,1),tuned?165:360,'next interval')
  st.time=enc.lastAt(st)
  enc.spawnStep(st,.01)
  eq(st.spawnPace,.30,'final slowdown')
  reset()
  game.active=false
}

function controls({evaluate:ev,wait,send,origin}) {
  const click=id=>ev("document.getElementById('"+id+"').click()")
  async function until(expression) {
    for(let i=0;i<250;i++) {
      if(await ev(expression)) return
      await wait(30)
    }
    throw Error('Timeout waiting for '+expression)
  }
  async function navigate(path) {
    await ev('window.oldDocument=true')
    await send('Page.navigate',{url:origin+path})
    await until('!window.oldDocument && !!window.G?.UI?.screen')
  }
  async function key(key) {
    const code=key==='Escape'?key:'Backquote'
    for(const type of ['keyDown','keyUp'])
      await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:code==='Escape'?27:192})
  }
  async function visible(screen,open=false) {
    assert.equal(await ev('G.UI.screen'),screen)
    assert(await ev(`(()=>{
      const pill=document.querySelector('#dev-toggle'),panel=document.querySelector('#dev-panel')
      if(!G.DevMode.enabled || !pill || !panel || panel.hidden===${open} ||
         document.querySelectorAll('#dev-toggle').length!==1 || pill.getAttribute('aria-expanded')!=='${open}') return false
      const r=pill.getBoundingClientRect()
      return r.width>0 && r.height>0 && r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
        document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===pill
    })()`),'DEV pill must be visible and clickable on '+screen)
  }
  async function confirmExit() {
    await click('dev-exit')
    assert(await ev("G.DevMode.enabled && document.querySelector('#dev-exit').textContent==='Confirm Exit?'"))
    await ev('window.oldDocument=true')
    await click('dev-exit')
    await until('!window.oldDocument && !!window.G?.UI?.screen')
    assert(await ev(`!new URL(location.href).searchParams.has('dev') && !G.DevMode.enabled && !G.DevMode.sandbox &&
      !sessionStorage.getItem('manatide_dev_mode_session') && !document.querySelector('[id^="dev-"]') &&
      !G.Game.st && performance.getEntriesByType('navigation')[0].type==='reload'`))
  }
  return {click,until,navigate,key,visible,confirmExit}
}

await browser(async context=>{
  const {evaluate:ev,api,wait,send}=context
  const {click,until,navigate,key,visible,confirmExit}=controls(context)
  const normalKeys=()=>ev(`Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith('manatide_dev_')))`)
  const run=tuned=>ev('('+simulation+')('+tuned+')')
  assert(await ev(`!G.DevMode.enabled && !document.querySelector('[id^="dev-"]')`))
  await run(false)
  assert(await ev('G.Auth.syncNow()'))
  assert(api.calls.some(c=>c.method==='PUT' && c.status===200))
  console.log('PASS dev off | hidden on manatide.test, exact baseline simulation, normal cloud save')
  // Keep a real pending account save and a running game across same-page entry.
  await ev(`G.Game.start(9,G.Regions.BY.plains); G.DB.commit()
    history.pushState(null,'','/?dev=1')
    window.dispatchEvent(new PopStateEvent('popstate'))`)
  assert(await ev('G.Game.st.devSandbox && G.DevMode.enabled'))
  const before=await normalKeys(),calls=api.calls.length
  await run(false)
  await run(true)
  console.log('PASS dev math | ten defaults, 3ad5da5d movement, live 0.5x/2x, bosses, charges, knockback, hits, drops, cadence and depth')
  await ev(`G.Game.start(9,G.Regions.BY.plains)
    G.Game.trackDepth(25);G.Settings.toggle('sound');G.Summon.pull(G.Regions.BY.plains)
    G.Game.player.earnGold(60);G.Game.finish(true);G.Auth.scheduleSync()
    window.dispatchEvent(new Event('online'))`)
  assert.equal(await ev('G.Auth.syncNow()'),false)
  await wait(900)
  assert.deepEqual(await normalKeys(),before)
  assert.equal(api.calls.length,calls)
  await ev(`const legacy={...G.DevMode.defaults,enemyHp:1.75}
    delete legacy.enemySpeed
    localStorage.manatide_dev_tuning_v1=JSON.stringify(legacy)
    sessionStorage.manatide_dev_mode_session='0'
    sessionStorage.manatide_dev_local_exit='1'`)
  await navigate('/?dev=1')
  await visible('menu')
  assert(await ev(`G.DevMode.values.enemySpeed===1 && G.DevMode.values.enemyHp===1.75 &&
    sessionStorage.manatide_dev_mode_session==='1' && !sessionStorage.manatide_dev_local_exit`))
  assert.deepEqual(await normalKeys(),before)
  assert.equal(api.calls.length,calls)
  await navigate('/')
  assert(await ev(`G.DevMode.enabled && G.DevMode.values.enemyHp===1.75 && G.UI.screen==='menu'`))
  await navigate('/?dev=1')
  await ev("document.querySelector('dialog').showModal()")
  await visible('menu')
  await click('dev-toggle')
  await visible('menu',true)
  await key('Escape')
  assert(await ev("document.querySelector('dialog').open"))
  await ev("document.querySelector('dialog').close()")
  await visible('menu')
  await click('play')
  await visible('pick')
  await ev("document.querySelector('.grid button').click()")
  await visible('planes')
  await click('plains')
  await visible('run')
  assert(await ev(`G.Game.st.devSandbox && document.querySelector('#dev-sandbox').getClientRects().length &&
    document.querySelector('#dev-dock').getBoundingClientRect().bottom<=document.querySelector('#depth-badge').getBoundingClientRect().top`))
  await ev('G.Game.grantLevels(1);G.Game.tick(0,[0,0])')
  await visible('levelup')
  for(const action of ['close','Escape','`','outside']) {
    await click('dev-toggle')
    await visible('levelup',true)
    if(action==='close') await click('dev-close')
    else if(action==='outside') {
      // A click over the rightmost card must be consumed by the backdrop.
      const point=await ev(`(()=>{
        const r=[...document.querySelectorAll('.choice')].at(-1).getBoundingClientRect()
        return {x:r.x+r.width/2,y:r.y+r.height/2}
      })()`)
      for(const type of ['mousePressed','mouseReleased'])
        await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1})
    } else {
      await ev("document.querySelector('#dev-enemySpeed').focus()")
      await key(action)
    }
    await visible('levelup')
  }
  await ev(`document.querySelector('#dev-dock').remove();window.dispatchEvent(new Event('focus'))`)
  await visible('levelup')
  await ev(`document.querySelector('#dev-toggle').remove();document.querySelector('#dev-panel').remove()`)
  await until("!!document.querySelector('#dev-toggle') && !!document.querySelector('#dev-panel')")
  await visible('levelup')
  await ev("document.querySelector('.choice').click()")
  await click('pause')
  await visible('paused')
  await click('resume')
  await ev('G.UI.shop(true)')
  await visible('relics')
  await ev("document.querySelector('.relics section > button:last-child').click();G.Game.finish()")
  await visible('end')
  await click('home')
  await visible('menu')
  console.log('PASS dev visibility | stale session, old preset, Credits, pick, run, level-up, four closes, detached controls, pause, chest and end')
  await ev('G.Game.start(9,G.Regions.BY.plains)')
  await key('`')
  assert(await ev(`!G.Game.active && !document.querySelector('#dev-panel').hidden &&
    document.querySelectorAll('#dev-panel input[type="number"]').length===10`))
  await click('dev-reset')
  await ev(`const speed=document.querySelector('#dev-enemySpeed-slider')
    speed.value='0.5';speed.dispatchEvent(new Event('input'))`)
  assert(await ev(`speed.min==='0.1' && speed.max==='5' && speed.step==='0.05' &&
    document.querySelector('#dev-enemySpeed').min==='0.1' && document.querySelector('#dev-enemySpeed').max==='20' &&
    G.DevMode.values.enemySpeed===.5 && JSON.parse(localStorage.manatide_dev_tuning_v1).enemySpeed===.5 &&
    document.querySelector('.dev-status').textContent==='Modified' && !document.querySelector('.dev-saved').hidden`))
  await ev(`const num=document.querySelector('#dev-bossRate')
    num.value='6.125';num.dispatchEvent(new Event('input'))`)
  assert(await ev('G.DevMode.values.bossRate===6.125 && G.DevMode.paused'))
  await click('dev-pause')
  assert(await ev('G.Game.active'))
  await key('Escape')
  await visible('run')
  assert(await ev('G.Game.active'))
  await key('`')
  await click('dev-pause')
  assert(await ev('G.DevMode.paused'))
  // Keep the test off the operating system clipboard, including the legacy path.
  await ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,
    value:{writeText:async json=>{window.copied=JSON.parse(json)}}})`)
  await click('dev-copy')
  assert.deepEqual(await ev('window.copied'),await ev('G.DevMode.values'))
  assert.deepEqual(await ev('Object.keys(window.copied).sort()'),
    ['enemyXp','enemyHp','enemyDamage','enemySpeed','bossRate','bossXp','bossDamage','playerSpeed','depthStats','depthXp'].sort())
  await ev(`Object.defineProperty(navigator,'clipboard',{value:undefined})
    document.execCommand=cmd=>{window.fallback=JSON.parse(document.activeElement.value);return cmd==='copy'}`)
  await click('dev-copy')
  assert.deepEqual(await ev('window.fallback'),await ev('G.DevMode.values'))
  assert.equal(await ev('document.querySelector("#dev-copy").textContent'),'Copied!')
  await click('dev-reset')
  assert(await ev(`Object.values(G.DevMode.values).length===10 && Object.values(G.DevMode.values).every(n=>n===1) &&
    document.querySelector('.dev-status').textContent==='Defaults'`))
  await key('`')
  assert(await ev('G.Game.active'))
  await ev('G.UI.pause()')
  await key('`')
  await key('Escape')
  assert(await ev("!G.Game.active && G.UI.screen==='paused'"))
  await ev("G.UI.resume();history.pushState(null,'','/?dev=1&keep=yes#here')")
  await key('`')
  await ev(`const slider=document.querySelector('#dev-playerSpeed-slider')
    slider.value='1.35';slider.dispatchEvent(new Event('input'))`)
  assert.equal(await ev("JSON.parse(localStorage.manatide_dev_tuning_v1).playerSpeed"),1.35)
  await click('dev-exit')
  await visible('run',true)
  assert(await ev(`location.search.includes('dev=1') && document.querySelector('#dev-exit').textContent==='Confirm Exit?'`))
  await until("document.querySelector('#dev-exit').textContent==='Exit Dev Mode'")
  await click('dev-exit')
  await click('dev-close')
  await click('dev-toggle')
  assert(await ev("document.querySelector('#dev-exit').textContent==='Exit Dev Mode'"))
  await ev('G.Game.trackDepth(80);G.DB.commit();G.Auth.syncNow()')
  assert.deepEqual(await normalKeys(),before)
  assert.equal(api.calls.length,calls)
  await confirmExit()
  assert(await ev(`location.search==='?keep=yes' && location.hash==='#here' && G.DevMode.values.playerSpeed===1 &&
    G.Auth.isSignedIn() && G.DB.save.bestDepthByPlane.plains<80`))
  await ev('history.back()')
  await until("location.search==='?dev=1' && window.G?.DevMode?.enabled && !!window.G?.UI?.screen")
  await visible('menu')
  assert.equal(await ev('G.DevMode.values.playerSpeed'),1.35)
  console.log('PASS dev sandbox | mid-run entry, pending sync, local keys, ten-key copy, pause, expiry, confirmed reload, Back and settlement')
},{host:'manatide.test'})

await browser(async context=>{
  const {evaluate:ev,api,send}=context
  const {click,until,navigate,visible,confirmExit}=controls(context)
  assert(await ev(`G.DevMode.enabled && document.querySelector('#dev-panel').hidden &&
    !document.querySelector('#dev-toggle').hidden && localStorage.length===0`))
  assert.equal(api.calls.length,0)
  await until('!!navigator.serviceWorker.controller')
  await click('dev-toggle')
  await confirmExit()
  assert(await ev("G.UI.screen==='auth' && sessionStorage.manatide_dev_local_exit==='1'"))
  // The legacy worker used exact keys. None of these pre-sandbox responses
  // can be used with the new index, even on the first ?dev=1 navigation.
  await ev(`(async()=>{
    const cache=await caches.open((await caches.keys())[0])
    for(const file of ['js/main.js','js/core/dev-mode.js','js/core/auth.js','js/core/db.js','js/dev-panel.js'])
      await cache.put(file,new Response('window.staleScript=true',{headers:{'Content-Type':'text/javascript'}}))
    await cache.put('css/game.css',new Response('#dev-dock{display:none}',{headers:{'Content-Type':'text/css'}}))
  })()`)
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await navigate('/?dev=1')
  await visible('menu')
  assert(await ev("!window.staleScript && !sessionStorage.manatide_dev_local_exit"))
  await ev('G.UI.auth()')
  await visible('auth')
  await send('Page.bringToFront')
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  await ev("G.Game.start(9,G.Regions.BY.plains);document.querySelector('#field').requestFullscreen()")
  await until("!!document.fullscreenElement?.querySelector('#dev-toggle')")
  await visible('run')
  await ev('document.exitFullscreen()')
  await until("!!document.querySelector('body > #dev-layer')")
  await visible('run')
  await click('dev-toggle')
  for(const [width,height] of [[1280,800],[390,844],[844,390]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
    await visible('run',true)
    assert(await ev(`document.fonts.ready.then(()=>{
      const list=document.querySelector('.dev-list'),panel=document.querySelector('#dev-panel')
      return list.clientHeight>0 && (innerWidth!==1280 || list.scrollHeight===list.clientHeight) &&
        panel.scrollWidth===panel.clientWidth && list.scrollWidth===list.clientWidth &&
        panel.getBoundingClientRect().top>=0 && panel.getBoundingClientRect().bottom<=innerHeight
    })`),'Dev panel layout at '+width+'x'+height)
  }
  assert.equal(api.calls.length,0)
  console.log('PASS loopback | auto-enable, confirmed opt-out, offline ?dev=1, stale cache, auth, fullscreen, phone and desktop')
},{host:'127.0.0.1',signedOut:true})
