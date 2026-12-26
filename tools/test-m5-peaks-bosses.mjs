import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

const specs=[
  [56,154,'E Mixolydian',10,2,'flare','dive','flare',1.35],
  [229,166,'F# Aeolian',6,-1,'bracket','pounce','hounds',1.6],
  [50,98,'C Phrygian',18,0,'breath','embers','strafe',1.9],
  [217,142,'Bb harmonic minor',11,3,'cross','scythe','ring',1.7],
  [230,128,'Eb Dorian',12,-2,'hammer','rail','rivet',2.15]
]
const {G,start}=harness()
const {Game:g,Encounters:E,Spawner:S,EnemyMgr:M,Projectiles:P}=G
const plane=G.Regions.BY.peaks,dt=1/60,idle=[0,0],east=[1,0]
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
    const {p,st}=start(3,5,0,0)
    const slot=G.Enemies.enemies.peaks.bosses.findIndex(pool=>pool.includes(id))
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
  assert.equal(!!d.plan.wipe,[50,217,230].includes(id))
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,d.dex===56?2:1)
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

const profiles=JSON.parse(readFileSync('content/boss-encounters.json'))
const peaks=profiles.filter(p=>specs.some(([id])=>id===p.dex))
assert.equal(peaks.length,5)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,profiles.length)
assert.equal(new Set(peaks.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,20)
for(const [id,bpm,key,delta,transpose,a,b,next,exposed] of specs) {
  const profile=E.profile(id),m=profile.musicProfile
  assert.deepEqual(profile,peaks.find(p=>p.dex===id))
  assert.deepEqual([m.bpm,m.keyMode,m.phase2.bpmDelta,m.phase2.transpose],[bpm,key,delta,transpose])
  close(profile.exposed,exposed)
  assert.equal(profile.tags.includes('friendly-fire'),[50,217,230].includes(id))
  assert.equal(profile.tags.includes('spawn-lock'),true)
  for(const practice of [false,true]) {
    let foe,wall,trap,ember
    const d=enter(id,practice,(p,st)=>{
      wall=G.Routes.nearby(p.x,p.y,335).find(q=>E.dist(q,p)<335)
      assert(wall&&!G.World.floor(wall.x,wall.y))
      foe=S.spawn(p.x+110,p.y,0,true)
      foe.elite=true
      trap={...E.pos(p),type:'lava',slow:.5,armed:true,age:2,r:42,wind:1,life:3}
      G.Environment.traps.push(trap)
      ember={...E.pos(p),key:'r',r:44,age:.8,wind:1.03,theme:G.Hazards.themes.r,planeHazard:true}
      G.Environment.embers.push(ember)
      G.Hazards.zone(p,p.x,p.y,72,22,'r')
      G.Peaks.tick(st,p,dt)
      st.peaks.next=0
      st.peaks.fields.push({owner:foe})
    })
    const {p,st}=d
    assert(!G.Hazards.zones.length&&!S.spawn(0,0,0))
    if(foe) {
      assert(foe.yielding&&E.dist(foe,p)>404&&G.World.floor(wall.x,wall.y))
      assert(!G.Environment.traps.includes(trap)&&!G.Environment.embers.includes(ember))
    }
    const left=d.remaining
    g.active=false;frames(10);close(d.remaining,left);g.active=true
    land(d)
    assert(!S.minion(d.owner,0,0)&&!S.summon(d.owner,177,0,0))
    until(d,a)
    p.invuln=0
    for(let j=0;j<360&&p.hp===p.maxHp;j++) step()
    const loss=(p.maxHp-p.hp)/p.maxHp
    assert(loss>.1&&loss<=.32+1e-8,id+' idle damage '+loss)
    const hp=p.hp
    frames(35);close(p.hp,hp)
    p.invuln=500
    until(d,b)
    if(id===230) until(d,'gap')
    shift(d)
    until(d,next)
    assert(!st.peaks.vents.length&&!st.peaks.fields.length)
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
      assert(G.Environment.embers.includes(ember)&&!ember.age)
      assert.equal(st.bossesSlain,1)
      assert.equal(st.falls.length,1)
      assert.equal(p.kills,1)
      assert.equal(p.heldBossItem,G.BossItems.items[id])
      assert(S.spawn(0,0,0))
      G.Hazards.zone(p,p.x,p.y,55,12,'r')
      assert.equal(G.Hazards.zones.length,1)
      st.peaks.next=0
      step()
      assert(st.peaks.vents.length)
      frames(164)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Peaks | 5 scheduled runs + 5 rematches, locked courts, hazards restored, bounded hits, single rewards')

// Catch the two moving entrances with one HP left. The rim and the
// initial stride can graze once but never kill or steal movement speed.
for(const id of [56,229]) {
  const d=enter(id),{p}=d
  const speed=p.S.spd
  if(id===56) put(p,E.at(d.anchor,0,128))
  p.hp=1
  p.invuln=0
  land(d);frames(26)
  assert(!p.dead&&p.hp===1&&p.S.spd===speed)
  assert(id===56?d.rimUntil===0:stage(d)==='ready'&&E.dist(d.owner,d.stride.to)>60)
}

// Flares commit to the snapshot and the two divers still share a meter.
// Phase change must cancel the old volley before a piercing hit lands.
{
  const d=enter(56),{p}=d
  land(d);until(d,'flare')
  const marks=d.stage.marks
  assert.equal(marks.length,2)
  frames(26,[0,1])
  assert(!marks.some(m=>G.EncounterActions.covers(m,p)))
  until(d,'dive')
  const l=d.stage.marks[0]
  assert.equal(l.body,d.owner)
  put(p,E.at(l.from,E.angle(l.from,l.to)+Math.PI/2,82))
  until(d,'exposed')
  assert(d.bodies.every(b=>b.exposed))
  close(d.remaining,1.35)
  close(E.dist(l.body,l.to),0)
  until(d,'flare')
  shift(d)
  assert(stage(d)==='flare'&&d.stage.marks.length===3&&!d.stage.marks.includes(marks[0]))
  const [a,b]=d.bodies
  const hp=a.hp
  a.hurt(10)
  assert(b.hp<hp)
  const q=P.spawn({...E.pos(b),life:2,r:6,pierce:4,hits:new Set(),
    m:{dmg:10,kind:'projectile',type:'w',burn:1,knock:0}})
  G.Combat.tick(0,p)
  const after=a.hp
  assert(after<hp-10&&a.scorch===1)
  put(q,a);G.Combat.tick(0,p)
  assert(q.hits.size===1&&a.hp===after&&b.hp===after)
  close(d.health().hp,after)
  until(d,'dive')
  const first=d.stage.marks[0].body
  until(d,'swoop');until(d,'dive')
  assert.notEqual(d.stage.marks[0].body,first)
  assert(!d.fuses&&!d.cold)
}
// No turn or collar input. Both the pack and the blink pounce commit
// to the published capsule even if the runner turns during windup.
for(const second of [false,true]) {
  const d=enter(229),{p}=d
  land(d)
  if(second) shift(d)
  until(d,'bracket')
  const lanes=d.stage.marks
  assert.equal(lanes.length,second?3:2)
  const origin=E.pos(p)
  frames(15,east)
  until(d,'hounds')
  frames(10)
  for(const l of lanes) {
    close(E.dist(E.mix(l.from,l.to,.5),origin),0)
    assert(E.dist(l.head,l.from)>60)
  }
  assert.equal(M.list.length,1)
  until(d,'pounce')
  const l=d.stage.marks[0],to=E.pos(l.to)
  assert(d.blink&&E.dist(l.from,d.owner)===0)
  put(p,E.at(l.from,E.angle(l.from,l.to)+Math.PI/2,82))
  p.invuln=0
  until(d,'exposed')
  close(E.dist(to,d.owner),0)
  close(p.hp,p.maxHp)
  assert(!d.collar&&!d.history)
}
function ordinary(q) {
  const e=new G.Enemy(G.getCreature(38),q.x,q.y,{hp:100,spd:100,dmg:6,xp:80})
  e.speed=0
  e.cool=100
  M.list.push(e)
  return e
}
// Snapshots must spare bystanders and elites, with no XP, gold, or corpse.
for(const id of [50,217,230]) {
  let victims=[],elite,safe
  const d=enter(id,false,p=>{
    const q=id===217?E.at(p,7*Math.PI/6,96):E.at(p,0,120)
    for(let i=0;i<(id===230?5:1);i++) victims.push(ordinary(q))
    elite=ordinary(q);elite.elite=true
    safe=ordinary(E.at(p,Math.PI/4,140))
    P.spawn({source:victims[0],life:20,friendly:false,x:p.x+60,y:p.y})
  })
  const {p,st}=d,gold=p.gold
  p.invuln=0
  land(d)
  assert.equal(d.wiped,victims.length)
  assert(victims.every(e=>e.dead)&&!elite.dead&&!safe.dead)
  assert(!p.kills&&!st.drops.length&&!st.remains.length&&!P.all().some(q=>!q.friendly))
  close(p.gold,gold)
  if(id===230) assert.equal(d.belts.length,2)
  if(id===50) until(d,'ready')
  close(p.hp,p.maxHp)
}
{
  const d=enter(50),{p}=d
  put(p,E.at(d.anchor,0,134))
  p.invuln=0
  land(d);until(d,'ready')
  close(p.y-d.anchor.y,66)
  assert(p.hp>=p.maxHp*.82&&p.hp<p.maxHp)
  shift(d)
  until(d,'breath')
  const a=d.aim
  put(p,E.at(d.owner,a+1.4,96))
  const foe=ordinary(E.at(d.owner,a,86)),hp=p.hp
  until(d,'blaze')
  close(d.aim,a)
  const start=d.stream
  frames(44)
  assert(foe.dead&&!p.kills)
  assert(Math.abs(start-d.stream)>.25&&Math.abs(d.stream-a)+d.jet<=d.half)
  close(p.hp,hp)
  // Phase two fires three successive cones before the flight.
  for(let j=0;j<2;j++) {
    until(d,'breath')
    close(d.remaining,.7)
    assert(d.heat.some(q=>q.until>d.clock+d.remaining),'previous breath still burning')
    put(p,E.at(d.owner,d.aim+(j?1.4:-1.4),96))
    until(d,'blaze')
  }
  until(d,'embers')
  const l=structuredClone(d.trail)
  assert(d.embers.length===2&&d.stage.zones===3)
  put(p,E.at(d.anchor,Math.PI/2,130))
  until(d,'strafe')
  frames(18)
  assert.deepEqual(d.trail,l)
  assert(E.dist(d.owner,l.from)>40)
  until(d,'afterburn')
  close(E.dist(d.owner,l.to),0)
  until(d,'exposed')
  assert(!d.trail&&!d.embers.length&&d.heat.length===2)
  close(p.hp,hp)
  assert(d.rain&&E.dist(d.rain,d.owner)>200)
  const drop=E.pos(d.rain)
  frames(80)
  assert(!d.rain&&d.heat.length===1)
  close(E.dist(d.heat[0],drop),0)
  until(d,'breath')
  assert(d.heat[0].until>d.clock+d.remaining)
}
{
  const d=enter(50),{p}=d
  land(d);until(d,'breath')
  close(d.remaining,.8)
  const locked=d.aim
  frames(22,east)
  close(d.aim,locked)
  until(d,'embers')
  put(p,E.at(d.anchor,Math.PI/2,130))
  until(d,'afterburn')
  p.invuln=0
  put(p,E.mix(d.trail.from,d.trail.to,.5))
  step()
  const loss=p.maxHp-p.hp
  assert(loss>0&&loss<=p.maxHp*.16+1e-8)
  assert(d.remaining>1.5)
  frames(50)
  close(p.maxHp-p.hp,loss)
  until(d,'gap')
  assert(p.maxHp-p.hp<=p.maxHp*.32+1e-8&&!d.trail)
  assert(d.heat.length===2)
  until(d,'blaze')
  shift(d)
  assert(!d.stream&&!d.trail&&!d.embers.length&&!d.heat.length)
}
// A corner and the previous pool block opposite shoulders. Allow the
// slower walk, and keep the new mark entirely on the practice floor.
{
  const d=enter(50),{p}=d
  land(d);shift(d)
  d.st.arena.bounds={x:259,y:376}
  put(d.owner,{x:-122,y:-90})
  put(p,{x:-247,y:73})
  d.heat=[{x:-211,y:43,r:34,until:d.clock+1.7}]
  until(d,'breath')
  close(d.remaining,.94)
  const aim=d.aim
  until(d,'blaze')
  frames(36)
  const mark=d.heat.at(-1)
  assert(Math.abs(mark.x)+mark.r<=259+1e-6)
  close(E.angle(d.owner,mark),aim)
  assert(mark.r<E.dist(mark,d.owner)*Math.sin(d.jet))
  assert(mark.until-d.clock>2.2)
}
// A lingering patch can hurt on the B warning, but a ledger reset
// cannot produce another fire hit inside the same 900 ms grace.
{
  const d=enter(50),{p}=d
  land(d);until(d,'gap')
  const q=d.heat[0]
  put(p,q)
  p.invuln=0
  d.nextScorch=0
  d.hitAt=-Infinity
  step()
  const hp=p.hp
  assert(hp<p.maxHp&&hp>=.84*p.maxHp)
  until(d,'embers')
  frames(42)
  close(p.hp,hp)
  assert(d.heat.length&&d.embers.length===2)
}
// The toll is always a cross, then an annulus in frenzy. No gold or
// position input changes the order or the locked origin.
for(const second of [false,true]) {
  const d=enter(217),{p}=d
  land(d)
  if(second) shift(d)
  until(d,'cross')
  const gold=p.gold,q=E.pos(p)
  assert(!d.star&&!d.dummy&&d.stage.marks.length===2)
  put(p,E.at(q,Math.PI/4,72))
  if(second) {
    until(d,'ring')
    const [m]=d.stage.marks
    close(E.dist(q,m),0)
    assert(m.inner===92&&m.r===176)
  }
  until(d,'scythe')
  const [arc]=d.stage.marks
  assert(G.EncounterActions.covers(arc,p))
  put(p,E.at(arc,arc.a+1.36,110))
  p.invuln=0
  until(d,'exposed')
  close(p.hp,p.maxHp)
  close(p.gold,gold)
}
// Hammer, shock band, then a volley. Only swept rivets hit bystanders.
for(const second of [false,true]) {
  const d=enter(230),{p}=d
  land(d)
  if(second) shift(d)
  until(d,'hammer')
  const q=d.stage.marks[0]
  assert.equal(q.r,78)
  until(d,'anvil')
  close(E.dist(q,d.stage.marks[0]),0)
  assert(!G.EncounterActions.covers(d.stage.marks[0],p))
  until(d,'rail')
  const rails=d.stage.marks,l=rails[0]
  assert(rails.length===(second?3:2)&&!d.worker&&!d.plates)
  const target=ordinary(E.mix(l.from,l.to,.38))
  put(p,E.at(l.from,0,55))
  const safe=ordinary(p),o=E.pos(d.owner)
  p.invuln=0
  until(d,'rivet')
  assert(!target.dead)
  until(d,'exposed')
  assert(target.dead&&!safe.dead&&!p.kills)
  close(p.hp,p.maxHp)
  close(E.dist(d.owner,o),0)
}
// An incoming wave cancels a committed attack and leases the arena once.
{
  const d=enter(230,false),{p,st}=d
  land(d);until(d,'rail')
  const hp=d.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(56),1,p,st.time)
  const next=st.encounter
  assert(d.parked&&!d.stage)
  until(next,'flare')
  next.bodies[1].die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&st.spawnLocks.has(d.id))
  close(d.owner.hp,hp)
  until(d,'hammer')
  assert.equal(d.stage.marks.length,1)
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks.size)
}
assert.deepEqual([...poses].sort(),['enter','idle','hover','windup','cast','charge','teleport_out',
  'teleport_in','channel','exposed','phase2_burst','split'].sort())
