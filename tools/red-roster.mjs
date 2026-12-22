import {roster} from './roster.mjs'

await roster({
  wave:4, color:'R', name:'Red', plane:'Cinderfang Peaks', title:'The Cinderfang Host',
  width:2208,
  groups:[
    ['Dragons', [7,8,50]],
    ['Goblins', [51,52,53]],
    ['Phoenixes', [54,55,56]],
    ['Breach guard', [57,58,59]],
    ['High pass', [60,61,62]]
  ]
})
