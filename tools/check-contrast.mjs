import assert from 'node:assert/strict'
import {load} from './schema.mjs'
import {sheetsFor} from './art-contract.mjs'
import {pixels} from './check-sprites.mjs'

// Linear sRGB luminance. Use a percentile of opaque pixels so one bright eye
// cannot carry an otherwise illegible body, even on a small placeholder.
function luminance(rgb){
  const [r,g,b]=[16,8,0].map(shift=>{
    const v=((rgb>>shift)&255)/255
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
  })
  return .2126*r+.7152*g+.0722*b
}
const light=hex=>luminance(parseInt(hex.slice(1),16))
export function contrast({world,colors,creatures}){
  const figures=creatures.map(c=>{
    const {w,h,n,r}=sheetsFor(c.art).Idle, samples=[]
    pixels('assets/creatures/'+c.dex+'/Idle.png',w,h,n,r,new Set(),64,rgba=>samples.push(luminance(rgba>>>8)))
    samples.sort((a,b)=>a-b)
    return {dex:c.dex,light:samples[Math.floor(.90*samples.length)]}
  }).sort((a,b)=>a.light-b.light)
  const palette=Math.min(...colors.map(c=>light(c.palette.primary)))
  return world.planes.map(p=>{
    const ground=Math.max(...[...p.floor,...p.dirt,...p.terrain.water.slice(0,2)].map(light))
    const ratio=value=>(value+.05)/(ground+.05)
    const primary=ratio(palette),idle=ratio(figures[0].light)
    console.log('Contrast | '+p.id+' | ground '+ground.toFixed(4)+' | primary '+primary.toFixed(2)+' | idle p90 '+idle.toFixed(2)+' (#'+figures[0].dex+')')
    assert(primary>=4 && idle>=3,p.id+' needs 4:1 primary and 3:1 idle highlights against ground')
    return {ground,primary,idle}
  })
}
if(import.meta.main)contrast(load())
