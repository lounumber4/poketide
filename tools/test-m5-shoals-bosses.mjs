import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {watchBossArt} from './boss-attack-check.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

const specs=[
  [226,102,'Bb Mixolydian',11,-2,'breaker','breach']
]
const {G,start}=harness()
const {Game:g,Encounters:E,Spawner:S,EnemyMgr:M,Projectiles:P}=G
const plane=G.Regions.BY.tides,dt=1/60,idle=[0,0],east=[1,0]
G.Input={reset(){}}
const poses=new Set()
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const stage=d=>d.stage?.name
function step(axis=idle) {
  const d=g.st.encounter
  if(d) {
    assert(!d.stage.call && !d.stage.zones)
    for(const b of d.owner?d.bodies:d.site.preview) {
      const p=G.BossEffects.pose(d,b)
      assert(p.sx>0&&p.sy>0&&Number.isFinite(p.lean+p.recoil))
      poses.add(p.state)
    }
  }
  g.tick(dt,axis)
}
function frames(n,axis) {for(let j=0;j<n;j++) step(axis)}
function until(d,s,axis=idle) {
  for(let i=0;i<900&&stage(d)!==s;i++) step(axis)
  assert.equal(stage(d),s,d.dex+' expected '+s+', got '+stage(d))
}
function enter(id,practice=true,setup=()=>{}) {
  if(practice) g.practice(plane,G.STARTERS[0],G.getCreature(id))
  else {
    const {p,st}=start(1,2,0,0)
    const slot=G.Enemies.enemies.tides.bosses.findIndex(pool=>pool.includes(id))
    assert(slot>=0)
    Object.assign(st,{time:G.BossEncounter.dueAt(st,slot)-dt,boss:slot,spawn:999,nextFormation:999,nextHunt:999})
    p.signature.t=500
    setup(p,st)
    const draw=S.drawBoss
    S.drawBoss=pool=>{assert(pool.includes(id));return id}
    try {step()} finally {S.drawBoss=draw}
  }
  const {st,player:p}=g
  p.signature.t=p.invuln=500
  p.S.dodge=p.S.regen=0
  const d=st.encounter
  assert(d&&st.landing.encounterId===d.id&&d.dex===id)
  assert(!st.spawnLocks?.size && !d.lock)
  assert.equal(!!d.plan.clearNearby,false)
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,1)
}
function shift(d) {
  d.owner.hp=d.owner.maxHp*.5
  d.owner.hurt(1)
  assert.equal(stage(d),'phase2_burst')
  assert.equal(d.phase,2)
  frames(44)
  assert.equal(stage(d),'phase2_burst')
  step()
}
const put=(p,q)=>Object.assign(p,E.pos(q))
const profiles=JSON.parse(readFileSync('content/boss-encounters.json')).filter(p=>specs.some(([id])=>id===p.dex))
assert.equal(profiles.length,1)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,1)
assert.equal(new Set(profiles.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,4)
for(const [id,bpm,mode,delta,transpose,a,b] of specs) {
  const data=E.profile(id),m=data.musicProfile
  assert.deepEqual(data,profiles.find(q=>q.dex===id))
  assert.deepEqual([m.bpm,m.keyMode,m.phase2.bpmDelta,m.phase2.transpose],[bpm,mode,delta,transpose])
  for(const practice of [false,true]) {
    let foe,wall
    const d=enter(id,practice,(p,st)=>{
      wall=G.Routes.nearby(p.x,p.y,300)[0]
      assert(wall&&!G.World.floor(wall.x,wall.y))
      foe=S.spawn(p.x+110,p.y,0,true)
      G.Hazards.zone(p,p.x,p.y,88,20,'u')
      G.Shoals.tick(st,p,dt)
      st.shoals.next=0
    })
    const {p,st}=d
    assert.equal(G.Hazards.zones.length,practice?0:1)
    if(foe) assert(!foe.yielding&&E.dist(foe,p)<120&&!G.World.floor(wall.x,wall.y))
    const remaining=d.remaining
    g.active=false;frames(10);close(d.remaining,remaining);g.active=true
    land(d)
    until(d,a)
    until(d,b)
    shift(d)
    assert.equal(stage(d),a)
    until(d,b)
    assert(!st.spawnLocks?.size && st.spawnPace===1)
    if(practice) assert(!G.Hazards.zones.length && !G.Hazards.campTime)
    const e=d.owner,f=d.bodies.at(-1)
    e.hp=1;e.pressure=0
    f.hurt(200);f.hurt(200)
    assert(d.ended&&!st.encounter&&!d.cage&&!st.spawnLocks?.size&&!d.stage)
    if(practice) {
      assert.equal(st.arena.result,'win')
      assert.equal(st.arena.streak,1)
      assert.equal(st.falls.length+st.drops.length+p.kills,0)
      frames(73)
      assert.equal(g.st.landing.dex,id)
      g.leavePractice()
    } else {
      assert(!foe.dead&&!foe.yielding&&!G.World.floor(wall.x,wall.y))
      assert.equal(st.bossesSlain,1)
      assert.equal(st.falls.length,1)
      assert.equal(p.kills,1)
      assert.equal(p.heldBossItem,G.BossItems.items[id])
      assert(S.spawn(0,0,0))
      G.Hazards.zone(p,p.x,p.y,55,12,'u')
      assert(G.Hazards.zones.length>=1)
      frames(165)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Shoals | Rillovar run and practice rematch, live terrain, timing, resets and single rewards')

// The entire passing wave must only charge once.
for(const [id] of specs) {
  const d=enter(id),p=d.p
  land(d)
  p.invuln=0
  for(let i=0;i<600&&p.hp===p.maxHp;i++) step()
  const loss=(p.maxHp-p.hp)/p.maxHp
  assert(loss>.1&&loss<=.32+1e-8,id+' idle damage '+loss)
  const hp=p.hp
  frames(35)
  close(p.hp,hp)
}

// Park a wave under another visit. The old stage must not resume mid-attack.
{
  const d=enter(226,false),{p,st}=d
  land(d);until(d,'wave')
  const hp=d.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(226),1,p,st.time)
  const second=st.encounter
  assert(d.parked&&!d.stage&&!st.spawnLocks?.size)
  until(second,'breaker')
  second.owner.die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&!st.spawnLocks?.size)
  close(d.owner.hp,hp)
  until(d,'breaker')
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks?.size)
}
// Both the body and the splash travel to the locked breach. Moving
// away from it avoids the impact without a flooded floor or breath tax.
for(const practice of [true,false]) {
  const d=enter(226,practice),{p}=d
  land(d)
  until(d,'breach')
  assert(!d.flood&&!d.plan.water)
  const target=E.pos(d.breach)
  until(d,'submerge')
  const home=E.pos(d.owner)
  frames(20)
  assert(E.dist(home,d.owner)>8&&E.dist(target,d.owner)<E.dist(home,target))
  put(p,target);p.invuln=0
  until(d,'gap')
  assert(p.hp<p.maxHp && (!practice || !p.drowning))
}
for(const sign of [-1,1]) {
  const d=enter(226),p=d.p
  land(d)
  p.hover=false;p.chill=12;p.invuln=0
  put(p,E.at(d.anchor,0,300*sign))
  E.contain(p)
  close(Math.abs(p.x-d.anchor.x),174-p.r)
  shift(d)
  for(const wall of ['breaker','undertow']) {
    assert.equal(stage(d),wall)
    frames(24)
    while(stage(d)===wall) step(Math.abs(d.gapX-p.x)>3?[Math.sign(d.gapX-p.x),0]:idle)
    assert(Math.abs(p.x-d.gapX)<=42-p.r)
    while(stage(d)==='wave') step()
    close(p.hp,p.maxHp)
  }
  until(d,'breach')
  put(p,E.at(p,Math.PI/2,102))
  until(d,'exposed')
  close(p.hp,p.maxHp)
}
for(const pose of ['enter','windup','charge','phase2_burst']) assert(poses.has(pose),pose)
console.log('PASS counterplay | both chilled gates, breach, single hit and handoff')

// Use the ordinary starting build and only movement input to finish each duel.
{
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  for(const [id] of specs) for(const hero of G.STARTERS) {
    g.practice(G.Regions.BY.tides,hero,G.getCreature(id))
    const {st,player:p}=g
    for(let i=0;!st.arena.result&&i<660*60;i++) g.tick(dt,evade(G,p,st,idle))
    assert.equal(st.arena.result,'win',id+' vs '+hero.name+' after '+st.time)
    assert.equal(st.arena.streak,1)
    g.leavePractice()
  }
}
console.log('PASS 5/5 movement-only practice wins')

// Real Canvas and Web Audio. browser.mjs launches Chrome headless and muted
// and fails the test on page errors, console warnings and network failures.
function scenes() {
  const {Game:g,Audio:A,Settings}=G,plane=G.Regions.BY.tides
  g.frameStep=()=>{}
  Settings.set('sound',true)
  Settings.set('musicVolume',.4)
  Settings.set('sfxVolume',.4)
  A.unlock()
  const c=document.querySelector('#field').getContext('2d')
  const text=c.fillText
  let d,labels=[],audio=[]
  const play=A.playBossSfx
  A.playBossSfx=(...args)=>{
    const result=play(...args)
    if(result&&!result.impact) audio.push(result)
    return result
  }
  const check=(ok,msg)=>{if(!ok) throw Error([d?.dex,d?.stage?.name,msg].join(' '))}
  c.fillText=function(t,...args) {labels.push(String(t));return text.call(c,t,...args)}
  function render() {
    labels=[]
    const n=window.attacks.frames
    g.draw()
    check(window.attacks.frames===n+1,'missing attack pass')
    const s=d.stage.name,w=c.canvas.width,h=c.canvas.height
    const hud=document.querySelector('.boss-cue')
    check(!d.stage.call&&!hud?.textContent,'unexpected HUD cue')
    check(!labels.some(t=>/[a-z]+\s+[a-z]+/i.test(t)),'words on canvas '+labels)
    const bars=document.querySelectorAll('.boss-hud,.arena-foe .arena-bar')
    check(bars.length===1,'owner meter')
    const life=parseFloat(bars[0].style.getPropertyValue('--life'))
    if(d.owner) check(Math.abs(life-100*d.owner.hp/d.owner.maxHp)<.001,'owner HP')
    if(!d.st.arena) check(!d.st.panX&&!d.st.panY,'unexpected camera pan')
    if(s==='wave') check(Math.abs(d.gapX-d.anchor.x)+42<=174&&!d.flood,'open wave')
    if(s==='spark') check(d.bolt.head,'flying spark')
    if(s==='surge'||s==='volley') check(d.lanes.every(l=>l.head),'flying shards')
    if(s==='crash') check(d.stage.weapons.shots.length>8,'clock fragments')
    if(s==='blades') check(d.blades.every(l=>l.tip),'flying blades')
    const info=A.inspect(),m=d.profile.musicProfile,deck=info.decks.at(-1)
    check(info.music>0&&deck?.bpm===m.bpm+(d.second?m.phase2.bpmDelta:0),'tempo')
    check(deck.root===m.rootMidi+(d.second?m.phase2.transpose:0),'pitch')
    check(!d.owner||info.pumping,'music clock')
    check(info.voices<=48&&info.musicVoices<=24,'voice budget')
    return true
  }
  function open(id,practice) {
    Settings.set('reduceMotion',practice)
    audio=[]
    if(practice) g.practice(plane,G.STARTERS[0],G.getCreature(id))
    else {
      g.start(G.STARTERS[0].dex,plane)
      g.st.spawn=999
      // Force the usual locked-chest prompt under the player.
      const chest=G.Chests.nearest(g.player)
      Object.assign(chest,{x:g.player.x,y:g.player.y})
      const slot=G.Enemies.enemies.tides.bosses.findIndex(pool=>pool.includes(id))
      g.st.landing=G.BossCombat.warn(G.getCreature(id),slot,g.player,0)
    }
    g.player.invuln=g.player.signature.t=999
    d=g.st.encounter
    return seek('enter',.56)
  }
  function seek(name,k=.55,shift=false) {
    if(shift) {d.owner.hp=d.owner.maxHp*.5;d.owner.hurt(1)}
    for(let i=0;i<800;i++) {
      const s=d.stage.name
      if(s===name&&d.k>=k) {
        if(d.bodies.length>1&&!d.second) d.bodies[1].hurt(12)
        return render()
      }
      let axis=[0,0]
      if(d.dex===226&&s==='breaker'&&d.k<.36) axis=[0,1]
      if(d.dex===226&&s==='wave'&&!d.second&&d.p.x<d.anchor.x+92) axis=[1,0]
      g.tick(1/60,axis)
    }
    check(false,'missed '+name)
  }
  function finish() {
    for(const cue of ['enter','a','b','phase2']) {
      const v=audio.find(q=>q.bossId===d.dex&&q.cue===cue)
      check(v&&v.recipe===d.profile.sfxProfile[cue].recipe,'SFX '+cue)
    }
    check(!A.playBossSfx(d.dex,'a',{owner:d.id,generation:-1,run:d.st}),'stale SFX')
    d.owner.die(null,true)
    g.draw()
    check(!g.st.encounter&&!g.st.spawnLocks?.size,'release')
    return true
  }
  return {open,seek,finish}
}
const capture=process.argv.includes('--capture')
if(capture) mkdirSync('artifacts/shoals',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.attacks=('+watchBossArt.toString()+')();true')
  await ev('window.shoals=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,...[226].map(id=>G.Sprites.bossKey(id))])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const practice of [false,true]) for(const [id,,,,,a,b] of specs) {
      await ev('shoals.open('+id+','+practice+')')
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        writeFileSync('artifacts/shoals/'+[width,practice?'practice':'run',id,name].join('-')+'.png',png)
      }
      const stages=[a,'wave',b,'submerge']
      for(const s of stages) {
        await ev('shoals.seek("'+s+'")')
        if(s!==a) await shot(s)
      }
      await ev('shoals.seek("phase2_burst",.38,true)')
      const next='undertow'
      await ev('shoals.seek("'+next+'",.68)')
      await shot(next+'-phase2')
      await ev('shoals.finish()')
    }
    console.log('PASS',width+'x'+height,'| 2 run/practice renders, two phases, 4 synthesized cues, weapon art and single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
