import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Run synchronously against the real pickup, collision and spawn paths. The
// expectations below are independent Polish 1 values, including operation order.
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
  eq(ch.underlevelMult(7.5*2500,2),1+.35*6**2*.8,'underlevel')
  for(const [u,h,d,b,x] of [
    [0,.85,.85,1,.72],
    [2.25,.85+.5*(1.66-.85),.85+.5*(1.39-.85),1,.72+.5*(1.56-.72)],
    [4.5,1.66,1.39,1,1.56],
    [7,1.66+.5*(2.66-1.66),1.39+.5*(2.09-1.39),1+.5*(1.22-1),1.56+.5*(2.50-1.56)],
    [9.5,2.66,2.09,1.22,2.50],
    [16,4.09,3.13,1.5,3.66],
    [18.5,4.09+2.5*.24,3.13+2.5*.18,1.5+2.5*.044,3.66+2.5*.232]
  ]) {
    const scale=ch.scaleForDistance(u*2500)
    eq(scale.hpMult,.85+(h-.85)*.95,'depth HP')
    eq(scale.dmgMult,.85+(d-.85)*.95,'depth damage')
    eq(scale.bossDmgMult,1+(b-1)*.95,'depth boss damage')
    eq(scale.xpMult,.72+(x-.72)*1.3,'depth XP')
  }
  const foe=x=>spawn.foe(creature,x,0,wave)
  const random=Math.random
  Math.random=()=>0
  let elite
  try {elite=foe(40000)} finally {Math.random=random}
  const bonus=1/3
  eq(elite.elite,true,'elite roll')
  eq(elite.hp,54*((.85+(4.09-.85)*.95)*1.35*(1+2.1*bonus))*.7,'elite HP')
  eq(elite.damage,10*1.15*((.85+(3.13-.85)*.95)*1.2),'elite damage')
  eq(elite.xp,7*.25*((.72+(3.66-.72)*1.3)*2*(1+.65*bonus)),'elite XP')
  p=start()
  const grunt=foe(0),titan=spawn.boss(hydra,0,0,0)
  eq(grunt.maxHp,54*.85*.7,'regular HP')
  eq(grunt.damage,10*1.15*.85,'regular damage')
  eq(grunt.xp,7*.25*.72,'regular XP')
  eq(titan.damage,60.5*1.15,'boss damage')
  eq(titan.xp,900,'boss XP')
  G.EnemyMgr.list.push(grunt,titan)
  grunt.hp/=2
  set({enemyHp:2})
  eq(grunt.hp,54*.85*.7/2*(tuned?2:1),'existing wound')
  eq(grunt.maxHp,54*.85*.7*(tuned?2:1),'existing maximum')
  eq(foe(0).hp,54*.85*.7*(tuned?2:1),'spawn HP')
  eq(titan.hp,2350,'boss HP excluded')
  set({depthStats:0,depthXp:2})
  const far=ch.scaleForDistance(40000),farBoss=spawn.boss(hydra,40000,0,0)
  eq(far.hpMult,tuned?.85:.85+(4.09-.85)*.95,'stat slope HP')
  eq(far.dmgMult,tuned?.85:.85+(3.13-.85)*.95,'stat slope damage')
  eq(farBoss.damage,60.5*1.15*(tuned?1:1.475),'stat slope boss')
  eq(far.xpMult,.72+(3.66-.72)*(tuned?2.6:1.3),'XP slope')
  eq(farBoss.xp,900*2.84,'boss XP slope excluded')
  eq(grunt.xp,7*.25*.72,'spawn snapshot')
  G.EnemyMgr.list=[]
  grunt.die(null,true)
  titan.die(null,true)
  eq(game.st.drops.length,12,'two kills and ten burst shards')
  set({enemyXp:2,bossXp:3})
  for(const d of game.st.drops) Object.assign(d,{x:0,y:0,burst:0})
  p.need=1e6
  game.tick(0,idle)
  let xp=0
  for(let i=0;i<10;i++) xp+=900*.025*1.25*(tuned?3:1)
  xp+=900*1.25*(tuned?3:1)
  xp+=7*.25*.72*1.25*(tuned?2.6:1.3)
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
  hit(damage*factor*1.45*.85,'contact',()=>enemy.update(0,p))
  hit(10,'plane hazard excluded',()=>p.hurt(10,null,{planeHazard:true,x:0,y:0}))
  const k=tuned?.45:.9,D=60.5*1.15
  // This multiplier check exercises the original 60% crater landing.
  G.Encounters.disabled.add(hydra.dex)
  try {hit(1024*.6*k,'landing',()=>boss.land(boss.warn(hydra,0,p,0),e,p))}
  finally {G.Encounters.disabled.delete(hydra.dex)}
  hit(D*.86*k,'signature',()=>{boss.cast(e,p);boss.update(e,p,1.8)})
  hit(D*k*.85,'boss contact',()=>p.hurt(e.damage,e))
  G.Projectiles.spawn({friendly:false,boss:e,dmg:e.damage*.63})
  hit(D*.63*k,'boss shot',()=>G.Combat.tick(0,p,0))
  hit(D*k,'poison strike',()=>boss.strike(e,p,e.damage,'poison'))
  set({bossDamage:2})
  hit(D*.12*.1*(.9*factor),'active venom',()=>p.update(.1,idle))
  set({playerSpeed:2})
  p.chill=1
  p.update(.125,[1,0])
  eq(p.x,p.creature.spd*p.S.spd*1.68*.68*factor*.125,'chilled movement')

  p=start()
  const st=game.st
  st.time=60
  set({bossRate:2})
  const due=tuned?78.65:97.3
  eq(enc.dueAt(st,0),due,'pending timer')
  eq(enc.lastAt(st),tuned?273.25:486.5,'final warning')
  st.time=due-.01
  spawn.update(.01,p,st)
  eq(st.boss,0,'before warning')
  st.time=due
  spawn.update(.01,p,st)
  eq(st.spawnPace,.32,'horde slowdown')
  const warning=G.EncounterProfiles[st.landing.dex]?.warning??3
  eq(st.landing.at,due+warning,'first warning')
  set({bossRate:4})
  eq(st.landing.at,due+warning,'landing unchanged')
  eq(enc.dueAt(st,1),tuned?102.975:194.6,'next interval')
  // End the random opening duel before jumping to the final wave. A live
  // duel suppresses the horde completely, even after retiming the schedule.
  enc.spawnStep(st,.01)
  eq(st.spawnPace,st.landing.encounter?.lock?0:.32,'opening warning pace')
  G.Encounters.reset(st)
  st.landing=null
  st.time=enc.lastAt(st)
  enc.spawnStep(st,.01)
  eq(st.spawnPace,.30,'final slowdown')
  reset()
  game.active=false
}

