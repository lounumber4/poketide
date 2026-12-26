import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

const specs=[
  [30,134,'F Lydian',9,2,'squall','bolt'],
  [216,112,'C# Dorian',14,-2,'record','thread'],
  [219,158,'G harmonic minor',6,1,'lunge','exchange'],
  [24,96,'Eb whole tone',12,2,'mirror','answer'],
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
    const {p,st}=start(1,2,0,0)
    const slot=G.Enemies.enemies.tides.bosses.findIndex(pool=>pool.includes(id))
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
  assert(st.spawnLocks.has(d.id)&&d.lock&&!d.plan.wipe)
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,d.dex===219?2:1)
  if([24,30].includes(d.dex)) close(d.remaining,1.05)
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
assert.equal(profiles.length,5)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,5)
assert.equal(new Set(profiles.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,20)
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
    assert(!G.Hazards.zones.length&&!S.spawn(0,0,0))
    if(foe) assert(foe.yielding&&E.dist(foe,p)>404&&G.World.floor(wall.x,wall.y))
    const remaining=d.remaining
    g.active=false;frames(10);close(d.remaining,remaining);g.active=true
    land(d)
    until(d,a)
    if(id===30) close(d.remaining,.84)
    if(id===24) close(d.remaining,1.4)
    until(d,b)
    if(id===30||id===24) close(d.remaining,.84)
    shift(d)
    assert.equal(stage(d),a)
    if(id===30) close(d.remaining,.8)
    if(id===24) close(d.remaining,1.25)
    until(d,b)
    if(id===30||id===24) close(d.remaining,.8)
    assert(!st.shoals.lanes.length&&!G.Hazards.zones.length&&!G.Hazards.campTime)
    assert.equal(st.spawnLocks.size,1)
    const e=d.owner,f=d.bodies.at(-1)
    e.hp=1;e.pressure=0
    f.hurt(200);f.hurt(200)
    assert(d.ended&&!st.encounter&&!d.cage&&!st.spawnLocks.size&&!d.truce)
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
      assert.equal(G.Hazards.zones.length,1)
      frames(165)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Shoals | 5 scheduled runs and 5 practice rematches, clear courts, timing, resets and single rewards')

// Let the first attack land without defenses. Overlapping rays, touching
// blades and a lingering echo must not charge for the same strike twice.
for(const [id] of specs) {
  const d=enter(id),p=d.p
  land(d)
  p.invuln=0
  for(let i=0;i<600&&p.hp===p.maxHp;i++) step()
  const loss=(p.maxHp-p.hp)/p.maxHp
  assert(loss>.1&&loss<=(id===30?.16:.32)+1e-8,id+' idle damage '+loss)
  const hp=p.hp
  frames(35)
  close(p.hp,hp)
}

// Park an active truce under the twin fight. No old stage or court should
// survive the handoff, and resumption must retain the original HP ledger.
{
  const d=enter(24,false),{p,st}=d
  land(d);until(d,'mirror')
  put(p,d.patch);step()
  const hp=d.owner.hp
  assert(d.truce)
  st.landing=G.BossCombat.warn(G.getCreature(219),1,p,st.time)
  const twins=st.encounter
  assert(d.parked&&!d.truce&&!d.stage&&st.spawnLocks.has(twins.id))
  until(twins,'exchange')
  twins.bodies[1].die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&st.spawnLocks.has(d.id))
  close(d.owner.hp,hp)
  until(d,'mirror')
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks.size)
}
console.log('PASS punishment and handoff | five bounded strikes, no duplicate payment, parked truce resumes cleanly')

