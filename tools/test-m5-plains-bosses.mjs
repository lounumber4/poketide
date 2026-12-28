import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {evade} from './trial-steering.mjs'
import {harness} from './m4-harness.mjs'
import {watchBossArt} from './boss-attack-check.mjs'
import {browser} from './browser.mjs'

const {G,start}=harness()
const {Game:g,Spawner:S,EnemyMgr:M,Encounters:E,Audio:A}=G
G.Input={reset(){}}
const specs=[
  [223,'Standards at Dawn',2.1,3,126,'D Mixolydian','ranks','lance'],
  [17,'Wind Trade',1.7,2,148,'A Lydian','swoop','eye'],
  [220,'Nine Teeth Close',2.4,1,92,'E Phrygian','keys','blast'],
  [227,'The First Toll',1.8,1,108,'B Dorian','gales','gavel'],
  [11,'Day Without Shadows',2.6,1,84,'C Ionian','inner','outer']
]
const idle=[0,0],dt=1/60
const frames=(n,axis=idle)=>{for(let i=0;i<n;i++) g.tick(dt,axis)}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
const stage=d=>d.stage?.name
function until(d,name,max=1100) {
  for(let i=0;stage(d)!==name && i<max;i++) frames(1)
  assert.equal(stage(d),name,d.dex+' '+stage(d)+' expected '+name)
}
function arrive(id,practice=false,before=()=>{}) {
  const plane=G.Regions.BY.plains
  if(practice) g.practice(plane,G.STARTERS[0],G.getCreature(id))
  else {
    const {p,st}=start(0,2,0,0)
    const slot=G.Enemies.enemies.plains.bosses.findIndex(pool=>pool.includes(id))
    assert(slot>=0)
    Object.assign(st,{spawn:999,nextFormation:999,boss:slot,time:G.BossEncounter.dueAt(st,slot)-dt})
    p.signature.t=500
    before(p,st)
    const draw=S.drawBoss
    S.drawBoss=pool=>{assert(pool.includes(id));return id}
    try {frames(1)} finally {S.drawBoss=draw}
  }
  const {player:p,st}=g
  p.invuln=500;p.S.dodge=0
  p.signature.t=500
  assert.equal(st.encounter.dex,id)
  assert.equal(st.landing.encounterId,st.encounter.id)
  return st.encounter
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.dex===d.dex&&e.boss))
  frames(1)
  assert(d.owner&&!d.st.landing)
  assert.equal(M.list.filter(e=>e===d.owner).length,1)
}
function phase(d) {
  d.owner.hp=d.owner.maxHp*.5
  d.owner.hurt(1)
  assert.equal(d.phase,2)
  if(!d.owner.exposed) assert.equal(stage(d),'phase2_burst')
}
const generated=JSON.parse(readFileSync('content/encounters.json'))
assert.equal(Object.keys(G.Bosses).length,30)
assert.deepEqual(Object.keys(G.EncounterProfiles),Object.keys(G.Bosses))
for(const [id,b] of Object.entries(G.Bosses)) assert.equal(E.profile(+id).plan,b.encounter)
assert.equal(new Set(generated.map(b=>b.musicProfile.motifSequence.join())).size,5)
for(const [id,name,time,n,bpm,key,a,b] of specs) {
  const profile=E.profile(id)
  assert.deepEqual(profile,generated.find(v=>v.dex===id))
  assert.equal(profile.sfxProfile.enter.action,name)
  assert.equal(profile.musicProfile.bpm,bpm)
  assert.equal(profile.musicProfile.keyMode,key)
  for(const practice of [false,true]) {
    const d=arrive(id,practice),{p,st,site}=d
    close(site.duration,time)
    assert.equal(site.preview.length,n)
    assert.equal(d.poseState,'enter')
    const paused=d.remaining
    g.active=false;frames(12);close(d.remaining,paused);g.active=true
    land(d)
    assert.equal(d.bodies.length,n)
    if(n>1) {
      assert.equal(d.poseState,'split')
      if(id===223) assert.equal(new Set(d.bodies.map(e=>e.roleBadge)).size,n)
      else assert(d.bodies.every(b=>!b.roleBadge))
      const foot=d.bodies.at(-1)
      const hp=d.owner.hp
      assert.equal(M.queryCircle(foot.x,foot.y,1)[0],foot)
      assert.equal(G.Projectiles.nearest(M.list,foot.x,foot.y,1),foot)
      assert.equal(M.queryCircle(foot.x,foot.y,1e4).filter(e=>e.boss).length,1)
      foot.hurt(9)
      assert(foot.hp===d.owner.hp&&foot.hp<hp)
      assert(!G.Projectiles.nearest(M.list,p.x,p.y,1e4,new Set([foot])))
    }
    until(d,a)
    assert.equal(d.stage.call,'')
    until(d,b)
    assert.equal(d.stage.call,'')
    phase(d)
    frames(44);assert.equal(stage(d),'phase2_burst')
    frames(1);assert.equal(stage(d),a)
    const e=d.owner,body=d.bodies.at(-1),k=p.kills
    e.hp=1;e.pressure=0
    body.hurt(200);body.hurt(200)
    assert(d.ended&&!st.encounter&&!st.spawnLocks?.size&&!d.bodies.length)
    if(practice) {
      assert.equal(st.arena.result,'win')
      assert.equal(st.arena.streak,1)
      assert.equal(st.falls.length+st.drops.length+p.kills,0)
      frames(73)
      assert.equal(g.st.landing.dex,id)
      assert.notEqual(g.st.arena.target,e)
      g.leavePractice()
    } else {
      assert.equal(p.kills,k+1)
      assert.equal(st.bossesSlain,1)
      assert.equal(st.falls.length,1)
      assert.equal(st.drops.filter(i=>i.bonus).length,11)
      frames(165)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Plains | 10 run/practice encounters, 5 profiles, 0 legacy plans, 5 rewards, 5 practice rematches')

for(const id of [220,227,11]) {
  let wall,foe
  const d=arrive(id,false,(p,st)=>{
    wall=G.Routes.nearby(p.x,p.y,300)[0]
    assert(wall&&!G.World.floor(wall.x,wall.y))
    G.Hazards.zone(p,p.x,p.y,80,20,'w')
    foe=S.spawn(p.x+90,p.y,0,true);foe.elite=false
  })
  assert(G.World.floor(wall.x,wall.y))
  assert(!G.Hazards.zones.length && d.st.spawnLocks.has(d.id))
  assert(!S.spawn(0,0,0)&&!S.minion(foe,0,0)&&!S.summon(foe,12,0,0))
  if(id!==11) assert(foe.yielding&&E.dist(foe,d.p)>350)
  land(d)
  frames(210)
  assert(!G.Hazards.campTime&&!d.st.plains.paths.length&&!G.Hazards.zones.length)
  d.owner.die(null,true)
  assert(!G.World.floor(wall.x,wall.y))
  assert(S.spawn(0,0,0))
  G.Hazards.zone(d.p,d.p.x,d.p.y,80,20,'w')
  assert.equal(G.Hazards.zones.length,1)
}
for(const i of [-1,0,1]) {
  let ordinary,elite,other
  const d=arrive(11,false,(p,st)=>{
    ordinary=S.spawn(p.x+170,p.y,0,true);ordinary.elite=false
    elite=S.spawn(p.x+125,p.y,0,true);elite.elite=true
    other=S.boss(G.getCreature(30),p.x+280,p.y,0)
    other.freeze=10
    M.list.push(other)
    st.spawn=999
  })
  const {p,st}=d
  p.invuln=0;p.x+=76*i
  const hp=p.hp,score=st.runScore
  land(d)
  assert(ordinary.dead&&!elite.dead&&!other.dead,JSON.stringify([i,d.wiped,ordinary.dead,ordinary.retired,ordinary.submerged,elite.dead,other.dead,ordinary.dex]))
  assert.equal(d.wiped,1)
  assert.equal(st.runScore,score)
  assert.equal(st.drops.length+p.kills+p.gold+st.hearts.length,0)
  close(p.hp,hp)
}
console.log('PASS courts | obstacles, hazards, spawn holds, restoration, uncredited wipe, elite & boss immunity, harmless arrival')
// Use real damage, no regeneration and no random dodges for penalty checks.
function vulnerable(p) {
  p.invuln=p.S.dodge=p.S.regen=0
  p.hp=p.maxHp
}
const loss=p=>(p.maxHp-p.hp)/p.maxHp
const stepTo=(p,q)=>{Object.assign(p,E.pos(q));frames(1)}
for(const sign of [-1,1]) for(const safe of [false,true]) {
  const d=arrive(223,true),p=d.p
  land(d)
  if(sign===-1) phase(d)
  until(d,'ranks')
  assert.equal(d.lanes.length,2)
  assert(!d.lanes.some(l=>G.Combat.segment(l.from,l.to,{...E.mix(d.center.from,d.center.to,.5),r:p.r},l.width)))
  vulnerable(p)
  Object.assign(p,E.mix(d.center.from,d.center.to,.5))
  until(d,'gap');close(loss(p),0)
  p.x=d.anchor.x-sign*75
  until(d,'lance')
  const cut=d.lance.to.x
  assert.equal(d.lance.sign,sign)
  close((cut-p.x)*sign,60)
  frames(30,safe?[0,1]:idle)
  close(d.lance.to.x,cut)
  until(d,'charge')
  const lead=d.bodies[d.leader],x=lead.x
  frames(10);assert((lead.x-x)*sign>45)
  until(d,safe?'exposed':'gap')
  if(safe) {
    close(loss(p),0);assert(d.bodies.every(b=>b.exposed));close(d.remaining,1.8)
  } else assert(loss(p)>0)
  if(d.second) assert.notEqual(d.leader,0)
}
{
  const d=arrive(223,true)
  land(d);until(d,'ranks')
  vulnerable(d.p)
  Object.assign(d.p,E.mix(d.lanes[0].from,d.lanes[0].to,.5))
  until(d,'gap');assert(loss(d.p)>0)
}
console.log('PASS Goldwind | corridor vs ribbons, both lance directions, contact, crown pass and exposure')

for(const second of [false,true]) for(const safe of [false,true]) {
  const d=arrive(17,true),p=d.p
  land(d);if(second) phase(d)
  until(d,'swoop')
  assert(!('pin' in d || 'patch' in d || 'perch' in d))
  close(d.remaining,second?.9:1.25)
  assert.equal(d.lanes.length,2)
  for(const [i,l] of d.lanes.entries()) {
    close(E.dist(E.mix(l.from,l.to,.5),d.cross),0)
    assert((l.from.x-l.to.x)*(i?1:-1)>0)
  }
  const pocket=E.at(d.cross,0,116)
  assert(d.lanes.every(l=>!G.Combat.segment(l.from,l.to,{...pocket,r:p.r},l.width)))
  vulnerable(p)
  if(safe) Object.assign(p,pocket)
  until(d,'dive')
  close(d.remaining,second?.4:.56)
  for(const [i,b] of d.bodies.entries()) close(E.dist(b,d.lanes[i].from),0)
  frames(8)
  for(const [i,b] of d.bodies.entries()) {
    assert.equal(G.BossEffects.pose(d,b).state,'charge')
    close(E.dist(b,E.mix(d.lanes[i].from,d.lanes[i].to,d.k)),0)
  }
  until(d,'gap')
  for(const [i,b] of d.bodies.entries()) close(E.dist(b,d.lanes[i].to),0)
  assert.equal(loss(p)>0,!safe)
  until(d,'eye')
  vulnerable(p)
  until(d,'gust')
  Object.assign(p,safe?E.at(d.eye,0,-198):E.pos(d.bodies[0]))
  frames(5)
  assert.equal(loss(p)>0,!safe)
  until(d,safe?'exposed':'gap')
  if(safe) close(d.remaining,1.3)
  until(d,'swoop')
}
console.log('PASS High Gale | two crossing swept bodies, outside orbit dodge, talon contact, exposure, faster dives and tighter second phase')

function checkPlates(d) {
  assert.deepEqual(d.plates.map(f=>f.n),[1,2,3])
  for(const [i,f] of d.plates.entries()) {
    assert(E.dist(f,d.anchor)+f.r<=d.cage)
    if(f.n===d.order[0]) assert(E.dist(f,d.p)>=90)
    assert(G.World.floor(f.x,f.y))
    for(const q of d.plates.slice(i+1)) assert(E.dist(f,q)>=263)
  }
}
{
  const d=arrive(220,true),p=d.p
  land(d)
  p.hover=true;G.World.move(p,600,0)
  close(E.dist(p,d.anchor),204-p.r)
  for(const order of [[1,2,3],[3,2,1],[1,2,3]]) {
    until(d,'keys')
    checkPlates(d)
    assert.deepEqual(d.order,order)
    assert.equal(d.stage.call,order[0]===3?'REVERSE':'')
    const bad=d.plates[order[2]-1],sounds=[]
    stepTo(p,d.anchor)
    const sound=d.sound
    d.sound=(...args)=>sounds.push(args)
    vulnerable(p)
    stepTo(p,bad)
    assert.equal(d.progress,0);assert(loss(p)===0&&bad.errorUntil>d.clock)
    assert.equal(sounds[0][0],'wrong')
    const after=p.hp
    frames(36);close(p.hp,after);assert.equal(sounds.length,1)
    d.sound=sound
    for(const [i,n] of order.entries()) {
      stepTo(p,d.plates[n-1]);assert.equal(d.progress,i+1)
      if(i===0) {
        stepTo(p,d.anchor);stepTo(p,d.plates[n-1])
        assert.equal(d.progress,1);close(p.hp,after)
      }
    }
    assert.equal(stage(d),'blast')
    assert(d.plates.every(f=>f.pressed))
    const bolts=d.stage.weapons.shots
    assert(bolts.some(l=>l.stop>0)&&bolts.some(l=>l.stop==null))
    const f=d.plates[order.at(-1)-1]
    Object.assign(p,E.at(f,E.angle(d.owner,f),18))
    vulnerable(p)
    until(d,'exposed');close(loss(p),0);close(d.remaining,2.1)
    if(!d.second) {phase(d);assert(d.pending);until(d,'phase2_burst')}
  }
}
{
  const d=arrive(220,true)
  land(d);until(d,'blast')
  assert(!d.plates.some(f=>f.pressed))
  const l=d.stage.weapons.shots[0]
  vulnerable(d.p)
  stepTo(d.p,E.mix(l.from,l.to,.54))
  until(d,'deadbolts')
  frames(5);close(loss(d.p),0)
  assert(l.head&&E.dist(l.from,l.head)>0)
  until(d,'gap')
  assert(loss(d.p)>0&&!d.owner.exposed)
}
console.log('PASS Nine Locks | three solid shields, reverse and normal orders, stopped and unblocked bolts')

for(const second of [false,true]) {
  const d=arrive(227,true),p=d.p
  land(d);if(second) phase(d)
  until(d,'gales')
  const shots=d.stage.weapons.shots
  assert.equal(shots.length,second?5:3)
  assert(!d.target&&!d.stage.call)
  until(d,'crosswind')
  frames(8)
  const shot=shots[Math.floor(shots.length/2)]
  assert(E.dist(shot.head,shot.from)>25)
  vulnerable(p)
  stepTo(p,shot.head)
  assert(loss(p)>0)
  until(d,'gavel')
  vulnerable(p)
  const h=d.stage.weapons.drops[0]
  assert.equal(E.dist(h,p),0)
  frames(1,[1,0]);close(loss(p),0)
  Object.assign(p,E.at(h,Math.PI,95))
  until(d,'exposed')
  close(loss(p),0)
}
console.log('PASS Four Winds | moving hammers, no movement penalty, falling gavel, exposure')

for(const second of [false,true]) for(const dodge of [false,true]) {
  const d=arrive(11,true),p=d.p
  land(d);if(second) phase(d)
  for(const [wind,flight] of [['inner','sunrays'],['outer','halos']]) {
    until(d,wind)
    const rays=d.stage.weapons.shots
    assert(rays.every(l=>!l.head))
    vulnerable(p)
    const i=wind==='inner'?0:rays.findIndex(l=>Math.sin(E.angle(l.from,l.to))>.55)
    const a=E.angle(rays[i].from,rays[i].to)
    const b=E.angle(rays[i+1].from,rays[i+1].to)
    const gap=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))/2
    Object.assign(p,E.at(d.owner,dodge?gap:a,142))
    until(d,flight)
    frames(8);close(loss(p),0)
    assert(rays.every(l=>l.head&&E.dist(l.from,l.head)>12))
    until(d,'gap')
    assert.equal(loss(p)>0,!dodge)
  }
}
console.log('PASS Halo | real rays and halos, gaps between shots, both tempos')
{
  const first=arrive(220)
  land(first)
  const {p,st}=first,hp=first.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(220),1,p,st.time)
  const second=st.encounter
  assert(first.parked&&second.id!==first.id&&!first.cage)
  frames(145);second.owner.die(null,true);frames(1)
  assert.equal(st.encounter,first)
  assert.equal(stage(first),'relocate')
  close(first.owner.hp,hp)
  g.surrender()
  assert(!st.spawnLocks.size&&!st.encounter)
}
console.log('PASS handoff | parking, resumption and surrender')

