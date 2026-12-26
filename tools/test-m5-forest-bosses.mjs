import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

const specs=[
  [69,144,'E Dorian',8,2,'flush','claim','alpha',1.65],
  [218,136,'B Mixolydian',13,1,'pollen','sickle','pollen',1.6],
  [10,106,'G Phrygian',16,-1,'graft','seed','graft',2],
  [63,120,'D Aeolian',14,2,'trample','afterstep','trample',1.7],
  [222,82,'F Ionian',15,-2,'rake','kneel','sentinel',2.25]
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
  assert.equal(!!d.plan.wipe,[69,63].includes(id))
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,[69,10].includes(d.dex)?3:1)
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
const forest=profiles.filter(p=>specs.some(([id])=>id===p.dex))
assert.equal(forest.length,5)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,profiles.length)
assert.equal(new Set(forest.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,20)
for(const [id,bpm,key,delta,transpose,a,b,next,exposed] of specs) {
  const profile=E.profile(id),m=profile.musicProfile
  assert.deepEqual(profile,forest.find(p=>p.dex===id))
  assert.deepEqual([m.bpm,m.keyMode,m.phase2.bpmDelta,m.phase2.transpose],[bpm,key,delta,transpose])
  close(profile.exposed,exposed)
  assert.equal(profile.tags.includes('friendly-fire'),[69,63].includes(id))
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
    for(let j=0;j<360&&p.hp===p.maxHp;j++) step()
    const loss=(p.maxHp-p.hp)/p.maxHp
    assert(loss>.1&&loss<=.32+1e-8,id+' idle damage '+loss)
    const hp=p.hp
    frames(35);close(p.hp,hp)
    p.invuln=500
    until(d,b)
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
console.log('PASS Forest | 5 scheduled runs + 5 rematches, locked courts, hazards restored, bounded hits, single rewards')

function ordinary(q) {
  const e=new G.Enemy(G.getCreature(38),q.x,q.y,{hp:100,spd:100,dmg:6,xp:80})
  e.speed=0
  e.cool=100
  M.list.push(e)
  return e
}
// Arrival casualties are selected before the court clears. They grant
// neither kill credit nor a drop, even if both lanes graze the same unit.
for(const id of [69,63]) {
  let prey,elite,safe
  const d=enter(id,false,p=>{
    const q=id===69?E.at(p,-Math.PI/2,138):E.at(p,Math.PI/2,86)
    prey=ordinary(q)
    elite=ordinary(q);elite.elite=true
    safe=ordinary(E.at(p,0,92))
    P.spawn({source:prey,life:20,friendly:false,x:p.x+60,y:p.y})
  })
  const {p,st}=d,gold=p.gold
  put(p,id===69?d.points[0]:d.columns[0].from)
  p.hp=1;p.invuln=0
  land(d);frames(8)
  assert(!p.dead&&p.hp===1&&prey.dead&&!elite.dead&&!safe.dead)
  assert(!p.kills&&!st.drops.length&&!st.remains.length&&!P.all().some(q=>!q.friendly))
  close(p.gold,gold)
}
// Lure both flankers, then leave the snapshot. One shared break, no
// phantom kills and only one debit for a shot crossing two bodies.
{
  const d=enter(69),{p}=d
  land(d);until(d,'flush')
  until(d,'gap')
  put(p,E.at(d.anchor,0,42))
  until(d,'claim')
  const target=E.pos(p)
  for(const l of d.lanes) close(E.dist(l.to,target),0)
  put(p,E.at(d.anchor,-Math.PI/2,78))
  until(d,'exposed')
  close(d.remaining,1.65)
  assert(!p.kills&&d.bodies.every(b=>b.exposed)&&M.list.length===1)
  const [a,b,c]=d.bodies
  close(E.dist(b,c),0)
  const hp=a.hp
  const shot=P.spawn({...target,life:2,r:6,pierce:4,hits:new Set(),
    m:{dmg:10,kind:'projectile',type:'w',burn:1,knock:0}})
  G.Combat.tick(0,p)
  assert(b.hp<hp&&a.hp===b.hp&&c.hp===a.hp&&a.scorch===1)
  const after=a.hp
  put(shot,a);G.Combat.tick(0,p)
  assert(shot.hits.size===1&&a.hp===after)
  close(d.health().hp,after)
  until(d,'recover');shift(d)
  put(p,E.at(d.anchor,Math.PI/2,145))
  until(d,'alpha')
  const lead=d.leader
  until(d,'exposed')
  assert.notEqual(lead,d.leader)
}
// The ward drops at interception. Even in motion a protected stem follows
// the queen cell, and overlapping blades cannot cut its safe side.
{
  const d=enter(218),{p}=d
  land(d);until(d,'pollen');frames(5)
  assert(d.owner.shield>0)
  put(p,d.pollen);step()
  assert(!d.owner.shield&&d.catches===1)
  until(d,'sickle')
  assert(!d.stems[0].safe&&d.stems[1].safe)
  put(p,d.hub);step()
  assert(d.owner.exposed)
  until(d,'recover');shift(d)
  until(d,'pollen')
  put(p,d.pollen);step()
  put(p,d.anchor)
  until(d,'sickle')
  const before=E.pos(d.hub)
  frames(15)
  close(E.dist(before,d.hub),45*.25)
  close(E.dist(d.stems[1].to,d.hub),0)
  assert(d.stems[1].safe&&!d.owner.shield&&!d.stems[0].safe)
  until(d,'harvest')
  p.invuln=0
  for(let j=0;j<32;j++) {
    const l=d.stems[1]
    put(p,E.mix(l.from,l.to,.28));step()
  }
  close(p.hp,p.maxHp)
  until(d,'pollen')
  for(let j=0;j<176&&stage(d)!=='gap';j++) {
    if(d.pollen) put(p,d.pollen)
    step()
  }
  until(d,'sickle')
  assert(d.catches===2&&d.stems.every(l=>l.safe))
  put(p,d.hub);step()
  assert(d.owner.exposed)
}
// Interrupt a clipped link. Re-form the same three actors without a heal,
// then cut both rotated junctions and walk out of the locked seed shadow.
{
  const d=enter(10),{p}=d
  land(d);until(d,'graft')
  step(east)
  const old=d.links[0],actors=[...d.bodies]
  assert(old.cut)
  shift(d)
  const hp=d.owner.hp
  assert(!d.links.length)
  until(d,'graft')
  assert.equal(d.bodies.length,3)
  assert(d.bodies.every((b,i)=>b===actors[i]&&E.dist(b,d.points[i])<.01))
  assert(!d.links.includes(old))
  for(const i of [0,1]) {
    for(let j=0;j<100&&!d.links[i];j++) step()
    const l=d.links[i]
    put(p,l.q);step(east)
    assert(l.cut)
  }
  until(d,'seed')
  close(d.owner.hp,hp)
  close(E.dist(d.seed,d.links[1].q),0)
  put(p,E.at(d.anchor,0,300));E.contain(p)
  assert(E.dist(p,d.anchor)<=226-p.r)
  until(d,'exposed')
  assert(d.open&&!d.patch)
  close(d.remaining,2)
}
// A blocked dust branch is suppressed in place. No unannounced rotation
// into the safe pad. A trampled enemy leaves a second refuge.
{
  const d=enter(63),{p}=d
  land(d);until(d,'trample');shift(d)
  const [main,heavy,echo]=d.course
  const prey=ordinary(E.mix(main.from,main.to,.5)),pad=E.pos(d.pad)
  const floor=G.World.floor
  G.World.floor=(x,y)=>E.dist({x,y},echo.to)>14&&floor(x,y)
  try {until(d,'rush')} finally {G.World.floor=floor}
  assert(d.course.length===2&&d.course[1]===heavy)
  close(E.dist(d.pad,pad),0)
  assert(!d.course.some(l=>G.Combat.segment(l.from,l.to,{...pad,r:34},l.width)))
  until(d,'afterstep')
  assert(prey.dead&&!p.kills&&d.prints.filter(q=>q.safe).length>=2)
  close(E.dist(d.owner,heavy.to),0)
  put(p,pad)
  until(d,'exposed')
  assert(E.dist(d.owner,p)<95)
  close(d.remaining,1.7)
}
// At the short practice edge the inside shoulder can collapse onto the
// main lane. The marked refuge must still fit a complete disk on dry floor.
{
  const d=enter(63),{p,st}=d
  land(d);until(d,'ready')
  const edge=st.arena.bounds
  put(d.owner,{x:-46,y:48-edge.y})
  put(p,{x:14,y:22-edge.y})
  until(d,'trample')
  assert(Math.abs(d.pad.y)+34<=edge.y&&Math.abs(d.pad.x)+34<=edge.x)
  for(const l of d.course) assert(!G.Combat.segment(l.from,l.to,{...d.pad,r:34},l.width))
}
// A direct shove during the rake interrupts it before the hit frame.
{
  const d=enter(222),{p}=d
  land(d);until(d,'rake')
  p.invuln=0
  const a=E.angle(p,d.rock)
  until(d,'exposed',[Math.cos(a),Math.sin(a)])
  assert(d.cue==='a'&&!d.roll&&!d.rock)
  close(p.hp,p.maxHp)
}
// Relocate an obstructed roller, test solid cover, then solve both phases
// by walking alone. Props may never outlive their arena lease.
{
  const d=enter(222),{p,st}=d
  land(d)
  const first=d.rock,floor=G.World.floor
  G.World.floor=(x,y)=>E.dist({x,y},first)>14&&floor(x,y)
  try {step()} finally {G.World.floor=floor}
  assert(E.dist(first,d.rock)>14)
  put(p,E.at(d.seam,E.angle(d.owner,d.seam),54))
  p.invuln=0
  until(d,'rake')
  assert(d.rake.far)
  until(d,'gap')
  close(p.hp,p.maxHp)
  until(d,'kneel')
  for(const phase of [1,2]) {
    if(phase===2) {until(d,'recover');shift(d);until(d,'kneel')}
    const a=E.angle(d.rock,d.seam)
    put(p,E.at(d.rock,a,-42))
    frames(9,[Math.cos(a),Math.sin(a)])
    assert(d.roll&&!P.all().length)
    if(phase===2) until(d,'ram')
    until(d,'exposed')
    close(d.remaining,2.25)
  }
  g.leavePractice()
  assert(!d.walls.length&&!d.cage&&!d.rock&&!st.spawnLocks.size)
}
// An incoming wave invalidates all callbacks, then returns the forest
// encounter with new geometry and the original health.
{
  const d=enter(222,false),{p,st}=d
  land(d);until(d,'sentinel')
  const hp=d.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(69),1,p,st.time)
  const next=st.encounter
  assert(d.parked&&!d.walls.length&&!d.stage&&!d.cage)
  until(next,'flush')
  next.bodies[1].die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&st.spawnLocks.has(d.id))
  close(d.owner.hp,hp)
  until(d,'rake')
  assert(d.walls.length===2&&d.rock)
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks.size)
}
assert.deepEqual([...poses].sort(),['enter','idle','hover','windup','cast','charge','teleport_out',
  'teleport_in','channel','exposed','phase2_burst','split'].sort())
