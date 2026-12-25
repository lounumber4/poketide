import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'

const storage=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
}})
const {G}=harness()
const {Game:game,PlaneDemo:Demo,Regions,DB}=G
let account='first',syncs=0
G.Auth={getUser:()=>({id:account}),scheduleSync(){syncs++}}
const launch=(dex,plane)=>new Demo(dex,plane,()=>game.start(dex,plane))
const [plains,tides]=Regions.ALL
const key='manatide.demo.v1.first'
storage.set(key,'{')
assert(Demo.needed(1004,tides))
const fresh=DB.snapshot()
const first=launch(1004,tides)
assert.deepEqual(DB.save,fresh)
assert.equal(syncs,0)
assert(Demo.needed(1004,tides))
first.finish()
assert(!Demo.needed(1004,tides))
assert(Demo.needed(1002,tides) && Demo.needed(1004,plains))
launch(1002,plains).finish()
assert(!Demo.needed(1002,tides) && !Demo.needed(1004,plains))
assert.deepEqual(JSON.parse(storage.get(key)),['champion:1004','plane:tides','champion:1002','plane:plains'])
account='second'
assert(Demo.needed(1004,tides))
account='first'
const reload=harness().G
reload.Auth=G.Auth
assert(!reload.PlaneDemo.needed(1004,tides))
const writesBefore=[...storage]
reload.DevMode={...reload.DevMode,sandbox:true}
assert(reload.PlaneDemo.needed(1004,tides))
new reload.PlaneDemo(1004,tides,()=>{}).finish()
assert(!reload.PlaneDemo.needed(1004,tides))
assert.deepEqual([...storage],writesBefore)
assert(!('demo' in DB.save))
console.log('PASS demo preferences | corrupt key, first visit, separate accounts, new champion or plane, no save migration')

function clean(dex,plane) {
  const {player:p,st}=game
  assert(game.active && !st.demo && !st.entry && !st.over)
  assert.equal(st.plane,plane)
  assert.equal(p.dex,dex)
  assert.equal(p.hp,p.maxHp)
  assert.equal(p.level,1)
  assert.equal(p.moves.length,1)
  assert.equal(p.signature.lvl,1)
  assert(!p.cast && !p.rush && !p.ultimate.flare && !p.dead)
  assert.deepEqual(p.items,{})
  assert.equal(p.hurt,G.Player.prototype.hurt)
  for(const value of [p.x,p.y,p.vx,p.vy,p.xp,p.gold,p.kills,p.dmgDealt,p.guardTime,p.rushReady,p.invuln,
    p.signature.t,p.ultimate.charge,p.submersion,p.drowning,st.time,st.boss,st.bossChests,st.runScore,st.bankedXp,
    G.Combat.fieldCount,G.FX.count,G.Environment.walls.size,G.Hazards.campTime]) assert.equal(value,0)
  for(const pool of [p.trails,p.wisps,st.drops,st.rewards,st.hearts,st.falls,G.EnemyMgr.list,G.Projectiles.all(),
    G.Hazards.zones,G.Hazards.aftermath,G.Environment.lashes,G.Environment.embers,G.Environment.traps])
    assert.equal(pool.length,0)
}
for(let stop=0;stop<8;stop++) {
  const demo=launch(1002,Regions.BY.peaks)
  for(let i=0;i<stop;i++) demo.next()
  demo.fire()
  for(let i=0;i<10;i++) demo.tick(1/60)
  demo.finish()
  const run=game.st
  demo.next()
  demo.finish()
  assert.equal(game.st,run)
  clean(1002,Regions.BY.peaks)
}
console.log('PASS demo exits | Next bypasses both prompts, skip mid-beat, single clean handoff from all eight beats')

assert.equal(G.STARTERS.length,5)
assert.equal(Regions.ALL.length,5)
for(const c of G.STARTERS) for(const plane of Regions.ALL) {
  const before=DB.snapshot(),writes=syncs
  const d=launch(c.dex,plane)
  assert(Regions.BY[plane.id] && G.Enemies.enemies[plane.id].rings[2].includes(d.route.foe))
  assert.equal(d.beat.title,c.signature.name)
  assert.equal(d.beats[2].title,c.signature.evolution.name)
  assert.equal(d.beats[4].title,c.ultimate.name)
  assert.equal(!!d.dash,c.slug==='rhogar')
  assert(d.beats.every(b=>b.title && b.text && b.label))
  game.surrender()
  game.tick(60,[1,0])
  assert(!game.active && !game.st.over && !game.st.time)
  const observed=new Set()
  let ticks=0
  while(!d.done && ++ticks<1500) {
    const {player:p,st}=game,{id}=d.beat
    assert.equal(st.demo,d)
    assert(!p.hurt(Infinity) && !p.dead && p.hp>0)
    if(d.waiting) {
      d.tick(60)
      assert.equal(st.time,0)
      assert.equal(p.ultimate.charge,id==='ult'?1:0)
      d.fire()
      assert(!d.waiting)
    }
    if(id==='attack' && p.dmgDealt) observed.add('hit')
    if(p.signature.evolved && p.dmgDealt) observed.add('evolution')
    if(p.ultimate.flare && id==='ult' && p.dmgDealt) observed.add('ult')
    if(p.wisps.length) observed.add('souls')
    if(p.cast?.swing?.spin) observed.add('spin')
    if(p.rush && G.EnemyMgr.list.some(e=>e.chargePush)) observed.add('push')
    if(id==='move' && p.x>65) observed.add('move')
    if(id==='move' && p.guardTime) observed.add('blink')
    if(id==='terrain') {
      if(p.sandTime>0) observed.add('plains')
      if(p.water==='shallow' && p.attackRate===.82) observed.add('shallow')
      if(p.submersion===.5 && p.attackRate===.64 && p.drowning>0) observed.add('tides')
      if(G.Environment.lashes.length && G.Hazards.zones.length) observed.add('bog')
      if(G.Environment.embers.some(e=>e.elapsed!=null)) observed.add('peaks')
      if(G.Environment.walls.size && p.x>176) observed.add('wilds')
    }
    if(id==='outer') {
      if(G.EnemyMgr.list[0].intent) observed.add('foe')
      if((st.plains?.paths||st.peaks?.vents||st.shoals?.lanes||st.fen?.vents||st.forest?.marks).length)
        observed.add('outer')
    }
    if(id==='wild' && G.Realm.isWilderness(G.Chests.depthLevel(p.x)) && G.Chests.active.some(ch=>ch.sealed))
      observed.add('cross')
    d.tick(1/60)
  }
  assert(d.done && ticks/60>=15 && ticks/60<=25)
  const extra={rhogar:'push',vhalrik:'souls',kaelis:'spin',ilyrien:'blink'}[c.slug]
  for(const event of ['hit','evolution','move','ult',plane.id,'outer','foe','cross',extra,plane===tides?'shallow':null])
    if(event) assert(observed.has(event),c.slug+' / '+plane.id+' missing '+event)
  assert.deepEqual(DB.save,before)
  assert.equal(syncs,writes)
  clean(c.dex,plane)
}
console.log('PASS 25 demo combinations | live casts, movement, ult, terrain, Outer attacks, Wilderness, zero save or sync changes')
