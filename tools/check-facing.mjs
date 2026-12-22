import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const frame={w:32,h:32,n:1,r:1,d:[8],ax:12.5,ay:28.5}
const meta={s:1,a:{Idle:frame}}
const G={SPRITE_META:{1:meta},Settings:{get:()=>false},U:{clamp:(x,a,b)=>Math.min(b,Math.max(a,x))}}
class Image { set src(value){this.onload()} }
const document={createElement:()=>({getContext:()=>({drawImage(){},fillRect(){}})})}
runInNewContext(readFileSync('js/core/sprites.js','utf8'),{G,Image,document})
const a=new G.Sprites.Animator(1)
let flip,sy
const ctx={globalAlpha:1,save(){flip=false},restore(){},
  translate(x,y){assert.deepEqual([x,y],[53,60])},scale(x){flip=x===-1},
  drawImage(img,sx,row,w,h,x,y){sy=row; assert.deepEqual([x,y],[-25,-57])}}
for(const [dir,left] of [[2,false],[5,true],[4,true],[6,true],[7,true],[0,true],[3,false],[4,false],[1,false]]) {
  a.dir=dir
  for(const opts of [{},{flash:true,softFlash:true},{silhouette:true}]){
    a.draw(ctx,53,60,opts)
    assert.equal(flip,left)
    assert.equal(sy,0)
  }
}
a.dir=6
meta.fl=0
a.draw(ctx,53,60)
assert(!flip)
delete meta.fl
frame.r=8
a.draw(ctx,53,60)
assert(!flip)
assert.equal(sy,192)
assert.equal(G.Sprites.animMeta(1,'Charge'),frame)
assert.equal(G.Sprites.bodyHeight(1),57)
assert.equal(G.Sprites.bodyRadius(1),14.08)
console.log('Facing OK | mirrored, vertical, disabled, eight rows, flash, silhouette, anchor')
