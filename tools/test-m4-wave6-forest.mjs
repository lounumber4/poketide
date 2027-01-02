import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {EnemyMgr:enemies,EnemyMechanics:M,MiniBoss:H,Spawner:S,Forest:F}=G

const dt=1/60
const pool=G.Enemies.enemies.wilds
const hunts=new Map([[203,5],[207,7],[210,9],[214,10]])
const rings=[[196,197,198,199],[200,201,202,204],[205,206,208,209],[211,212,213]]
const legacy=[9,64,65,66,67,68,70,71,72,73,74,75,92,93,94,107,108,109]
const files=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
const offline=readFileSync('offline.js','utf8')
const ids=Array.from({length:100},(_,i)=>115+i)
for(const rows of [JSON.parse(readFileSync('content/foes.json')),G.Creatures.filter(c=>c.dex>=115 && c.dex<=214)]) {
  assert.deepEqual(rows.map(c=>c.dex),ids)
  for(const c of rows) {
    assert.equal(c.enemyOnly,true)
    assert(!G.DEX.some(o=>o.dex===c.dex) && !Object.values(G.REGION_DEX).flat().includes(c.dex))
  }
}
console.log('PASS 100 enemy-only IDs 115–214 in source and runtime, absent from collections')
assert.deepEqual(pool.hunters,[195,...hunts.keys()])
assert.deepEqual(pool.rings.flat().filter(d=>d<=114).sort((a,b)=>a-b),legacy)
for(const d of legacy) {
  const c=G.getCreature(d)
  assert(c.art.options.groveRim && !c.mechanics && !c.enemyOnly)
  assert.equal(c.art.sheets.Idle.w,48)
}
for(let dex=196;dex<=214;dex++) {
  const c=G.getCreature(dex),mini=hunts.has(dex),key=mini?'elite-'+dex:dex
  assert.equal(c.enemyOnly,true)
  assert.equal(c.miniBoss,mini)
  assert.deepEqual(c.planes,['wilds'])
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
  const {p}=start(4,level),seen=new Set()
  for(let j=0;j<240;j++) {
    enemies.list=[]
    seen.add(S.spawn(p.x,p.y,0).dex)
  }
  assert.deepEqual(seen,new Set(pool.rings[i]))
  assert.deepEqual(pool.rings[i].filter(d=>d>114),rings[i])
}
for(const [d,l] of hunts) for(const depth of [l-1,l]) {
  const {p,st}=start(4,depth),seen=new Set()
  for(let j=0;j<80;j++) {
    enemies.list=[];st.nextHunt=0
    seen.add(H.update(st,p,0).dex)
  }
  assert.equal(seen.has(d),depth===l)
}

// Freeze the complete non-art catalog and Elder Briar Bear from the Wave 5 worktree.
const baseline=JSON.parse(readFileSync('content/creatures.json')).filter(c=>c.dex<=114).map(({art,...c})=>c)
baseline.push(JSON.parse(readFileSync('content/foes.json')).find(c=>c.dex===195))
assert.equal(createHash('sha256').update(JSON.stringify(baseline)).digest('hex'),
  '0a6251bedc245816eb708836098894d9691ae6de2bbf51140cef23705d997700')
console.log('PASS 19 enemy-only foes, thresholds, 18 home regulars, 114 unchanged records, #195 and',files.length,'hashes')

