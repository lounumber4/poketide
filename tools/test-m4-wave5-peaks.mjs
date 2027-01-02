import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {EnemyMgr:enemies,EnemyMechanics:M,MiniBoss:H,Spawner:S,Peaks:P}=G

const dt=1/60
const pool=G.Enemies.enemies.peaks
const hunts=new Map([[183,5],[187,7],[190,9],[194,10]])
const rings=[[176,177,178,179],[180,181,182,184],[185,186,188,189],[191,192,193]]
const legacy=[7,8,51,52,53,54,55,57,58,59,60,61,62,88,89,90,91,104,105,106]
const files=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
const offline=readFileSync('offline.js','utf8')
for(const c of JSON.parse(readFileSync('content/foes.json'))) {
  assert(c.dex>=115 && c.enemyOnly===true)
  const request=readFileSync('art-raw/'+c.slug+'.prompt.txt','utf8')
  assert.doesNotMatch(c.name+' '+c.slug+' '+request,/vampir|gargoyl|bat[ -]wing|blood[ -]lord/i)
}
assert.deepEqual(pool.hunters,[175,...hunts.keys()])
assert.deepEqual(pool.rings.flat().filter(d=>d<=114).sort((a,b)=>a-b),legacy)
for(const d of legacy) {
  const c=G.getCreature(d)
  assert(c.art.options.basaltRim && !c.mechanics && !c.enemyOnly)
  assert.equal(c.art.sheets.Idle.w,48)
}
for(let dex=176;dex<=194;dex++) {
  const c=G.getCreature(dex),mini=hunts.has(dex),key=mini?'elite-'+dex:dex
  assert.equal(c.enemyOnly,true)
  assert.equal(c.miniBoss,mini)
  assert.deepEqual(c.planes,['peaks'])
  assert(!G.DEX.some(o=>o.dex===dex) && !Object.values(G.REGION_DEX).flat().includes(dex))
  assert.equal(files.filter(f=>f.dex===dex).length,8)
  if(mini) {
    assert.equal(c.minDepth,hunts.get(dex))
    assert.equal(G.SPRITE_META[key].density,2)
  } else assert.equal(c.ring,rings.findIndex(r=>r.includes(dex)))
  for(const [name,n] of Object.entries({Idle:4,Walk:6,Attack:6,Hurt:3,Faint:5,portrait:1})) {
    const size=mini?96:name==='portrait'?40:48,path='assets/creatures/'+key+'/'+name+'.png'
    const b=readFileSync(path)
    assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[n*size,size])
    assert(offline.includes(path))
  }
}
for(const f of files) assert.equal(createHash('sha256').update(readFileSync(f.path)).digest('hex'),f.sha256,f.path)
for(const [i,level] of [2,5,8,12].entries()) {
  const {p}=start(3,level),seen=new Set()
  for(let j=0;j<240;j++) {
    enemies.list=[]
    seen.add(S.spawn(p.x,p.y,0).dex)
  }
  assert.deepEqual(seen,new Set(pool.rings[i]))
  assert.deepEqual(pool.rings[i].filter(d=>d>114),rings[i])
}
for(const [d,l] of hunts) for(const depth of [l-1,l]) {
  const {p,st}=start(3,depth),seen=new Set()
  for(let j=0;j<80;j++) {
    enemies.list=[];st.nextHunt=0
    seen.add(H.update(st,p,0).dex)
  }
  assert.equal(seen.has(d),depth===l)
}

// Freeze the complete non-art catalog and Champion from the Wave 4 worktree.
const baseline=JSON.parse(readFileSync('content/creatures.json')).filter(c=>c.dex<=114).map(({art,...c})=>c)
baseline.push(JSON.parse(readFileSync('content/foes.json')).find(c=>c.dex===175))
assert.equal(createHash('sha256').update(JSON.stringify(baseline)).digest('hex'),
  '089d278402e9d5170bed3e1878005936479b8bc3db31781414180d5a0768e53c')
console.log('PASS 19 enemy-only foes, thresholds, 20 home regulars, 114 unchanged records, #175 and',files.length,'hashes')

