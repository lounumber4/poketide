import {roster} from './roster.mjs'

await roster({
  wave:3, color:'B', name:'Black', plane:'Dreadmire Swamp', title:'The Dreadmire Host',
  width:2208,
  groups:[
    ['Crypt', [5,6,37]],
    ['Barrow', [38,39,40]],
    ['Crimson Court', [41,42,43]],
    ['Restless dead', [44,45,48]],
    ['Dark rites', [47,46,49]]
  ]
})