function fight(d,distance=100,level=12) {
  const {p,st}=start(4,level,1)
  p.level=12
  p.refreshStats()
  p.S.dodge=0
  p.moves=[]
  M.fields(st,p,dt)
  const s=st.forest
  s.next=99
  function spawn(id,x=-distance,y=0) {
    const c=G.getCreature(id)
    const e=c.miniBoss?H.spawn(c,p.x+x,p.y+y,0,12):S.foe(c,p.x+x,p.y+y,S.wave(0,40),true)
    if(!c.miniBoss) enemies.list.push(e)
    e.cool=0
    return e
  }
  const e=spawn(d)
  function step(seconds,unit) {
    for(let i=0;i<Math.round(seconds/dt);i++) {
      p.invuln=Math.max(0,p.invuln-dt)
      p.chill=Math.max(0,p.chill-dt)
      G.Hazards.movement(p,dt)
      M.fields(st,p,dt)
      unit?.update(dt,p)
    }
  }
  function cast(kind,unit=e,before=()=>{},after=()=>{}) {
    for(let i=0;i<330 && !unit.intent;i++) step(dt,unit)
    const f=unit.intent
    assert.equal(f?.kind,kind,'#'+unit.dex+' '+kind)
    while(f.age+dt<f.wind-1e-7) step(dt,unit)
    assert(!unit.bark && f.progress==null && !f.hit && !unit.submerged)
    before(f)
    step(dt,unit)
    after(f)
    for(let i=0;i<200 && unit.intent;i++) step(dt,unit)
    assert(!unit.intent && unit.cool>0)
    return f
  }
  function ward() {
    st.wardStock.G=1
    assert(G.Wilderness.use('G'))
  }
  return {p,e,s,st,spawn,cast,step,ward}
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function reflect(p,e) {
  assert(e.bark)
  const hp=p.hp
  p.invuln=0
  e.hurt(1,null,0,0,0,{dot:true})
  if(e.dex===211) e.hurt(1,null,1,0)
  assert.equal(p.hp,hp)
  e.hurt(2,null,-1,0)
  assert(p.hp<hp && e.bark.cool>0)
  const next=p.hp
  p.invuln=0
  e.hurt(2,null,-1,0)
  assert.equal(p.hp,next)
}
for(const id of [196,201]) {
  const {p,e,spawn,cast,step}=fight(id,154),hp=p.hp
  const ally=id===201 && spawn(67,-84,110)
  let high=0,fast=0
  const f=cast(ally?'crisscross':'flank',e,f=>{
    assert.equal(f.route.length,ally?3:2)
    if(ally) close(distance(f.route[0].to,p),distance(ally,p)*.45)
    assert(!M.covers(f,f.route[0]) && M.covers(f,p))
  },f=>{
    while(e.intent) {
      const from={x:e.x,y:e.y}
      if(f.progress*f.length<f.length-f.branches[0].length) assert.equal(p.hp,hp)
      step(dt,e)
      high=Math.max(high,Math.abs(e.y-p.y))
      fast=Math.max(fast,distance(from,e)/dt)
    }
  })
  assert(high>80 && fast>400 && f.hit && p.hp<hp)
  assert(e.speed<fast)
}
for(const id of [199,203,211]) {
  const {p,e,cast,step}=fight(id,159),hp=p.hp
  const f=cast(e.c.mechanics[0].kind,e,f=>{
    assert.equal(p.hp,hp)
    assert(M.covers(f,p))
    assert(!M.covers(f,{x:p.x,y:p.y-80,r:p.r}))
    if(id===203) {
      assert.equal(f.branches.length,3)
      assert(M.covers(f,{...f.branches[2].to,r:p.r}))
    }
  })
  assert(p.hp<hp && p.snag?.left===f.root)
  if(id!==199) reflect(p,e)
  assert.equal(G.Hazards.movement(p,dt).speed,0)
  step(.55)
  assert(!p.snag && p.snagImmune)
  step(2)
  assert(!e.bark)
}
{
  const {p,e,cast,step}=fight(200),hp=p.hp
  cast('heartbark',e,f=>{
    assert(f.braceAt && !e.bark)
    e.hurt(1)
    assert.equal(p.hp,hp)
  })
  reflect(p,e)
  step(1.8)
  const after=p.hp
  e.hurt(1)
  assert(!e.bark && p.hp===after)
}
console.log('PASS flank timing, crossing pursuit, locked root lines, fork, frontal shield and warned thorns')

// The returning leg of a projectile can hit the back of the shield even
// while the player is standing in front of it.
{
  const {p,e,cast}=fight(211)
  cast('rose')
  p.invuln=0
  const hp=p.hp
  for(const sign of [-1,1]) {
    const before=e.hp
    G.Projectiles.spawn({x:e.x+5*sign,y:e.y,vx:-300*sign,hits:new Set(),m:{kind:'projectile',dmg:.05,type:'u'}})
    G.Combat.tick(dt,p)
    assert(e.hp<before)
    assert.equal(p.hp<hp,sign===1)
  }
}

{
  const {p,s,cast,step}=fight(197),hp=p.hp
  cast('seed')
  const [z]=s.fields
  assert.equal(s.fields.length,1)
  step(1.5)
  assert.equal(p.hp,hp)
  step(.1)
  assert(z.hit && p.hp<hp)
  step(.5)
  assert(!s.fields.length)
}
{
  const {p,s,e,cast,step}=fight(202),x=e.x
  const f=cast('petals',e,undefined,f=>{
    assert(f.bud && s.fields.includes(f.bud))
    step(.9,e)
    assert.equal(e.x,x)
    p.x+=63
  })
  assert(!f.bud.hit && f.bud.age>=f.bud.wind && f.hit && e.x>p.x)
}
{
  const {p,e,cast,s,step}=fight(206)
  let first,last
  const f=cast('herd',e,undefined,f=>{
    const [z]=s.fields
    assert(z.x>p.x && f.route.length===3)
    first=f.progress*f.length/dt
    while(f.progress<.8) {
      const before=f.progress
      step(dt,e)
      last=(f.progress-before)*f.length/dt
    }
  })
  assert(f.hit && last>first*1.5 && p.vx>0 && s.fields[0].age<s.fields[0].wind)
}
{
  const {p,e,cast,s,spawn}=fight(206)
  cast('weave',spawn(208))
  // Approach from beside the vine. The nearer of the two mines is live.
  p.y-=47
  const f=cast('herd')
  assert(f.mine===s.fields[0] && f.hit && p.vy<0)
  assert.equal(s.fields.filter(z=>z.kind==='pod').length,2)
}
{
  const {p,e,s,cast,step}=fight(207),hp=p.hp
  cast('oak-ring')
  assert.equal(s.fields.length,5)
  for(const z of s.fields) close(distance(z,p),116)
  assert.equal(p.hp,hp)
  reflect(p,e)
  const [mine]=s.fields
  p.x=mine.x;p.y=mine.y
  step(2.17)
  assert(mine.hit && !e.bark)
}
{
  const {p,e,s,cast,step,spawn}=fight(208)
  const f=cast('weave')
  const [a,b,vine]=s.fields
  assert.deepEqual(vine.pair,[a,b])
  assert(M.covers(f.vine,p) && !M.covers(a,p) && !M.covers(b,p))
  step(.05)
  assert(p.snag && vine.hit)
  const old=a.wind
  cast('fan',spawn(213))
  assert(a.wind<old && b.wind===a.wind && a.wind-a.age>=.72)
  assert(s.fields.some(z=>z.kind==='cloud'))
  p.x=a.x;p.y=a.y
  step(a.wind-a.age+.05)
  assert(a.hit && !s.fields.includes(vine))
}
{
  const {p,e,spawn,s,cast}=fight(212)
  cast('seed',spawn(197))
  const [z]=s.fields
  const hp=p.hp
  const f=cast('burrow',e,undefined,()=>{
    assert(e.submerged && !enemies.queryCircle(e.x,e.y,100).includes(e))
    assert.equal(e.hurt(100),0)
  })
  assert(!e.submerged && e.x>z.x && p.hp<hp && M.covers(f,p))
  reflect(p,e)
}
console.log('PASS delayed blooms, petal cut, acceleration and push, mine ring, vine release, burrow and pollination')

for(const id of [198,204,209]) {
  const {p,e,s,cast,step,spawn}=fight(id,138)
  const pack=[spawn(67,-164,-13),spawn(68,-165,13)]
  cast(e.c.mechanics[0].kind)
  assert.equal(s.fields.length,id===209?2:1)
  step(.36)
  assert(p.chill>0)
  if(id===209) assert(s.fields[0].y<p.y && s.fields[1].y>p.y)
  else assert(s.fields[0].x>p.x)
  if(id===198) assert(pack.every(o=>!o.flank))
  else {
    assert(pack.every(o=>o.flank?.owner===e))
    if(id===209) assert(pack[0].flank.target.y<p.y && pack[1].flank.target.y>p.y)
    else close(pack[0].flank.target.x,s.fields[0].x-s.fields[0].vx*dt)
    const o=pack[0],d=distance(o,o.flank.target)
    // A blocked first step switches to the normal obstacle recovery.
    for(let i=0;i<6;i++) o.update(dt,p)
    assert(distance(o,o.flank.target)<d)
  }
  p.y+=250
  step(2)
  assert(!p.chill && pack.every(o=>!o.flank))
}
for(const dodge of [false,true]) {
  const {p,e,s,cast,step}=fight(205),hp=p.hp
  cast('spore-slam',e,f=>{if(dodge) p.x+=f.r+60})
  step(.1)
  if(dodge) assert(p.hp===hp && !p.chill)
  else assert(p.hp<hp && p.chill && !p.snag)
  const rim=s.fields.find(q=>q.kind==='rim')
  close(rim.wind,1.12/6)
  assert(!M.covers(rim,p))
  // Only the player who dodged the slam can take a second hit this soon.
  p.x=rim.x+rim.r
  step(.1)
  assert.equal(!!p.snag,dodge)
  assert.equal(!!rim.hit,dodge)
}
{
  const {e,p,spawn,cast}=fight(210)
  const a=spawn(67),b=spawn(68)
  const f=cast('moonrun')
  assert(f.hit && e.x>p.x && a.flank.target.y!==b.flank.target.y)
  cast('root-ring',e,q=>{
    assert(M.covers(q,p) && !M.covers(q,{x:q.x,y:q.y,r:p.r}))
  })
  assert(p.snag)
}
{
  const {e,p,s,spawn,cast,step}=fight(214)
  const a=spawn(67),b=spawn(68)
  cast('divide')
  assert(a.flank.target.y<p.y && b.flank.target.y>p.y)
  assert.equal(s.fields.length,3)
  const [l,m,r]=s.fields
  assert(l.x<m.x && r.x>m.x && l.y===r.y)
  reflect(p,e)
  step(2.25,e)
  assert(m.hit && !e.bark)
  for(const radius of [89,112]) {
    const f=cast('grove-slam',e)
    assert.equal(f.r,radius)
    assert(e.openBark>0 && !e.bark)
    close(e.hurt(4),5.4)
  }
  assert.equal(e.turn,0)
  step(1.4)
  assert(!e.openBark)
}
console.log('PASS spore drift and split, pack movement, rim delay, grove crossing, root annulus and exposed slam cycle')

for(const [level,ring] of [[1,0],[3,0],[4,1],[6,1],[7,2],[9,2],[10,3],[12,3]]) {
  const {p,s,step}=fight(199,120,level)
  s.next=4
  step(3.96)
  assert.equal(s.ring,ring)
  assert(!s.marks.length && s.weights[ring]>.99)
  step(.1)
  assert.equal(s.marks.length,ring)
  if(!ring) continue
  assert(s.next>[0,12.9,8.9,6.4][ring])
  const hp=p.hp
  for(const z of s.marks) {
    assert(z.wind>=1.4 && !M.covers(z,{...s.exit.to,r:p.r}))
    assert(G.World.floor(s.exit.to.x,s.exit.to.y))
  }
  step(1.25)
  assert(!p.snag && p.hp===hp)
  step(.15)
  assert(p.snag && p.hp<hp)
}
// Follow the reserved lane for the entire moving hazard, including while
// the rotating gates grow across the original warning.
{
  const {p,s,st,step}=fight(197)
  s.next=0
  step(dt)
  const {exit}=s
  G.Environment.update(4.1,p,st,[0,0])
  for(let i=0;i<=72;i++) {
    const u=i/72
    assert(G.World.floor(exit.x+(exit.to.x-exit.x)*u,exit.y+(exit.to.y-exit.y)*u))
  }
  Object.assign(p,exit.to)
  for(let i=0;i<280;i++) {
    step(dt)
    assert(!p.chill && !p.snag && p.hp===p.maxHp)
  }
  assert(!s.marks.length && !s.exit)
}
for(const guarded of [false,true]) for(const index of [0,1,2]) {
  const {p,s,step,ward}=fight(197)
  if(guarded) ward()
  s.next=0
  step(dt)
  const hp=p.hp,z=s.marks[index]
  p.x=z.x;p.y=z.y
  step(z.wind+.07)
  assert.equal(Boolean(z.hit),!guarded)
  if(guarded) assert(p.hp===hp && !p.chill && !p.snag)
  else if(index<2) assert(p.hp<hp)
  else assert(p.chill && distance(z,p)>0)
}
for(const id of [197,198,199,200,203,205,206,208,211,212,213]) {
  const {p,e,cast,ward,step}=fight(id)
  ward()
  const hp=p.hp
  cast(e.c.mechanics[0].kind)
  if(e.bark) e.hurt(3,null,-1,0)
  for(let i=0;i<180;i++) {
    step(dt)
    assert(p.hp===hp && !p.chill && !p.snag && !p.vx && !p.vy,'ward #'+id)
  }
}
{
  const {e,p,s,step,cast,spawn,st}=fight(214)
  const a=spawn(68)
  cast('divide')
  const b=spawn(212)
  s.next=0
  step(1.12/6,b)
  assert(b.submerged && s.fields.length && e.bark && a.flank && s.marks.length)
  st.landing={x:p.x,y:p.y,r:110}
  step(dt)
  assert(b.intent && b.submerged && e.bark && a.flank && s.fields.length && s.marks.length)
  st.landing=null
  st.echo={at:st.time+1}
  step(dt)
  assert(s.marks.length)
  step(5)
  assert(!s.marks.length)
}
{
  const {p,s,spawn,e,cast,st,step}=fight(207)
  cast('oak-ring')
  const second=spawn(214),third=spawn(203),ally=spawn(67)
  step(.6,e) // Finish the gap between hunters even after the first cast ends.
  cast('divide',second)
  assert(ally.flank && s.fields.length===8)
  p.x=4.5*G.Chests.levelSize
  H.update(st,p,0)
  assert(second.retired && third.retired && !p.kills && !ally.flank)
  assert(s.fields.length===5 && s.fields.every(z=>z.owner===e))
}
{
  const {e,p,s,step,st,spawn}=fight(199)
  const floor=G.World.floor
  G.World.floor=()=>false
  s.next=0
  step(dt)
  G.World.floor=floor
  assert(!s.marks.length && s.next>0)
  step(.8)
  assert.equal(s.marks.length,3)
  const weaver=spawn(208),stag=spawn(198)
  for(const o of [weaver,stag]) for(let i=0;i<42;i++)
    F.release(o,p,M.plan(o,p,o.c.mechanics[0]))
  assert.equal(s.fields.length,F.caps.fields)
  assert.equal(s.fields.filter(z=>z.kind==='pod').length,F.caps.pods)
  e.update(dt,p)
  const geometry=motion=>{
    G.Settings.set('reduceMotion',motion)
    const paths=[]
    const c=new Proxy({},{get(o,k) {
      if(['arc','roundRect','lineTo','moveTo'].includes(k)) return (...args)=>paths.push([k,...args])
      return o[k]??(()=>{})
    }})
    G.Grove.ground(c,st)
    G.Grove.sprout(c,e,e.intent,.5)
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
    assert(!s.marks.length)
  }
}
console.log('PASS depth boundaries and cadence, safe exits, Green protection, landing, retirement, caps and reduced motion')
