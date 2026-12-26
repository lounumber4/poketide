import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {harness} from './m4-harness.mjs'

const {G,start,seed}=harness()
const {Spawner,EnemyMgr,EnemyMechanics:M,MiniBoss:H,Chests}=G
const pilots=[115,135,155,175,195],dt=1/60
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
const live=()=>EnemyMgr.list.filter(e=>e.miniBoss&&!e.dead)
const offline=readFileSync('offline.js','utf8')
const plan=readFileSync('docs/M4-BESTIARY-PLAN.md','utf8')
const rows=plan.split('\n').filter(line=>/^\|\d{3}\|/.test(line)).map(line=>line.split('|').slice(1,-1))
assert.deepEqual(rows.map(r=>+r[0]),Array.from({length:100},(_,i)=>115+i))
assert.equal(new Set(rows.map(r=>r[1])).size,100)
assert.deepEqual(rows.filter(r=>r[3].includes('Live')).map(r=>+r[0]),
  G.Creatures.filter(c=>c.enemyOnly).map(c=>c.dex))
for(let i=0;i<5;i++) {
  const group=rows.slice(i*20,i*20+20)
  assert.equal(group.filter(r=>r[3].startsWith('Regular')).length,15)
  assert.equal(group.filter(r=>r[3].startsWith('Mini')).length,5)
  assert.equal(group[0][1],G.getCreature(pilots[i]).name)
  assert.equal(group[0][3],'Mini **Live**')
  assert(group.every(r=>r.length===6 && r.every(Boolean)))
}
console.log('PASS 100 reserved IDs, 75 regulars, 25 hunters, five live pilots')
const seen=[]
assert.deepEqual(G.DEX.map(c=>c.dex),[...Array.from({length:114},(_,i)=>i+1),215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231])
for(const [index,plane] of G.Regions.ALL.entries()) {
  const {st}=start(index)
  const {rings,hunters}=G.Enemies.enemies[plane.id]
  assert(hunters.includes(pilots[index]))
  for(const dex of rings.flat()) {
    const c=G.getCreature(dex)
    assert(!c.boss && !c.miniBoss && c.planes[0]===plane.id)
    if(!c.enemyOnly) seen.push(dex)
  }
  for(const dex of pilots) {
    assert(G.getCreature(dex).enemyOnly && !G.DEX.some(c=>c.dex===dex))
    assert(!G.REGION_DEX[plane.id].includes(dex))
    for(const act of ['Idle','Walk','Attack','Hurt','Faint','portrait'])
      assert(offline.includes('assets/creatures/elite-'+dex+'/'+act+'.png'))
  }
  G.DB.save.shards=6000
  for(let j=0;j<100;j++) assert(!G.Summon.pull(plane).creature.enemyOnly)
  for(const [i,level] of [1,4,7,11].entries()) {
    const x=(level-1)*Chests.levelSize
    const draws=t=>{
      st.time=t
      seed(17)
      const a=[]
      for(let j=0;j<80;j++) {
        EnemyMgr.list=[]
        const e=Spawner.spawn(x,0,G.Enemies.TIERS.findLastIndex(k=>k.from<=t))
        assert(rings[i].includes(e.dex) && e.scale===[.9,1,1.15,1.22][i])
        a.push(e.dex)
      }
      return a
    }
    assert.deepEqual(draws(0),draws(990))
  }
  for(const [i,n] of [4,7,10].entries()) {
    const ring=(level,r)=>Spawner.ring((level-1)*Chests.levelSize,()=>r)
    assert.equal(ring(n-.5,0),i)
    assert.equal(ring(n-.25,.49),i+1)
    assert.equal(ring(n-.25,.51),i)
    assert.equal(ring(n,.99),i+1)
  }
}
assert.equal(seen.length,101)
assert.deepEqual(seen.sort((a,b)=>a-b),G.DEX.filter(c=>!c.boss).map(c=>c.dex))
console.log('PASS 101 exclusive homes, 20 pools, half-level blends, 500 summons and 131 Bestiary entries')

