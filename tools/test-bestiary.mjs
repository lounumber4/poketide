import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'

const storage=new Map([['manatide.bestiary.kills.v1','{bad json']])
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
const {G}=harness()
const {Game:g,Bestiary:B,EnemyMgr:enemies,STARTERS:heroes}=G
const planes=G.Regions.ALL
const initial=G.DB.snapshot()
const step=(frames,axis=[0,0])=>{for(let i=0;i<frames;i++) g.tick(1/60,axis)}
G.Input={reset(){}}
G.DB.commit=()=>assert.fail('practice must never commit the live save')
for(const name of ['init','check','score','depth','settle']) G.Records[name]=()=>assert.fail('records.'+name)
for(const name of ['level','shop','end']) G.UI[name]=()=>assert.fail('UI.'+name)

const roster=new Set()
let matchups=0
for(const [index,plane] of planes.entries()) {
  const groups=B.roster(plane)
  assert.equal(groups.Regulars.length,[36,36,36,35,33][index])
  assert.equal(groups['Mini-Bosses'].length,5)
  assert(groups.Regulars.every(c=>c.planes[0]===plane.id && !c.boss && !c.miniBoss))
  assert(groups['Mini-Bosses'].every(c=>c.planes[0]===plane.id && c.miniBoss && !c.boss))
  assert(groups.Bosses.every(c=>c.boss && c.planes.includes(plane.id) && c.planes.length<5))
  assert.deepEqual(groups.Wandering.map(c=>c.dex).sort((a,b)=>a-b),[113,114,221,228,231])
  const ids=Object.values(groups).flat().map(c=>c.dex)
  assert.equal(new Set(ids).size,ids.length)
  const pool=G.Enemies.enemies[plane.id]
  assert.deepEqual(new Set(ids),new Set([...pool.rings.flat(),...pool.hunters,...pool.bosses.flat()]))
  for(const dex of ids) {
    roster.add(dex)
    matchups++
    g.practice(plane,heroes[index],G.getCreature(dex))
    const {target}=g.st.arena
    if(target.boss) {
      assert.equal(g.st.encounter.profile,G.Encounters.profile(dex))
      assert.equal(enemies.list.length,0)
      assert.equal(g.st.landing.dex,dex)
      assert(target.pending)
    } else assert.equal(enemies.list.length,1)
    assert.equal(target.dex,dex)
    assert.equal(target.boss,!!target.c.boss)
    assert.equal(target.miniBoss,!!target.c.miniBoss)
    assert(target.maxHp>0 && target.damage>0)
    assert(Number.isFinite(target.r))
    // Let every opening pattern run without killing the caster.
    g.player.invuln=100
    g.player.signature.t=100
    step(540)
    if(target.boss) assert.equal(target.encounter.owner,target)
    assert(Number.isFinite(target.x+target.y+target.hp+target.damage))
    assert.equal(g.st.peakDepth,1)
    assert.equal(g.st.boss,0)
    assert.equal(G.Chests.active.length,0)
    assert(!G.Hazards.zones.some(z=>z.planeHazard))
  }
}
assert.deepEqual(roster,new Set(G.Creatures.map(c=>c.dex)))
assert.throws(()=>g.practice(planes[0],heroes[0],G.getCreature(175)))
console.log('PASS Bestiary |',matchups,'local matchups, 231 distinct monsters, all visiting bosses')