// Sample the animator at real transition boundaries and during freeze.
{
  const seen=new Set()
  const sample=d=>{
    for(const b of d.owner?d.bodies:d.site.preview) {
      const pose=G.BossEffects.pose(d,b)
      seen.add(pose.state)
      assert(pose.sx>0 && pose.sy>0)
      if(pose.sample!=null) assert(pose.sample>=0&&pose.sample<=1)
    }
  }
  const trio=arrive(223,true)
  sample(trio);land(trio);sample(trio)
  until(trio,'ready');sample(trio)
  until(trio,'ranks');sample(trio)
  const before=trio.remaining
  trio.owner.freeze=.3
  frames(12);close(trio.remaining,before)
  until(trio,'ribbons');sample(trio)
  frames(11);sample(trio)
  assert(trio.bodies.every(b=>b.trailPoints.length===3))
  phase(trio);sample(trio)
  const twins=arrive(17,true)
  land(twins);until(twins,'ready');sample(twins)
  until(twins,'swoop');sample(twins)
  until(twins,'dive');sample(twins)
  until(twins,'eye');Object.assign(twins.p,E.pos(twins.eye))
  until(twins,'exposed');sample(twins)
  const vault=arrive(220,true)
  land(vault);until(vault,'keys');sample(vault)
  assert.deepEqual([...seen].sort(),['enter','idle','hover','windup','cast','charge',
    'channel','exposed','phase2_burst','split'].sort())
}
{
  const d=arrive(11,true)
  d.p.hp=1;d.p.invuln=0;d.p.S.regen=0
  land(d)
  assert(!d.p.dead);close(d.p.hp,1)
}
{
  const d=arrive(223,false,(p,st)=>{
    for(let i=0;i<120;i++) {
      const e=S.spawn(p.x+240,p.y,0,true)
      e.elite=false;e.freeze=10
    }
    st.spawn=30
  })
  land(d)
  assert.equal(d.bodies.length,3)
  assert.equal(M.list.filter(e=>e.boss).length,1)
  const warded=M.list.filter(e=>e.pennant)
  assert.equal(warded.length,4)
  const hp=warded[0].hp
  warded[0].hurt(5);close(warded[0].hp,hp)
  warded[0].hurt(5);assert(warded[0].hp<hp)
  d.owner.die(null,true)
  assert(!M.list.some(e=>e.pennant))
}
{
  const d=arrive(17,true)
  land(d)
  const [left,right]=d.bodies
  const shot=G.Projectiles.spawn({x:left.x,y:left.y,r:10,life:3,pierce:3,hits:new Set(),
    m:{dmg:8,type:'w',kind:'projectile',knock:0}})
  G.Combat.tick(0,d.p)
  const hp=d.owner.hp
  assert(hp<left.maxHp)
  shot.x=right.x;shot.y=right.y
  G.Combat.tick(0,d.p)
  close(d.owner.hp,hp)
  assert.equal(shot.hits.size,1)
  close(d.health().hp,hp)
}
console.log('PASS motion | 10 pose states, freeze, nonlethal arrival, 120-foe wards and piercing deduplication')

