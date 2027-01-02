import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
import {challenge} from './boss-sandbox.mjs'

const {G,start}=harness()
const {BossCombat:C, EnemyMgr:M, Spawner:S, BossItems:B, Projectiles:P}=G
const dt=1/60
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const live=kind=>M.list.filter(o=>o.recruit===kind && !o.dead && !o.retired)
function limits(st) {
  assert(C.zones()<=3)
  assert(live('tablets').length<=3)
  assert(M.list.filter(o=>o.wheel && !o.dead).length<=1)
}
function fight(id) {
  const {p,st}=start(G.Regions.ALL.findIndex(r=>G.getCreature(id).planes.includes(r.id)),1)
  Object.assign(p,{x:0,y:0,hover:false,invuln:90,need:1e8,moves:[]})
  st.spawn=999
  G.World.openArena({x:0,y:0,r:360})
  function add(dex=id) {
    const e=S.boss(G.getCreature(dex),-230,0,2)
    M.list.push(e)
    return e
  }
  const b=add()
  function foe(x=0,y=0) {
    const o=new G.Enemy(G.getCreature(12),x,y,{hp:5000,spd:100,dmg:10,xp:0})
    M.list.push(o)
    return o
  }
  function step(seconds) {
    for(let i=0;i<Math.round(seconds*60);i++) {
      st.time+=dt
      for(const o of M.list) if(!o.dead) {
        if(o.signature) C.update(o,p,dt)
        else if(o.recruit) o.update(dt,p)
      }
      P.update(dt,p,M.list)
      limits(st)
    }
  }
  function rage() {
    b.hp=b.maxHp*.5
    b.hurt(1)
    assert.equal(b.phase,2)
    b.nextFigure=3 // isolate the next named cast from the alternating signature
    assert.equal(b.pattern,b.signature.phase2[0])
    assert(b.marks.length)
  }
  return {p,st,b,foe,step,add,rage}
}
{
  const {b,p,step}=fight(220)
  b.index=1;b.hp*=.6
  C.cast(b,p)
  const [a,t,u]=live('tablets')
  assert.equal(b.marks[0].wind,2.4)
  const x=t.x
  const s=P.spawn({x:t.x,y:t.y,hits:new Set(),m:p.signature,pierce:5})
  G.Combat.tick(0,p)
  assert(!P.all().includes(s) && t.darkUntil>0 && t.hp===t.maxHp)
  assert.equal(t.hurt(9999),0)
  a.hurt(9999)
  assert.equal(b.wheel.next,2)
  step(2.38)
  close(b.hp,b.maxHp*.6)
  step(.05)
  close(b.hp,b.maxHp*.64)
  assert.notEqual(t.x,x)
  step(1.6)
  b.index=1
  C.cast(b,p)
  t.hurt(9999);u.hurt(9999)
  assert(!b.wheel && !b.marks.length && b.exposed)
  step(2.6)
  close(b.hp,b.maxHp*.64)
  step(3.5)
  assert.equal(live('tablets').length,3)
}
{
  const {b,p,step,rage}=fight(220)
  rage()
  step(1.28);assert.equal(b.wheel.dir,1)
  step(.05);assert.equal(b.wheel.dir,-1)
  step(1.6)
  b.index=2;C.cast(b,p);step(1.13)
  const a=b.marks[0].ray
  step(1.04)
  assert(a-b.marks[0].ray>1.43)
}
{
  const {b,p,st}=fight(220)
  b.x=1020
  S.update(dt,p,st)
  const plates=live('tablets')
  assert.equal(plates.length,3)
  b.x=300
  S.update(dt,p,st)
  assert.deepEqual(live('tablets'),plates)
}
{
  const id=220
  const {p,b,st,foe}=fight(id)
  const item=B.items[id],seconds=8
  assert.equal(item.name,'Ninth Keywheel');assert.equal(item.rarity,'rare')
  b.die(null,true)
  assert.equal(p.heldBossItem,item)
  assert(B.activate() && !p.heldBossItem && !B.activate())
  const burst=p.burst
  close(burst.left,seconds)
  const a=foe(80)
  const advance=n=>{
    for(let j=0;j<n;j++) {
      st.time+=dt
      B.tick(p,dt)
      B.advance(p,dt)
      assert(burst.art.length<=36)
    }
  }
  for(const j of [0,1,2]) {
    const q=B.tooth(p,j)
    const s=P.spawn({...q,friendly:false})
    G.Combat.tick(0,p)
    assert(!P.all().includes(s))
    assert.equal(burst.teeth.length,2-j)
  }
  advance(90)
  assert(a.hp<a.maxHp && !burst.teeth.length)
  assert(!B.intercept(p,{...B.tooth(p,2),friendly:false,r:8,life:1}))
  assert(burst.left>0 && burst.left<seconds)
  advance(Math.round(burst.left*60)-1)
  close(p.burst.left,dt)
  advance(1)
  assert(!p.burst && !p.heldBossItem && B.haste(p)===1 && !B.onSlab(p,a))
}
console.log('PASS Bronnekar | tablet order, repair, reversal and single-use Keywheel')
await challenge([220])