for(const hero of heroes) {
  const a=B.create(planes[0],hero,G.getCreature(1))
  const base=B.player(a)
  const change=(node,value)=>{
    a.build=B.edit(hero,a.build,node,value)
    return B.player(a)
  }
  assert.equal(change('level',-1).level,1)
  const two=change('level',1)
  assert.equal(two.level,2)
  assert(two.atk>base.atk && two.maxHp>base.maxHp)
  assert.equal(change('level',-1).maxHp,base.maxHp)
  assert.equal(change('tier',1).signature.lvl,2)
  assert.equal(change('branch',1).signature.branch,hero.signature.branches[1])
  assert.equal(change('branch',1).signature.branch,undefined)
  assert.equal(change('evolved').signature.evolved,true)
  assert.equal(change('relic',0).signature.evolved,undefined)
  assert.equal(change('quick').ultimate.quick,true)
  assert.equal(change('Resolve',1).maxHp,base.maxHp+18)
  assert.equal(change('Resolve',-1).maxHp,base.maxHp)
  for(const slot of G.Moves.slots) {
    const def=B.options(hero,slot).at(-1)
    assert.equal(change(slot,def.id).moves.at(-1).id,def.id)
    assert.equal(change(slot,1).moves.at(-1).lvl,2)
    assert.equal(change(slot,-1).moves.at(-1).lvl,1)
    assert.equal(change(slot,-1).moves.length,1)
  }
  change('branch',1)
  change('Strike',B.options(hero,'Strike').at(-1).id)
  const full=change('max')
  assert.equal(full.level,B.maxLevel)
  assert.equal(change('level',1).level,B.maxLevel)
  assert(full.signature.evolved && full.ultimate.quick && full.signature.branch===hero.signature.branches[1])
  assert.equal(Object.keys(full.items).length,2)
  assert.equal(full.moves.length,4)
  assert.equal(full.moves[1].id,B.options(hero,'Strike').at(-1).id)
  assert(full.moves.slice(1).every(m=>m.ascended && m.lvl===5))
  assert(full.atk>two.atk && full.hp===full.maxHp)
  assert.equal(change('level',-1).level,B.maxLevel-1)
  assert.equal(change('tier',-1).signature.evolved,undefined)
  assert.equal(change('tier',-1).signature.branch,undefined)
  assert(!change('Power',-1).moves.at(-1).ascended)
  const fresh=change('reset')
  assert.deepEqual(fresh.S,base.S)
  assert.deepEqual(fresh.moves,base.moves)
  assert.equal(fresh.level,1)
  assert.equal(fresh.maxHp,base.maxHp)
  assert.equal(fresh.atk,base.atk)
  assert.deepEqual(fresh.items,{})
}
console.log('PASS Bestiary | five reversible trees, branch swaps, evolution, training, ascension, max and reset')

for(const [i,plane] of planes.entries()) {
  const c=B.roster(plane).Regulars.find(c=>c.role==='chase' && !c.mechanics)
  g.practice(plane,heroes[i],c)
  const p=g.player
  p.invuln=150
  p.signature.t=150
  g.st.time=680
  step(600,[1,0])
  const {bounds}=g.st.arena
  assert(p.x>0 && p.x<=bounds.x-p.r)
  assert.equal(G.Routes.nearby(0,0,600).length,0)
  assert.equal(G.Environment.speed(p),1)
  assert.equal(p.attackRate,1)
  assert.equal(p.drowning,0)
  assert.equal(G.Environment.walls.size+G.Environment.traps.length+G.Environment.embers.length+G.Environment.lashes.length,0)
  assert.equal(G.Hazards.aftermath.length+G.Chests.active.length,0)
  assert.equal(g.st.landing,null)
  assert.equal(g.st.boss,0)
  assert.equal(g.st.peakDepth,1)
  assert.equal(enemies.list.length,1)
}
console.log('PASS Bestiary | bounded dry floor, no ambient hazards, depth, waves, landings or chests past 11 minutes')

