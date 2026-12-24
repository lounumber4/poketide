import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {crc32,inflateSync} from 'node:zlib'

// The two generators emit non-interlaced 8-bit RGBA. Pillow may change
// PNG predictors per row. Reconstruct samples before checking the palette.
function paeth(a,b,c){
  const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c)
  return x<=y&&x<=z?a:y<=z?b:c
}
export function pixels(file,w,h,n,r,colors,limit,sample){
  const data=readFileSync(file), chunks=[]
  assert.deepEqual([...data.subarray(24,29)],[8,6,0,0,0],file+' needs RGBA8')
  for(let start=8;start<data.length;){
    const end=start+8+data.readUInt32BE(start)
    assert.equal(crc32(data.subarray(start+4,end)),data.readUInt32BE(end),file+' checksum')
    if(data.toString('ascii',start+4,start+8)==='IDAT') chunks.push(data.subarray(start+8,end))
    start=end+4
  }
  const stride=4*w*n+1, length=stride*h*r
  const raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:length})
  assert.equal(raw.length,length,file+' scanlines')
  const counts=Array(n*r).fill(0)
  for(let y=0;y<h*r;y++){
    const start=y*stride, filter=raw[start]
    assert(filter<=4,file+' filter')
    for(let x=0;x<stride-1;x++){
      const i=start+1+x,a=x>=4?raw[i-4]:0,b=y?raw[i-stride]:0,c=y&&x>=4?raw[i-stride-4]:0
      raw[i]+=filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:paeth(a,b,c)
      if(x%4!==3||raw[i]===0) continue
      if(raw[i]!==255) throw Error(file+' partial alpha at '+(x>>2)+','+y)
      counts[Math.floor(y/h)*n+Math.floor(x/(4*w))]++
      const rgba=raw.readUInt32BE(i-3)
      colors.add(rgba)
      sample?.(rgba)
    }
  }
  assert(!counts.includes(0),file+' empty frame '+counts.indexOf(0))
  assert(colors.size<=limit,file+' palette '+colors.size+' exceeds '+limit)
}
export function dimensions(file) {
  const buf=readFileSync(file)
  assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file+' PNG signature')
  assert.equal(buf.toString('ascii',12,16),'IHDR',file+' PNG header')
  return [buf.readUInt32BE(16),buf.readUInt32BE(20)]
}
export function validate(dex,meta) {
  for(const variant of meta.sh?['','s/']:['']){
    const path='assets/creatures/'+dex+'/'+variant
    const side=meta.portraitSize??40
    assert.deepEqual(dimensions(path+'portrait.png'),[side,side],path+'portrait')
    const colors=new Set(),limit=meta.paletteSize??64
    pixels(path+'portrait.png',side,side,1,1,colors,limit)
    const sheets=variant?meta.sa||meta.a:meta.a
    assert(sheets.Idle||sheets.Walk,path+' needs Idle or Walk')
    for(const [anim,m] of Object.entries(sheets)){
      const file=path+anim+'.png'
      if(/^(boss|elite)-/.test(dex)){
        assert.equal(meta.density,2,file+' pixel density')
        assert.deepEqual([m.w,m.h,m.ax,m.ay],[96,96,48,90],file+' boss cell')
      }
      assert([1,8].includes(m.r),file+' rows')
      assert([m.w,m.h,m.n].every(n=>Number.isInteger(n)&&n>0),file+' size')
      assert(m.w%8===0&&m.h%8===0,file+' eight-pixel grid')
      if(meta.paletteSize){
        assert.equal(m.r,1,file+' rows')
        for(const k of ['w','h','ax','ay']) assert.equal(m[k],sheets.Idle[k],file+' inconsistent '+k)
      }
      assert.equal(m.d.length,m.n,file+' frame count')
      assert(m.d.every(n=>Number.isInteger(n)&&n>0),file+' durations')
      assert([m.ax,m.ay].every(Number.isFinite)&&m.ax>=0 && m.ax<m.w && m.ay>=0 && m.ay<m.h,file+' foot anchor')
      assert.deepEqual(dimensions(file),[m.w*m.n,m.h*m.r],file+' geometry')
      pixels(file,m.w,m.h,m.n,m.r,colors,limit)
    }
  }
}
if(import.meta.main){
  const G={}
  runInNewContext(readFileSync('js/data/sprites-meta.js','utf8'),{G})
  const rows=Object.entries(G.SPRITE_META)
  assert(rows.length,'No creature metadata')
  for(const [dex,meta] of rows) validate(dex,meta)
  const bosses=JSON.parse(readFileSync('content/bosses.json'))
  for(const b of bosses) assert(G.SPRITE_META['boss-'+b.dex],'missing boss '+b.dex)
  const hunters=JSON.parse(readFileSync('content/foes.json')).filter(c=>c.miniBoss)
  for(const c of hunters) {
    const m=G.SPRITE_META['elite-'+c.dex]
    assert.equal(m.portraitSize,96)
    assert.deepEqual(Object.fromEntries(Object.entries(m.a).map(([key,a])=>[key,a.n])),
      {Idle:4,Walk:6,Attack:6,Hurt:3,Faint:5})
  }
  console.log('Sprites OK | '+(rows.length-bosses.length-hunters.length)+' creatures and champions | '+bosses.length+' bosses | '+hunters.length+' hunters | '+rows.reduce((n,[,m])=>n+Object.keys(m.a).length,0)+' sheets')
}