function fight(d,distance=100,level=12) {
  const {p,st}=start(3,level,1)
  p.level=12
  p.refreshStats()
  p.S.dodge=0
  p.moves=[]
  M.fields(st,p,dt)
  const s=st.peaks
  s.next=99
  function spawn(id,x=-distance,y=0) {
    const c=G.getCreature(id)
    const e=c.miniBoss?H.spawn(c,p.x+x,p.y+y,0,12):S.foe(c,p.x+x,p.y+y,S.wave(0,40),true)
    if(!c.miniBoss) enemies.list.push(e)
    e.cool=0
    return e
  }
  const e=spawn(d)
  function cast(kind,unit=e,inspect=()=>{}) {
    p.invuln=0
    for(let i=0;i<300 && !unit.intent;i++) unit.update(dt,p)
    const f=unit.intent,hp=p.hp
    assert.equal(f?.kind,kind,d+' '+kind)
    while(f.age+dt<f.wind-1e-7) unit.update(dt,p)
    assert.equal(p.hp,hp)
    inspect(f)
    for(let i=0;i<180 && unit.intent;i++) unit.update(dt,p)
    assert(!unit.intent && unit.cool>0)
    return f
  }
  function step(seconds) {
    for(let n=0;n<Math.round(seconds/dt);n++) {
      p.invuln=Math.max(0,p.invuln-dt)
      p.chill=Math.max(0,p.chill-dt)
      M.fields(st,p,dt)
    }
  }
  return {p,e,s,st,spawn,cast,step}
}
const carriers=()=>enemies.list.filter(e=>!e.dead && e.carrier)
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-5
// Shoot through Combat.tick, including its real projectile list and procs.
function shoot(p,e,front=true) {
  const x=e.x+(front?5:-5)
  G.Projectiles.spawn({x,y:e.y,vx:front?-300:300,hits:new Set(),m:{kind:'projectile',dmg:1,type:'u'}})
  G.Combat.tick(dt,p)
}
{
  const {e,p,s,step}=fight(176,16)
  e.update(dt,p)
  assert.equal(s.fields[0].kind,'print')
  step(.3)
  const hp=p.hp
  assert(hp<p.maxHp)
  step(.8)
  assert(p.hp<hp)
  step(1)
  assert(!s.fields.length)
}
for(const kill of [true,false]) {
  const {e,p,s,step}=fight(177,120)
  e.update(dt,p)
  assert(!e.fuse)
  e.x=p.x-40
  e.update(dt,p)
  assert(e.fuse)
  close(e.fuse.wind,1.1/6)
  if(kill) e.hurt(e.hp)
  for(let i=0;i<75;i++) e.update(dt,p)
  step(.04)
  assert(e.dead)
  assert.equal(s.fields.length,kill?0:1)
  assert.equal(p.hp===p.maxHp,kill)
  assert.equal(G.Environment.traps.length,0)
}
for(const dodge of [false,true]) {
  const {p,s,cast,e,step}=fight(178,225)
  const x=p.x
  const f=cast('pumice',e,f=>{
    assert(f.origin.x<x && f.pools[0].x===x)
    if(dodge) p.x+=118
  })
  assert.equal(f.pools[0].x,x)
  assert(near(f.pools[0].stone,f.pools[0]))
  assert.equal(s.fields[0].x,x)
  step(.05)
  assert.equal(p.hp===p.maxHp,dodge)
}
{
  const {e}=fight(179)
  const hp=e.hp
  e.hurt(1,null,0,0,0,{dot:true})
  assert.equal(e.plates,3)
  for(let i=3;i>=0;i--) {
    close(e.hurt(1),1-i*.15)
    assert.equal(e.plates,Math.max(0,i-1))
  }
  close(hp-e.hp,4.1)
}
{
  const {e,p,s,step}=fight(180)
  e.hurt(1);e.hurt(1)
  assert(!s.fields.length)
  e.hurt(1)
  assert.equal(s.fields[0].kind,'fissure')
  close(s.fields[0].wind,1.1/6)
  step(1/6)
  assert.equal(p.hp,p.maxHp)
  step(.17/6)
  assert(p.hp<p.maxHp)
}
{
  const {p,e,st,cast,step}=fight(181)
  const x=e.x
  const f=cast('charge')
  close(e.x,x+f.length)
  const [z]=st.foeZones
  assert(f.hit && z.x===x && near(e,z.to))
  const hp=p.hp
  step(1)
  assert(p.hp<hp)
  step(.85)
  assert(!st.foeZones.length)
}
for(const companion of [true,false]) {
  const {spawn,cast,e}=fight(182,215)
  const o=companion && spawn(177,-188)
  const speed=o?.speed
  cast('powder')
  const runner=o||carriers()[0]
  assert(runner.fuse && runner.rally.owner===e)
  assert(runner.rally.speed>1 && runner.speed<=365 && (!o || runner.speed>speed))
}
{
  // Chipping during the flash cancels the reflection before it can arm.
  const {e,p}=fight(184,175)
  e.update(dt,p)
  assert.equal(e.intent.glint,false)
  for(let i=0;i<8;i++) e.update(dt,p)
  assert(e.intent.glint && !e.shell)
  shoot(p,e)
  assert(!e.intent && !e.plates && !e.shell)
  for(let i=0;i<140;i++) e.update(dt,p)
  assert(!e.shell && !G.Projectiles.all().some(o=>o.reflection))
}
for(const d of [184,191,187]) {
  const {e,p,cast,step,st}=fight(d,175)
  cast(e.c.mechanics[0].kind,e,()=>assert(!e.shell))
  assert(e.shell)
  const hp=e.hp
  shoot(p,e)
  assert.equal(e.hp,hp)
  const [shot]=G.Projectiles.all()
  assert(shot.reflection && !shot.friendly && shot.vx>0 && shot.dmg<=14)
  for(let i=0;i<32;i++) G.Combat.tick(dt,p)
  assert(p.hp<p.maxHp)
  if(d===184) {
    step(4)
    assert(e.shell)
    shoot(p,e,false)
    assert(e.hp<hp && !e.plates && !e.shell)
    shoot(p,e)
    assert(!G.Projectiles.all().some(o=>o.reflection))
  } else if(d===191) {
    step(1.6)
    assert(!e.shell)
    const x=e.x
    const f=cast('charge')
    assert(f.hit && e.x>x && near(st.foeZones[0].to,e))
  } else {
    const adds=carriers()
    assert.equal(adds.length,2)
    for(const o of adds) assert(o.dex===177 && o.fuse && o.x<e.x)
    for(let i=0;i<35;i++) {
      for(const o of adds) o.update(dt,p)
      step(dt)
    }
    const vents=st.peaks.fields.filter(z=>z.kind==='vent')
    assert(vents.length && vents.every(z=>z.wind===.96/6))
    const z=vents[0]
    p.x=z.x;p.y=z.y;p.invuln=0
    step(1)
    assert(z.hit)
    step(2)
    assert(!e.shell)
  }
}
{
  const {p,s,e,cast,step}=fight(185,130)
  const f=cast('roll'),trail=s.fields.filter(z=>z.to)
  assert(trail.length===7 && trail[3].y>f.y+60 && near(e,f.to))
  const blast=s.fields.at(-1)
  assert(near(blast,e) && blast.kind==='eruption')
  p.x=e.x+47;p.y=e.y
  close(blast.wind,.86/6)
  step(.8/6)
  assert.equal(p.hp,p.maxHp)
  step(.15/6)
  assert(blast.hit && p.hp<p.maxHp)
}
{
  const {s,p,cast,step}=fight(186)
  const f=cast('slab')
  assert(f.origin && near(f.pools[0],s.fields[0]))
  const z=s.fields[1]
  assert.equal(z.kind,'fissure')
  close(z.wind,.93/6)
  p.y+=79
  step(.85/6)
  assert.equal(p.hp,p.maxHp)
  step(.2/6)
  assert(z.hit)
}
{
  const {e,p,s,cast,step}=fight(188)
  const x=e.x
  cast('fork')
  assert(e.x<x)
  const forks=s.fields.filter(z=>z.wind>0)
  assert.equal(forks.length,2)
  assert(forks.every(z=>near(z,e)) && forks[0].to.y<p.y && forks[1].to.y>p.y)
  p.y=forks[0].to.y
  step(.87/6)
  assert.equal(p.hp,p.maxHp)
  step(.17/6)
  assert(forks[0].hit && !forks[1].hit)
}
{
  const {e,p,s,step}=fight(189)
  e.hurt(1)
  assert.equal(e.plates,1)
  assert.equal(s.fields.length,2)
  assert(s.fields.every(z=>z.kind==='fragment' && z.origin.x===e.x))
  step(.6/6)
  assert(s.fields.every(z=>z.stone.x>e.x && z.stone.x<p.x && z.stone.y<z.origin.y))
  p.y=s.fields[1].y
  step(.58/6)
  assert(s.fields[1].hit)
}
{
  const {p,s,step,cast}=fight(192)
  const f=cast('cross')
  const [a,b,burst]=s.fields
  assert(a.to && b.to && near(burst,f.center))
  for(const l of [a,b]) assert(G.Combat.segment(l,l.to,{...burst,r:0},0.001))
  p.x=burst.x;p.y=burst.y+49
  step(.92/6)
  assert(burst.hit && p.hp<p.maxHp)
}
{
  const {e,p,s,step,cast,spawn}=fight(193)
  const golem=spawn(180)
  golem.hurt(1);golem.hurt(1);golem.hurt(1)
  p.y+=52
  const f=cast('mortar',e)
  const z=s.fields.at(-1)
  assert(f.linked && f.origin && z.kind==='charge' && near(z,f.pools[0]))
  assert(z.y===p.y-52 && M.covers(s.fields[0],z))
  step(.8/6)
  assert(!z.hit)
  step(.14/6)
  assert(z.hit)
}
{
  const {p,s,cast,step}=fight(183)
  const f=cast('blocks')
  const [a,b,link]=s.fields
  assert(f.pools.length===2 && near(a,link) && near(b,link.to))
  step(.8/6)
  assert(p.hp===p.maxHp)
  step(.2/6)
  assert(link.hit)
}
{
  const {p,s,e,cast,step}=fight(190,173)
  const fan=cast('fanfall')
  assert(fan.pools.length===3 && s.fields.length===3)
  step(.25) // Let the first impacts clear before testing the return dive.
  p.y+=114
  const dive=cast('plunge')
  assert(near(e,fan.pools[1]) && !dive.hit)
  const fires=s.fields.filter(z=>z.kind==='lava')
  assert.equal(fires.length,3)
  assert(fires.every((z,i)=>near(z,fan.pools[i])))
  step(.84/6)
  assert(fires[2].hit)
}
{
  const {p,e,s,cast,step}=fight(194,200)
  cast('shed',e,()=>e.hurt(1))
  assert.equal(e.plates,0)
  const bombs=carriers()
  assert.equal(bombs.length,2)
  for(const o of bombs) {
    assert(o.carrier==='bomb')
    for(let i=0;i<175;i++) o.update(dt,p)
    assert(o.dead)
  }
  assert(!p.kills)
  const [a,b]=s.fields.filter(z=>z.kind==='crater')
  const link=s.fields.find(z=>z.to)
  assert(near(a,link) && near(b,link.to))
  assert(Math.hypot(a.x-b.x,a.y-b.y)>130)
  p.x=(a.x+b.x)/2;p.y=(a.y+b.y)/2
  step(1.46)
  assert(link.hit)
}
console.log('PASS 19 Peaks mechanics, locked casts, fuse disarm, flank and armor counterplay')