for(const [index,dex] of [[3,51],[3,175],[3,56],[4,69],[4,218],[4,10],[4,63],[4,222],
  [1,228],[1,221],[1,113],[1,114],[1,231],[4,231]]) {
  const c=G.getCreature(dex),plane=planes[index]
  g.practice(plane,heroes[1],c)
  const a=g.st.arena,base=a.target,fullHp=base.maxHp
  const n=B.total(dex),local=B.planeTotal(plane)
  function land() {
    if(!a.target.pending) return
    assert.equal(g.st.landing.dex,dex)
    assert.equal(enemies.list.length,0)
    step(Math.round(g.st.landing.duration*60))
    assert(!a.target.pending&&enemies.list.includes(a.target))
  }
  land()
  const ally=g.st.encounter?.lock?new G.Enemy(G.getCreature(38),0,0,{hp:1,dmg:1,spd:1,xp:0}):G.Spawner.minion(base,0,0)
  const allyTotal=B.total(ally.dex)
  ally.die(null,true)
  assert.equal(a.streak,0)
  assert.equal(B.total(ally.dex),allyTotal)
  for(let streak=1;streak<=3;streak++) {
    const e=a.target
    if(dex===56) {
      g.player.invuln=g.player.signature.t=500
      assert.equal(e.maxHp,fullHp*(1+.1*(streak-1))*.2)
      e.die(null,true)
      step(75)
      assert.equal(e.bodies.length,2)
      for(const bird of e.bodies) bird.die(null,true)
      step(75)
      assert.equal(e.maxHp,fullHp*(1+.1*(streak-1))*.5)
      assert.equal(a.streak,streak-1)
    }
    e.die(null,true)
    e.die(null,true)
    assert.equal(B.total(dex),n+streak)
    assert.equal(B.planeTotal(plane),local+streak)
    assert.equal(a.streak,streak)
    assert.equal(a.result,'win')
    g.active=false
    step(100)
    assert.equal(a.delay,1.2)
    g.active=true
    step(71)
    assert.equal(a.target,e)
    step(1)
    assert.notEqual(a.target,e)
    assert.equal(a.target.dex,dex)
    assert.equal(a.target.hp,fullHp*(1+.1*streak))
    assert.equal(a.target.damage,base.damage*(1+.1*streak))
    land()
    assert.equal(enemies.list.length,1)
    assert.equal(g.st.rewards.length+g.st.drops.length+g.st.hearts.length,0)
  }
  a.build=B.edit(a.hero,a.build,'max')
  g.restartDuel()
  const previous=g.player
  assert.equal(a.target.maxHp,fullHp*1.3)
  G.Projectiles.spawn({friendly:false,x:0,y:0})
  G.Hazards.zone(previous,0,0,100,1,null,1)
  g.st.foeZones=[{}]
  g.st.cairns={walls:[{}]}
  previous.hp=0
  previous.dead=true
  step(1)
  assert.equal(a.result,'loss')
  assert(g.active && !g.st.over)
  step(71)
  assert.notEqual(g.player,previous)
  assert.deepEqual(g.player.moves,previous.moves)
  assert.deepEqual(g.player.items,previous.items)
  assert.equal(g.player.level,B.maxLevel)
  assert.equal(g.player.hp,previous.maxHp)
  assert.equal(a.streak,0)
  assert.equal(a.target.maxHp,fullHp)
  assert.equal(a.target.damage,base.damage)
  assert.equal(B.total(dex),n+3)
  assert(!g.st.foeZones && !g.st.cairns)
  assert.equal(G.Hazards.zones.length+G.Projectiles.all().length+G.Combat.fieldCount,0)
  land()
  assert.equal(enemies.list.length,1)
  g.leavePractice()
  assert(!g.active && !g.player && !g.st && !enemies.list.length)
}
assert.deepEqual(G.DB.snapshot(),initial)
assert.deepEqual([...storage.keys()],[B.key])
const loaded=harness().G.Bestiary
assert.equal(loaded.total(231),6)
for(const id of [228,221,113,114]) assert.equal(loaded.total(id),3)
assert.equal(loaded.planeTotal(planes[1]),15)
assert.equal(loaded.total(175),3)
for(const id of [69,218,10,63,222]) assert.equal(loaded.total(id),3)
assert.equal(loaded.planeTotal(planes[4]),18)
assert.equal(loaded.planeTotal(planes[3]),9)
assert.equal(loaded.planeTotal(planes[0]),0)
console.log('PASS Bestiary | 1.2s rematches, +10% additive HP and damage, death, cleanup, isolated persistent tallies')

g.practice(planes[2],heroes[0],G.getCreature(159))
const walker=g.st.arena
g.player.signature.t=100
walker.target.hurt(walker.target.hp)
assert.equal(B.total(159),0)
step(162)
assert(walker.target.returned && !walker.target.dead)
walker.target.hurt(walker.target.hp)
assert.equal(B.total(159),1)
assert.equal(walker.streak,1)
g.practice(planes[2],heroes[0],G.getCreature(156))
const bladder=g.st.arena.target
g.player.x=bladder.x
bladder.hurt(1e6)
step(60)
assert(g.player.hp<g.player.maxHp)
assert.equal(B.total(156),1)
g.practice(planes[3],heroes[1],G.getCreature(177))
g.player.signature.t=100
step(240)
assert.equal(B.total(177),0)
assert.equal(g.st.arena.streak,0)
assert.deepEqual(G.DB.snapshot(),initial)
console.log('PASS Bestiary | native resurrection, death burst and uncredited self-detonation')
