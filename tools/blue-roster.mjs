import {roster} from './roster.mjs'

await roster({
  wave:2, color:'U', name:'Blue', plane:'Sapphire Shoals', title:'Keepers of the Upper Sea',
  width:2208,
  groups:[
    ['Sphinxes', [3,4,24]],
    ['Merfolk', [25,26,27]],
    ['Cloudwake', [28,29,30]],
    ['Sea', [31,32,36]],
    ['Sky', [33,34,35]]
  ]
})
