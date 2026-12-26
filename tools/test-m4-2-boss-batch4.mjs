import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {challenge} from './boss-sandbox.mjs'

const {G,start}=harness()
const {EnemyMgr:M,Spawner:S,BossCombat:C,BossItems:B,BossLegends:L,Projectiles:P}=G
const ids=[228,229,230,231],dt=1/60,pi=Math.PI
const close=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' vs '+y)
const pos=({x,y})=>({x,y})
const crew=kind=>M.list.filter(o=>!o.dead && !o.retired && o.recruit===kind)
const marks=kind=>M.list.flatMap(o=>o.marks||[]).filter(f=>f.rite===kind)
function caps(st) {
  assert(C.zones()<=3)
  for(const [kind,n] of Object.entries({hosts:1,hounds:3,workers:1,machines:2}))
    assert(crew(kind).length<=n,kind)
  for(const kind of ['bow','banquet','belt','north']) assert(marks(kind).length<=1,kind)
  assert(marks('flank').length<=3)
  assert(M.list.reduce((n,o)=>n+(o.pile?.petals.length||0),0)<=3)
  assert(M.list.reduce((n,o)=>n+(o.scrap?.length||0),0)<=6)
  assert((st.aperture?.charges||0)<=3)
  assert((G.Game.player.burst?.art.length||0)<=36)
}
function fight(dex) {
  const {p,st}=start(0,1)
  Object.assign(st,{spawn:999,nextFormation:999})
  Object.assign(p,{x:0,y:0,moves:[],motion:{x:0,y:0},invuln:90,need:1e8})
  G.World.openArena({x:0,y:0,r:400})
  const add=(d=dex,x=-223,y=0)=>{
    const o=S.boss(G.getCreature(d),x,y,2)
    M.list.push(o)
    return o
  }
  const b=add()
  function foe(x=80,y=0) {
    const o=new G.Enemy(G.getCreature(38),x,y,{hp:500,spd:100,dmg:10,xp:0})
    M.list.push(o)
    return o
  }
  function step(n) {
    for(let i=0;i<n;i++) {
      st.time+=dt
      for(const o of M.list) if(!o.dead) {
        if(o.signature) C.update(o,p,dt)
        else if(o.crafted) o.update(dt,p)
      }
      caps(st)
    }
  }
  function rage() {
    b.hp=b.maxHp*.5;b.hurt(.01)
    assert.equal(b.phase,2)
    assert.equal(b.pattern,b.signature.phase2[0])
    assert(b.marks.length)
    caps(st)
  }
  function use() {
    b.die(null,true)
    assert.equal(p.heldBossItem,B.items[dex])
    assert(B.activate() && !p.heldBossItem && !B.activate())
    return p.burst
  }
  function run(n) {
    for(let i=0;i<n;i++) {
      st.time+=dt
      B.tick(p,dt);caps(st);B.advance(p,dt)
    }
  }
  return {b,p,st,add,foe,step,rage,use,run}
}

{
  const {b,p,add,step,rage}=fight(228)
  const echo=add()
  C.cast(b,p);C.cast(echo,p)
  assert.equal(marks('bow').length,1)
  const f=b.marks[0],q=pos(f.copy),origin=pos(b)
  close(f.wind,1.2)
  for(const m of [{kind:'beam'},{area:true},{ultHits:1}]) assert(!L.transmute(b,{m}))
  const shoot=()=>{
    P.spawn({...pos(b),hits:new Set(),pierce:2,m:{type:'g',kind:'projectile',dmg:7}})
    G.Combat.tick(0,p)
  }
  for(let i=0;i<3;i++) shoot()
  assert.equal(P.all().length,0)
  assert.equal(b.hp,b.maxHp)
  assert.deepEqual(pos(b.pile),q)
  assert.deepEqual(b.pile.petals.map(pos),[q,q,q])
  shoot()
  assert(b.hp<b.maxHp)
  step(71);assert.deepEqual(pos(b),origin)
  step(2);assert.deepEqual(pos(b),q);assert.deepEqual(pos(f.copy),origin)
  step(91);C.cast(b,p)
  const arc=b.marks[0]
  assert.deepEqual(pos(arc),q);close(arc.wind,1.1)
  p.invuln=0
  p.x=q.x-157*Math.cos(arc.aim);p.y=q.y-157*Math.sin(arc.aim)
  step(159)
  assert.equal(p.hp,p.maxHp)
  rage()
  const second=b.marks[0],before=pos(b)
  step(74)
  assert.notDeepEqual(pos(b),before)
  assert.equal(second.duration,1.4)
  const away=pos(b)
  second.copy.hurt(1e6)
  step(90)
  assert.deepEqual(pos(b),away)
  assert(!L.transmute(b,{m:{}}) && !crew('hosts').length)
}
{
  const {b,p,rage,step}=fight(228)
  const start=pos(b)
  rage();step(74)
  assert.notDeepEqual(pos(b),start)
  step(84)
  assert.deepEqual(pos(b),start)
  assert(!L.transmute(b,{m:{}}))
  assert(b.exposed && !b.marks.length)
}
console.log('PASS Pellithorn | piercing interception, bypasses, swaps, petals, flank escape and cancelled return')