console.log('PASS Peaks counterplay | twin dives, hounds, lingering flame, double toll, hammer and rivets, handoff, 12 poses')

// Use the ordinary starting build and only movement input to finish each duel.
{
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  for(const [id] of specs) for(const hero of G.STARTERS) {
    g.practice(G.Regions.BY.peaks,hero,G.getCreature(id))
    const {st,player:p}=g
    for(let i=0;!st.arena.result&&i<960*60;i++) g.tick(dt,evade(G,p,st,idle))
    assert.equal(st.arena.result,'win',id+' vs '+hero.name+' after '+st.time)
    assert.equal(st.arena.streak,1)
    g.leavePractice()
  }
}
console.log('PASS 25/25 movement-only practice wins')

// Real Canvas and Web Audio. browser.mjs launches Chrome headless and muted
// and fails the test on page errors, console warnings and network failures.
function scenes() {
  const {Game:g,Audio:A,Settings}=G,plane=G.Regions.BY.peaks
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
    paths.push({kind,r,h:args[0],x:q.x,y:q.y})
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
    if(s==='enter'&&d.dex===56) check(disks(142)>=2&&disks(62),'open sun')
    if(s==='enter'&&d.dex===50) check(disks(48),'cold center')
    if(s==='enter'&&d.dex===217) check(disks(52)===2&&!d.star,'landing bombs')
    if(s==='enter'&&d.dex===230) check(lanes(48)===2,'belts')
    if(s==='flare') check(disks(46)===(d.second?3:2),'wing flares')
    if(s==='dive') check(lanes(54)&&d.stage.marks[0].body,'dive')
    if(s==='bracket'||s==='hounds') check(lanes(36)===(d.second?3:2),'hound pack')
    if(s==='pounce') check(lanes(56),'pounce')
    if(s==='breath'||s==='blaze') check(disks(d.range),'cone')
    if(s==='embers'||s==='strafe') check(disks(44)>=2&&lanes(48),'ember pair and fire trail')
    if(s==='afterburn') check(lanes(48)&&!d.embers.length,'fire trail')
    if(s==='afterburn') check(disks(44)>=2&&d.heat.length===2,'burning pools')
    if(s==='cross') check(lanes(48)===2,'cross')
    if(s==='ring') check(disks(176)&&disks(92),'double toll')
    if(s==='scythe') check(disks(206),'locked scythe')
    if(s==='hammer') check(disks(78),'hammer')
    if(s==='rail'||s==='rivet') check(lanes(44)===(d.second?3:2),'rivet lanes')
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
      const slot=G.Enemies.enemies.peaks.bosses.findIndex(pool=>pool.includes(id))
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
      let axis=[0,0]
      if(d.dex===56&&s==='split'&&d.owner.hp===d.owner.maxHp) d.bodies[1].hurt(85)
      if(d.dex===56&&s==='ready') axis=[.85,.52]
      if(d.dex===229&&d.second) {
        if(s==='phase2_burst') axis=[-1,0]
        if(s==='bracket'&&d.k<.3) axis=[0,1]
      }
      if(d.dex===50&&s==='breath'&&d.k<.36) axis=[1,0]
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
if(capture) mkdirSync('artifacts/peaks',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.peaks=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,...[56,229,50,217,230].map(id=>G.Sprites.bossKey(id))])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const practice of [false,true]) for(const [id,,,,,a,b] of specs) {
      await ev('peaks.open('+id+','+practice+')')
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        writeFileSync('artifacts/peaks/'+[width,practice?'practice':'run',id,name].join('-')+'.png',png)
      }
      await shot('enter')
      for(const s of id===50?[a,'blaze',b,'strafe','afterburn']:[a,b]) {
        await ev('peaks.seek("'+s+'",'+.55+')')
        await shot(s)
      }
      await ev('peaks.seek("phase2_burst",.38,true)')
      const next=specs.find(row=>row[0]===id)[7]
      await ev('peaks.seek("'+next+'",'+(id===229?.38:.62)+')')
      await shot(next+'-phase2')
      await ev('peaks.finish()')
    }
    console.log('PASS',width+'x'+height,'| 10 run/practice renders, both phases, 20 SFX, chest/swap/level music, wordless floor, single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
