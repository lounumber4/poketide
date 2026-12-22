import {load} from './schema.mjs'
import {canvas,output,png,mix} from './pixel.mjs'
const {colors,artifacts,world}=load()
const {save,finish}=output('gen-placeholder-art.mjs')
const ink='#090911', white='#fff3d2',gold='#c19454'
function icon(i) {
  const b=canvas(32,32),{line:l,oval:o,poly,dot,rect:r}=b
  const {primary:p,secondary:s,accent:a,dark:d}=colors[i%6].palette
  const diamond=(x,y,w,h,c)=>poly([[x,y-h],[x+w,y],[x,y+h],[x-w,y]],c)
  switch(Math.floor(i/6)){
    case 0:case 6:
      diamond(16,16,11,14,d)
      diamond(16,15,9,12,p)
      diamond(16,15,5,9,s)
      diamond(16,13,3,6,a)
      if(i>30) l(7,17,25,17,gold,1)
      break
    case 1:case 7:
      l(7,26,24,7,d,3)
      l(7,25,23,7,p,1)
      l(5,15,17,27,gold,1)
      if(i>30) l(13,10,22,19,a,1)
      diamond(23,8,5,6,a)
      break
    case 2:case 8:
      o(16,17,11,11,d)
      o(16,16,10,10,p)
      o(16,16,8,8,s)
      o(16,16,6,6,d)
      if(i>30) {l(12,12,20,20,a);l(12,20,20,12,a)}
      else diamond(16,16,4,5,a)
      r(14,3,5,4,gold)
      break
    case 3:case 9:
      o(16,20,10,9,s);o(16,20,8,7,p)
      r(12,6,9,10,p);r(11,5,11,4,d);r(12,4,9,3,gold)
      l(9,16,22,16,a)
      if(i>30) diamond(16,20,4,6,d)
      l(11,19,11,22,a,1)
      break
    case 4:case 10:
      poly([[5,5],[16,8],[27,5],[26,20],[16,29],[6,20]],s)
      poly([[7,8],[16,11],[25,8],[24,19],[16,26],[8,19]],p)
      diamond(16,17,6,7,d)
      l(16,13,16,21,a)
      if(i>30) l(12,16,20,16,a)
      break
    case 5:case 11:
      poly([[6,26],[9,12],[18,5],[27,4],[25,15],[12,24]],p)
      l(5,27,24,7,d,1)
      l(4,27,23,7,a)
      for(let j=0;j<3;j++) l(11+j*4,21-j*4,15+j*4,20-j*4,s)
      if(i>60) diamond(15,15,5,5,gold)
  }
  dot(7,7,white);dot(6,8,white);dot(8,8,white);dot(7,9,white)
  b.outline(ink)
  return b
}
artifacts.forEach((a,i)=>save('assets/items/'+a.id+'.png',icon(i)))
function landscape(plane,menu=false){
  const b=canvas(360,200),{rect:r,oval:o,line:l,poly,dot}=b
  const feature=plane.card.feature
  let state=3383+plane.id.length
  const random=n=>(state=state*16807%2147483647)%n
  const sky=menu?'#755070':plane.card.sky
  const deep=menu?'#100d1e':mix(colors.find(c=>c.id===plane.color).palette.dark,ink,.55)
  for(let y=0;y<200;y++) r(0,y,360,1,mix(deep,sky,Math.min(1,Math.floor(y/4)*4/120)))
  for(let i=0;i<160;i++){
    const x=random(360),y=random(85)
    if(i%11===0){l(x-1,y,x+1,y,white);l(x,y-2,x,y+2,white)}
    else dot(x,y,mix(sky,white,random(10)/10))
  }
  const sun=menu?245:242
  for(const [radius,k] of [[34,.17],[29,.25],[24,.4],[20,.95]]) o(sun,66,radius,radius,mix(sky,white,k))
  for(let i=0;i<30;i++){
    const x=random(360),y=50+random(60),col=mix(sky,white,.19)
    r(x,y,8+random(32),2,col)
    r(x+4,y-2,4+random(14),2,col)
  }
  function ridge(y,scale,col) {
    let h=0
    for(let x=0;x<360;x++) {
      h=Math.max(-7,Math.min(7,h+random(5)-2))
      const top=Math.round(y+scale*(9*Math.sin(x/17)+7*Math.cos(x/9)+h))
      r(x,top,1,200-top,col)
    }
  }
  ridge(105,1.1,mix(sky,deep,.36))
  ridge(123,.8,mix(sky,deep,.56))
  const stone=mix(sky,deep,.75)
  function tower(x,y,w){
    r(x,y,w,135-y,stone)
    r(x+w-3,y,3,135-y,deep)
    poly([[x-3,y],[x+w/2,y-27],[x+w+3,y]],ink)
    for(let j=y+6;j<128;j+=10) r(x+3,j,2,5,gold)
  }
  if(menu||feature==='arches'){
    for(const [x,y,w] of [[32,94,12],[48,81,14],[64,102,10],[81,92,8],[46,68,6],[284,97,10],[298,76,14],[315,88,8]]) tower(x,y,w)
    // Rose window, nave and paired spires above the viaduct.
    poly([[108,132],[108,80],[144,48],[180,80],[180,132]],deep)
    for(const x of [101,172]) {
      tower(x,52,15)
      l(x+7,14,x+7,33,ink)
      l(x+4,19,x+10,19,ink)
    }
    for(const radius of [13,11,8,3])o(144,79,radius,radius,radius%2?gold:stone)
    for(let j=0;j<8;j++)l(144,79,144+Math.cos(j*Math.PI/4)*12,79+Math.sin(j*Math.PI/4)*12,deep)
    for(let i=0;i<5;i++){
      const x=80+40*i
      r(x,106,40,4,stone); r(x,106,5,34,stone)
      for(let j=0;j<18;j++){
        r(x+5+j,110,1,19-j,stone)
        r(x+39-j,110,1,19-j,stone)
      }
    }
  }
  if(feature==='volcano'){
    poly([[30,151],[140,55],[176,55],[270,151]],deep)
    for(let i=0;i<5;i++) l(146+i*6,55,78+i*33,136,'#ff794c',2)
    for(let i=0;i<75;i++) dot(148+random(36),30+random(25),gold)
  }
  if(feature==='spires') for(let i=0;i<16;i++){
    const x=random(330),y=75+random(45)
    tower(x,y,6+random(7))
    l(x+4,y-33,x+4,y-14,ink)
    l(x,y-28,x+8,y-28,ink)
  }
  if(feature==='isles') for(let i=0;i<6;i++){
    const x=random(340),y=62+random(46)
    poly([[x-19,y],[x+18,y],[x+3,y+24]],deep)
    poly([[x-19,y],[x+6,y-25],[x+18,y],[x+32,132],[x-22,132]],stone)
    l(x+6,y-25,x-19,y,'#6a98a4')
  }
  if(feature==='grove'){
    for(const x of [68,151,287]){
      l(x,139,x,81,deep,8)
      for(let i=0;i<9;i++)o(x-22+random(48),56+random(36),22,17,i%2?stone:'#203934')
    }
  }
  for(let y=132;y<200;y++){
    const col=mix(sky,deep,.46+.54*(y-132)/68)
    r(0,y,360,1,col)
    for(let j=0;j<9;j++) r(random(360),y,random(16),1,mix(col,deep,.33))
    r(sun-12+random(15),y,3+random(15),1,mix(col,sky,.62))
  }
  for(const sign of [-1,1]){
    const x=sign<0?360:0
    poly([[x,128],[x+sign*75,162],[x+sign*143,200],[x,200]],ink)
    for(let i=0;i<29;i++){
      const v=random(110),h=18+random(50),y=135+Math.floor(v*.6)
      for(let j=0;j<4;j++){
        const u=x+sign*v,k=y-h+j*10
        poly([[u,k],[u-6-j*3,k+22],[u+6+j*3,k+22]],ink)
      }
      dot(x+sign*v,y-16,gold)
    }
  }
  return b
}
for(const plane of world.planes){
  const b=canvas(720,400)
  b.blit(landscape(plane),0,0,2)
  save('assets/regions/'+plane.id+'.png',b)
}
function crest(){
  const b=canvas(32,32)
  b.oval(16,16,15,15,ink)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4-Math.PI/2
    const x=Math.round(16+10*Math.cos(a)), y=Math.round(16+10*Math.sin(a))
    b.line(16,16,x,y,colors[i].palette.secondary,2)
    b.oval(x,y,3,3,colors[i].palette.primary)
    b.dot(x-1,y-1,white)
  }
  b.poly([[16,6],[19,13],[25,16],[19,18],[16,26],[13,18],[7,16],[13,13]],white)
  return b
}
const mark=crest()
for(const size of [32,192,512]){
  const b=canvas(size,size)
  b.blit(mark,0,0,size/32)
  save('assets/icons/icon-'+size+'.png',b)
}
const bytes=png(mark),header=Buffer.from('00000100010020200000010020000000000016000000','hex')
header.writeUInt32LE(bytes.length,14)
save('favicon.ico',Buffer.concat([header,bytes]))
const scene=landscape(world.planes[0],true)
save('assets/icons/horizon.png',scene)
const og=canvas(1200,630)
og.blit(scene,0,-18,10/3)
og.blit(mark,472,80,8)
const letters={M:['10001','11011','10101','10001','10001'],A:['01110','10001','11111','10001','10001'],
 N:['10001','11001','10101','10011','10001'],T:['11111','00100','00100','00100','00100'],
 I:['11111','00100','00100','00100','11111'],D:['11110','10001','10001','10001','11110'],
 E:['11111','10000','11110','10000','11111']}
for(const [offset,col] of [[12,ink],[0,gold]]) [...'MANATIDE'].forEach((ch,i)=>letters[ch].forEach((row,y)=>
  [...row].forEach((bit,x)=>{if(bit==='1')og.rect(177+i*108+x*18,374+y*18+offset,18,18,col)})))
save('assets/icons/og-1200x630.png',og)
finish()