{
  const {b,p,add,st,step,rage}=fight(229)
  const echo=add()
  L.stalk(b)
  step(92)
  assert(b.stalking && Math.hypot(b.x,b.y)>430)
  step(90)
  assert(!b.stalking && Math.hypot(b.x,b.y)<=300)
  p.steering=0;step(92);assert(!st.scent.marked)
  p.motion.x=174;step(89)
  assert(!st.scent.marked)
  step(1);assert(st.scent.marked)
  C.cast(b,p)
  assert.equal(b.marks.length,2)
  for(const f of b.marks) close(f.wind,1.3)
  const [one,two]=b.marks,locked=pos(one.to)
  p.steering=pi/2;step(1)
  assert(!st.scent.marked)
  assert.deepEqual(pos(one.to),locked)
  one.dog.hurt(1e6)
  p.x=340;p.y=310
  step(2);assert.equal(b.marks.length,1)
  step(95);assert(two.dog.stun>0)
  step(142)
  p.x=p.y=0
  C.cast(b,p)
  assert.equal(b.pattern,'lowPounce')
  assert(b.marks[0].to.x>0)
  close(b.marks[0].wind,1.2)
  step(190)
  rage()
  const third=b.marks[2]
  close(third.delay,1.5)
  C.cast(echo,p);step(89)
  assert(third.t < -third.wind)
  step(2);assert(third.t>=-third.wind)
  assert.equal(crew('hounds').length,3)
  b.die(null,true);echo.die(null,true)
  assert(!crew('hounds').length && !st.scent)
}
console.log('PASS Vorskai | stalking deadline, shared scent, steering, fixed lanes, kills, misses and third approach')

{
  const {b,p,step,add}=fight(230)
  const echo=add(230,220)
  b.hurt(1);step(38);b.hurt(1)
  assert.equal(b.scrap.length,1)
  step(1);b.hurt(1)
  assert.equal(b.scrap.length,2)
  Object.assign(p,pos(b.scrap[0]));step(1)
  assert.equal(b.scrap.length,1)
  p.x=p.y=0
  for(let i=0;i<6;i++) {step(40);b.hurt(1);echo.hurt(1)}
  assert.equal(b.scrap.length+echo.scrap.length,6)
  step(481)
  assert.equal(b.scrap.length+echo.scrap.length,0)
  for(let i=0;i<3;i++) {
    for(const o of [b,echo]) {o.index=0;C.cast(o,p)}
    step(168)
  }
  assert.equal(crew('workers').length,1)
  assert.equal(crew('machines').length,2)
  b.die(null,true);echo.die(null,true)
  assert(!crew('machines').length && !crew('workers').length)
}
for(const spoil of [true,false]) {
  const {b,p,step,rage}=fight(230)
  for(let j=0;j<5;j++) {b.hurt(1);step(40)}
  C.cast(b,p);step(71)
  assert(!crew('workers').length)
  step(166)
  const [unit]=crew('machines')
  assert(unit.loaded)
  rage()
  const weld=b.marks[0]
  close(weld.wind,2)
  if(spoil) {
    b.hurt(b.maxHp*.018);assert(!weld.spoiled)
    step(58);b.hurt(b.maxHp*.05)
    assert(weld.spoiled)
  }
  step(125)
  assert.equal(!!unit.walking,!spoil)
  step(92)
  b.nextFigure=3;b.index=2
  C.cast(b,p)
  assert.equal(b.marks.length,spoil?1:2)
  close(b.marks[0].wind,1.3)
  const to=pos(b.marks[0].to)
  p.x=301;step(61)
  assert.deepEqual(pos(b.marks[0].to),to)
  unit.hurt(1e6);step(2)
  assert(!b.marks.length)
}
console.log('PASS Braskenne | quenching, eight-second expiry, worker, loaded battery, broken weld and walking fork')

