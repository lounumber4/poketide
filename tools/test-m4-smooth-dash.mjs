import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {Game:game,World,Combat,Moves,EnemyMgr}=G
const dt=1/60, idle=[0,0]
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b)
function run(id='flashstride',levels=0,plane=0,hero=1,depth=.5) {
  const {p,st}=start(plane,depth,hero,0,28529)
  st.spawn=99
  p.signature.t=99 // isolate the learned spell
  const m=Moves.instance(id)
  for(let i=0;i<levels;i++) Moves.levelUp(m)
  p.moves.push(m)
  return {p,m,st}
}
function foe(x,y=0,dex=12) {
  const c=G.getCreature(dex)
  const e=new G.Enemy(c,x,y,{...G.Enemies.TIERS[0],hp:5000},c.boss)
  e.stun=5 // stop pursuit but keep normal impulse, drag and collision
  EnemyMgr.list.push(e)
  return e
}
function frames(n,axis=idle) {
  for(let i=0;i<n;i++) game.tick(dt,axis)
}

// Open Plains route from the pre-change 60 Hz browser run at 8dd52b8b.
// The old dash covered its entire effective radius on the casting frame.
for(const id of ['flashstride','pennon-rush']) for(const [levels,radius] of [[0,120],[2,156],[5,195]]) {
  const {p,m}=run(id,levels)
  p.x=-96
  const e=foe(p.x+48)
  frames(1)
  assert(p.rush && p.x===-96 && e.hp===e.maxHp)
  close(m.t,levels===5?.45:.75)
  if(levels===5) {
    close(m.dmg,m.def.params.dmg*1.4*1.6*1.9)
    close(m.width,56)
  }
  const steps=[]
  for(let i=0;i<20;i++) {
    const x=p.x
    assert(p.rush && !p.hurt(1))
    frames(1)
    steps.push(p.x-x)
    close(p.motion.x,(p.x-x)/dt)
    close(p.y,0)
  }
  assert(!p.rush && p.invuln>0 && e.hp<e.maxHp)
  close(p.x+96,radius)
  for(const step of steps) close(step,radius/20)
  frames(3)
  assert.equal(p.invuln,0)
  console.log('PASS',m.name,'level',m.lvl,'|',radius,'px in 20 frames | peak',+Math.max(...steps).toFixed(2),'px/frame')
}
// A moving target cannot turn a committed charge, even at a different tick rate.
{
  const {p}=run()
  const e=foe(90,120)
  frames(1)
  assert(!p.rush)
  e.x=54;e.y=72
  frames(1)
  assert(p.rush)
  e.x=-80
  for(let i=0;i<40;i++) game.tick(1/120,idle)
  close(p.x,72)
  close(p.y,96)
  assert(!p.rush && e.hp===e.maxHp)
}

// An enemy entering late can be swept. Another just outside the footprint
// stays untouched. Burn and crit use the same damage hooks as a normal hit.
{
  const {p,m}=run()
  G.RunItems.add(p,'vein-chime')
  p.mods.keywords={...p.mods.keywords,lifesteal:.01}
  p.refreshStats()
  p.S.crit=p.S.burn=1
  p.hp=40
  const a=foe(50),b=foe(106,-24),miss=foe(105,35)
  frames(6)
  assert(a.hp<a.maxHp && b.hp===b.maxHp && a.vx>0)
  const late=foe(72,23)
  frames(15,[0,-1])
  close(p.x,120)
  close(p.y,0)
  for(const e of [a,b,late]) {
    close(e.maxHp-e.hp,m.dmg*p.atk*1.75*G.Types.mult(m.type,e.types))
    assert(e.burn && e.scorch===1)
  }
  assert(b.x>106 && b.y< -24 && late.x>72 && late.y>23)
  assert.equal(miss.hp,miss.maxHp)
  close(p.hp-40+p.bank,p.dmgDealt*.01) // keyword only, no Chime contribution
}
{
  const {p,m}=run('pennon-rush',5)
  p.moves=[m] // prevent the charged ultimate from hitting the same group
  G.RunItems.add(p,'mercy-cup')
  G.RunItems.add(p,'vein-chime')
  p.hp=40
  for(const x of [50,110,170]) foe(x)
  frames(21)
  assert.equal(p.drainWindow.length,3)
  close(p.hp-40,(2+.35)*Math.sqrt(p.atk)*p.healFactor())
  close(p.bank,0)
}
// Boss mitigation and the marching immunity still apply even with bonus knock.
for(const [dex,marching,force] of [[12,false,720],[115,false,720*.32],[17,false,60*.18],[17,true,0]]) {
  const {p}=run()
  p.S.knock=2
  const e=foe(30,0,dex)
  e.marching=marching
  Combat.tick(dt,p)
  assert(e.hp<e.maxHp)
  if(e.boss) assert(e.pressure>0)
  close(Math.hypot(e.vx,e.vy),force)
}
console.log('PASS swept hits, directional shove, boss caps, burn, crit, lifesteal and drain')

