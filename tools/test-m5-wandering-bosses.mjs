import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'
import {challenge} from './boss-sandbox.mjs'

const specs=[
  [228,124,'Ab Lydian',12,1,'skewer','banquet','thrust',1.8],
  [221,138,'C whole tone',10,-2,'thunder','splitSky','splitSky',1.55],
  [113,100,'Bb Locrian',14,1,'rail','mass','pivot',2.05],
  [114,130,'C Lydian',12,5,'rain','starfall','comet',2.3],
  [231,76,'C# Locrian',18,-1,'belt','eclipse','outward',2.4]
]
const {G,start}=harness()
const {Game:g,Encounters:E,Spawner:S,EnemyMgr:M,Projectiles:P}=G
const plane=G.Regions.BY.wilds,dt=1/60,idle=[0,0],east=[1,0]
G.Input={reset(){}}
const poses=new Set()
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const stage=d=>d.stage?.name
function step(axis=idle) {
  const d=g.st.encounter
  if(d) {
    assert(!d.stage.call && d.stage.zones<=3)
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
    const {p,st}=start(4,5,0,0)
    const slot=G.Enemies.enemies.wilds.bosses.findIndex(pool=>pool.includes(id))
    assert(slot>=0)
    Object.assign(st,{time:G.BossEncounter.dueAt(st,slot)-dt,boss:slot,spawn:999,nextFormation:999})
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
  assert(st.spawnLocks.has(d.id)&&d.lock)
  assert.equal(!!d.plan.wipe,id===231)
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,d.dex===228?2:1)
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

const profiles=['encounters','boss-encounters'].flatMap(name=>JSON.parse(readFileSync('content/'+name+'.json')))
assert.equal(profiles.length,30)
assert.equal(new Set(profiles.map(p=>p.plan)).size,30)
const visitors=profiles.filter(p=>specs.some(([id])=>id===p.dex))
assert.equal(visitors.length,5)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,profiles.length)
assert.equal(new Set(visitors.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,20)
for(const [id,bpm,key,delta,transpose,a,b,next,exposed] of specs) {
  const profile=E.profile(id),m=profile.musicProfile
  assert.deepEqual(profile,visitors.find(p=>p.dex===id))
  assert.deepEqual([m.bpm,m.keyMode,m.phase2.bpmDelta,m.phase2.transpose],[bpm,key,delta,transpose])
  close(profile.exposed,exposed)
  assert.equal(profile.tags.includes('friendly-fire'),id===231)
  assert.equal(profile.tags.includes('spawn-lock'),true)
  for(const practice of [false,true]) {
    let foe,wall,trap,lash
    const d=enter(id,practice,(p,st)=>{
      wall=G.Routes.nearby(p.x,p.y,335).find(q=>E.dist(q,p)<335)
      assert(wall&&!G.World.floor(wall.x,wall.y))
      foe=S.spawn(p.x+110,p.y,0,true)
      foe.elite=true
      trap={...E.pos(p),type:'briars',slow:.5,armed:true,age:2,r:42,wind:1,life:3}
      G.Environment.traps.push(trap)
      lash={...E.pos(p),key:'g',r:44,age:.8,wind:1.03,theme:G.Hazards.themes.g,planeHazard:true}
      G.Environment.lashes.push(lash)
      G.Hazards.zone(p,p.x,p.y,72,22,'g')
      G.Forest.tick(st,p,dt)
      st.forest.next=0
      st.forest.fields.push({owner:foe})
    })
    const {p,st}=d
    assert(!G.Hazards.zones.length&&!S.spawn(0,0,0))
    if(foe) {
      assert(foe.yielding&&E.dist(foe,p)>404&&G.World.floor(wall.x,wall.y))
      assert(!G.Environment.traps.includes(trap)&&!G.Environment.lashes.includes(lash))
    }
    const left=d.remaining
    g.active=false;frames(10);close(d.remaining,left);g.active=true
    land(d)
    assert(!S.minion(d.owner,0,0)&&!S.summon(d.owner,177,0,0))
    until(d,a)
    p.invuln=0
    for(let j=0;j<500&&p.hp===p.maxHp;j++) step()
    const loss=(p.maxHp-p.hp)/p.maxHp
    assert(loss>.1&&loss<=.32+1e-8,id+' idle damage '+loss)
    const hp=p.hp
    frames(35);close(p.hp,hp)
    p.invuln=500
    if(d.cue!=='b') until(d,b)
    shift(d)
    until(d,next)
    assert(!st.forest.marks.length&&!st.forest.fields.length)
    assert(!G.Hazards.zones.length&&!G.Hazards.campTime&&st.spawnLocks.size===1)
    const e=d.owner,f=d.bodies.at(-1)
    e.hp=1;e.pressure=0
    f.hurt(200);f.hurt(200)
    assert(d.ended&&!st.encounter&&!d.stage&&!st.spawnLocks.size&&!d.bodies.length)
    if(practice) {
      assert.equal(st.arena.result,'win')
      assert.equal(st.arena.streak,1)
      assert.equal(st.falls.length+st.drops.length+p.kills,0)
      frames(73)
      assert.equal(g.st.landing.dex,id)
      g.leavePractice()
    } else {
      assert(!foe.dead&&!foe.yielding&&!G.World.floor(wall.x,wall.y))
      assert(G.Environment.traps.includes(trap)&&!trap.armed&&!trap.age)
      assert(G.Environment.lashes.includes(lash)&&!lash.age)
      assert.equal(st.bossesSlain,1)
      assert.equal(st.falls.length,1)
      assert.equal(p.kills,1)
      assert.equal(p.heldBossItem,G.BossItems.items[id])
      assert(S.spawn(0,0,0))
      G.Hazards.zone(p,p.x,p.y,55,12,'g')
      assert.equal(G.Hazards.zones.length,1)
      st.forest.next=0
      step()
      assert(st.forest.marks.length)
      frames(164)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Wandering | 5 scheduled runs + 5 rematches, locked courts, hazards restored, bounded hits, single rewards')

function ordinary(q) {
  const e=new G.Enemy(G.getCreature(38),q.x,q.y,{hp:100,spd:100,dmg:6,xp:80})
  e.speed=0
  e.cool=100
  M.list.push(e)
  return e
}
function shot(d,type) {
  return P.spawn({...E.pos(d.owner),hits:new Set(),pierce:1,
    m:{...G.Moves.instance('helio-thread'),type}})
}
function solve(d) {
  until(d,'exposed')
  close(d.remaining,d.profile.exposed)
  assert(d.bodies.every(b=>b.exposed))
}
function duel(id,name) {
  const d=enter(id)
  land(d);until(d,name)
  return d
}

// Hosts share every weapon debit. There is no changing table width
// or compulsory aisle, and a second blink leads the second frenzy cut.
{
  const d=duel(228,'skewer'),{p}=d
  assert.equal(d.stage.marks.length,2)
  const hp=d.owner.hp,bolt=shot(d,'w')
  step()
  assert(d.owner.hp<hp&&bolt.hits.has(d.owner)&&!d.course)
  close(d.bodies[1].hp,d.owner.hp)
  until(d,'thrust')
  for(const l of d.stage.marks) assert(G.EncounterActions.covers(l,p))
  until(d,'banquet')
  assert.equal(d.half,190)
  put(p,E.at(d.anchor,Math.PI,142))
  solve(d)
  until(d,'recover');shift(d)
  until(d,'banquet')
  const first=d.blink.body
  until(d,'blink')
  assert.notEqual(d.blink.body,first)
  until(d,'banquet')
  const blade=d.stage.marks[0]
  put(p,E.at(blade,blade.a+Math.PI/2,88))
  solve(d)
  assert.equal(d.half,190)
  g.leavePractice()
}

// Each bolt retargets between tells, never during one. A reversal has
// no effect on the volley count or the cross after the blink.
for(const second of [false,true]) {
  const d=duel(221,'thunder'),{p}=d
  if(second) shift(d)
  for(let i=0;i<(second?3:2);i++) {
    const m=d.stage.marks[0]
    const start=E.pos(p)
    frames(18,i%2?[-1,0]:east)
    close(E.dist(m,start),0)
    while(d.stage.marks?.[0]===m) step()
  }
  assert.equal(stage(d),'gap')
  until(d,'splitSky')
  const [a,b]=d.stage.marks
  assert(d.blink&&!d.knots&&!d.thread)
  assert(G.EncounterActions.covers(a,p)&&G.EncounterActions.covers(b,p))
  put(p,E.at(p,E.angle(a.from,a.to)+.69,108))
  p.invuln=0
  solve(d)
  close(p.hp,p.maxHp)
  g.leavePractice()
}

// A quarter-turn is harmless. The Keel blocks the pull while the red
// disk and outer annulus still share one damage ledger.
{
  const d=duel(113,'rail'),{p}=d
  put(p,d.wells[0])
  p.invuln=0
  until(d,'gap')
  assert(p.hp<p.maxHp)
  p.invuln=500
  put(p,d.anchor)
  shift(d)
  until(d,'rail')
  close(d.axis,Math.PI/2)
  until(d,'mass')
  const [core,band]=d.stage.marks
  assert(core.r===82&&band.inner===174&&band.r===248)
  put(p,E.at(core,0,128))
  frames(6);close(E.dist(p,core),124.8)
  G.BossItems.give(p,{dex:226})
  assert(G.BossItems.activate()&&G.BossItems.is(p,'keel'))
  const q=E.pos(p)
  p.invuln=0
  const hp=p.hp
  solve(d)
  close(p.hp,hp)
  close(E.dist(q,p),0)
  close(d.remaining,2.05)
  g.leavePractice()
}

// The next comet targets the runner, independent of spell color. A
// straight step between the pillars is enough to expose the titan.
for(const second of [false,true]) {
  const d=duel(114,'rain'),{p}=d
  if(second) shift(d)
  assert(!d.pads&&!d.choices&&d.cage)
  const drops=d.stage.marks
  assert.equal(drops.length,second?3:2)
  const hp=d.owner.hp
  shot(d,'w');shot(d,'r');step()
  assert(d.owner.hp<hp&&drops===d.stage.marks)
  put(p,E.at(d.anchor,Math.PI/2,100))
  until(d,'comet')
  close(E.dist(d.stage.marks[0],p),0)
  until(d,'starfall')
  const lanes=d.stage.marks
  assert.equal(lanes.length,second?3:2)
  const a=E.angle(lanes[0].from,lanes[0].to)
  put(p,E.at(p,a-Math.PI/2,74))
  p.invuln=0
  solve(d)
  close(p.hp,p.maxHp)
  g.leavePractice()
}

// The entrance still consumes only ordinary creatures without credit.
// Both lunar apertures stay open on both passes without a deposit.
{
  let victim,elite
  const d=enter(231,false,p=>{
    victim=ordinary(E.at(p,0,142))
    elite=ordinary(E.at(p,0,80));elite.elite=true
    G.BossItems.give(p,{dex:226})
  })
  const {p,st}=d
  const inventory=()=>JSON.stringify([p.items,p.heldBossItem,p.moves.map(m=>m.id),p.gold,p.kills])
  const before=inventory()
  land(d)
  assert(victim.dead&&!elite.dead&&!st.drops.length&&!d.void&&!d.saved)
  until(d,'belt')
  put(p,E.at(d.anchor,0,145))
  p.invuln=0
  until(d,'gap')
  assert(!d.belt&&p.hp<p.maxHp)
  p.invuln=500
  shift(d)
  until(d,'eclipse')
  assert(G.EncounterActions.covers(d.stage.marks[0],p))
  until(d,'return')
  put(p,E.at(d.anchor,d.belt.gaps[0],134))
  p.invuln=0
  const hp=p.hp
  until(d,'outward')
  while(stage(d)==='outward') {
    assert.equal(d.belt.gaps.length,2)
    close(Math.sin(d.belt.half)*2*d.belt.r,82)
    step()
  }
  assert.equal(stage(d),'exposed')
  close(p.hp,hp)
  assert.equal(inventory(),before)
  assert(!st.aperture)
  g.surrender()
}
// Check both sides of a radial lip at the moment the moving belt
// crosses the player. The player's radius counts even inside the gap.
for(const inside of [true,false]) {
  const d=duel(231,'belt'),{p}=d
  const a=d.belt.gaps[0]+(inside?.06:.29)
  put(p,E.at(d.anchor,a,130))
  p.invuln=0
  until(d,'gap')
  assert.equal(p.hp===p.maxHp,inside)
  assert(!d.belt&&d.paid<=p.maxHp*.32+1e-6)
  g.leavePractice()
}
{
  const d=enter(231,false),{p,st}=d
  land(d);until(d,'inward')
  const hp=d.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(228),1,p,st.time)
  const next=st.encounter
  assert(d.parked&&!d.stage&&!d.cage&&!d.belt)
  until(next,'skewer')
  next.bodies[1].die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&st.spawnLocks.has(d.id))
  close(d.owner.hp,hp)
  until(d,'belt')
  assert(d.belt.gaps.length===2&&d.cage&&!d.void)
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks.size)
}
assert.deepEqual([...poses].sort(),['enter','idle','hover','windup','cast','charge','teleport_out',
  'teleport_in','channel','exposed','phase2_burst','split'].sort())
console.log('PASS Wandering | skewers, lightning, gravity, starfall, eclipses, handoff, 12 poses')

// Use the ordinary starting build and only movement input to finish each duel.
{
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  for(const [id] of specs) for(const hero of G.STARTERS) {
    g.practice(G.Regions.BY.wilds,hero,G.getCreature(id))
    const {st,player:p}=g
    for(let i=0;!st.arena.result&&i<960*60;i++) g.tick(dt,evade(G,p,st,idle))
    assert.equal(st.arena.result,'win',id+' vs '+hero.name+' after '+st.time)
    assert.equal(st.arena.streak,1)
    g.leavePractice()
  }
}
console.log('PASS 25/25 movement-only practice wins')
await challenge(specs.map(row=>row[0]))

// Real Canvas and Web Audio. browser.mjs launches Chrome headless and muted
// and fails the test on page errors, console warnings and network failures.
function scenes() {
  const {Game:g,Audio:A,Settings}=G,plane=G.Regions.BY.wilds
  g.frameStep=()=>{}
  Settings.set('sound',true)
  Settings.set('musicVolume',.4)
  Settings.set('sfxVolume',.4)
  A.unlock()
  const c=document.querySelector('#field').getContext('2d')
  const text=c.fillText,arc=c.arc,rect=c.roundRect
  let d,paths=[],labels=[],audio=[],firstDeck
  const play=A.playBossSfx
  A.playBossSfx=(...args)=>{
    const result=play(...args)
    if(result&&!result.impact) audio.push(result)
    return result
  }
  const check=(ok,msg)=>{if(!ok) throw Error([d?.dex,d?.stage?.name,msg].join(' '))}
  c.fillText=function(t,...args) {labels.push(String(t));return text.call(c,t,...args)}
  for(const [kind,fn] of Object.entries({arc,rect})) c[kind==='rect'?'roundRect':'arc']=function(x,y,r,...args) {
    const q=new DOMPoint(x,y).matrixTransform(this.getTransform())
    paths.push({kind,r,h:args[0],end:args[1],x:q.x,y:q.y})
    return fn.call(this,x,y,r,...args)
  }
  function render() {
    labels=[];paths=[]
    g.draw()
    const s=d.stage.name,w=c.canvas.width,h=c.canvas.height
    const hud=document.querySelector('.boss-cue')
    check(!d.stage.call&&!hud?.textContent,'unexpected HUD cue')
    check(!labels.some(t=>/[a-z]+\s+[a-z]+/i.test(t)),'words on canvas '+labels)
    const bars=document.querySelectorAll('.boss-hud,.arena-foe .arena-bar')
    check(bars.length===1,'owner meter')
    const life=parseFloat(bars[0].style.getPropertyValue('--life'))
    if(d.owner) check(Math.abs(life-100*d.owner.hp/d.owner.maxHp)<.001,'owner HP')
    const visible=q=>q.x>=0&&q.x<w&&q.y>=0&&q.y<h
    const disks=r=>paths.filter(q=>q.kind==='arc'&&q.r===r&&visible(q)).length
    const lanes=r=>paths.filter(q=>q.kind==='rect'&&q.h===r&&visible(q)).length
    if(d.owner) for(const b of d.bodies) {
      const x=b.x-(d.st.arena?0:d.p.x)-(d.st.panX||0)+w/2
      const y=b.y-(d.st.arena?-40:d.p.y)-(d.st.panY||0)+h/2
      check(x>b.r&&x<w-b.r&&y<h&&y>b.bodyH,'clipped body')
      if(!d.st.arena) check((y-b.bodyH-12)*innerHeight/h>=bars[0].getBoundingClientRect().bottom,'boss behind HUD')
    }
    if(s==='enter') check(disks(39)>=d.points.length,'arrival')
    if(s==='skewer'||s==='thrust') check(lanes(42)===2&&d.bodies.length===2,'twin blades')
    if(s==='banquet') check(disks(184),'knife arc')
    if(s==='thunder') check(disks(52),'lightning')
    if(s==='splitSky') check(lanes(40)===2,'frost cross')
    if(d.dex===113) check(disks(24)>=2,'binary stars')
    if(s==='rail') check(lanes(48)===2,'twin rails')
    if(s==='mass') check(disks(82),'collapse')
    if(s==='rain') check(disks(54)===(d.second?3:2),'skyfall')
    if(s==='comet') check(disks(60),'comet')
    if(s==='starfall') check(lanes(70)===(d.second?3:2),'pillars')
    if(s==='belt'||s==='outward') {
      const b=d.belt
      const arcs=paths.filter(q=>q.kind==='arc'&&q.r===b.r&&visible(q))
      check(arcs.length===b.gaps.length,'gap count')
      for(const [i,a] of arcs.entries()) {
        check(Math.abs(2*b.r*Math.sin((a.end-a.h)/2)-82)<.0001,'gap width')
        check(Math.abs((a.h+a.end)/2-b.gaps[i])<.0001,'gap bearing')
      }
    }
    if(s==='eclipse') check(disks(82)&&disks(26),'eclipse')
    const info=A.inspect(),m=d.profile.musicProfile,deck=info.decks.at(-1)
    check(info.music>0&&deck?.bpm===m.bpm+(d.second?m.phase2.bpmDelta:0),'tempo')
    check(deck.root===m.rootMidi+(d.second?m.phase2.transpose:0),'pitch')
    if(d.owner&&!d.second) firstDeck=deck.generation
    if(d.second) check(deck.generation>firstDeck,'missing phase handoff')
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
      const slot=G.Enemies.enemies.wilds.bosses.findIndex(pool=>pool.includes(id))
      g.st.landing=G.BossCombat.warn(G.getCreature(id),slot,g.player,0)
    }
    g.player.invuln=g.player.signature.t=999
    d=g.st.encounter
    firstDeck=null
    return seek('enter',.56)
  }
  function seek(name,k=.55,shift=false) {
    if(shift) {d.owner.hp=d.owner.maxHp*.5;d.owner.hurt(1)}
    for(let i=0;i<800;i++) {
      const s=d.stage.name
      if(s===name&&d.k>=k) {
        return render()
      }
      g.tick(1/60,[0,0])
    }
    check(false,'missed '+name)
  }
  function finish() {
    for(const cue of ['enter','a','b','phase2']) {
      const v=audio.find(q=>q.bossId===d.dex&&q.cue===cue)
      check(v&&v.recipe===d.profile.sfxProfile[cue].recipe,'SFX '+cue)
    }
    check(!A.playBossSfx(d.dex,'a',{owner:d.id,generation:-1,run:d.st}),'stale SFX')
    const {p,st}=d
    if(!st.arena) {
      p.items={'heartwood-seed':1,'wind-bobbin':10,'oak-heart':10,'hawk-pin':10}
      G.RunItems.rebuild(p)
      p.xp=p.need-1
    }
    d.owner.die(null,true)
    g.draw()
    check(!g.st.encounter&&!g.st.spawnLocks.size,'release')
    if(!st.arena) {
      for(let j=0;j<180&&g.active;j++) g.tick(1/60,[0,0])
      function reward(screen) {
        const t=st.time
        check(G.UI.screen===screen&&G.UI.choosingReward&&!g.active,screen)
        for(let i=0;i<60;i++) A.update(st.plane,st,1/60)
        check(st.time===t&&A.inspect().music>0&&A.inspect().musicVoices>0,'silent reward '+screen)
      }
      reward('relics')
      document.querySelector('#swap-relic').click()
      check(document.querySelector('.sacrifice'),'swap')
      reward('relics')
      document.querySelector('#cancel-sacrifice').click()
      document.querySelector('.relics section > button').click()
      g.tick(1/60,[0,0])
      reward('levelup')
    }
    return true
  }
  return {open,seek,finish}
}
const capture=process.argv.includes('--capture')
if(capture) mkdirSync('artifacts/m5-wandering',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.wandering=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,...[228,221,113,114,231].map(id=>G.Sprites.bossKey(id))])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const practice of [false,true]) for(const [id,,,,,a,b] of specs) {
      await ev('wandering.open('+id+','+practice+')')
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        const preview=width===1280&&!practice&&id===231&&name==='belt'
        const file=preview?'wandering-preview-1280':[width,practice?'practice':'run',id,name].join('-')
        writeFileSync('artifacts/m5-wandering/'+file+'.png',png)
      }
      await shot('enter')
      for(const s of [a,b]) {
        await ev('wandering.seek("'+s+'",0.55)')
        await shot(s)
      }
      await ev('wandering.seek("phase2_burst",.38,true)')
      const next=specs.find(row=>row[0]===id)[7]
      await ev('wandering.seek("'+next+'",0.56)')
      await shot(next+'-phase2')
      await ev('wandering.finish()')
    }
    console.log('PASS',width+'x'+height,'| 10 run/practice renders, both phases, 20 SFX, chest/swap/level music, wordless floor, single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