// Check actual scheduled marks and cooldowns, including delayed volleys.
{
  const C=G.BossCombat
  const fast={24:'Azure Sphinx Sovereign',30:'Cloudwake Djinn'}
  for(const c of G.DEX.filter(c=>c.boss)) for(const phase of [1,2]) {
    const {p}=start(),quick=!!fast[c.dex],rage=phase===2
    const fresh=()=>{
      const e=S.boss(c,p.x+155,p.y,0)
      close(e.cool,quick?1.05:1.65)
      e.phase=phase
      return e
    }
    const b=fresh()
    assert.equal(!!b.signature.timing,quick)
    b.nextFigure=0;C.cast(b,p)
    const wind=quick?(rage?1.25:1.4):(rage?1.45:1.8)
    close(b.figure.wind,wind);close(b.cool,wind)
    for(const f of b.marks) {close(f.wind,wind);close(f.t,-wind)}
    if(!quick) continue
    assert.equal(c.name,fast[c.dex])
    p.invuln=999
    C.update(b,p,wind-.01);assert(!b.exposed)
    C.update(b,p,.02);assert(b.exposed)
    close(b.recovery,1.5);close(b.cool,rage?1.56:1.82)
    const cycle=b.signature['phase'+phase]
    for(const [i,pattern] of cycle.entries()) {
      const e=fresh()
      e.index=i
      C.cast(e,p)
      assert.equal(e.pattern,pattern)
      const interval={runes:.12,mandala:.18,lightning:.18,cyclone:.16}[pattern]??0
      const warning=rage?.8:.84
      assert(e.marks.length>0)
      for(const [j,f] of e.marks.entries()) {
        close(f.wind,warning)
        close(-f.t,warning+j*interval)
      }
      close(e.cool,warning+2*interval);close(e.lock,e.cool)
      C.update(e,p,warning-.01)
      assert(e.marks.every(f=>f.t<0&&!f.fired))
      C.update(e,p,.02)
      assert(e.marks.some(f=>f.fired)||e.marks.length<3)
      for(let j=0;!e.exposed&&j<240;j++) C.update(e,p,dt)
      assert(e.exposed)
      close(e.cool,rage?1.56:1.82)
    }
  }
}
console.log('PASS Shoals | #24 and #30 openings, both phases, signature and all attack warnings, intervals, recovery, 28 default clocks')

