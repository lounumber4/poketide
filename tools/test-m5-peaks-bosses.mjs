import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

const specs=[
  [56,154,'E Mixolydian',10,2,'fuse','relay','eggs',1.35],
  [229,166,'F# Aeolian',6,-1,'bracket','pounce','hounds',1.6],
  [50,98,'C Phrygian',18,0,'breath','embers','strafe',1.9],
  [217,142,'Bb harmonic minor',11,3,'choice','bid','ring',1.7],
  [230,128,'Eb Dorian',12,-2,'race','rail','rail',2.15]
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

// Cross a live wick and interrupt the next one. Both eggs take weapon
// damage, but one piercing shot may only spend its hit once.
{
  const d=enter(56),{p}=d
  land(d);until(d,'fuse')
  step(east)
  assert(d.cold)
  until(d,'exposed')
  assert(d.bodies.every(b=>b.exposed))
  close(d.remaining,1.35)
  until(d,'fuse')
  const retired=d.fuses
  shift(d)
  assert(stage(d)==='eggs'&&d.fuses.length===2&&retired!==d.fuses&&!d.ignited)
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
  step([-1,0])
  assert(d.cold)
  p.invuln=0
  frames(40,[0,1])
  until(d,'exposed')
  close(p.hp,p.maxHp)
}
// Feed reflected curves using input alone. Neither jaw may cross the
// outside tangent. The ghost is a path, never a target or a second meter.
{
  const paths=[]
  for(const sign of [-1,1]) {
    const d=enter(229),p=d.p
    land(d);until(d,'read')
    for(let i=0;i<4;i++) {
      const a=sign*(i-3)*Math.PI/8
      frames(8,[Math.cos(a),Math.sin(a)])
    }
    until(d,'bracket')
    assert.equal(d.turn,sign)
    for(const l of d.lanes) for(let i=0;i<=16;i++) {
      const q=E.at(p,0,10*i)
      assert(!G.Combat.segment(l.from,l.to,{...q,r:p.r+6},36))
    }
    paths.push(d.lanes)
    until(d,'pounce')
    frames(28,[0,-sign])
    until(d,'collar')
    put(p,d.collar);step(east)
    assert.equal(stage(d),'exposed')
    until(d,'recover')
    shift(d)
    frames(55,[-1,0])
    frames(33,[0,sign])
    until(d,'bracket')
    assert(d.ghost.length>3&&d.ghost.at(-1).length<=160)
    until(d,'hounds');frames(22)
    assert(E.dist(d.ghostHead,d.ghost[0])>10)
    assert.equal(M.list.length,1)
  }
  for(const [i,l] of paths[0].entries()) for(const k of ['from','to']) {
    close(l[k].x,paths[1][i][k].x)
    close(l[k].y,-paths[1][i][k].y)
  }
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
  if(id===230) assert.equal(d.plates.length,4)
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
  assert(!d.trail&&!d.embers.length)
  close(p.hp,hp)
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
  until(d,'gap')
  close(p.maxHp-p.hp,loss)
  assert(!d.trail)
  until(d,'blaze')
  shift(d)
  assert(!d.stream&&!d.trail&&!d.embers.length)
}
// Final legal tick spends just the free token. The order stays locked,
// including the origin of the second shape, while real gold is untouched.
{
  const d=enter(217),{p}=d
  put(p,d.star);step()
  assert(d.spent)
  put(p,d.anchor);until(d,'choice')
  assert.equal(d.order[0].kind,'ring')
  put(p,d.star);until(d,'ring')
  assert.equal(d.order.length,1)
}
{
  const d=enter(217),{p}=d
  land(d);shift(d)
  const gold=p.gold
  assert.deepEqual(d.order.map(l=>l.kind),['cross','ring'])
  frames(Math.ceil(d.remaining/dt)-1)
  put(p,d.star);step()
  assert(d.spent&&stage(d)==='ring')
  const chosen=d.order
  assert.deepEqual(chosen.map(l=>l.kind),['ring','cross'])
  close(E.dist(d.star,chosen[1].o),0)
  until(d,'cross')
  assert.equal(chosen,d.order)
  until(d,'bid')
  put(p,E.at(d.owner,d.start-.8,90))
  until(d,'exposed')
  assert(!d.beam&&d.star&&!d.dummy)
  close(p.gold,gold)
}
// Resolve ties before worker collection, keep cover through lock and
// stop both the damage and the board wipe at the plate.
{
  const d=enter(230),{p}=d
  land(d);until(d,'race')
  const q=d.plates[0]
  put(d.worker,q);put(p,q);step()
  assert(q.cold&&!q.taken&&d.loaded===0)
  for(const plate of d.plates.slice(1)) {put(p,plate);step()}
  const cover=d.plates.at(-1)
  put(p,E.at(cover,E.angle(d.gun,cover),50))
  until(d,'rail')
  assert(d.rails[0].cover===cover&&!d.loaded)
  const behind=ordinary(p),front=ordinary(E.mix(cover,d.gun,.78))
  p.invuln=0
  until(d,'exposed')
  assert(front.dead&&!behind.dead&&!p.kills&&d.returned===cover)
  close(p.hp,p.maxHp)
  until(d,'recover')
  shift(d)
  const start=E.pos(d.gun),anvil=E.pos(d.owner)
  frames(30)
  close(E.dist(d.gun,start),28)
  until(d,'rail')
  close(E.dist(d.owner,anvil),0)
  assert(d.loaded>=2&&d.rails.length===2)
  const l=d.rails[1],target=d.plates.find(q=>!q.taken&&!q.cold)??d.lastHot
  assert(G.Combat.segment(l.from,l.to,{...target,r:0},1))
  const origin=E.pos(d.gun)
  frames(38)
  close(E.dist(origin,d.gun),0)
}
// An incoming wave cancels a committed attack and leases the arena once.
{
  const d=enter(230,false),{p,st}=d
  land(d);until(d,'rail')
  const hp=d.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(56),1,p,st.time)
  const next=st.encounter
  assert(d.parked&&!d.rails.length&&!d.stage)
  until(next,'fuse')
  next.bodies[1].die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&st.spawnLocks.has(d.id))
  close(d.owner.hp,hp)
  until(d,'race')
  assert(d.plates.length===3)
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks.size)
}
assert.deepEqual([...poses].sort(),['enter','idle','hover','windup','cast','charge','teleport_out',
  'teleport_in','channel','exposed','phase2_burst','split'].sort())
