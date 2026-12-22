import assert from 'node:assert/strict'
import {roster} from './roster.mjs'
import {load} from './schema.mjs'
import status from '../art-raw/batch-status.json' with {type:'json'}

const wave = status.waves.find(w => w.wave === 7)
const ids = Array.from({length:15}, (_,i) => 95+i)
assert.equal(wave.group, 'enemy-guilds')
assert.equal(wave.status, 'complete')
assert.deepEqual(wave.target, ids)
assert.deepEqual(wave.done, ids)
assert.deepEqual(wave.remaining, [])

const {guilds, creatures} = load()
const pairs = ['WB','UR','BG','RW','GU']
const groups = pairs.map(pair => {
  const members = creatures.filter(c => c.guild === pair)
  assert.equal(members.length, 3)
  for (const c of members) {
    assert.deepEqual(c.ascension, [c.dex])
    assert.deepEqual([...c.colors].sort(), [...pair].sort())
  }
  return [guilds.find(g => g.id === pair).name, members.map(c => c.dex), pair]
})
assert.deepEqual(groups.flatMap(([,members]) => members), ids)

await roster({
  wave:7, name:'Enemy Guilds', title:'Enemy Guilds', plane:'ManaTide',
  width:2280, groups, pairs
})
