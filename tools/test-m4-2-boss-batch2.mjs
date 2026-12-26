import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {harness} from './m4-harness.mjs'
import {challenge} from './boss-sandbox.mjs'

const {G,start}=harness()
const {BossCombat:C, BossDuels:D, EnemyMgr:M, Spawner:S, BossItems:B, Cairns:R, Projectiles:P}=G
const ids=[219,220,221,222,223],dt=1/60
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const live=kind=>M.list.filter(o=>o.recruit===kind && !o.dead && !o.retired)
function limits(st) {
  assert(C.zones()<=3)
  for(const [name,n] of Object.entries({mirrors:2,tablets:3,sentinels:2,banners:2})) assert(live(name).length<=n,name)
  assert(M.list.filter(o=>o.wheel && !o.dead).length<=1)
  assert(M.list.filter(o=>o.sunWard || o.tailwind).length<=8)
  assert(M.list.flatMap(o=>o.marks||[]).filter(f=>f.rite==='join').length<=1)
  assert((st.sky?.knots||0)<=3 && (st.cairns?.walls.length||0)<=4)
  assert(P.all().filter(s=>s.splinter && s.life>0).length<=6)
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
  const {b,p,step}=fight(219)
  C.cast(b,p)
  const [t,u]=live('mirrors'),from=b.x,x=t.x
  assert.equal(b.marks.length,2)
  step(1.18)
  close(b.x,from)
  step(.05)
  close(b.x,x);close(t.x,from)
  step(1.55)
  const mirrorVolley={}
  t.hurt(8,null,0,0,0,{mirrorVolley})
  u.hurt(8,null,0,0,0,{mirrorVolley})
  assert(mirrorVolley.shattered && !b.pendingFan)
  assert.deepEqual(b.marks.map(f=>f.wind),[.95,.95,.95])
  step(.93)
  assert.equal(P.all().length,0)
  step(.05)
  assert.equal(P.all().filter(s=>s.splinter).length,3)
  step(1.5)
  assert(!P.all().length)
}
{
  const {b,step,rage,p}=fight(219)
  rage()
  const [t,u]=live('mirrors'),x=t.x
  assert.deepEqual(b.marks.map(f=>f.wind),[1.4,1.4])
  step(.7)
  close(b.x,x)
  step(.4)
  close(b.x,x)
  step(.35)
  assert(b.marks.length && !b.exposed)
  step(.22)
  assert(b.x!==x && b.exposed)
  step(1.55)
  u.hurt(2)
  assert.equal(b.marks.length,3)
  b.hurt(b.maxHp*10)
  assert(b.exposed && t.stun>0 && !b.marks.length)
  step(1.1)
  assert(!P.all().length)
  b.die(null,true)
  assert(!live('mirrors').length && p.heldBossItem)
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
  const {b,st,p,foe,step,rage}=fight(221)
  foe(86).die(null,true);foe().die(null,false)
  step(.1)
  assert.equal(st.sky.knots,0)
  C.cast(b,p)
  assert.deepEqual(b.marks.map(f=>f.rite),['thunder'])
  step(2.7)
  for(let j=0;j<8;j++) foe(81).die(null,true)
  assert.equal(st.sky.knots,3)
  p.y=99;step(dt)
  assert.equal(st.sky.knots,3)
  p.y=100;step(dt)
  assert.equal(st.sky.knots,2)
  b.index=0;C.cast(b,p)
  assert.deepEqual(b.marks.map(f=>f.wind),[1.1,1.2,1.4])
  const seam=b.marks[1],end=b.marks[2]
  close(seam.x,end.x);close(end.y,p.y+183)
  p.x=82;step(1.12)
  assert.equal(b.marks[0].rite,'ice')
  close(seam.x,0)
  foe(82,100).die(null,true)
  rage()
  assert.deepEqual(b.marks.map(f=>f.rite),['ember','ice','thunder'])
  assert.equal(st.sky.knots,2)
  step(3.75)
  assert(!b.marks.length && b.exposed)
}
// Independently walk the production movement grid to prove a path to every
// perimeter tile, before and after interacting with cover and a moving stone.
function exits(p) {
  const pos=n=>Math.floor(n/32)*32+16
  const q=[{x:pos(p.x),y:pos(p.y)}],seen=new Set(),outside=new Set()
  while(q.length) {
    const o=q.shift(),d=Math.max(Math.abs(o.x-16),Math.abs(o.y-16)),k=o.x+','+o.y
    if(seen.has(k) || d>320) continue
    seen.add(k)
    if(d===320) outside.add(k)
    for(const [dx,dy] of [[32,0],[-32,0],[0,32],[0,-32]]) {
      const u={...o}
      if(!G.World.move(u,dx,dy)) q.push(u)
    }
  }
  return outside
}
{
  const {p,st,b,step,rage}=fight(222)
  const before=exits(p)
  assert.equal(before.size,80)
  C.cast(b,p)
  assert.equal(b.marks.length,2)
  step(1.58)
  assert(!st.cairns.walls.length)
  step(.05)
  assert.equal(st.cairns.walls.length,2)
  const w=st.cairns.walls[0],r=st.cairns.roller
  assert(r && !G.World.floor(w.x,w.y))
  assert.deepEqual(exits(p),before)
  step(1.55)
  C.cast(b,p)
  assert.equal(b.marks[0].wind,1.3)
  const a=Math.atan2(w.y-r.y,w.x-r.x)
  p.x=r.x-Math.cos(a)*26;p.y=r.y-Math.sin(a)*26
  step(dt);close(r.a,a)
  step(.5)
  assert(!st.cairns.roller && b.interruptRoot && G.World.floor(w.x,w.y))
  step(.86)
  assert(!b.interruptRoot && !live('sentinels').length)
  step(1.55);rage()
  assert.equal(b.marks[0].wind,1.2)
  step(1.21)
  assert(st.cairns.roller.hot)
  assert.deepEqual(exits(p),before)
  step(6.1)
  assert(!st.cairns.roller && !st.cairns.walls.length)
}
{
  const {b,p,st,step}=fight(222)
  const floor=G.World.floor
  // A one-tile choke can never accept a contour, even at the last tick.
  C.cast(b,p)
  G.World.floor=(x,y)=>x>=0 && x<32 && floor(x,y)
  try {
    step(1.65)
    assert(!st.cairns.walls.length && !R.plan(b,p,0).length)
    assert(!R.lift(b,{x:16,y:144,rx:16,ry:48},p))
  } finally {G.World.floor=floor}
  const w=R.plan(b,p,0)[0]
  p.x=w.x;p.y=w.y
  assert(!R.lift(b,w,p))
}
{
  const {b,p,step,st}=fight(222)
  C.cast(b,p);step(3.2);C.cast(b,p);step(1.33)
  const [s]=live('sentinels')
  assert(s && st.cairns.walls.length===1)
  const x=s.x
  step(.7)
  assert(s.x!==x && s.anim.cur==='Walk')
  step(5.4)
  assert(!live('sentinels').length)
}
{
  const {b,p,foe,step,st,rage}=fight(223)
  C.cast(b,p);step(1.28);assert(!live('banners').length)
  step(.06)
  const sun=live('banners').find(o=>o.sun),wind=live('banners').find(o=>!o.sun)
  const a=foe(sun.x,sun.y),z=foe(wind.x,wind.y)
  D.gifts()
  assert(z.tailwind && a.sunWard)
  const start=z.x
  z.update(dt,p)
  close(Math.hypot(z.x-start,z.y-wind.y),125*dt)
  assert.equal(a.hurt(10),0)
  D.gifts();assert.equal(a.hurt(10),10)
  a.x+=180;D.gifts();a.x-=180;D.gifts()
  assert(!a.sunWard)
  st.time+=3;D.gifts();assert(!a.sunWard)
  a.x+=180;D.gifts();a.x-=180;D.gifts()
  assert(a.sunWard)
  step(1.6);rage()
  assert.equal(b.marks[0].wind,1.6)
  step(1.63)
  assert(!sun.sun && wind.sun && a.tailwind && z.sunWard)
  step(1.6)
  C.cast(b,p)
  assert.equal(b.marks[0].wind,1.25)
  step(1.28)
  assert(b.dash?.lance)
  wind.hurt(1e6)
  assert(b.dismounted && b.exposed && !b.dash && !z.sunWard)
  b.die(null,true)
  assert(!a.tailwind && !live('banners').length)
}
{
  const {b,p,foe,step,st}=fight(223)
  C.cast(b,p);step(1.35)
  const flags=live('banners')
  for(const f of flags) f.x=880
  const [a,z]=flags.map(f=>foe(805,f.y))
  D.gifts()
  assert(a.sunWard || a.tailwind)
  S.update(dt,p,st)
  assert(!live('banners').length)
  assert(!a.sunWard && !a.tailwind && !z.sunWard && !z.tailwind,'retired standards must lose their gifts immediately')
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
console.log('PASS five phase transitions, locked casts, counterplay, repair, charge, wards and grid escape')

for(const id of ids) {
  const {p,b,add,foe,st,step}=fight(id)
  const second=add()
  if(id===221) for(let i=0;i<7;i++) foe(55).die(null,true)
  C.cast(b,p)
  if(id===222) p.x+=240
  C.cast(second,p)
  limits(st)
  step(1.65)
  if(id===219) assert.equal(live('mirrors').length,2)
  if(id===220) assert.equal(live('tablets').length,3)
  if(id===221) assert.equal(st.sky.knots,3)
  if(id===222) {
    assert.equal(st.cairns.walls.length,3)
    const original=st.cairns.roller
    R.roll(second,{x:0,y:0},0,280)
    assert.equal(st.cairns.roller,original)
    for(let i=0;i<5;i++) R.lift(second,{x:-240,y:-272+96*i,rx:48,ry:16},p)
    assert.equal(st.cairns.walls.length,4)
    assert.equal(exits(p).size,80)
    step(1.56)
    C.cast(b,p);C.cast(second,p)
    step(1.36)
    assert.equal(live('sentinels').length,2)
    assert(!G.BossRites.recruit(b,b,'sentinels',110,20,80,1))
  }
  if(id===223) {
    assert.equal(live('banners').length,2)
    for(const flag of live('banners')) for(let i=0;i<10;i++) foe(flag.x+i,flag.y)
    D.gifts()
    assert.equal(M.list.filter(o=>o.sunWard || o.tailwind).length,8)
    step(1.6)
    C.patterns.joiningDay(b,p,0)
    C.patterns.joiningDay(second,p,0)
    assert.equal(M.list.flatMap(o=>o.marks||[]).filter(f=>f.rite==='join').length,1)
  }
  // Force an additional landing during occupied marks.
  st.landing=C.warn(G.getCreature(220),2,p,st.time)
  limits(st)
  b.die(null,true);second.die(null,true)
  assert(!M.list.some(o=>!o.dead && (o.recruit || o.sunWard || o.tailwind)))
  assert(!st.wheel && !st.sky && !st.cairns?.walls.length && !st.cairns?.roller)
}
{
  const {p,b,add,st,step}=fight(219),other=add()
  for(let i=0;i<5;i++) P.spawn({splinter:true,friendly:false,boss:other,x:300,life:5})
  C.cast(b,p);step(2.8)
  live('mirrors')[0].hurt(9);step(.97)
  assert.equal(P.all().length,6)
  limits(st)
}
console.log('PASS concurrent echoes, landing priority, global summon, field, buff and splinter limits')
const rares=['Shoreglass Foil','Ninth Keywheel','Squallweft Cuff','Cairnrunner Heel','Vane of the Dawnroad']
for(const [i,id] of ids.entries()) {
  const {p,b,st,foe}=fight(id)
  const item=B.items[id],seconds=[7,8,6,8,9][i]
  assert.equal(item.name,rares[i]);assert.equal(item.rarity,'rare')
  b.die(null,true)
  assert.equal(p.heldBossItem,item)
  assert(B.activate() && !p.heldBossItem && !B.activate())
  const burst=p.burst
  close(burst.left,seconds)
  const a=foe(80),z=foe(134)
  const advance=n=>{
    for(let j=0;j<n;j++) {
      st.time+=dt
      B.tick(p,dt)
      B.advance(p,dt)
      assert(burst.art.length<=36)
    }
  }
  if(id===219) {
    B.onHit(p,a,20);B.onHit(p,a,100);B.onHit(p,a,220,null,{dot:true})
    advance(59);close(z.hp,z.maxHp)
    advance(1);close(z.hp,z.maxHp-70);close(a.hp,a.maxHp)
    assert.equal(burst.art.length,1)
    advance(60);close(z.hp,z.maxHp-70)
  }
  if(id===220) {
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
  }
  if(id===221) {
    const far=foe(174),fourth=foe(207)
    const strike=()=>B.onHit(p,a,40)
    strike();strike()
    close(z.hp,z.maxHp)
    strike()
    assert(z.hp<z.maxHp && far.hp<far.maxHp && fourth.hp===fourth.maxHp)
    assert.equal(burst.art.length,3)
    strike();strike();strike()
    assert.equal(burst.pulse,1)
    advance(25);strike();strike();strike()
    assert(a.slow && a.chill===.52)
    const hp=z.hp
    advance(25);strike();strike();strike()
    assert.equal(burst.pulse,3);assert(z.hp<hp)
    for(let j=0;j<100;j++) {st.time+=.5;strike()}
    assert.equal(burst.art.length,36)
  }
  if(id===222) {
    p.x=109;advance(1);assert(!burst.slabs.length)
    p.x=110;advance(1)
    assert(B.onSlab(p,a))
    const shot={x:115,y:0,r:6,life:1,friendly:false}
    assert(B.intercept(p,shot) && !B.intercept(p,shot))
    p.x=335;advance(1)
    assert.deepEqual(burst.slabs.map(q=>q.x),[220,330])
    advance(89);assert.equal(burst.slabs.length,2)
    advance(1);assert(!burst.slabs.length)
  }
  if(id===223) {
    close(B.haste(p),1.3);assert(B.absorb(p) && !B.absorb(p))
    p.x=111;advance(1);close(B.haste(p),1)
    p.x=160;advance(1);close(burst.flag.x,160)
    close(B.haste(p),1.3);assert(!B.absorb(p))
  }
  assert(burst.left>0 && burst.left<seconds)
  advance(Math.round(burst.left*60)-1)
  close(p.burst.left,dt)
  advance(1)
  assert(!p.burst && !p.heldBossItem && B.haste(p)===1 && !B.onSlab(p,a))
}
console.log('PASS five drops, single use, direct-hit gates, bounded bounces, moving cover, flag, countdown and expiry')

const roster=new Set()
for(const plane of G.Regions.ALL) {
  for(const [slot,pool] of G.Enemies.enemies[plane.id].bosses.entries()) {
    for(const id of pool) roster.add(id)
    for(const [i,id] of ids.entries()) {
      const place=['tides','plains',null,'wilds','plains'][i]
      const eligible=(!place || place===plane.id) && [[1,2,3],[2,3,4],[3,4],[3,4],[1,2]][i].includes(slot+1)
      assert.equal(pool.includes(id),eligible,plane.id+' slot '+slot+' #'+id)
    }
    if(pool.includes(221)) {
      const n=pool.reduce((n,id)=>n+2*(G.Bosses[id].weight??1),0)
      const draws=Array.from({length:n},(_,j)=>S.drawBoss(pool,(j+.5)/n))
      for(const id of pool) assert.equal(draws.filter(d=>d===id).length,[221,228].includes(id)?1:2)
    }
    if(slot===4) assert.deepEqual(pool,[113,114,231])
  }
}
assert.equal(roster.size,30)
assert.deepEqual([...roster].sort((a,b)=>a-b),Object.keys(G.Bosses).map(Number))
assert.deepEqual(G.getCreature(221).colors,['U','R'])
const inventory=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
for(const dex of ids) {
  const entries=inventory.filter(r=>r.dex===dex)
  assert.equal(entries.length,16)
  for(const r of entries) assert.equal(createHash('sha256').update(readFileSync(r.path)).digest('hex'),r.sha256)
  assert.equal(G.SPRITE_META[dex].a.Idle.w,48)
  assert.equal(G.SPRITE_META['boss-'+dex].a.Idle.w,96)
}
execFileSync(process.execPath,['tools/check-originality.mjs','--strings'])
console.log('PASS 30 bosses, all five planes and weighted slots, 80 SHA-256 records and zero blocked strings')

// Also verify the foreground encounter's phase II tell and zone budget.
await challenge(ids,{221:['thunder',1],222:['rake',1]})
