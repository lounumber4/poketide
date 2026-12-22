import {roster} from './roster.mjs'

await roster({
  wave:1, color:'W', name:'White', plane:'Sunlit Plains', title:'The White Host',
  groups:[
    ['Radiant', [1,2,11]],
    ['Sunfield', [12,13,14]],
    ['Griffins', [15,16,17]],
    ['Plains beasts', [18,22,20]],
    ['Guardians', [19,21,23]]
  ]
})