// Force every legal roll once, including visitors. Only the draw is stubbed.
function openings() {
  const {G,start}=harness(),g=G.Game
  G.Input={reset(){}}
  const m=G.getCreature(149).mechanics[0]
  assert.equal(m.wind,0)
  assert.equal(m.force,1540)
  for (const w of [.74,.82,.94,1.05,1.1,1.5,2.8]) assert.equal(G.Tactics.windup(w),w/6)
  console.log('PASS 4.3.3 | Selkie force 1540, windup 0s and seven 1/6 warning checks')
  const byId={}
  let draws=0
  for(const [i,plane] of G.Regions.ALL.entries()){
    for(const [slot,pool] of G.Enemies.enemies[plane.id].bosses.entries()){
      for(const id of pool){
        const {p,st}=start(i,1,i,0,1729)
        p.invuln=p.signature.t=200
        st.spawn=st.nextFormation=999
        const draw=G.Spawner.drawBoss
        st.time=G.BossEncounter.dueAt(st,slot)-1/60
        st.boss=slot
        G.Spawner.drawBoss=()=>id
        try {g.tick(dt,idle)} finally {G.Spawner.drawBoss=draw}
        assert.equal(st.landing.dex,id)
        assert.equal(st.landing.encounter,st.encounter)
        assert.equal(st.encounter.profile.plan,G.Bosses[id].encounter)
        const n=Math.round(st.landing.duration*60)
        for(let frame=0;frame<n;frame++) g.tick(dt,idle)
        const e=G.EnemyMgr.list.find(e=>e.boss&&e.dex===id)
        assert(e&&!st.landing)
        for(let frame=0;frame<240;frame++) g.tick(dt,idle)
        assert(Number.isFinite(e.hp+e.x+e.y)&&!e.dead)
        assert(e.encounter.owner===e)
        byId[id]=(byId[id]||0)+1
        draws++
      }
    }
  }
  assert.deepEqual(byId,{10:6,11:4,17:6,24:4,30:6,37:4,43:6,50:4,56:6,63:4,69:6,113:10,114:10,215:2,216:3,217:2,218:3,219:3,220:3,221:10,222:2,223:2,224:2,225:2,226:2,227:3,228:15,229:3,230:2,231:5})
  console.log('PASS scheduled openings |',draws,'slots, 30/30 encounters, 0 legacy fallbacks',byId)
}
openings()

