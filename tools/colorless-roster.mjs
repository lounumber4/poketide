import assert from 'node:assert/strict'
import {roster} from './roster.mjs'
import {load} from './schema.mjs'
import status from '../art-raw/batch-status.json' with {type:'json'}

const wave = status.waves.find(w => w.wave === 8)
const ids = [110,111,112,113,114]
assert.equal(wave.group, 'colorless')
assert.equal(wave.status, 'complete')
assert.deepEqual(wave.target, ids)
assert.deepEqual(wave.done, ids)
assert.deepEqual(wave.remaining, [])
assert.deepEqual(status.totals, {bespoke:114, placeholder:0})

const members = load().creatures.filter(c => c.colors.includes('C'))
assert.deepEqual(members.map(c => c.dex), ids)
for (const c of members) {
  assert.deepEqual(c.colors, ['C'])
  assert.deepEqual(c.ascension, [c.dex])
  assert.equal(c.art.size, 'large')
  assert.equal(c.art.source, 'bespoke')
}

await roster({
  wave:8, color:'C', name:'Colorless', title:'Colorless', plane:'ManaTide',
  width:2208, groups:[['Constructs and titans', ids]]
})
