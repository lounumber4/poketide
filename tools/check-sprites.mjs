import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
export function dimensions(file) {
  const buf=readFileSync(file)
  assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file+' PNG signature')
  assert.equal(buf.toString('ascii',12,16),'IHDR',file+' PNG header')
  return [buf.readUInt32BE(16),buf.readUInt32BE(20)]
}
export function validate(dex,meta) {
  for(const variant of meta.sh?['','s/']:['']){
    const path='assets/creatures/'+dex+'/'+variant
    assert.deepEqual(dimensions(path+'portrait.png'),[40,40],path+'portrait')
    const sheets=variant?meta.sa||meta.a:meta.a
    assert(sheets.Idle||sheets.Walk,path+' needs Idle or Walk')
    for(const [anim,m] of Object.entries(sheets)){
      const file=path+anim+'.png'
      assert([1,8].includes(m.r),file+' rows')
      assert([m.w,m.h,m.n].every(n=>Number.isInteger(n)&&n>0),file+' size')
      assert.equal(m.d.length,m.n,file+' frame count')
      assert(m.d.every(n=>Number.isFinite(n)&&n>0),file+' durations')
      assert(m.ax>=0 && m.ax<m.w && m.ay>=0 && m.ay<m.h,file+' foot anchor')
      assert.deepEqual(dimensions(file),[m.w*m.n,m.h*m.r],file+' geometry')
    }
  }
}
if(import.meta.main){
  const G={}
  runInNewContext(readFileSync('js/data/sprites-meta.js','utf8'),{G})
  const rows=Object.entries(G.SPRITE_META)
  assert(rows.length,'No creature metadata')
  for(const [dex,meta] of rows) validate(dex,meta)
  console.log('Sprites OK | '+rows.length+' creatures | '+rows.reduce((n,[,m])=>n+Object.keys(m.a).length,0)+' sheets')
}