console.log('PASS Forest counterplay | pack collision, clipped stems, split, blocked fork, ram, handoff, 12 poses')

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
    if(s==='enter'&&d.dex===69) check(disks(46)===3,'hunting patches')
    if(s==='enter'&&d.dex===63) check(lanes(84)===2&&lanes(78),'stampede')
    if(s==='flush') check(disks(210),'howl')
    if(s==='claim') check(lanes(40)===2&&disks(29),'converging lanes')
    if(s==='alpha') check(disks(54),'third hunter')
    if(s==='pollen') check(disks(30)&&d.combs.length===2,'carrier')
    if(s==='sickle') check(lanes(38)===2&&disks(42),'scissors')
    const boundary=r=>Math.min(r,(d.st.arena?.bounds.y??Infinity)-12)
    if(d.dex===10) check(disks(boundary(226)),'thorn fence')
    if(s==='graft') check(disks(32)&&disks(39),'cuttable junction')
    if(s==='seed') check(disks(54),'sprout')
    if(s==='trample') check(lanes(90)===(d.second?3:2)&&disks(34),'fork and refuge')
    if(s==='afterstep') check(disks(52)&&disks(34),'backward steps')
    if(d.dex===222) check(disks(boundary(228))&&disks(19)&&lanes(96)===2,'roller and walls')
    if(s==='rake') check(lanes(36),'rake')
    if(s==='kneel'||s==='sentinel') check(disks(20)&&disks(25),'seam and push')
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
if(capture) mkdirSync('artifacts/m5-forest',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.forest=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,...[69,218,10,63,222].map(id=>G.Sprites.bossKey(id))])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const practice of [false,true]) for(const [id,,,,,a,b] of specs) {
      await ev('forest.open('+id+','+practice+')')
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        const preview=width===1280&&!practice&&id===69&&name==='flush'
        const file=preview?'forest-preview-1280':[width,practice?'practice':'run',id,name].join('-')
        writeFileSync('artifacts/m5-forest/'+file+'.png',png)
      }
      await shot('enter')
      for(const s of [a,b]) {
        await ev('forest.seek("'+s+'",'+(s==='pollen'?.35:.55)+')')
        await shot(s)
      }
      await ev('forest.seek("phase2_burst",.38,true)')
      const next=specs.find(row=>row[0]===id)[7]
      await ev('forest.seek("'+next+'",'+(id===222?.36:.56)+')')
      await shot(next+'-phase2')
      await ev('forest.finish()')
    }
    console.log('PASS',width+'x'+height,'| 10 run/practice renders, both phases, 20 SFX, chest/swap/level music, wordless floor, single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