// Use input on the live step for pickups and deflections. No cast can
// retroactively track a position after the warning has locked.
{
  const d=enter(30),p=d.p
  land(d)
  close(E.dist(p,d.anchor),0)
  until(d,'squall')
  const l=d.gust
  p.invuln=0
  put(p,E.at(l.from,Math.PI/2,82))
  until(d,'gap')
  put(p,E.mix(l.from,l.to,.5));step(east)
  assert(d.gustUntil>d.clock)
  until(d,'bolt')
  step(east)
  assert(d.bent&&!d.gustUntil)
  until(d,'exposed')
  close(p.hp,p.maxHp)
  close(d.stage.duration,1.45)
  const neutral=enter(30)
  frames(75,east);frames(24)
  assert(!neutral.push)
  const x=neutral.p.x
  frames(90)
  close(neutral.p.x-x,48*neutral.st.crosswind)
  const v=enter(30)
  frames(72);frames(27,east)
  assert(v.owner&&v.push)
  close(v.history.at(-1).x-v.p.x,60)
  shift(v)
  until(v,'gust')
  v.p.invuln=0
  put(v.p,v.head);step()
  assert(v.p.hp<v.p.maxHp&&E.dist(v.head,v.p)>36)
  until(v,'return')
  put(v.p,v.eye)
  const hp=v.p.hp
  until(v,'gap')
  close(v.p.hp,hp)
}
{
  const d=enter(216),p=d.p
  land(d);until(d,'record')
  frames(35,east);until(d,'rewind',[0,1])
  const path=structuredClone(d.path)
  until(d,'replay',[-1,0])
  frames(40,[-1,0])
  assert.deepEqual(d.path,path)
  const mid=path[Math.round((1-d.k)*(path.length-1))]
  assert(E.dist(mid,d.echoes[0])<4)
  until(d,'thread')
  const hp=d.owner.hp*=.85
  frames(Math.ceil(d.remaining/dt)-1)
  put(p,E.mix(d.thread.from,d.thread.to,.5));step(east)
  assert.equal(stage(d),'exposed');close(d.owner.hp,hp)
  until(d,'replay')
  shift(d)
  assert(!d.echoes.length)
  until(d,'replay')
  assert.equal(d.echoes.length,2)
  put(p,d.fold);p.invuln=0
  until(d,'thread');close(p.hp,p.maxHp)
  const old=d.owner.hp
  until(d,'gap')
  close(d.owner.hp-old,d.owner.maxHp*.015)
}
{
  const d=enter(219),p=d.p
  land(d)
  const [left,right]=d.bodies
  function shoot(b) {
    return P.spawn({...E.pos(b),life:2,r:5,pierce:4,hits:new Set(),
      m:{dmg:9,kind:'projectile',type:'w',burn:1,knock:0}})
  }
  const parried=shoot(right)
  G.Combat.tick(0,p)
  assert(!P.all().includes(parried)&&left.hp===left.maxHp)
  until(d,'ready');frames(12)
  const q=shoot(left)
  G.Combat.tick(0,p)
  const {hp,pressure,scorch}=left
  assert(hp<left.maxHp&&pressure>0&&scorch===1)
  put(q,right);G.Combat.tick(0,p)
  assert.deepEqual([right.hp,right.pressure,right.scorch,q.hits.size],[hp,pressure,scorch,1])
  close(d.health().hp,hp)
  shoot(right);G.Combat.tick(0,p)
  assert(left.hp<hp&&right.scorch===2)
  shift(d)
  const lanes=structuredClone(d.lanes),lead=d.lead
  frames(40)
  assert.deepEqual(d.lanes,lanes)
  assert.notEqual(lead,d.lead)
  until(d,'thrust');frames(22)
  assert(d.lanes[0].done&&!d.lanes[1].done)
  until(d,'gap')
  close(E.dist(d.pearl,d.lanes[1].to),0)
  put(p,E.mix(d.rail.from,d.rail.to,.5))
  step(east)
  assert(d.pearl.gold)
  until(d,'blades');assert.equal(d.blades.length,1)
  until(d,'exposed');assert(right.exposed&&left.exposed)
}
for(const orbit of [false,true]) {
  const d=enter(24,false,p=>{
    for(let i=1;i<=8;i++) P.spawn({x:p.x+i*10,y:p.y,friendly:false,life:10})
  })
  assert.equal(d.ghosts.length,6)
  land(d)
  const shard=d.shards[0]
  const intercepted=P.spawn({...E.pos(shard),friendly:false})
  step()
  assert(!P.all().includes(intercepted)&&d.shards.length===2)
  if(orbit) for(let i=0;i<8;i++) P.spawnOrb({owner:d.p,oa:i*Math.PI/4,ospeed:2,orad:86,r:9,
    m:{dmg:.1,kind:'orbit',type:'u',knock:0}})
  until(d,'mirror')
  until(d,'answer',[-1,0])
  assert.equal(d.glints,3)
  assert.equal(d.rays.length,3)
  const rays=structuredClone(d.rays)
  frames(20,[0,1])
  assert.deepEqual(d.rays,rays)
  assert(P.all().every(q=>q.friendly))
}
{
  const d=enter(24),p=d.p
  land(d)
  put(p,d.shards[1]);step()
  assert(d.patch&&d.shards.length===2)
  until(d,'mirror')
  p.signature.t=.27
  frames(22)
  assert(d.truce);close(p.signature.t,.27)
  put(p,d.anchor)
  p.signature.t=0;step()
  assert(p.cast)
  put(p,d.patch);frames(10)
  assert(!p.cast&&d.truce)
  until(d,'answer')
  assert.equal(d.rays.length,0)
  until(d,'exposed')
  assert(!d.truce)
  p.signature.t=500
  until(d,'recover')
  shift(d)
  put(p,d.patch);frames(25)
  assert(d.nextPatch)
  put(p,d.nextPatch);step()
  assert(d.sealed&&!d.truce&&!d.rays.length)
  until(d,'exposed')
}
for(const sign of [-1,1]) {
  const d=enter(226),p=d.p
  land(d)
  p.hover=false;p.chill=12;p.invuln=0
  put(p,E.at(d.anchor,0,300*sign))
  E.contain(p)
  close(Math.abs(p.x-d.anchor.x),174-p.r)
  d.flood[1+sign]=d.clock+8
  shift(d)
  for(const wall of ['breaker','undertow']) {
    assert.equal(stage(d),wall)
    assert(d.flood[d.gate]<=d.clock)
    frames(24)
    while(stage(d)===wall) step(Math.abs(d.gapX-p.x)>3?[Math.sign(d.gapX-p.x),0]:idle)
    assert(Math.abs(p.x-d.gapX)<=42-p.r)
    while(stage(d)==='wave') step()
    close(p.hp,p.maxHp)
  }
  const wet=d.flood.findIndex(v=>v>d.clock)
  assert(wet>=0&&d.flood.some(v=>v<=d.clock))
  put(p,E.at(d.anchor,0,(wet-1)*116))
  until(d,'breach')
  const old=d.flow
  assert(d.drain)
  put(p,E.at(p,Math.PI/2,102))
  until(d,'exposed')
  assert(d.flow===-old&&d.flood[wet]===0)
}
assert.deepEqual([...poses].sort(),['enter','idle','hover','windup','cast','charge','teleport_out',
  'teleport_in','channel','exposed','phase2_burst','split'].sort())