// The opening reef starts at x=192. Test real shoreline changes, the
// obstacle, and a crowd pressing the struck enemy against it.
{
  const {p}=run('flashstride',5,1)
  p.x=80
  const e=foe(166)
  const zones=new Set()
  assert(!World.floor(192,0))
  for(let i=0;i<25;i++) {
    frames(1)
    zones.add(p.water)
    for(const u of [e,p]) assert(u.x<192 && World.floor(u.x,u.y))
  }
  assert.deepEqual([...zones],['sandbar','shallow','deep'])
  assert(p.x>188 && !p.rush && p.submersion>0 && p.drowning>0)
  assert(e.x>180 && e.chargePush)
  G.Spawner.separate([e,foe(e.x-2,e.y)])
  assert(e.x<192 && World.floor(e.x,e.y))
}
{
  const {p,m}=run('flashstride',0,1)
  p.x=-60;p.y=424
  foe(-10,p.y)
  frames(21)
  const eff=G.Stats.moveFor(p,m)
  close(p.x+60,eff.radius*.56)
  close(m.t,eff.cd-20*dt*.64)
  assert.equal(p.water,'deep')
}
{
  const {p}=run()
  p.x=125
  foe(175)
  Combat.tick(dt,p)
  p.update(.4,idle) // one large update must still stop at the first wall
  assert(!p.rush && p.x>=188 && p.x<192 && World.floor(p.x,0))
}
{
  const {p}=run()
  p.hover=true
  p.x=125
  const flyer=foe(175,0,15)
  frames(21)
  close(p.x,245) // a hovering player keeps normal flight
  assert(flyer.chargePush && flyer.x<192)
  for(let i=0;i<60;i++) {
    flyer.vy=10 // unrelated velocity must not prolong the push
    flyer.update(dt,p)
  }
  assert(!flyer.chargePush && flyer.hover)
}
console.log('PASS Shoals speed, attack drag, wading, solid walls and crowd separation')

// Even at extreme cooldown reduction both charges get turns, with a
// vulnerable interval. Keep the target in reach for repeated casts.
{
  const {p,m}=run()
  p.moves.push(Moves.instance('pennon-rush'))
  p.S.cdr=.01
  const e=foe(60)
  e.root=5
  const casts=[]
  let gap=0
  for(let i=0;i<85;i++) {
    const prev=p.rush
    frames(1)
    if(prev && p.rush) assert.equal(p.rush,prev)
    if(!p.invuln) gap++
    if(!prev && p.rush) {
      if(casts.length) assert(gap>=2)
      casts.push(p.rush.m.id)
      gap=0
    }
  }
  assert.deepEqual(casts,[m.id,'pennon-rush',m.id,'pennon-rush'])
}
{
  const {p,m,st}=run('flashstride',0,0,1,12)
  G.Chests.update(p,st,true)
  const ch=G.Chests.active.find(c=>c.sealed)
  p.x=ch.x;p.y=ch.y;p.gold=9999
  foe(p.x+45,p.y)
  Combat.tick(dt,p)
  assert(p.rush)
  G.Wilderness.open(ch,p,st)
  assert(st.puzzle && !p.rush)
  m.t=0
  frames(36)
  assert(st.puzzle && !p.rush && p.x===ch.x && p.y===ch.y && m.t===0)
}
{
  const {p,m}=run('pennon-rush',0,0,3)
  foe(80)
  frames(3)
  assert(p.rush)
  p.signature.t=0
  frames(1)
  assert(p.rush && p.cast.m.kind==='sword')
  const charge=p.rush
  frames(3)
  assert.equal(p.rush,charge)
  assert(m.t>0)
}
{
  const {p}=run()
  foe(90)
  frames(3)
  assert(p.rush)
  p.hp=0
  frames(1)
  assert(p.dead && !p.rush && game.st.over)
  const next=run().p
  assert(!next.rush && !next.rushReady && !next.invuln)
  foe(60)
  frames(4)
  assert(next.rush)
  game.start(1002,G.Regions.BY.tides)
  frames(2)
  assert(!game.player.rush && !game.player.rushReady && game.player.x===0)
}
console.log('PASS independent cooldowns, protection gaps, puzzles, sword during dash, death, restart and plane change')