for(const depth of [2,3,6,7,9,10,12]) {
  const {st,p}=start(0,depth)
  const max=depth===2?0:depth<=6?1:depth<=9?2:3
  for(let n=0;n<5;n++) {st.nextHunt=0;H.update(st,p,0)}
  assert.equal(live().length,max)
  if(max>1) {
    p.x=5500
    H.update(st,p,0)
    assert.equal(live().length,1)
    assert.equal(p.kills,0)
  }
}
{
  const {st,p}=start(0,8)
  st.time=31.99
  assert(!H.update(st,p,0))
  for(const boss of [0,5,12]) {
    st.boss=boss
    st.time=G.BossEncounter.dueAt(st,boss)-8
    assert(!H.update(st,p,0))
  }
  st.time=40;st.boss=0
  st.landing={};assert(!H.update(st,p,0));st.landing=null
  st.echo={};assert(!H.update(st,p,0));st.echo=null
  st.lastBossTime=37;assert(!H.update(st,p,0));st.lastBossTime=33
  assert(H.update(st,p,0))
  assert(!H.update(st,p,0))
  assert.equal(st.nextHunt,67.2)
}
{
  const {st,p}=start(3,10)
  const pair=[120,200].map(d=>H.spawn(G.getCreature(175),p.x-d,p.y,0,10))
  for(const e of pair) e.cool=0
  for(let n=0;n<44;n++) for(const e of pair) e.update(dt,p)
  assert(!pair[0].intent && pair[0].cool>0 && !pair[1].intent)
  for(let n=0;n<4;n++) for(const e of pair) e.update(dt,p)
  assert(pair[1].intent && pair[1].intent.age<=4*dt)
}
console.log('PASS levels 2–12, 1/2/3 caps, retreat, cadence and scripted/endless/echo blackout')

for(const [i,dex] of pilots.entries()) {
  const {p,st}=start(i)
  st.nextFormation=999
  Spawner.update(dt,p,st)
  const [e]=live()
  assert.equal(e.dex,dex)
  assert(!e.elite && !e.boss && e.anim.dex==='elite-'+dex)
  assert(EnemyMgr.list.some(o=>!o.miniBoss))
  const dist=()=>Math.hypot(e.x-p.x,e.y-p.y),before=dist()
  const {w,h}=G.Game.viewport()
  assert(Math.abs(p.x-e.x)>w/2||Math.abs(p.y-e.y)>h/2)
  for(let j=0;j<45;j++) {st.time+=dt;Spawner.update(dt,p,st)}
  assert(dist()<before-50)
  for(let j=0;j<360&&!e.intent;j++) {st.time+=dt;Spawner.update(dt,p,st)}
  assert(e.intent && e.intent.age<.1)
  close(e.intent.wind,e.c.mechanics[0].wind/6)
  const shape=e.intent
  p.y+=65
  e.update(.1,p)
  assert.equal(e.intent,shape)
  st.landing={x:p.x,y:p.y,r:150}
  e.update(dt,p)
  assert(!e.intent)
}
console.log('PASS all five edge entries hunt, warn, lock aim and yield to landing')

function fight(i,d=135) {
  const {p,st}=start(i,3)
  p.level=3
  p.S.dodge=p.invuln=0
  p.guardTime=5
  const e=H.spawn(G.getCreature(pilots[i]),p.x-d,p.y,0,3)
  function cast(kind,dodge=()=>{}) {
    e.cool=0
    const hp=p.hp
    e.update(dt,p)
    const f=e.intent
    assert.equal(f.kind,kind)
    close(f.wind,e.c.mechanics[e.turn??0].wind/6)
    const a=f.a
    for(let j=1;j<Math.round(f.wind/dt)-1;j++) e.update(dt,p)
    assert(e.intent && e.intent.progress==null && p.hp===hp)
    dodge()
    for(let j=0;j<65&&e.intent;j++) e.update(dt,p)
    assert(!e.intent && f.a===a)
    return f
  }
  return {e,p,st,cast}
}
{
  const {e,p,cast}=fight(0,230)
  const hp=p.hp,x=e.x
  const f=cast('charge')
  assert(f.pounce && f.hit && p.hp<hp)
  close(e.x-x,f.length)
  const ally=Spawner.spawn(e.x+35,e.y,0,true),{speed,damage}=ally
  const runner=Spawner.spawn(e.x-35,e.y,0,true)
  runner.speed=340
  cast('rally')
  assert(ally.rally.owner===e && ally.speed>speed && ally.damage>damage)
  assert.equal(runner.speed,365)
  M.expire(runner,4.1)
  close(runner.speed,340)
  M.expire(ally,4.1)
  close(ally.speed,speed);close(ally.damage,damage)
}
{
  const {p,st,cast}=fight(1)
  cast('pull')
  p.x+=16
  M.fields(st,p,dt)
  assert(p.vx<0)
  const hp=p.hp
  const f=cast('cone')
  assert(p.hp<hp && !M.covers(f,{x:f.x-80,y:f.y,r:10}))
}
{
  const {e,p,st,cast}=fight(2)
  cast('summon')
  const adds=EnemyMgr.list.filter(o=>o.leader===e)
  assert(adds.length>=2 && adds.length<=3 && adds.every(o=>[38,39].includes(o.dex)))
  cast('slow')
  M.fields(st,p,dt)
  assert(p.chill>0)
  M.fields(st,p,4)
  assert.equal(st.foeZones.length,0)
}
{
  const {e,p,st,cast}=fight(3)
  const hp=p.hp,x=e.x
  const f=cast('charge',()=>p.y+=110)
  assert(!f.hit && hp===p.hp && e.x>x+340)
  const [z]=st.foeZones
  assert(z.kind==='fissure' && z.to.x===e.x)
  p.y-=110
  M.fields(st,p,dt)
  assert(p.hp<hp)
}
{
  const {e,p,cast}=fight(4,182)
  const hp=p.hp
  const f=cast('shockwave')
  assert(p.hp<hp && !M.covers(f,e))
  p.invuln=0
  cast('snare')
  assert(p.snag && p.snag.left<.6)
  const x=p.x
  p.update(.1,[1,0])
  close(p.x,x)
  for(let j=0;j<35;j++) p.update(dt,[1,0])
  assert(!p.snag && p.x>x)
}
console.log('PASS pounce, rally, pull, snap, skeletons, slow, charge, burning crack, annular slam and root')

