import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'

const {G,start}=harness()
const {Game:g,Spawner:S,EnemyMgr:M,Encounters:E,Audio:A}=G
G.Input={reset(){}}
const specs=[
  [223,'Standards at Dawn',2.1,3,126,'D Mixolydian','ranks','lance'],
  [17,'Wind Trade',1.7,2,148,'A Lydian','pin','blink'],
  [220,'Nine Teeth Close',2.4,1,92,'E Phrygian','keys','bolt'],
  [227,'The First Toll',1.8,1,108,'B Dorian','hand','boot'],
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
assert.deepEqual(Object.keys(G.EncounterProfiles),['11','17','220','223','227'])
assert.equal(Object.keys(G.Bosses).filter(k=>!E.profile(+k)).length,25)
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
      assert.equal(new Set(d.bodies.map(e=>e.roleBadge)).size,n)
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
    assert(d.stage.call)
    until(d,b)
    if(id===17) {
      frames(73)
      assert.equal(d.poseState,'teleport_out')
      until(d,'flight')
      assert.equal(G.BossEffects.pose(d,d.bodies[1-d.turn]).state,'teleport_in')
    }
    phase(d)
    frames(44);assert.equal(stage(d),'phase2_burst')
    frames(1);assert.equal(stage(d),id===227?b:a)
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
console.log('PASS Plains | 10 run/practice encounters, 5 profiles, 25 legacy plans, 5 rewards, 5 practice rematches')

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
  if(i) close(p.hp,hp)
  else assert(p.hp<hp&&hp-p.hp<=.18*p.maxHp+.001)
}
console.log('PASS courts | obstacles, hazards, spawn holds, restoration, uncredited wipe, elite & boss immunity, both refuges')
{
  const d=arrive(223,true)
  land(d);phase(d);until(d,'ranks');until(d,'gap')
  Object.assign(d.p,E.mix(d.bodies[0],d.flags[0],.6))
  until(d,'lance')
  d.p.x+=70
  until(d,'exposed')
  assert.notEqual(d.leader,0)
  assert(d.bodies.every(b=>b.exposed))
  close(d.stage.duration,1.8)
}
{
  const d=arrive(17,true)
  land(d);until(d,'gap')
  const first=d.patch
  close(first.until-d.clock,3.5)
  frames(209)
  assert(stage(d)==='pin'&&d.patch===first&&d.pin!==first)
  frames(1);assert(!d.patch)
  phase(d);until(d,'reverse')
  assert(!d.patch)
  close(d.remaining,1.2)
}
{
  const d=arrive(17,true)
  land(d);phase(d);until(d,'flight')
  Object.assign(d.p,d.perch)
  frames(1);assert.equal(stage(d),'exposed')
  close(d.stage.duration,1.3)
  frames(80);assert.notEqual(stage(d),'reverse')
}
{
  const d=arrive(220,true),p=d.p
  land(d);assert.equal(stage(d),'clasp')
  const x=p.x
  p.invuln=0
  frames(27,[1,0]);close(p.x,x);close(p.hp,p.maxHp)
  p.hover=true;G.World.move(p,600,0)
  close(E.dist(p,d.anchor),204-p.r)
  for(const order of [[1,2],[2,1]]) {
    until(d,'keys')
    assert.deepEqual(d.order,order)
    Object.assign(p,E.pos(d.plates[order[1]-1]));frames(1);assert.equal(d.progress,0)
    for(const n of order) {Object.assign(p,E.pos(d.plates[n-1]));frames(1)}
    assert.equal(d.progress,2)
    until(d,'exposed')
    if(order[0]===1) {phase(d);assert(d.pending);until(d,'phase2_burst')}
  }
}
{
  const d=arrive(227,true)
  land(d);until(d,'hand')
  d.p.vx=610
  frames(81)
  assert(d.paidTax)
  until(d,'boot')
  d.p.vy=-800
  frames(8)
  close(d.distance,0)
  frames(48,[0,-1])
  until(d,'exposed')
  phase(d);until(d,'boot')
  frames(98,[0,-1]);until(d,'hand');until(d,'stamp')
  close(d.stamp.r,48);close(E.dist(d.stamp,d.p),68)
}
{
  const d=arrive(11,true)
  land(d);phase(d);until(d,'inner')
  Object.assign(d.p,E.pos(d.shards[0]));frames(1)
  assert.equal(d.locked,2)
  until(d,'outer');d.p.x=d.anchor.x+180
  until(d,'exposed')
  close(d.stage.duration,2)
}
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
console.log('PASS counterplay | pennant, return interrupt, clasp, hover cage, both orders, voluntary tax & boot, rear stamp, shard, echo cleanup')