{
  const {b,p,st,add,step,rage}=fight(231)
  const echo=add()
  step(359);assert.equal(st.aperture.i,0)
  step(1);assert.equal(st.aperture.i,1)
  const h=st.aperture
  close(L.weakness({type:'u'}),1.4);close(L.weakness({type:'w'}),1)
  const hit=(e,type)=>e.hurt(10,null,0,0,0,{type})
  assert(hit(b,'u')>hit(echo,'w')*1.38)
  C.cast(b,p);C.cast(echo,p)
  assert.equal(L.rocks,6)
  assert.equal(marks('belt').length,1);assert.equal(marks('north').length,1)
  const [belt,well]=b.marks
  close(belt.wind,1.6);close(well.wind,1.4);close(well.duration,2)
  step(98)
  p.x=b.x+belt.r-5;p.y=b.y;step(1)
  assert.equal(h.charges,3)
  close(L.weakness({dot:true}),1)
  for(let n=0;n<3;n++) close(L.weakness({type:'g'}),1.4)
  close(L.weakness({type:'g'}),1)
  p.x=b.x-belt.r;p.invuln=0;p.S.dodge=0
  step(1)
  const hp=p.hp
  assert(hp<p.maxHp)
  p.invuln=0;step(30);close(p.hp,hp)
  p.x=0;p.y=0;step(12)
  close(p.y,0)
  step(30);assert(p.y>0 && p.y<=36)
  step(234)
  assert(!b.marks.length)
  rage()
  const i=h.i
  step(95)
  assert.equal(h.spin,1)
  step(3);assert.equal(h.spin,-1)
  assert.equal(h.i,(i+1)%5)
  b.die(null,true);echo.die(null,true)
  assert(!st.aperture)
}
console.log('PASS Othruun | six-second rotation, normal damage, gap crossing, three charges, cooldown, pull and reversal')

{
  const {b,p,add,step,st}=fight(228)
  const others=[229,230,231,231,228].map(d=>add(d))
  for(let i=0;i<8;i++) {
    for(const o of [b,...others]) {o.hurt(1);C.cast(o,p)}
    caps(st)
    if(i===0) {
      // Keep the three-mark preemption check on the legacy crater path.
      G.Encounters.disabled.add(230)
      try {st.landing=C.warn(G.getCreature(230),2,p,st.time)}
      finally {G.Encounters.disabled.delete(230)}
      caps(st);st.landing=null
    }
    step(190)
  }
  for(const o of [b,...others]) o.die(null,true)
  assert(!M.list.some(o=>!o.dead) && !C.zones())
}
// A runner boxed in by terrain can wait for the ring to dissolve.
{
  const {b,p,step}=fight(231)
  b.x=-186
  p.hover=false
  const floor=G.World.floor
  G.World.floor=(x,y)=>Math.hypot(x,y)<7
  try {
    p.invuln=0;p.S.dodge=0
    C.cast(b,p)
    const belt=b.marks[0]
    assert(belt.r>186+p.r+belt.width)
    step(325);close(p.hp,p.maxHp)
  } finally {G.World.floor=floor}
}
const bosses=G.DEX.filter(c=>c.boss)
assert.equal(bosses.length,30)
assert.equal(Object.keys(B.items).length,30)
const fold=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'')
for(const rows of [bosses.map(o=>o.dex),bosses.map(o=>o.slug),bosses.map(o=>o.name),
  bosses.map(o=>G.Bosses[o.dex].name),bosses.map(o=>B.items[o.dex].key),bosses.map(o=>B.items[o.dex].name)])
  assert.equal(new Set(rows.map(fold)).size,30)
