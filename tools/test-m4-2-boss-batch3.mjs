import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {harness} from './m4-harness.mjs'
import {challenge} from './boss-sandbox.mjs'

const {G,start}=harness()
const {BossCombat:C,BossItems:B,EnemyMgr:M,Spawner:S}=G
const dt=1/60,ids=[224,225,226,227]
// These two overlap fixtures exercise the legacy three-mark preemption
// path. The browser challenge below uses the live M5 plans.
function crater(id,p,st) {
  G.Encounters.disabled.add(id)
  try {return C.warn(G.getCreature(id),2,p,st.time)}
  finally {G.Encounters.disabled.delete(id)}
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const active=()=>M.list.filter(e=>!e.dead && !e.retired)
const oozes=()=>active().filter(e=>e.recruit==='oozes')
function limits(st) {
  const bosses=active().filter(b=>b.signature)
  const marks=bosses.flatMap(e=>e.marks)
  const n=(...kinds)=>marks.filter(f=>kinds.includes(f.rite)).length
  assert(C.zones()<=3)
  assert(bosses.flatMap(b=>b.pools||[]).length+n('vat')<=2)
  assert(bosses.flatMap(b=>b.brews||[]).length<=2 && oozes().length<=4)
  assert(bosses.flatMap(b=>b.springs||[]).length<=2)
  assert(bosses.reduce((sum,b)=>sum+(b.charges||0)+(b.beads?.length||0),0)<=4)
  assert(n('cleave')<=1 && n('eye')<=1 && n('gate')<=1 && n('breach')<=1)
  assert(n('writ')<=1 && n('witness')<=1 && (st.writ?.samples.length||0)<=2)
  assert((G.Game.player.burst?.art.length||0)<=36)
}
function fight(id) {
  const {p,st}=start(G.Regions.ALL.findIndex(r=>r.id===G.getCreature(id).planes[0]),1)
  Object.assign(p,{x:0,y:0,invuln:90,moves:[],need:1e8})
  st.spawn=999
  G.World.openArena({x:0,y:0,r:400})
  const add=(d=id,x=-228,y=0)=>{
    const b=S.boss(G.getCreature(d),x,y,2)
    M.list.push(b)
    return b
  }
  const b=add()
  function foe(x=130,y=120,d=38) {
    const o=new G.Enemy(G.getCreature(d),x,y,{hp:500,spd:110,dmg:10,xp:0})
    M.list.push(o)
    return o
  }
  function step(frames) {
    for(let i=0;i<frames;i++) {
      st.time+=dt
      for(const o of M.list) if(!o.dead) {
        if(o.signature) C.update(o,p,dt)
        else if(o.recruit) o.update(dt,p)
      }
      S.separate(M.list)
      limits(st)
    }
  }
  function rage() {
    b.hp=b.maxHp*.5
    b.hurt(1)
    assert.equal(b.phase,2)
    assert.equal(b.pattern,b.signature.phase2[0])
    assert(b.marks.length)
    b.nextFigure=3
    limits(st)
  }
  return {p,b,st,step,foe,add,rage}
}
{
  const {p,b,step,rage}=fight(224)
  C.cast(b,p)
  step(71)
  assert(!b.pools)
  step(96)
  const z=b.pools[0],{dx,dy}=z
  assert(z.y>0)
  C.cast(b,p)
  step(59)
  assert.equal(oozes().length,1)
  step(3)
  assert.equal(oozes().length,2)
  const q=b.brews[0]
  p.x=300
  step(92)
  rage()
  step(83)
  close(z.dy,dy)
  step(2)
  close(z.dx,-dx);close(z.dy,-dy)
  assert(q.draw>0)
  q.a.hp-=3
  step(80)
  assert(q.fused)
  close(q.a.hp,q.mass-3)
  q.a.hurt(q.mass)
  step(10)
  assert.equal(oozes().length,0)
  assert.equal(p.kills,0)
}
{
  const {p,b,step,st}=fight(224)
  b.index=1;C.cast(b,p);step(65)
  const q=b.brews[0]
  Object.assign(p,{x:q.a.x+5,y:q.a.y-60})
  step(30)
  assert.equal(q.a.brewTarget,p)
  assert.equal(q.b.brewTarget,q.a)
  q.a.die(null,true)
  step(1)
  assert.equal(oozes().length,0)
  assert.equal(st.remains.length,0)
  const patch=b.springs[0]
  p.x=patch.x;p.y=patch.y
  step(60)
  b.index=0;C.cast(b,p)
  p.invuln=0;p.S.dodge=0
  step(76)
  assert.equal(p.venom,0)
  p.x+=65
  b.pools[0].x=p.x
  step(2)
  assert(p.venom>0)
  b.die(null,true)
  assert(!b.pools.length && !b.springs.length)
}
{
  const {b,add,p,step,st}=fight(224)
  const others=[add(),add()]
  for(const o of [b,...others]) C.cast(o,p)
  step(170)
  assert.equal(active().flatMap(o=>o.pools||[]).length,2)
  st.landing=crater(225,p,st)
  limits(st);st.landing=null
  for(const o of [b,...others]) o.pools=[]
  for(const o of [b,...others]) {o.index=1;C.cast(o,p)}
  step(65)
  assert.equal(oozes().length,4)
  for(const o of [b,...others]) o.die(null,true)
  assert.equal(oozes().length,0)
}
{
  // A full crowd has no room even for the initial parent.
  const {b,p,foe,step}=fight(224)
  while(M.list.length<120) foe()
  b.index=1;C.cast(b,p);step(65)
  assert(!oozes().length && M.list.length===120)
}
{
  // Separation resets the entire continuous contact timer.
  const {b,p,step}=fight(224)
  b.index=1;C.cast(b,p);step(84)
  const q=b.brews[0]
  p.x=340
  q.b.x=q.a.x+8;q.b.y=q.a.y
  step(44)
  assert(!q.fused && q.touch>.7)
  q.b.x+=140
  step(1)
  close(q.touch,0)
  q.b.x=q.a.x+8;q.b.y=q.a.y
  step(45)
  assert(q.fused && oozes().length===1)
}
console.log('PASS Ulbriss | drift, reversal, one split, fusion, lure, safe route and overlapping caps')

{
  const {b,add,p,foe,step,st}=fight(225)
  const queen=add(215)
  const body=foe(-115,80,159)
  body.die(null,true);body.die(null,true)
  assert.equal(st.remains.length,1)
  assert.equal(p.kills,1)
  assert(!b.beads && !st.fen.returns.length && !st.fen.corpses.length)
  C.cast(queen,p);step(132)
  const raised=active().find(o=>o.recruit==='zombies')
  raised.die(null,true)
  assert(!st.remains.length && !b.beads && p.kills===1)
  for(const key of ['returned','caller','leader','grave','carrier','miniBoss']) {
    const o=foe(435,20)
    o[key]=true
    o.die(null,true)
  }
  foe(435,0).die(null,false)
  assert(!b.beads && !st.remains.length)
  const echo=add(225,-410)
  foe(430,120,156).die(null,true)
  assert(st.fen.fields.some(z=>z.kind==='blast'))
  for(let i=0;i<3;i++) foe(440,120+i*40,159).die(null,true)
  assert.equal(b.beads.length,4)
  assert(!echo.beads && !st.fen.returns.length && !st.fen.corpses.length)
  foe(445,120,159).die(null,true)
  foe(445,130).die(null,true)
  assert.equal(st.fen.returns.length,1)
  assert.equal(st.fen.corpses.length,1)
  G.Fen.tick(st,p,4)
  const returned=active().find(o=>o.returned)
  b.die(null,true)
  returned.die(null,true)
  assert(!echo.beads && !st.fen.returns.length && !st.remains.length)
}
{
  const {b,p,add,foe,step,rage}=fight(225)
  foe(100,0).die(null,true)
  step(1)
  assert.equal(b.beads.length,0)
  for(let i=0;i<4;i++) foe(-60,140+i*25).die(null,true)
  step(85)
  C.cast(b,p)
  step(40)
  assert(!b.charges && b.beads.length===4)
  step(124)
  assert.equal(b.charges,4)
  assert(!b.beads.length)
  C.cast(b,p)
  close(b.marks[0].span,Math.PI)
  step(20)
  rage()
  const echo=add()
  echo.index=1;C.cast(echo,p)
  assert(!echo.marks.length)
  const f=b.marks[0]
  p.x=b.x-150;p.invuln=0;p.S.dodge=0
  const hp=p.hp
  step(97)
  assert.equal(p.hp,hp)
  assert(f.returning && !b.charges && f.span<Math.PI/2)
  p.x=0
  step(54)
  assert.equal(p.hp,hp)
  step(4)
  assert(p.hp<hp && b.exposed)
}
console.log('PASS Kezrath | exclusive claims, native fallback, no recursive souls, cuts, back gap and delayed return')

{
  const {b,p,add,step,rage}=fight(226)
  C.cast(b,p)
  const echo=add()
  C.cast(echo,p)
  assert(!echo.marks.length)
  const [eye,wall]=b.marks
  close(eye.wind,1.4);close(eye.duration,3);close(wall.wind,1.5)
  step(83)
  close(p.y,0)
  p.steering=0
  for(let i=0;i<25;i++) {
    const {x,y}=p
    step(1)
    assert(Math.hypot(p.x-x,p.y-y)<=92*dt+1e-8)
  }
  assert(p.y>0 && eye.drift>.4)
  Object.assign(p,{x:eye.x,y:eye.y})
  const {x,y}=p
  step(92)
  close(p.x,x);close(p.y,y)
  assert(eye.x>x && eye.x-x<eye.eye)
  assert(!wall.hit)
  rage()
  const seam=b.marks[0]
  close(seam.wind,1.3)
  step(77)
  assert(b.x!==seam.x)
  step(2)
  assert.equal(b.spin,-1)
  close(b.x,seam.x);close(b.y,seam.y)
  step(92)
  C.cast(b,p)
  const [vortex,gate,breach]=b.marks
  assert(vortex.sign===-1 && breach.rite==='breach' && gate.rite==='gate')
  step(263)
  p.x=breach.x;p.y=breach.y
  let struck=false
  p.hurt=()=>{assert(vortex.released);struck=true;return false}
  step(3)
  assert(struck && b.exposed)
}
for(const offset of [35.99,36.01,-35.99,-36.01]) {
  const {b,p,step}=fight(226)
  b.index=1;C.cast(b,p)
  const gate=b.marks[0]
  p.y=gate.y+offset
  step(102)
  assert.equal(!!gate.hit,Math.abs(offset)>36)
}
console.log('PASS Rillovar | bounded pull, tangential drift, calm eye, 72-unit gap, reversal and release before breach')

{
  const {p,b,add,step,st,rage}=fight(227)
  const echo=add()
  p.vx=400;p.update(dt,[0,0])
  step(71)
  assert.equal(st.writ.pips,0)
  step(1)
  assert.equal(st.writ.pips,2)
  assert(!st.writ.samples.length)
  p.update(dt,[1,0]);step(74)
  const h=st.writ
  assert.deepEqual(h.samples,[0,0])
  p.update(dt,[0,1]);step(1)
  assert.equal(h.pips,1)
  C.cast(b,p)
  assert.equal(b.marks[0].q,null)
  step(180)
  assert.equal(h.q,1)
  assert.equal(h.pips,2)
  C.cast(b,p)
  const disk=b.marks[0]
  close(disk.wind,1.8)
  step(54)
  close(disk.inner,72)
  p.steering=Math.PI
  step(1)
  assert.equal(h.pips,1)
  assert.equal(disk.q,1)
  p.x=disk.x;p.y=disk.y
  p.invuln=0;p.S.dodge=0
  const hp=p.hp
  step(60)
  assert.equal(p.hp,hp)
  step(94)
  rage()
  const [first,second]=b.marks
  close(first.wind,1.4);close(second.wind,1)
  assert.notEqual(first.q,second.q)
  C.cast(echo,p)
  assert.equal(echo.marks.length,0)
  p.x=second.x+90*Math.cos(second.q*Math.PI/2)
  p.y=second.y+90*Math.sin(second.q*Math.PI/2)
  step(142)
  assert.equal(p.hp,hp)
  step(4)
  assert(p.hp<hp)
  for(const e of [b,echo]) e.die(null,true)
  assert(!st.writ)
}
for(const id of [224,226,227]) {
  const {b,p,step}=fight(id)
  p.hover=false
  step(74)
  const floor=G.World.floor
  G.World.floor=(x,y)=>Math.hypot(x,y)<5 || Math.hypot(x,y)>45
  try {
    C.cast(b,p)
    const f=b.marks[0]
    if(id===224) assert(Math.hypot(f.x,f.y)>f.r+p.r)
    else {close(f.x,p.x);close(f.y,p.y)}
    if(id===226) {
      const gate=b.marks.find(m=>m.rite==='gate')
      close(gate.x,p.x);close(gate.y,p.y)
    }
  } finally {G.World.floor=floor}
}
console.log('PASS Yseldra | idle, raw steering, right-angle appeal, locked headings, shrinking disk and separate witness')

{
  // Keep the 3-mark budget even when a new landing preempts a moving gate.
  const {b,p,st,add,step}=fight(224)
  const sea=add(226),judge=add(227),reaper=add(225),echo=add(226),queen=add(215)
  C.cast(b,p);step(74)
  assert.equal(b.pools.length,1)
  C.cast(sea,p)
  for(const o of [judge,reaper,echo,queen]) {
    C.cast(o,p)
    assert(!o.marks.length)
  }
  assert.equal(C.zones(),3)
  st.landing=crater(224,p,st)
  assert.equal(C.zones(),3)
  step(30)
  st.landing=null
  for(const o of [b,sea,judge,reaper,echo,queen]) o.die(null,true)
  assert.equal(C.zones(),0)
  assert(!st.writ && !st.remains.length && !oozes().length)
}
console.log('PASS six overlapping bosses, arrival preemption, terrain fallback and cleanup')

for(const [i,id] of ids.entries()) {
  const {b,p,st,foe,add,step}=fight(id)
  b.die(null,true)
  const item=B.items[id],duration=[7,6,8,7][i]
  assert.equal(p.heldBossItem,item)
  assert.equal(item.rarity,'rare')
  assert.equal(item.seconds,duration)
  assert(B.activate() && !p.heldBossItem && !B.activate())
  const burst=p.burst
  close(burst.left,duration)
  function run(n) {
    for(let j=0;j<n;j++) {
      st.time+=dt
      B.tick(p,dt)
      limits(st)
      B.advance(p,dt)
    }
  }
  p.hp=.5*p.maxHp
  if(id===224) {
    const source=add()
    C.cast(source,p);step(76)
    p.venom=2;p.venomRate=10
    st.fen??={fields:[]}
    st.fen.fields.push({x:90,y:0,poison:true})
    run(1)
    assert(!p.venom && !source.pools.length && st.fen.fields.length===1)
    close(p.hp,.52*p.maxHp)
    run(60)
    assert(!st.fen.fields.length)
    close(p.hp,.54*p.maxHp)
    p.venom=2
    run(60)
    assert(!p.venom)
    close(p.hp,.54*p.maxHp)
    G.Projectiles.spawn({x:45,y:0,life:3,effect:'poison',friendly:false})
    run(60)
    assert(!G.Projectiles.all().length)
    close(p.hp,.56*p.maxHp)
  } else if(id===225) {
    for(let j=0;j<8;j++) foe().die(null,true)
    const t=foe(75,0),other=foe(140,0),rear=foe(-120,0)
    t.hp=1
    run(48)
    assert.equal(burst.notches,4)
    run(1)
    assert(t.dead && other.hp<other.maxHp && rear.hp===rear.maxHp)
    assert.equal(burst.notches,3)
    close(p.hp,.51*p.maxHp)
    run(48)
    assert.equal(burst.notches,2)
  } else if(id===226) {
    const source=add(),a=foe(90,0),hunter=foe(-60,0,155)
    C.cast(source,p)
    step(120)
    close(p.x,0);close(p.y,0)
    run(1)
    assert(a.vx>0 && !hunter.vx && !source.vx)
    const before=a.vx
    run(23);close(a.vx,before)
    run(1);assert(a.vx>before)
  } else {
    assert.equal(burst.blocks,0)
    p.steering=0;run(1)
    p.motion={x:0,y:100};run(1)
    assert.equal(burst.blocks,0)
    p.steering=Math.PI/2;run(1)
    assert.equal(burst.blocks,1)
    p.invuln=0
    assert(!p.hurt(20) && !burst.blocks)
    close(p.hp,p.maxHp*.5)
    p.steering=0;run(95)
    assert.equal(burst.blocks,0)
    p.steering=-Math.PI/2;run(1)
    assert.equal(burst.blocks,1)
    p.steering=0;run(1)
    assert.equal(burst.blocks,1)
  }
  assert(burst.art.length && burst.left>0 && burst.left<duration)
  run(Math.round(burst.left*60)-1)
  close(p.burst.left,dt)
  run(1)
  assert(!p.burst && !p.heldBossItem)
}
console.log('PASS four rare drops, activation, gameplay pulses, block refill, countdown and expiry')

const roster=new Set()
for(const plane of G.Regions.ALL) {
  for(const [i,pool] of G.Enemies.enemies[plane.id].bosses.entries()) {
    const size=pool.reduce((n,id)=>n+2*(G.Bosses[id].weight??1),0)
    const draws=Array.from({length:size},(_,j)=>S.drawBoss(pool,(j+.5)/size))
    for(const d of draws) roster.add(d)
    for(const [j,d] of ids.entries()) {
      const place=['bog','bog','tides','plains'][j]
      const allowed=place===plane.id && [[2,3],[3,4],[3,4],[2,3,4]][j].includes(i+1)
      assert.equal(draws.filter(n=>n===d).length,allowed?2:0)
    }
  }
}
assert.equal(roster.size,30)
assert.deepEqual([...roster].sort((a,b)=>a-b),Object.keys(G.Bosses).map(Number))
const records=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
for(const id of ids) {
  const files=records.filter(f=>f.dex===id)
  assert.equal(files.length,16)
  for(const {path,sha256} of files) assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha256)
}
execFileSync(process.execPath,['tools/check-originality.mjs','--strings'])
console.log('PASS 30 weighted encounters, 64 verified SHA-256 entries and zero blocked strings')
await challenge(ids)