// Sample the animator at real transition boundaries, including interrupting
// the birds' pending return and holding an entire frame under freeze.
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
  until(twins,'blink');frames(75);sample(twins)
  until(twins,'flight');sample(twins)
  Object.assign(twins.p,twins.perch)
  frames(1);sample(twins)
  const vault=arrive(220,true)
  land(vault);until(vault,'keys');sample(vault)
  assert.deepEqual([...seen].sort(),['enter','idle','hover','windup','cast','charge','teleport_out','teleport_in',
    'channel','exposed','phase2_burst','split'].sort())
}
// A wrong command has its own full warning. A neutral command with residual
// velocity never contributes to the boot distance.
{
  const d=arrive(227,true)
  land(d);until(d,'hand')
  frames(81,[1,0])
  assert.equal(stage(d),'tax');close(d.remaining,1.1)
  until(d,'boot')
  frames(96)
  assert.equal(stage(d),'stamp');close(d.remaining,1.15)
}
{
  const d=arrive(11,true)
  d.p.hp=1;d.p.invuln=0;d.p.S.regen=0
  land(d)
  assert(!d.p.dead);close(d.p.hp,1)
  d.p.invuln=500
  phase(d)
  until(d,'echoTell');close(d.remaining,1.25)
  until(d,'echoWave')
  const radius=d.wave
  frames(12)
  close(radius-d.wave,29)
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
console.log('PASS motion | 12 pose states, freeze, failed commands, nonlethal arrival, return wave, 120-foe wards and piercing deduplication')

// Force every legal roll once, including visitors. Only the draw is stubbed.
function openings() {
  const {G,start}=harness(),g=G.Game
  G.Input={reset(){}}
  const m=G.getCreature(149).mechanics[0]
  assert.equal(m.wind,0)
  assert.equal(m.force,1540)
  for (const w of [.74,.82,.94,1.05,1.1,1.5,2.8]) assert.equal(G.Tactics.windup(w),w/6)
  console.log('PASS 4.3.3 | Selkie force 1540, windup 0s and seven 1/6 warning checks')
  const bosses=new Set();let draws=0,legacy=0,byId={}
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
        const isNew=specs.some(([dex])=>dex===id)
        assert.equal(!!st.encounter,isNew)
        if(!isNew) assert(Math.abs(st.landing.at-st.time-3)<1e-6)
        const n=Math.round((st.landing.duration??3)*60)
        for(let frame=0;frame<n;frame++) g.tick(dt,idle)
        const e=G.EnemyMgr.list.find(e=>e.boss&&e.dex===id)
        assert(e&&!st.landing)
        for(let frame=0;frame<240;frame++) g.tick(dt,idle)
        assert(Number.isFinite(e.hp+e.x+e.y)&&!e.dead)
        if(!isNew) {legacy++;bosses.add(id)}
        else {
          assert(e.encounter.owner===e)
          byId[id]=(byId[id]||0)+1
        }
        draws++
      }
    }
  }
  assert.equal(bosses.size,25)
  assert.deepEqual(byId,{11:4,17:6,220:3,223:2,227:3})
  console.log('PASS scheduled openings |',draws,'slots,',legacy,'legacy across',bosses.size,'bosses. Migrated',byId)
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
    const target=(q,range=8)=>{
      const x=q.x-p.x,y=q.y-p.y,r=Math.hypot(x,y)
      return r<range?idle:[x/r,y/r]
    }
    const nearest=()=>G.Encounters.closest(d.owner,p.x,p.y)
    function steer() {
      const s=d.stage.name
      switch(id) {
        case 223:
          if(s==='exposed') return target(nearest(),36)
          if(s==='gap'&&d.cue==='a'||s==='ribbons'&&d.k>.71)
            return target(G.Encounters.mix(d.bodies[d.leader],d.flags[0],.51))
          return d.owner?target(d.anchor):idle
        case 17:
          if(s==='enter') return target({x:0,y:80})
          if(s==='blink'||s==='flight') return target(d.perch)
          return target(nearest(),60)
        case 220:
          if(s==='enter') return target(d.mats[0])
          if(s==='keys'&&d.progress!==2) return target(d.plates[d.order[d.progress]-1])
          if(d.progress===2&&s!=='keys') return target(d.anchor)
          return idle
        case 227:
          if(['ready','recover','gap','exposed'].includes(s)) return target(d.owner,28)
          if(s==='boot'&&d.distance<64) return [Math.cos(d.heading),Math.sin(d.heading)]
          return idle
        case 11:
          if(s==='enter') return target(d.refuges[1])
          if(['outer','wave','echoTell','echoWave'].includes(s)) return target({x:172,y:0})
          return target({x:26,y:0})
      }
    }
    for(let frame=0;!a.result&&frame<60*660;frame++) {
      g.tick(dt,steer())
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
    console.log('PASS audio | 20 synthesized cues, 5 fanfares, deck ramps, phase tempo and root, 3 reward screens, pause, mute, 0 connected sources')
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
  const text=c.fillText,arc=c.arc,rect=c.roundRect,line=c.lineTo
  let calls=[],paths=[],d
  const check=(ok,msg)=>{if(!ok) throw Error(d?.dex+' '+d?.stage?.name+' '+msg)}
  const points=(x,y)=>new DOMPoint(x,y).matrixTransform(c.getTransform())
  c.fillText=function(t,x,y,...args) {
    const m=c.getTransform(),p=points(x,y)
    calls.push({t,x:p.x,y:p.y,width:c.measureText(t).width*m.a,size:parseFloat(c.font.match(/[\d.]+px/)?.[0])*m.a})
    return text.call(c,t,x,y,...args)
  }
  for(const [key,fn] of Object.entries({arc,roundRect:rect,lineTo:line})) c[key]=function(x,y,...args) {
    if(key!=='lineTo'||paths.length<4000) paths.push({key,...G.Encounters.pos(points(x,y)),r:args[0]})
    return fn.call(c,x,y,...args)
  }
  function render() {
    calls=[];paths=[]
    g.draw()
    const s=d.stage,call=calls.find(o=>o.t===s.call)
    check(call,'missing '+s.call)
    const w=c.canvas.width,h=c.canvas.height
    check(call.x>call.width/2&&call.x+call.width/2<w&&call.y>20&&call.y<h-20,'clipped text')
    check(call.size*innerWidth/w>=17,'text too small')
    const moves=document.querySelector('#moves')
    if(moves && innerWidth<=580)
      check(moves.getBoundingClientRect().bottom<(call.y-call.size)*innerHeight/h,'Moves button overlaps solution')
    const bars=document.querySelectorAll('.boss-hud,.arena-foe .arena-bar')
    check(bars.length===1,'duplicate or missing bar')
    if(d.owner) check(Math.abs(parseFloat(bars[0].style.getPropertyValue('--life'))-d.owner.hp/d.owner.maxHp*100)<.001,'life')
    const has=r=>paths.some(p=>p.key==='arc'&&p.r===r&&p.x>0&&p.x<w&&p.y>0&&p.y<h)
    if(s.name==='enter') check(has(39),'arrival footprints')
    if(d.dex===11&&s.name==='enter') check(paths.filter(p=>p.key==='arc'&&p.r===54).length>=2,'shelters')
    if(s.name==='keys') check(has(32)&&[1,2,3].every(n=>calls.some(o=>o.t===n)),'plates')
    if(s.name==='hand') check(has(74),'release timer')
    if(s.name==='pin') check(has(42),'patch')
    if(s.name==='ranks') check(paths.some(p=>p.key==='roundRect'&&p.y!=null&&p.r>300),'parallel lanes')
    if(d.bodies.length>1) for(const b of d.bodies) check(calls.some(o=>o.t===b.roleBadge),'role badge')
    check(paths.length>5,'floor cues')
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
    for(let i=0;d.stage.name!==name && i<700;i++) g.tick(1/60,[0,0])
    check(d.stage.name===name,'expected '+name)
    if(d.bodies.length>1 && !d.second) d.bodies.at(-1).hurt(12)
    return render()
  }
  return {open,seek,render}
}
const capture=process.argv.includes('--capture')
if(capture) mkdirSync('artifacts/plains',{recursive:true})
await browser(async({evaluate:ev,send})=>{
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
        writeFileSync('artifacts/plains/'+[width,practice?'practice':'run',id,name].join('-')+'.png',Buffer.from(data,'base64'))
      }
      seen.add(await ev('plains.open('+[id,practice,practice].join(',')+')'))
      await shot('arrival')
      for(const name of [a,...(id===223?['gap']:[]),b,'phase2_burst',id===227?b:a]) {
        seen.add(await ev('plains.seek("'+name+'",'+(name==='phase2_burst')+')'))
        if(name===a) await shot(name+seen.size)
      }
      await ev('G.Game.st.encounter.owner.die(null,true);G.Game.draw()')
    }
    for(const label of ['BAIT INTO BANNER','DODGE CORRIDOR','WATCH THE SWAP','DODGE PIN','STEP 1 -> 2',
      'REVERSE 2 -> 1','STOP MOVING','MOVE FORWARD','STAND IN HALO']) assert(seen.has(label),label)
    console.log('PASS',width+'x'+height,'| 10 run/practice scenes, normal and reduced motion, 9 solution cues, visible geometry and owner HP')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