await browser(async({evaluate:ev,api,wait,send,origin})=>{
  const normalKeys=()=>ev(`Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith('manatide_dev_')))`)
  const run=tuned=>ev('('+simulation+')('+tuned+')')
  const click=id=>ev("document.getElementById('"+id+"').click()")
  async function navigate(path) {
    await ev('window.oldDocument=true')
    await send('Page.navigate',{url:origin+path})
    for(let i=0;i<150;i++) {
      if(await ev('!window.oldDocument && !!window.G?.UI?.screen')) return
      await wait(30)
    }
    throw Error('Navigation timeout')
  }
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
  console.log('PASS dev math | exact defaults, delayed hits, drops, cadence and depth')
  await ev(`G.Game.start(9,G.Regions.BY.plains)
    G.Game.trackDepth(25);G.Settings.toggle('sound');G.Summon.pull(G.Regions.BY.plains)
    G.Game.player.earnGold(60);G.Game.surrender();G.Auth.scheduleSync()
    window.dispatchEvent(new Event('online'))`)
  assert.equal(await ev('G.Auth.syncNow()'),false)
  await wait(900)
  assert.deepEqual(await normalKeys(),before)
  assert.equal(api.calls.length,calls)
  await ev(`const legacy={...G.DevMode.defaults,enemyHp:1.75}
    delete legacy.enemySpeed
    localStorage.manatide_dev_tuning_v2=JSON.stringify(legacy)
    sessionStorage.manatide_dev_mode_session='0'
    sessionStorage.manatide_dev_local_exit='1'`)
  await navigate('/?dev=1')
  assert(await ev(`G.DevMode.values.enemySpeed===1 && G.DevMode.values.enemyHp===1.75 &&
    sessionStorage.manatide_dev_mode_session==='1' && !sessionStorage.manatide_dev_local_exit`))
  assert.deepEqual(await normalKeys(),before)
  assert.equal(api.calls.length,calls)
  await navigate('/')
  assert(await ev(`G.DevMode.enabled && G.DevMode.values.enemyHp===1.75 && G.UI.screen==='menu'`))
  await ev(`G.Game.start(9,G.Regions.BY.plains);window.key=()=>window.dispatchEvent(
    new KeyboardEvent('keydown',{key:'\\x60',code:'Backquote'}));window.key()`)
  assert(await ev(`!G.Game.active && !document.querySelector('#dev-panel').hidden &&
    document.querySelectorAll('#dev-panel input[type="number"]').length===14`))
  await ev(`const num=document.querySelector('#dev-bossRate')
    num.value='6.125';num.dispatchEvent(new Event('input'))
    num.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:'Backquote'}))`)
  assert(await ev('G.DevMode.values.bossRate===6.125 && !G.DevMode.paused && G.Game.active'))
  await ev('window.key()')
  assert(await ev('G.DevMode.paused'))
  await click('dev-pause')
  assert(await ev('G.Game.active'))
  await click('dev-pause')
  assert(await ev('G.DevMode.paused'))
  // Keep the test off the operating system clipboard, including the legacy path.
  await ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,
    value:{writeText:async json=>{window.copied=JSON.parse(json)}}})`)
  await click('dev-copy')
  assert.deepEqual(await ev('window.copied'),await ev('G.DevMode.values'))
  await ev(`Object.defineProperty(navigator,'clipboard',{value:undefined})
    document.execCommand=cmd=>{window.fallback=JSON.parse(document.activeElement.value);return cmd==='copy'}`)
  await click('dev-copy')
  assert.deepEqual(await ev('window.fallback'),await ev('G.DevMode.values'))
  assert.equal(await ev('document.querySelector("#dev-copy").textContent'),'Copied!')
  await click('dev-reset')
  assert(await ev('Object.values(G.DevMode.values).length===14 && Object.values(G.DevMode.values).every(n=>n===1)'))
  await ev('window.key()')
  assert(await ev('G.Game.active'))
  await ev('G.UI.pause();window.key();window.key()')
  assert(await ev("!G.Game.active && G.UI.screen==='paused'"))
  await ev('G.UI.resume();window.key()')
  await ev(`const slider=document.querySelector('#dev-playerSpeed-slider')
    slider.value='1.35';slider.dispatchEvent(new Event('input'))`)
  assert.equal(await ev("JSON.parse(localStorage.manatide_dev_tuning_v2).playerSpeed"),1.35)
  await click('dev-exit')
  assert(await ev("G.DevMode.enabled && document.querySelector('#dev-exit').textContent==='Confirm Exit?'"))
  await click('dev-exit')
  assert(await ev(`G.Game.active && !G.DevMode.enabled && G.Game.st.devSandbox &&
    !sessionStorage.getItem('manatide_dev_mode_session') && !document.querySelector('#dev-panel')`))
  await ev(`G.Game.trackDepth(80);G.Game.surrender();G.DB.commit();G.Auth.syncNow()`)
  assert.deepEqual(await normalKeys(),before)
  assert.equal(api.calls.length,calls)
  await navigate('/')
  assert(await ev(`!G.DevMode.enabled && !document.querySelector('[id^="dev-"]') &&
    G.DevMode.values.playerSpeed===1 && G.Auth.isSignedIn()`))
  console.log('PASS dev sandbox | mid-run entry, pending sync, local keys, session, copy, pause, exit and settlement')
},{host:'manatide.test'})

await browser(async({evaluate:ev,api})=>{
  assert(await ev(`G.DevMode.enabled && document.querySelector('#dev-panel').hidden &&
    !document.querySelector('#dev-toggle').hidden && localStorage.length===0`))
  assert.equal(api.calls.length,0)
  console.log('PASS loopback | auto-enabled, collapsed, no account requests')
},{host:'127.0.0.1',signedOut:true})
