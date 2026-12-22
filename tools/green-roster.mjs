import assert from 'node:assert/strict'
import {roster} from './roster.mjs'
import status from '../art-raw/batch-status.json' with {type:'json'}

const wave = status.waves.find(w => w.wave === '5b')
assert.equal(wave.status, 'complete')
assert.deepEqual(wave.remaining, [])
await roster({
  wave:5, color:'G', name:'Green', plane:'Elderwood Forest', title:'Guardians of the Elderwood',
  width:2208,
  groups:[
    ['Hydras', [9,10,63]],
    ['Elmvale elves', [64,65,66]],
    ['Oakrun wolves', [67,68,69]],
    ['Forest beasts', [70,71,72]],
    ['Grove elders', [73,74,75]]
  ]
})