{
  const h=M.hooks,shield={facing:0,arc:2,reduction:.6}
  assert.equal(h.guard(shield,.1),.4)
  assert.equal(h.guard(shield,Math.PI),1)
  assert.equal(h.guard(shield,0,true),1)
  assert.equal(h.reflect({fraction:.2,cap:20},200,true),20)
  assert.equal(h.link({range:150,rate:20},149,.1),2)
  assert.equal(h.link({range:150,rate:20},151,.1),0)
  assert(!h.reanimate({burst:20,limit:1},25,0))
  assert(h.reanimate({burst:20,limit:1},5,0))
  assert.deepEqual(h.bounce({vx:2,vy:-4},0,1),{vx:2,vy:4})
  assert(h.flank({spread:1,range:10},{x:0,y:0},0,-1).y<0)
  assert.equal(h.fuse({wind:1,r:40,power:1},{x:1,y:2}).kind,'blast')
  assert.deepEqual([0,1,2].map(t=>h.phase({delay:1,life:1},t)),['hidden','active','spent'])
  for(const kind of ['blast','push','chill','mire','fissure']) {
    const {p,e,st}=fight(1,90),hp=p.hp
    const spec={kind,r:120,length:140,arc:1.3,life:2,wind:1,reach:200,recover:2,force:90,interval:.8,power:.5}
    e.c={...e.c,mechanics:[spec]}
    e.cool=0
    for(let n=0;n<60;n++) e.update(dt,p)
    M.fields(st,p,dt)
    assert(p.hp<hp)
    if(kind==='chill'||kind==='mire') assert(p.chill>0)
    if(kind==='push') assert(p.vx>0)
  }
}
console.log('PASS five additional cast types and eight event helpers')

let wards=0
for(const depth of [9,10,11]) {
  const {p,st}=start(0,depth)
  const trials=depth===9?100:500
  let count=0
  for(let j=0;j<trials;j++) {
    EnemyMgr.list=[]
    st.wardStock={};st.drops=[];st.hearts=[]
    st.slain=j%2?'first':null
    const e=H.spawn(G.getCreature(115),p.x,p.y,0,depth)
    const base=Spawner.foe(G.getCreature(12),p.x,p.y,Spawner.wave(0,st.time),true)
    assert(e.hp>base.hp*1.35 && e.damage>base.damage*1.2)
    close(e.goldDrop,4*base.goldDrop*(st.slain?1.45:2))
    const coins=p.gold+p.earned
    const payout=e.goldDrop*p.S.gold/1.5
    st.landing={at:st.time+2}
    e.die(null,true)
    assert(p.gold+p.earned>=coins+payout-1e-6)
    assert.equal(st.drops.length,10)
    close(st.drops.reduce((sum,d)=>sum+d.value,0),10*base.xp)
    assert(st.hearts.length===1 && [1,2].includes(st.hearts[0].size))
    assert(!st.rewards.length && !st.bossesSlain && G.Game.active)
    if(!j) {
      const id=Object.keys(p.items)[0]
      assert(id && G.Items.RARITIES.indexOf(G.Items.BY[id].rarity)>=1)
      close(p.gold+p.earned,coins+payout)
    }
    count+=Object.keys(st.wardStock).length
  }
  if(depth===9) assert.equal(count,0)
  else assert(count/trials>.43 && count/trials<.57)
  wards+=count
}
console.log('PASS 1,100 rewards | 10× XP, heart, 4× elite Orbs, automatic relic, Protection '+wards+'/1000 at Lv. 10–11')