for(const level of [1,2,3,4,5,6,7,8,9,10,12]) {
  const {p,s,step}=fight(179,120,level)
  const i=level<4?0:level<7?1:level<10?2:3
  step(2.8)
  assert(s.ring===i && s.weights[i]>.998)
  s.next=0;step(dt)
  assert.equal(s.vents.length,[0,1,3,3][i])
  if(!i) continue
  assert.equal(s.next,[0,13,9,6.5][i])
  const [a,b,c]=s.vents
  assert.equal(a.wind,1.4)
  if(i===2) assert(near(a,c) && near(b,c.to))
  if(i===3) {
    assert(b.wind===c.wind && b.wind>a.wind+a.life)
    const exit={x:p.x+(c.x-a.x)/2,y:p.y+(c.y-a.y)/2,r:p.r}
    assert(G.World.floor(exit.x,exit.y) && s.vents.every(z=>!M.covers(z,exit)))
  }
  step(1.3)
  assert.equal(p.hp,p.maxHp)
  step(.16)
  if(i===2) {
    assert.equal(p.hp,p.maxHp)
    step(.5)
  }
  assert((i===2?c:a).hit && p.hp<p.maxHp)
  if(i===3) {
    const hp=p.hp
    p.x+=b.x-a.x;p.y+=b.y-a.y
    step(1.13)
    assert(!s.vents.includes(a) && b.hit && p.hp<hp)
  }
}
{
  const {p,s,st,step,cast,e,spawn}=fight(187,220)
  st.wardStock.R=1
  assert(G.Wilderness.use('R'))
  cast('kiln')
  for(let i=0;i<16;i++) shoot(p,e)
  assert.equal(G.Projectiles.all().filter(o=>o.reflection).length,P.caps.reflections)
  for(let i=0;i<45;i++) G.Combat.tick(dt,p)
  assert.equal(p.hp,p.maxHp)
  assert(!G.Projectiles.all().some(o=>o.reflection))
  shoot(p,e)
  assert(G.Projectiles.all().some(o=>o.reflection))
  cast('slab',spawn(186))
  cast('charge',spawn(181))
  s.next=0
  step(1.55)
  assert.equal(p.hp,p.maxHp)
  assert(s.vents.length && s.fields.length && st.foeZones.length && carriers().length)
  const shield=e.shell,shots=G.Projectiles.all().filter(o=>o.reflection && o.life>0)
  st.landing={};step(dt)
  assert(s.vents.length && s.fields.length && st.foeZones.length && carriers().length)
  assert.equal(e.shell,shield)
  assert(shots.length && shots.every(o=>o.life>0))
}
{
  const {e,p,spawn,step,cast,s}=fight(194)
  cast('shed')
  for(let i=0;i<4;i++) {
    e.cool=0
    cast('shed')
  }
  assert.equal(carriers().length,P.caps.adds)
  for(let i=0;i<40;i++) spawn(189).hurt(1)
  assert.equal(s.fields.length,P.caps.fields)
  step(3)
  assert(!s.fields.length)
  for(let i=0;i<14;i++) spawn(176).update(dt,p)
  assert.equal(s.fields.length,P.caps.prints)
  P.dismiss(s,e)
  assert(!carriers().length)
}
{
  // Backtrack with three hunters present. Retiring the two newest must
  // remove their adds and fields without clearing the first hunter's cast.
  const {p,e,s,spawn,st,cast}=fight(183)
  cast('blocks')
  const kiln=spawn(187),heart=spawn(194)
  // This fixture advances individual hunters, including their stagger.
  e.update(.6,p)
  cast('kiln',kiln)
  kiln.update(.6,p)
  cast('shed',heart)
  assert.equal(carriers().length,5)
  p.x=4.5*G.Chests.levelSize
  H.update(st,p,0)
  assert(kiln.retired && heart.retired && !carriers().length && !p.kills)
  assert(enemies.list.includes(e) && s.fields.length===3 && s.fields.every(z=>z.owner===e))
}
console.log('PASS ring boundaries, delayed vents, links, lane gaps, Protection from Red, landing and caps')