console.log('PASS Peaks counterplay | shared eggs, mirrored arcs, sweeping flame, ember pair and fading trail, token order, plate ties, handoff, 12 poses')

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
    if(s==='enter'&&d.dex===217) check(disks(52)===2&&disks(32),'mint')
    if(s==='enter'&&d.dex===230) check(lanes(48)===2,'belts')
    if(s==='fuse') check(disks(26)&&d.fuses.length>1,'fuse')
    if(s==='relay') check(lanes(46),'relay')
    if(s==='eggs') check(disks(76)===2,'both flares')
    if(s==='bracket') check(lanes(36)>=2,'jaws')
    if(s==='pounce') check(lanes(56),'pounce')
    if(s==='hounds') check(disks(18)&&d.ghost.length>1,'ghost')
    if(s==='breath'||s==='blaze') check(disks(d.range),'cone')
    if(s==='embers'||s==='strafe') check(disks(44)>=2&&lanes(48),'ember pair and fire trail')
    if(s==='afterburn') check(lanes(48)&&!d.embers.length,'fire trail')
    if(s==='choice') check(disks(32)&&disks(20),'free star')
    if(s==='ring') check(disks(184)&&disks(98)&&d.order.length===2,'double toll')
    if(s==='bid') check(lanes(42)&&disks(24),'beam and dummy')
    if(s==='race') check(disks(31)&&disks(24),'plates and worker')
    if(s==='rail') {
      check(lanes(44)>=d.rails.length&&d.rails.length===2,'armed cannon')
      check(d.rails[0].cover?.cold&&lanes(44)>=3,'no cover on the locked shot')
    }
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
        if(s==='read'&&d.k<.5) axis=[1,0]
        if(s==='bracket'&&d.k<.3) axis=[0,1]
      }
      if(d.dex===50&&s==='breath'&&d.k<.36) axis=[1,0]
      if(d.dex===230&&(s==='race'||s==='ready')) {
        const q=d.plates.at(-1)
        const target=q.cold?G.Encounters.at(q,G.Encounters.angle(d.gun,q),43):q
        if(G.Encounters.dist(d.p,target)>5) axis=G.U.norm(target.x-d.p.x,target.y-d.p.y)
      }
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
        await ev('peaks.seek("'+s+'",'+(s==='race'?.15:.55)+')')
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
