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
  const marsh=feature==='marsh',coast=feature==='isles',wood=feature==='grove'
  const peaks=feature==='volcano',plains=feature==='citadel'
  let state=3383+plane.id.charCodeAt(0)
  const random=n=>(state=state*16807%2147483647)%n
  const sky=menu?'#edaf6a':plane.card.sky
  const top=menu?'#1c345a':marsh?'#291e47':peaks?'#682741':wood?'#439c83':'#2072ae'
  const deep=marsh?'#171426':peaks?'#271824':wood?'#0d3229':'#16263e'
  const sun=menu?265:wood?181:marsh?215:248
  for(let y=0;y<200;y++) r(0,y,360,1,mix(top,sky,Math.min(1,Math.floor(y/4)*4/112)))
  for(const [radius,k] of [[41,.13],[34,.22],[28,.4],[21,1]])o(sun,69,radius,radius,mix(sky,white,k))
  for(let i=0;i<28;i++){
    const x=random(360),y=16+random(82),col=mix(sky,marsh||peaks?deep:white,.38)
    const w=8+random(34)
    r(x,y,w,2,col)
    for(let j=0;j<3;j++)r(x+random(w),y-1-random(4),w>>1,4,col)
  }
  // Broken ridges with a light-facing slope, then progressively nearer silhouettes.
  function ridge(y,scale,col,offset){
    let h=0,prev=y
    for(let x=0;x<360;x++){
      h=Math.max(-6,Math.min(6,h+random(5)-2))
      const top=Math.round(y+scale*(9*Math.sin((x+offset)/20)+6*Math.cos(x/9)+h))
      r(x,top,1,200-top,col)
      if(top>prev)r(x,top,1,Math.min(10,top-prev+2),mix(col,sky,.29))
      prev=top
    }
  }
  ridge(101,1.3,mix(sky,top,.46),45)
  ridge(118,.87,mix(sky,deep,.55),0)
  const stone=mix(sky,deep,.72)
  if(plains){
    // A hill fort with open battlements, gold domes and a windblown standard.
    const origin=menu?46:116
    for(const [dx,y,w] of [[-50,83,18],[43,90,17],[-19,53,36],[-33,72,17],[17,70,20]]){
      const x=origin+dx
      o(x+w/2,y,w/2,Math.floor(w*.48),gold)
      o(x+w*.62,y,w*.29|0,Math.floor(w*.45),'#ffdb76')
      r(x,y,w,135-y,'#e4cca0')
      r(x,y,w*.42,135-y,'#756276')
      r(x-2,y,w+4,4,stone)
      for(let j=0;j<w;j+=6)r(x+j,y-3,3,4,white)
      for(let j=y+9;j<128;j+=13){
        r(x+w*.27,j,3,7,deep)
        r(x+w*.68,j,3,7,stone)
      }
    }
    l(origin,14,origin,40,deep)
    poly([[origin,14],[origin+31,17],[origin+18,21],[origin+26,25],[origin,23]],'#ba4938')
    r(origin-66,109,137,29,stone)
    for(let i=-65;i<=65;i+=7)r(origin+i,105,4,5,'#c7ac88')
    o(origin,121,10,10,deep)
    r(origin-10,121,21,16,deep)
    ridge(135,.58,'#837033',20)
  }
  if(peaks){
    for(const [x,y,w] of [[57,99,65],[283,76,86],[160,49,133]]){
      poly([[x-w,151],[x-16,y],[x+16,y],[x+w,151]],deep)
      poly([[x-16,y],[x-6,y],[x-w*.53,138],[x-w,151]],'#65303a')
      for(let i=0;i<4;i++){
        let u=x-12+8*i
        for(let v=y;v<147;v+=8){
          const next=u+(i-1.5)*3+random(9)-4
          l(u,v,next,v+8,'#e74923',2)
          l(u,v,next,v+8,'#ffb534')
          u=next
        }
      }
      r(x-16,y,33,3,'#ffe16b')
      for(let i=0;i<52;i++)dot(x+random(43)-21,y-1-random(29),'#ffbd54')
    }
  }
  if(coast)for(const [x,y] of [[52,65],[143,84],[306,97]]){
    poly([[x-55,138],[x-18,y+20],[x+4,y],[x+30,y+37],[x+44,138]],stone)
    poly([[x+4,y],[x+30,y+37],[x+44,138],[x+17,134]],'#5197a0')
    for(let i=0;i<3;i++){
      const u=x-18+i*14
      const height=32+random(16)
      r(u,y+27-height,7,height,'#8c7244')
      r(u+4,y+27-height,3,height,'#e7c774')
      r(u-3,y+26-height,13,4,gold)
      r(u-2,y+24,11,4,'#e2b363')
    }
    r(x-23,y+28,49,3,deep)
    for(let j=0;j<28;j++)o(x-25+random(52),y+31+random(8),6,4,j%2?'#267579':'#154d5f')
    for(let i=0;i<3;i++)l(x+7+i*4,y+39,x+9+i*5,138,i===1?'#c6faef':'#62d0d0',1)
  }
  function tree(x,y,h,scale){
    const bark=scale===1?stone:deep
    l(x,y,x-5,y-h,bark,3*scale)
    for(const k of [-1,1]){
      l(x,y-8,x+k*23,y+2,bark,2*scale)
      for(let j=0;j<3;j++){
        const u=x+k*(14+random(21)),v=y-h+random(48)
        l(x-3,v+16,u,v,bark,2*scale)
        l(u,v,u+k*5,v-25,bark,scale)
        l(u,v-9,u+k*14,v-17,bark)
        if(wood){
          o(u,v-25,25,18,scale===1?'#387343':'#175239')
          o(u+4,v-35,21,13,scale===1?'#78a341':'#3c803b')
          for(let i=0;i<13;i++)o(u+random(39)-19,v-39+random(16),5,3,random(2)?'#619538':'#296138')
        }
      }
    }
  }
  if(wood||marsh)for(let i=0;i<7;i++)tree(i*55+random(38),135,36+random(wood?60:42),1)
  const surface=marsh?'#744c8b':coast?'#219aa9':wood?'#7caa43':peaks?'#a54324':'#e7af3e'
  for(let y=137;y<200;y++){
    const col=mix(surface,deep,.12+.72*(y-137)/63)
    r(0,y,360,1,col)
    for(let j=0;j<10;j++)r(random(360),y,random(16),1,mix(col,deep,.33))
    r(sun-14+random(15),y,4+random(15),1,mix(col,sky,.54))
    if(plains||wood){
      const w=Math.floor((y-130)/3), x=(wood?180:menu?46:116)+Math.floor((y-137)*.64+Math.sin(y/9)*w)
      r(x-w,y,2*w,1,mix(col,white,.35))
    }
    if(coast&&y%11===0)for(let x=0;x<360;x+=7)r(x,y+Math.round(Math.sin(x/19)*2),4+random(7),1,'#89cbd0')
  }
  if(wood||marsh)for(const x of [38,89,290,340])tree(x,157+random(32),90+random(39),2)
  if(wood)for(let i=0;i<40;i++)o(random(360),random(18)-6,28,18,random(2)?'#174531':'#236533')
  for(const k of [-1,1]){
    const x=k===1?0:360
    poly([[x,144],[x+k*72,168],[x+k*146,200],[x,200]],deep)
    for(let j=0;j<68;j++){
      const u=random(132),v=150+Math.floor(u*.36)+random(10),a=x+u*k,h=random(28)
      if(plains||wood||marsh){
        const col=plains?'#bf8231':wood?'#528733':'#654771'
        l(a,v,a+5,v-h,random(2)?col:deep)
        if(j%3===1)l(a+4,v-h+2,a+6,v-h-4,plains?'#f1bc5d':col,1)
      }else{
        poly([[a-9,v],[a-4,v-h],[a+5,v-h*.8],[a+9,v]],deep)
        l(a-4,v-h,a+5,v-h*.8,coast?'#447b84':'#bf4b22')
      }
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
