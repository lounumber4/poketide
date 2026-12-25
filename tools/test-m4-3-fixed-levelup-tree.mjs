import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {Moves,LevelUp,MoveTree}=G
const positions=tree=>tree.map(t=>[t.name,...t.cells.map(c=>c.label)])
const cells=tree=>tree.flatMap(t=>t.cells)
const names=['Signature','Relics','Ultimate','Cast','Power','Strike','Training']

assert.equal(G.STARTERS.length,5)
for(const [hero,champion] of G.STARTERS.entries()) {
  const {p}=start(0,3,hero),m=p.signature
  const empty=MoveTree.layout(p,[])
  assert.deepEqual(empty.map(t=>t.name),names)
  assert.deepEqual(positions(empty)[0],['Signature','T1','T2','A','B','T3','Evo'])
  const pool=Moves.poolFor(p.creature).filter(d=>!d.tiers)
  const lane=name=>pool.filter(d=>Moves.slot(d)===name)
  for(const name of Moves.slots)
    assert.equal(empty.find(t=>t.name===name).cells.length,lane(name).length+5)
  assert.equal(empty.at(-1).cells.length,6)
  const expected=positions(empty)
  function check(offers) {
    const tree=MoveTree.layout(p,offers)
    assert.deepEqual(positions(tree),expected)
    const bound=cells(tree).map(c=>c.row).filter(Boolean)
    assert.equal(bound.length,offers.length)
    for(const row of offers) assert.equal(bound.filter(r=>r===row).length,1,row.title)
    const reversed=MoveTree.layout(p,[...offers].reverse())
    assert.deepEqual(positions(reversed),expected)
    cells(tree).forEach((c,i)=>assert.equal(c.row,cells(reversed)[i].row))
    return tree
  }

  // The only learned skill is guaranteed a place on successive draws.
  // Its original rank-one slot stays owned even if it was not the first option.
  p.levelUp()
  const first=LevelUp.offer(p).find(r=>r.id)
  const name=Moves.slot(Moves.BY_ID[first.id])
  const index=lane(name).findIndex(d=>d.id===first.id)
  const skills=tree=>tree.find(t=>t.name===name).cells
  assert.equal(skills(check([first]))[index].row,first)
  first.apply()
  for(let rank=2;rank<=6;rank++) {
    p.levelUp()
    const offers=LevelUp.offer(p)
    const nodes=skills(check(offers))
    assert.equal(nodes[index].owned.name,first.title)
    assert.equal(nodes.filter(c=>c.owned).length,rank-1)
    const next=nodes[lane(name).length+rank-2]
    assert.equal(next.row.id,first.id)
    next.row.apply()
    check(LevelUp.offer(p,true))
  }
  assert.equal(skills(check([])).at(-1).owned.name,Moves.BY_ID[first.id].ascended.name)

  // Both directions of the rotating branch offer bind to the same A/B cells.
  p.choices=4
  Moves.levelUp(m)
  for(const level of [4,6,8]) {
    p.level=level
    const offers=LevelUp.offer(p)
    const sig=check(offers)[0].cells
    for(const r of offers.filter(r=>r.branch))
      assert.equal(sig[2+m.def.branches.indexOf(r.branch)].row,r)
  }
  p.level=4
  const fork=check(LevelUp.offer(p))[0].cells
  assert(fork[2].row && fork[3].row)
  fork[3].row.apply()
  p.level=6
  const sig=check(LevelUp.offer(p))[0].cells
  assert(!sig[2].row && !sig[2].owned)
  assert.equal(sig[3].owned.name,m.def.branches[1].name)
  sig[4].row.apply()
  check(LevelUp.offer(p))[1].cells[0].row.apply()
  check(LevelUp.offer(p))[2].cells[1].row.apply()
  assert(check([])[2].cells.every(c=>c.owned))

  for(const def of pool) if(Moves.canLearn(p,def)) Moves.learn(p,def)
  for(const move of p.moves.slice(1)) while(!move.ascended) Moves.levelUp(move)
  p.level=9
  const training=LevelUp.offer(p)
  assert(training.every(r=>r.mods))
  const slot=check(training).at(-1).cells.findIndex(c=>c.row===training[0])
  training[0].apply()
  assert.equal(check(LevelUp.offer(p)).at(-1).cells[slot].owned.count,1)
  console.log('PASS fixed tree |',champion.name,'|',empty.length,'tracks,',cells(empty).length,'nodes')
}