// Play from spawn to victory using only the movement axis. A fresh seeded
// game keeps the five starter matchups independent of the fixtures above.
function playThrough() {
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  let wins=0
  for(const [id] of specs) for(const hero of G.STARTERS) {
    g.practice(G.Regions.BY.plains,hero,G.getCreature(id))
    const {st,player:p}=g,d=st.encounter,a=st.arena
    for(let frame=0;!a.result&&frame<60*660;frame++) {
      g.tick(dt,evade(G,p,st,idle))
      assert([a.target.hp,p.hp,p.x,p.y].every(Number.isFinite))
    }
    assert.equal(a.result,'win',hero.name+' vs '+id+' after '+st.time+'s')
    assert.equal(a.streak,1)
    assert.equal(d.phase,2)
    assert(d.ended&&!st.encounter)
    wins++
    g.leavePractice()
  }
  assert.equal(wins,25)
  console.log('PASS playthroughs | 25 practice wins with steering only, all five starters against every Plains boss')
}
playThrough()

// Exercise actual envelope scheduling without an audio device. The browser
// checks below run separately with sound disabled on the muted launcher.
function audioChecks() {
  const sources=[],ramps=[]
  const set=globalThis.setInterval,clear=globalThis.clearInterval
  let pump
  globalThis.setInterval=(fn,ms)=>{assert.equal(ms,25);pump=fn;return 1}
  globalThis.clearInterval=()=>{pump=null}
  let time=0,buffers=0
  function param() {
    return {value:1,setValueAtTime(v,t){this.value=v;this.at=t},
      linearRampToValueAtTime(v,t){ramps.push([this.value,v,t-this.at])},
      exponentialRampToValueAtTime(){},cancelScheduledValues(){}}
  }
  const node=()=>({gain:param(),frequency:param(),threshold:param(),knee:param(),ratio:param(),pan:param(),Q:param(),
    connect(n){return n},disconnect(){this.disconnected=true}})
  const source=()=>({...node(),start(t){this.t=t;sources.push(this)},stop(t=time){this.end=t}})
  globalThis.window={}
  globalThis.AudioContext=class {
    get currentTime(){return time}
    sampleRate=48000
    state='running'
    createGain=node
    createDynamicsCompressor=node
    createBiquadFilter=node
    createStereoPanner=node
    createOscillator=source
    createBufferSource=source
    createBuffer(){buffers++;return {getChannelData:()=>new Float32Array(96000)}}
  }
  const advance=seconds=>{
    time+=seconds
    for(const s of sources) if(s.end<=time) s.onended?.()
  }
  start()
  G.Settings.set('sound',true)
  A.unlock()
  try {
    for(const [id,,,n,bpm] of specs) {
      const d=arrive(id),{st}=d
      const m=d.profile.musicProfile
      assert.equal(A.inspect().lastCue.cue,'enter')
      assert.equal(A.inspect().lastCue.bossId,id)
      assert(st.score.endsWith('-enter'))
      const fan=sources.filter(s=>s.envelope).slice(-3)
      close(fan[1].t-fan[0].t,.11);close(fan[2].t-fan[0].t,.23)
      advance(.35)
      land(d)
      const current=()=>A.inspect().decks.at(-1)
      assert.equal(current().bpm,bpm)
      assert.equal(current().root,m.rootMidi)
      assert(A.inspect().pumping&&current().step>0)
      for(const cue of ['a','b']) {
        advance(.08)
        d.begin(cue)
        const last=A.inspect().lastCue
        assert.equal(last.recipe,d.profile.sfxProfile[cue].recipe)
        assert.equal(last.cue,cue)
        const voices=A.inspect().voices
        d.sound(cue)
        assert.equal(A.inspect().voices,voices)
        assert(voices&&voices<=48)
      }
      if(id===220) {
        advance(.3)
        d.begin('a')
        stepTo(d.p,d.plates[2])
        assert.equal(A.inspect().lastCue.cue,'wrong')
        assert.match(A.inspect().lastCue.recipe,/^sqr /)
      }
      const gen=current().generation
      phase(d)
      assert.equal(A.inspect().lastCue.cue,'phase2')
      A.update(st.plane,st)
      assert(current().generation>gen)
      assert.equal(A.inspect().decks.length,2)
      assert.equal(current().bpm,bpm+m.phase2.bpmDelta)
      assert.equal(current().root,m.rootMidi+m.phase2.transpose)
      assert.equal(A.inspect().fade,.16)
      assert(ramps.some(([v,w,t])=>v===0&&w===1&&Math.abs(t-.16)<.0001))
      for(let i=0;i<400;i++) {
        advance(.025)
        pump()
        const info=A.inspect()
        assert(info.musicVoices<=(info.decks.length>1?24:16))
      }
      assert.equal(A.inspect().decks.length,1)
      assert(sources.some(s=>s.buffer&&s.envelope))
      assert(current().step>=0&&current().step<32)
      g.active=false
      assert.equal(A.inspect().voices+A.inspect().musicVoices,0)
      assert(!A.inspect().pumping)
      g.active=true;advance(1);A.update(st.plane,st)
      assert(A.inspect().pumping)
      d.owner.die(null,true)
      assert.equal(st.score,'coda')
      advance(3);frames(165)
      assert.equal(st.score,A.themes.sunroad)
      for(const screen of ['level','chest','relic-swap']) {
        G.UI.screen=screen;G.UI.choosingReward=true;g.active=false
        const count=sources.length,now=st.time
        for(let i=0;i<60;i++) A.update(st.plane,st,1/60)
        assert(sources.length>count&&A.inspect().music>0)
        close(st.time,now)
        advance(1)
        G.UI.choosingReward=false;g.active=true
      }
    }
    assert.equal(buffers,1)
    assert(A.inspect().peak<=24)
    G.Settings.set('musicVolume',0)
    assert(A.playBossSfx(227,'enter'))
    G.Settings.set('sound',false)
    assert(!A.playBossSfx(227,'a'))
    assert.equal(A.inspect().voices+A.inspect().musicVoices,0)
    assert(sources.every(v=>v.disconnected))
    console.log('PASS audio | 20 synthesized cues plus plate buzzer, 5 fanfares, deck ramps, phase tempo and root, 3 reward screens, pause, mute, 0 connected sources')
  } finally {
    g.active=false
    delete globalThis.window
    delete globalThis.AudioContext
    globalThis.setInterval=set
    globalThis.clearInterval=clear
  }
}
audioChecks()

