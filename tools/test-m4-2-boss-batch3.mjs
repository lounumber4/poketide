import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
import {challenge} from './boss-sandbox.mjs'

const {G,start}=harness()
const {BossCombat:C,BossItems:B,EnemyMgr:M,Spawner:S}=G
const dt=1/60,ids=[225,226]
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const active=()=>M.list.filter(e=>!e.dead && !e.retired)
function limits(st) {
  const bosses=active().filter(b=>b.signature)
  const marks=bosses.flatMap(e=>e.marks)
  const n=(...kinds)=>marks.filter(f=>kinds.includes(f.rite)).length
  assert(C.zones()<=3)
  assert(bosses.reduce((sum,b)=>sum+(b.charges||0)+(b.beads?.length||0),0)<=4)
  assert(n('cleave')<=1 && n('eye')<=1 && n('gate')<=1 && n('breach')<=1)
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
  const {b,add,p,foe,step,st}=fight(225)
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
console.log('PASS Kezrath | exclusive claims, cuts, back gap and delayed return')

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
for(const [i,id] of ids.entries()) {
  const {b,p,st,foe,add,step}=fight(id)
  b.die(null,true)
  const item=B.items[id],duration=[6,8][i]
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
  if(id===225) {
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
  }
  assert(burst.art.length && burst.left>0 && burst.left<duration)
  run(Math.round(burst.left*60)-1)
  close(p.burst.left,dt)
  run(1)
  assert(!p.burst && !p.heldBossItem)
}
console.log('PASS Notch and Keel | activation, gameplay pulses, countdown and expiry')
await challenge(ids)
