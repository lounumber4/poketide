import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

// Optional first argument is the destination for the five reference frames.
const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})

function rules() {
  const {Game:game,DevMode:dev,Spawner,Chests,EnemyMgr,UI}=G
  const check=(ok,why)=>{if(!ok) throw Error(why)}
  const eq=(a,b,why)=>check(a===b,why+' | '+a+' !== '+b)
  const close=(a,b,why)=>check(Math.abs(a-b)<1e-8,why+' | '+a+' != '+b)
  const tick=(dt=0)=>game.tick(dt,[0,0])
  const start=()=>{
    dev.set(dev.defaults)
    game.start(9,G.Regions.BY.plains)
    game.st.spawn=999
    const p=game.player
    p.moves=[]
    p.hover=true
    Object.assign(p.S,{armor:0,reduce:1,contactLess:1,ward:0,regen:0,dodge:0,xp:1})
    return p
  }
  const addBoss=(slot=0)=>{
    const boss=Spawner.boss(G.getCreature(114),180,0,slot)
    EnemyMgr.list.push(boss)
    return boss
  }
  let p=start()
  const wave=G.Enemies.TIERS[0],unit=G.getCreature(12)
  const foe=Spawner.foe(unit,0,0,wave)
  eq(foe.xp,3.5*.25*.72,'center shard')
  const far=Chests.scaleForDistance(40000)
  eq(far.hpMult,.85+(4.09-.85)*.95,'outer HP')
  eq(far.dmgMult,.85+(3.13-.85)*.95,'outer damage')
  eq(far.spawnRateMult,.9+(1.8-.9)*.4,'outer spawns')
  dev.set({depthStats:1.5,depthXp:2,spawnGrowth:0,gapDamage:2})
  const scaled=Chests.scaleForDistance(40000)
  eq(scaled.hpMult,.85+(4.09-.85)*(.95*1.5),'HP bonus')
  eq(scaled.dmgMult,.85+(3.13-.85)*(.95*1.5),'damage bonus')
  eq(scaled.bossDmgMult,1+.5*(.95*1.5),'boss damage bonus')
  eq(scaled.spawnRateMult,.90,'center spawn rate')
  eq(scaled.xpMult,.72+(3.66-.72)*2.6,'XP bonus')
  eq(Chests.underlevelMult(5000,1),1+.35*4*1.6,'gap control')
  const deep=Spawner.foe(unit,40000,0,wave)
  eq(deep.xp,3.5*.25*(scaled.xpMult*(deep.elite?2:1)),'depth shard')
  deep.x=0
  deep.die(null,true)
  dev.set({depthXp:0,enemyXp:2,bossXp:3})
  p.need=10000
  p.S.xp=1.25
  tick()
  eq(p.xp,deep.xp*1.25*2.6,'snapshot at spawn, tuning at pickup')
  const boss=addBoss()
  eq(boss.xp,900,'independent boss XP')
  game.st.drops.push({x:0,y:0,value:2,bonus:true},{x:0,y:0,value:foe.xp})
  tick()
  eq(game.st.bankedXp,foe.xp*1.25*2.6+2*1.25*3,'bank both rates')
  const total=p.xp+game.st.bankedXp
  dev.set({enemyXp:5,bossXp:5})
  boss.die(null,true)
  // Isolate the already priced bank from the new pickup burst during the fall.
  game.st.drops=[]
  for(let i=0;i<130 && game.active;i++) tick(1/60)
  check(UI.screen==='relics' && game.st.bankedXp===total-p.xp,'bank held for loot')
  document.querySelector('.boss-loot section > button:last-child').click()
  tick()
  eq(p.xp,total,'release without reapplying rates')
  eq(game.st.bankedXp,0,'bank empty')

  p=start()
  const danger=()=>document.querySelector('.depth-danger')
  for(const [x,warning,mult] of [[2499,false,1],[2500,true,1.28],[5000,true,2.12],[0,false,1]]) {
    p.x=x
    UI.hud()
    eq(!danger().hidden,warning,'warning at '+x)
    const hp=p.hp
    p.invuln=0
    p.hurt(4,null,{x,y:0})
    close(hp-p.hp,4*mult,'enemy hit at '+x)
  }
  p.x=2500
  p.levelUp()
  UI.hud()
  check(danger().hidden,'catch-up clears warning')
  p=start()
  const touch=Spawner.foe(unit,0,0,wave),loss=5*1.15*.85*1.45*.85,hp=p.hp
  touch.x=-5
  for(let i=0;i<20;i++) touch.update(0,p)
  close(hp-p.hp,loss,'one contact per crowd')
  eq(p.invuln,.55,'guard')
  eq(p.hitFlash,.12,'brief flash')
  eq(p.vx,175,'push away')
  p.update(.13,[0,0])
  check(p.x>0 && !p.hitFlash,'flash ends during guard')
  p.update(.419,[0,0])
  check(!p.hurt(10,touch) && !p.hurt(10,null,touch),'shared guard')
  p.update(.002,[0,0])
  check(p.hurt(1e6,touch),'guard expired')
  close(hp-p.hp,loss+hp*.45,'contact cap')
  p=start()
  dev.set({contactDamage:1.25,contactGrace:1.5,enemyDamage:2})
  p.S.ward=.25
  const before=p.hp
  p.hurt(touch.damage,touch)
  close(before-p.hp,loss*2*1.25,'contact tuning')
  eq(p.invuln,.55*1.5+.25,'ward added after guard')

  for(const exit of ['death','retire','restart']) {
    p=start()
    addBoss()
    const st=game.st
    st.drops.push({x:0,y:0,value:23})
    game.grantLevels(1)
    tick()
    check(st.bankedXp===23*1.3 && p.level===1 && UI.screen==='run','queued during duel')
    if(exit==='death') {p.hurt(1e6);tick()}
    if(exit==='retire') {UI.pause();document.querySelector('#retire').click()}
    if(exit!=='restart') check(st.over && !st.bankedXp && !st.grants,'cleared on '+exit)
    p=start()
    check(!game.st.bankedXp && !game.st.grants && !p.xp && p.level===1,'fresh run')
  }
  // Stagger the last two deaths. Neither a ready chest nor a grant may
  // stall the surviving boss, and the clear milestone must preserve the bank choices.
  const st=game.st
  Object.assign(st,{time:G.BossEncounter.lastAt(st)+6,boss:5})
  const older=addBoss(3),final=addBoss(4)
  older.die(null,true)
  st.drops=[{x:0,y:0,value:12}]
  game.grantLevels(1)
  for(let i=0;i<130;i++) tick(1/60)
  check(st.time>G.BossEncounter.lastAt(st)+8 && st.rewards.length===1 && st.bankedXp===12*1.3 && UI.screen==='run','overlap')
  Object.assign(final,{burn:1,scorch:3,hp:1,dot:0})
  tick(1/60)
  st.drops=[]
  for(let i=0;i<155 && game.active;i++) tick(1/60)
  for(const boss of [older,final]) {
    check(UI.screen==='relics' && st.slain===boss.c.name && p.level===1 &&
      st.bankedXp===12*1.3 && st.grants===1,'deferred chest '+boss.slot)
    document.querySelector('.boss-loot section > button:last-child').click()
    tick()
  }
  check(st.firstClear && !st.over && UI.screen==='levelup' && p.level===2 && p.xp===12*1.3,'the clear milestone grant')
  document.querySelector('.choice').click()
  tick()
  check(UI.screen==='levelup' && p.level===3 && p.xp===12*1.3-11,'the clear milestone bank')
  document.querySelector('.choice').click()
  tick()
  check(UI.screen==='run' && !st.rewards.length && st.bossChests===2,'both chests consumed')
  game.surrender()
}