// Reduced motion preserves the fissure positions and the caster pose.
{
  const {e,p,st,s,spawn,step}=fight(192)
  s.next=0;step(dt)
  e.update(dt,p)
  spawn(178).update(dt,p)
  assert.equal(s.vents.length,3)
  const geometry=motion=>{
    G.Settings.set('reduceMotion',motion)
    const paths=[]
    const c=new Proxy({},{get(o,k) {
      if(['arc','roundRect','lineTo','moveTo'].includes(k)) return (...args)=>paths.push([k,...args])
      return o[k]??(()=>{})
    }})
    G.Caldera.ground(c,st)
    for(const o of enemies.list) G.Caldera.cast(c,o.intent,.5)
    return paths
  }
  const full=geometry(false)
  assert(!full.some(([op])=>op==='roundRect'),'capsule overlay')
  assert(full.filter(([op])=>op==='lineTo').length>30,'missing physical terrain')
  assert.equal(G.Tactics.pose(e).state,'windup')
  assert.deepEqual(geometry(true),full)
  G.Settings.set('reduceMotion',false)
  for(const level of [8,5,2,5,8,12]) {
    p.x=(level-.5)*G.Chests.levelSize
    step(.1)
    assert.equal(s.ring,[2,5,8,12].indexOf(level))
    assert(!s.vents.length)
  }
}
console.log('PASS physical seams and windup with reduced motion, retreat and re-entry')