console.log('PASS counterplay | gust catch, fixed echoes, final-tick cut, piercing, parry, truce, both chilled gates, 12 poses')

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
console.log('PASS 25/25 movement-only practice wins')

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
  const text=c.fillText,arc=c.arc,rect=c.roundRect
  let d,paths=[],labels=[],audio=[]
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
    if(!d.st.arena&&d.owner&&['squall','gust','rewind','answer','wave'].includes(s)) {
      const top=(d.owner.y-d.owner.bodyH-12-d.p.y-d.st.panY+h/2)*innerHeight/h
      check(top>=bars[0].getBoundingClientRect().bottom,'boss hidden behind HUD')
    }
    const visible=q=>q.x>=0&&q.x<w&&q.y>=0&&q.y<h
    const disks=r=>paths.filter(q=>q.kind==='arc'&&q.r===r&&visible(q)).length
    const lanes=r=>paths.filter(q=>q.kind==='rect'&&q.h===r&&visible(q)).length
    if(s==='enter') check(disks(39)>=d.points.length,'arrival')
    if(s==='squall'||s==='gust') check(lanes(74),'crosswind')
    if(s==='bolt') check(lanes(46),'bolt')
    if(s==='return') check(disks(56),'calm eye')
    if(s==='rewind'||s==='replay') check(disks(32)>=(d.second?2:1),'echo endpoints')
    if(s==='thread') check(lanes(14)&&disks(31),'cuttable link')
    if(s==='lunge') check(lanes(44)===d.lanes.length,'sword lanes')
    if(s==='exchange') check(lanes(18)&&lanes(16)===3,'pearl and fan')
    if(s==='mirror') check(disks(58)&&(!d.second||disks(44)),'truce')
    if(s==='answer') check(d.rays.length===3&&lanes(36)===3,'mirror discharge')
    if(s==='breaker'||s==='wave'||s==='undertow') {
      const box=paths.find(q=>q.kind==='rect'&&q.r===348&&q.h===360)
      check(box&&box.x>=0&&box.x+348<w&&box.y>0&&box.y+360<h,'clipped court')
      check(Math.abs(d.gapX-d.anchor.x)+42<=174,'clipped gap')
    }
    if(s==='breach') check(disks(62),'breach')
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
      if(d.dex===216) {
        if(s==='ready') axis=[-1,0]
        if(s==='phase2_burst') axis=G.U.norm(-d.p.x,-d.p.y)
        if(s==='record') axis=d.k<.55?[1,0]:[0,1]
        if(s==='rewind'&&d.k<.52) axis=[1,0]
      }
      if(d.dex===30&&s==='squall'&&d.k<.44) axis=[0,1]
      if(d.dex===219&&s==='lunge'&&d.k<.4) axis=[1,0]
      if(d.dex===24&&s==='mirror'&&!d.second) axis=d.k<.48?[-1,0]:d.k<.8?[1,0]:[0,1]
      if(d.dex===24&&s==='mirror'&&d.second&&G.Encounters.dist(d.p,d.patch)>6)
        axis=G.U.norm(d.patch.x-d.p.x,d.patch.y-d.p.y)
      if(d.dex===226&&s==='breaker'&&d.k<.36) axis=[0,1]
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
    check(!g.st.encounter&&!g.st.spawnLocks.size,'release')
    return true
  }
  return {open,seek,finish}
}
const capture=process.argv.includes('--capture')
if(capture) mkdirSync('artifacts/shoals',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.shoals=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,...[30,216,219,24,226].map(id=>G.Sprites.bossKey(id))])')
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
      const stages=id===30?[a,'gust',b]:id===216?[a,'rewind','replay',b]:id===226?[a,'wave',b]:[a,b]
      for(const s of stages) {
        await ev('shoals.seek("'+s+'")')
        if(s!==a||id===24||id===219) await shot(s)
      }
      await ev('shoals.seek("phase2_burst",.38,true)')
      const next=({216:'replay',226:'undertow'})[id]??a
      await ev('shoals.seek("'+next+'",.68)')
      await shot(next+'-phase2')
      if(id===30) {
        await ev('shoals.seek("return")')
        await shot('return-phase2')
      }
      await ev('shoals.finish()')
    }
    console.log('PASS',width+'x'+height,'| 10 run/practice renders, two phases, 20 synthesized cues, wordless floor and single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