const wander=[113,114,221,228,231]
assert.deepEqual(bosses.filter(c=>c.planes.length===5).map(c=>c.dex),wander)
const all=new Set()
for(const [j,r] of G.Regions.ALL.entries()) {
  const home=bosses.filter(c=>!wander.includes(c.dex) && c.planes[0]===r.id)
  assert.equal(home.length,5)
  const seen=new Set()
  for(const [i,pool] of G.Enemies.enemies[r.id].bosses.entries()) {
    const weight=d=>[221,228,231].includes(d)?1:2
    const n=pool.reduce((sum,d)=>sum+weight(d),0)
    const draws=Array.from({length:n},(_,k)=>S.drawBoss(pool,(k+.5)/n))
    for(const d of pool) {
      assert.equal(draws.filter(id=>id===d).length,weight(d))
      seen.add(d);all.add(d)
    }
    for(const [k,id] of ids.entries()) {
      const allowed=(![229,230].includes(id) || r.id==='peaks') && [[2,3,4],[1,2,3],[3,4],[5]][k].includes(i+1)
      assert.equal(pool.includes(id),allowed)
    }
  }
  for(const d of [...wander,...home.map(c=>c.dex)]) assert(seen.has(d))
  const {p,st}=start(j,10)
  st.spawn=999;st.boss=9;st.time=G.BossEncounter.dueAt(st,9)
  const draw=S.drawBoss
  try {
    S.drawBoss=pool=>draw(pool,.99)
    S.update(0,p,st)
    assert.equal(st.landing.dex,231)
  } finally {S.drawBoss=draw}
}
assert.equal(all.size,30)
console.log('PASS 30 unique bosses and items, five residents per plane, five wanderers, endless finales and six-boss overlap')

for(const {dex} of bosses) {
  const {p,use,run}=fight(dex)
  const stats=JSON.stringify(p.S)
  const burst=use()
  assert.equal(burst.item.rarity,'rare')
  close(burst.left,B.items[dex].seconds)
  run(60)
  close(burst.left,B.items[dex].seconds-1)
  run(Math.round(burst.left*60)-1)
  close(p.burst.left,dt);run(1)
  assert(!p.burst && !p.heldBossItem && !p.mods.bossItem)
  assert.equal(JSON.stringify(p.S),stats)
}
{
  const {p,foe,use,run}=fight(228)
  p.steering=0
  const b=use()
  p.x=90;run(45);p.steering=pi/2;run(46)
  assert.equal(b.decoy.x,90)
  const a=foe(100,100);a.role='fan'
  G.Tactics.channel(a,0)
  close(a.aim,Math.atan2(-100,-10))
  assert(!b.decoy)
  G.Tactics.channel(a,0);close(a.aim,0)
  run(91);assert(b.decoy)
}
{
  const {p,foe,use,run}=fight(229)
  p.steering=0
  const b=use(),target=foe()
  p.x=69;run(1);p.steering=pi/2;run(1)
  assert(!b.prints.length)
  p.x=70;run(1);p.steering=0;run(1)
  assert(b.boost===1 && target.hp<target.maxHp)
  for(let i=0;i<4;i++) {p.x+=80;p.steering+=pi/2;run(1)}
  assert.equal(b.prints.length,2)
  run(61);assert(!b.boost)
  run(30);assert(!b.prints.length)
}
{
  const {p,foe,use,run}=fight(230)
  const b=use(),a=foe(),z=foe(167)
  const hits=()=>{for(let j=0;j<4;j++) B.onHit(p,a,1)}
  hits();hits();assert.equal(b.plates,1)
  run(24);hits();assert.equal(b.plates,2)
  run(24);hits();run(1)
  assert(b.bolt && !b.plates)
  run(12);assert(a.hp<a.maxHp && z.hp<z.maxHp)
  run(24);assert(!b.bolt)
}
{
  const {p,foe,use,run,st}=fight(231)
  p.hp-=50
  const b=use(),targets=[foe(),foe(130),foe(200)]
  st.drops.push({x:490,y:0,value:1})
  G.Game.tick(dt,[0,0])
  assert(st.drops[0].x<490)
  for(const i of [0,1,2]) {
    const shot={...B.tooth(p,i),life:1,r:5,friendly:false}
    assert(B.intercept(p,shot) && !B.intercept(p,shot))
  }
  assert(!b.teeth.length && targets.every(o=>o.hp<o.maxHp))
  run(15)
}
console.log('PASS all 30 rare item lifecycles, aim lock, sharp turns, print cap, gated piercing bolt, attraction and three distinct targets')
const records=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
for(const dex of ids) {
  const files=records.filter(f=>f.dex===dex)
  assert.equal(files.length,16)
  for(const {path,sha256} of files) assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha256)
}
execFileSync(process.execPath,['tools/check-originality.mjs','--strings'])
console.log('PASS 64 SHA-256 checks and zero blocked strings')
// Also verify the foreground encounter's phase II tell and zone budget.
await challenge(ids,{228:['skewer',2],229:['bracket',3],230:['hammer',1],231:['belt',1]})