// Inspect the real canvas paths, text metrics, and DOM meter on both screens.
function scenes() {
  const g=G.Game,plane=G.Regions.BY.plains
  g.frameStep=()=>{}
  for(const [k,v] of Object.entries({sound:false,sfxVolume:0,musicVolume:0})) G.Settings.set(k,v)
  const c=document.querySelector('#field').getContext('2d')
  const text=c.fillText
  let calls=[],d
  const check=(ok,msg)=>{if(!ok) throw Error(d?.dex+' '+d?.stage?.name+' '+msg)}
  const points=(x,y)=>new DOMPoint(x,y).matrixTransform(c.getTransform())
  c.fillText=function(t,x,y,...args) {
    const m=c.getTransform(),p=points(x,y)
    calls.push({t,x:p.x,y:p.y,width:c.measureText(t).width*m.a,size:parseFloat(c.font.match(/[\d.]+px/)?.[0])*m.a})
    return text.call(c,t,x,y,...args)
  }
  function render() {
    calls=[]
    const n=window.attacks.frames
    g.draw()
    check(window.attacks.frames===n+1,'missing attack pass')
    const s=d.stage
    const caption=[s.call,d.remaining.toFixed(1)].filter(Boolean).join('  ')
    const call=calls.find(o=>o.t===caption)
    const w=c.canvas.width,h=c.canvas.height
    if([11,17,223].includes(d.dex)) {
      check(!s.call,'unexpected callout')
      const words=/DODGE|BAIT|BANNER|LANCE|STAND|AISLE|SHARD|SWAP|PIN|PERCH|WATCH|HALO|CORRIDOR|EXIT THE|NEW POSITION/
      check(!calls.some(o=>words.test(o.t)),'instruction text on canvas')
      const hud=document.querySelector('.boss-cue')
      if(hud&&d.owner&&!d.owner.exposed) check(!hud.textContent,'instruction in HUD')
    }
    if(s.name==='keys') {
      check(call,'missing '+caption)
      check(call.x>call.width/2&&call.x+call.width/2<w&&call.y>20&&call.y<h-20,'clipped text')
      check(call.size*innerWidth/w>=17,'text too small')
      const moves=document.querySelector('#moves')
      if(moves && innerWidth<=580)
        check(moves.getBoundingClientRect().bottom<(call.y-call.size)*innerHeight/h,'Moves button overlaps signal')
    }
    const bars=document.querySelectorAll('.boss-hud,.arena-foe .arena-bar')
    check(bars.length===1,'duplicate or missing bar')
    if(d.owner) check(Math.abs(parseFloat(bars[0].style.getPropertyValue('--life'))-d.owner.hp/d.owner.maxHp*100)<.001,'life')
    if(s.name==='keys') check([1,2,3].every(n=>calls.some(o=>o.t===n)),'solid plates')
    if(s.name==='blast') check(s.weapons.shots.some(l=>l.stop>0),'cover')
    if(s.name==='dive'||s.name==='gust') check(d.bodies.every(b=>b.trailPoints.length),'talon trails')
    if(s.name==='charge') check(d.lance&&d.k>0,'lance')
    if(['sunrays','halos','crosswind','deadbolts'].includes(s.name))
      check(s.weapons.shots.every(l=>l.head),'moving shots')
    if(d.dex===223) for(const b of d.bodies) check(calls.some(o=>o.t===b.roleBadge),'role badge')
    return s.call
  }
  function open(id,practice,reduced) {
    G.Settings.set('reduceMotion',reduced)
    if(practice) g.practice(plane,G.STARTERS[0],G.getCreature(id))
    else {
      g.start(G.STARTERS[0].dex,plane)
      g.st.spawn=999
      const s=G.Enemies.enemies.plains.bosses.findIndex(pool=>pool.includes(id))
      g.st.landing=G.BossCombat.warn(G.getCreature(id),s,g.player,0)
    }
    g.player.invuln=g.player.signature.t=999
    d=g.st.encounter
    return render()
  }
  function seek(name,shift=false) {
    if(shift) {d.owner.hp=d.owner.maxHp*.5;d.owner.hurt(1)}
    const tick=()=>{
      const s=d.stage.name,p=d.p
      let axis=[0,0]
      if(s==='keys' && ['blast','deadbolts'].includes(name)) {
        const q=d.plates[d.order[d.progress]-1]
        axis=G.U.norm(q.x-p.x,q.y-p.y)
      }
      if(d.dex===220 && s==='phase2_burst' && G.Encounters.dist(p,d.anchor)>8)
        axis=G.U.norm(d.anchor.x-p.x,d.anchor.y-p.y)
      if(s==='swoop' && d.k<.34) axis=[-1,0]
      if(s==='enter'&&d.dex===11&&p.x<d.anchor.x+68) axis=[1,0]
      if(s==='outer'&&G.Encounters.dist(p,d.owner)<168) axis=[1,0]
      if(s==='inner'&&G.Encounters.dist(p,d.owner)>66) axis=G.U.norm(d.owner.x-p.x,d.owner.y-p.y)
      g.tick(1/60,axis)
    }
    for(let i=0;d.stage.name!==name && i<700;i++) tick()
    check(d.stage.name===name,'expected '+name)
    if(d.bodies.length>1 && !d.second) d.bodies.at(-1).hurt(12)
    const k={swoop:.72,eye:.63,outer:.65,ranks:.64,lance:.65,charge:.5,dive:.26}[name]??.28
    while(d.stage.name===name && d.k<k) tick()
    check(d.stage.name===name,'skipped sample')
    return render()
  }
  return {open,seek,render}
}
const capture=process.argv.includes('--capture')
if(capture) mkdirSync('artifacts/plains',{recursive:true})
await browser(async({evaluate:ev,send})=>{
  await ev('window.attacks=('+watchBossArt.toString()+')();true')
  await ev('window.plains=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([223,17,220,227,11].map(id=>G.Sprites.bossKey(id)))')
  for(const width of [1280,390]) {
    const height=width===1280?800:844
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    const seen=new Set()
    for(const practice of [false,true]) for(const [id,,,,,,a,b] of specs) {
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        writeFileSync('artifacts/plains/'+[width,practice?'practice':'run',id,name].join('-')+'.png',png)
      }
      seen.add(await ev('plains.open('+[id,practice,practice].join(',')+')'))
      await shot('arrival')
      const stages=id===17?[a,'dive',b,'gust']:id===223?[a,b,'charge']:id===11?[a,'sunrays',b,'halos']:id===227?[a,'crosswind',b]:[a,b,'deadbolts']
      for(const name of stages) {
        seen.add(await ev('plains.seek("'+name+'")'))
        await shot(name)
      }
      await ev('plains.seek("phase2_burst",true)')
      seen.add(await ev('plains.seek("'+a+'")'))
      await shot(id===220?'reverse':a+'-phase2')
      await ev('G.Game.st.encounter.owner.die(null,true);G.Game.draw()')
    }
    assert.deepEqual([...seen].sort(),['','REVERSE'])
    console.log('PASS',width+'x'+height,'| 10 run/practice scenes, normal and reduced motion, physical attacks, REVERSE, cover and owner HP')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