// Hold a seeded, walkable chest site while the actual sprite sheets decode.
async function scene(duel) {
  const {Game:game,Chests,Spawner,EnemyMgr,UI}=G
  const plane=G.Regions.BY.tides
  game.start(1,plane)
  const p=game.player,st=game.st
  G.World.reset(plane,722)
  Chests.reset(plane)
  for(let i=1;i<5;i++) p.levelUp()
  G.FX.clear()
  Object.assign(st,{time:G.Enemies.BOSS_SLOTS[0].at+(duel?6:-12),nextFormation:999,spawn:99,boss:duel?1:0,orbs:2})
  p.x=16000
  Chests.update(p,st)
  const ch=Chests.active.find(c=>c.dist>15100 && c.dist<17300)
  Object.assign(p,{x:ch.x-(duel?40:200),y:ch.y-(duel?8:120),kills:218,gold:64,xp:21,hp:p.maxHp*.85})
  p.S.xp=1
  p.moves[0].t=30
  if(duel) {
    const site=G.BossCombat.warn(G.getCreature(226),0,p,st.time-3)
    st.landing={...site,x:p.x+244,y:p.y+40}
    game.tick(0,[0,0])
    const boss=EnemyMgr.list.find(e=>e.boss)
    Object.assign(boss,{age:3,trail:.76,hp:boss.maxHp*.69})
    G.FX.clear()
    st.drops.push({x:p.x,y:p.y,value:100})
  }
  for(const [dex,x,y] of [[33,-335,-72],[25,-180,148],[26,-230,-122],[29,68,172],
    [28,295,198],[32,118,-104],[27,-145,34],[34,-320,184]]) {
    if(duel && x===118) continue
    const e=Spawner.foe(G.getCreature(dex),p.x+x,p.y+y,G.Enemies.TIERS[2])
    EnemyMgr.list.push(e)
  }
  for(const [x,y] of [[-316,56],[-110,105],[-135,-65],[98,112],[340,83],[75,-62]])
    st.drops.push({x:p.x+x,y:p.y+y,value:3})
  game.tick(0,[0,0])
  if(duel) {
    UI.level()
    UI.shop(true)
    UI.shop(false,ch)
    if(!ch.lockUntil || Chests.canOpen(ch,p,st) || Chests.claim(ch,p,st) || ch.opened ||
        p.gold!==64 || st.orbs!==2 || !game.active || p.level!==5 || p.xp!==21 || st.bankedXp!==130)
      throw Error('Duel opened a chest, applied XP or paused play')
  }
  game.active=false
  await Promise.all([p,...EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
  game.active=true
  game.draw()
  game.active=false
  await document.fonts.ready
  await Promise.all([...document.querySelectorAll('#hud img')].map(img=>img.decode()))
  await Promise.all(document.querySelector('#depth-badge').getAnimations().map(a=>a.finished))
  game.active=true
  game.draw()
  game.active=false
}

function layout(duel) {
  const $=s=>document.querySelector(s)
  if(!$('.depth-danger').innerText.includes('LVL 5 vs DEPTH 7') || $('.depth-danger').hidden)
    throw Error('Missing warning')
  if(duel!==!!$('.boss-hud') || duel===$('.xp-bank').hidden ||
      (duel && !$('.xp-bank').innerText.includes('Banked XP · 130 · 2 queued'))) throw Error('Bank HUD')
  const rects=[]
  for(const el of document.querySelectorAll('.vitals,.boss-hud,#hud button,#depth-badge,#dev-dock,#dev-panel:not([hidden])')) {
    const r=el.getBoundingClientRect()
    if(!r.width || r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight || el.scrollWidth>el.clientWidth)
      throw Error('HUD bounds '+(el.id||el.className))
    for(const a of rects) if(r.left<a.right && r.right>a.left && r.top<a.bottom && r.bottom>a.top)
      throw Error('HUD overlap '+(el.id||el.className))
    rects.push(r)
  }
}

function defeat() {
  const {Game:game,UI,EnemyMgr,Chests}=G
  game.active=true
  const p=game.player,st=game.st,boss=EnemyMgr.list.find(e=>e.boss)
  const ch=Chests.nearest(p)
  Object.assign(boss,{hp:1,burn:1,scorch:5,dot:0})
  game.tick(1/60,[0,0])
  if(!boss.dead || st.bankedXp!==130 || UI.screen!=='run' || p.level!==5) throw Error('Hold bank during fall')
  // Keep this two-choice fixture independent of the flying boss XP.
  st.drops=[]
  for(let i=0;i<130 && game.active;i++) game.tick(1/60,[0,0])
  if(!document.querySelector('.boss-loot .prize') || st.rewards.length || st.bankedXp!==130 ||
      ch.opened || p.level!==5) throw Error('Missing boss relic')
  const items=()=>Object.values(p.items).reduce((a,b)=>a+b,0),before=items()
  const time=st.time
  Array.from(document.querySelectorAll('.boss-loot .grid button')).find(b=>!b.innerText.includes('Scholar Coil')).click()
  if(items()!==before+1 || !game.active) throw Error('Boss chest claim')
  game.tick(1/60,[0,0])
  if(st.time!==time || st.bankedXp || UI.screen!=='levelup' || p.level!==6 ||
      p.xp!==151-G.Player.xpNeeded(5) || !Chests.canOpen(ch,p,st)) throw Error('First queued choice')
}

function finishQueue() {
  const {Game:game,UI,Chests}=G
  const p=game.player,st=game.st,ch=Chests.nearest(p),time=st.time
  const choose=()=>document.querySelector('.levelup .choice,.relics .grid button').click()
  choose()
  game.tick(1/60,[0,0])
  if(UI.screen!=='levelup' || p.level!==7 || st.time!==time ||
      p.xp!==151-G.Player.xpNeeded(5)-G.Player.xpNeeded(6)) throw Error('Second choice or XP remainder')
  choose()
  game.tick(0,[0,0])
  if(UI.screen!=='relics' || ch.opened) throw Error('World chest unavailable')
  const gold=p.gold,cost=Chests.price()
  choose()
  if(!ch.opened || st.orbs!==3 || p.gold!==gold-cost || Chests.claim(ch,p,st)) throw Error('World chest debit')
  game.surrender()
}

await browser(async({evaluate:ev,send,wait,api})=>{
  const run=(fn,arg=false)=>ev('('+fn+')('+arg+')')
  async function capture(name,w=1280,h=800) {
    await wait(250)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const png=Buffer.from(data,'base64')
    assert.equal(png.readUInt32BE(16),w)
    assert.equal(png.readUInt32BE(20),h)
    if(output) writeFileSync(join(output,name+'.png'),png)
  }
  await ev(`let seed=313
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    G.Regions.recordDepth('tides',8)`)
  await run(scene)
  await run(layout)
  await capture('desktop-underleveled')
  await run(scene,true)
  await run(layout,true)
  await capture('desktop-boss-banked-xp')
  await run(defeat)
  await capture('desktop-post-boss-levelup')
  await run(finishQueue)
  console.log('PASS Phase 1 | boss lock, bank and remainder, consecutive choices, paid and free chests')
  await ev('G.Auth.syncNow()')
  const calls=api.calls.length
  const saves=()=>ev("Object.entries(localStorage).filter(([k])=>!k.startsWith('manatide_dev_'))")
  const before=await saves()
  await ev(`history.pushState(null,'','/?dev=1')
    window.dispatchEvent(new PopStateEvent('popstate'))`)
  assert(await ev('G.DevMode.enabled && G.DevMode.sandbox'))
  await run(rules)
  console.log('PASS Phase 1 | XP and Dev rates, depth, gap warning, contact guard, resets and overlapping bosses')
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await run(scene,true)
  await run(layout,true)
  await capture('phone-hud',390,844)
  await ev("G.Game.active=true;document.querySelector('#dev-toggle').click()")
  await run(layout,true)
  await ev("document.querySelector('#dev-close').click();G.Game.active=false")
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
  await run(scene,true)
  await run(layout,true)
  assert(await ev(`G.Game.active=true
    document.querySelector('#dev-toggle').click()
    const input=document.querySelector('#dev-contactDamage')
    input.value='1.25'
    input.dispatchEvent(new Event('input'))
    input.scrollIntoView({block:'center'})
    G.DevMode.paused && G.DevMode.values.contactDamage===1.25 && G.Game.st.bankedXp===130`))
  await run(layout,true)
  await capture('desktop-dev-mode')
  await ev("document.querySelector('#dev-close').click();G.Game.surrender();G.Auth.syncNow()")
  await wait(850)
  assert.deepEqual(await saves(),before)
  assert.equal(api.calls.length,calls)
  console.log('PASS Phase 1 | 1280x800 and 390x844, Dev Mode tuning, no local or cloud save writes')
})
