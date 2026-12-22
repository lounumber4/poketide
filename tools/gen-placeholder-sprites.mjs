import {load} from './schema.mjs'
import {sheetsFor} from './art-contract.mjs'
import {canvas,output,mix} from './pixel.mjs'
const {creatures,colors}=load()
const {save,finish}=output('gen-placeholder-sprites.mjs')
const ink='#18132e',glint='#fffde4',gold='#ffcf5a'

function frame(c,size,action,i) {
  const palette=colors.find(x=>x.id===c.art.palette).palette
  const trim=colors.find(x=>x.id===c.colors[1])?.palette
  const p=mix(palette.primary,palette.accent,(c.dex%5)*.085),s=trim?.secondary||palette.secondary
  const a=trim?.primary||palette.accent,d=palette.dark
  const kind=c.art.silhouette, large=size===48
  const b=canvas(size,size),{oval:o,rect:r,line:l,dot,poly}=b
  const step=action==='Walk'?[0,2,0,-2][i]:0
  const cast=action==='Attack', hurt=action==='Hurt'
  const dx=cast?[-2,-1,3,2,0][i]:hurt?[-2,-1][i]:0
  const lift=action==='Idle'?[0,1,2,1][i]:cast?[0,-1,2,1,0][i]:Math.abs(step)/2
  const x=size/2+dx,y=size-4-lift-(c.hovering?5:0)
  function jewel(u,v,tone=a) {
    poly([[u,v-3],[u+2,v],[u,v+3],[u-2,v]],d)
    l(u,v-1,u,v+1,tone)
    dot(u,v-1,glint)
  }
  function gem(u,v,rx,ry,base=p,shadow=s,light=a) {
    o(u,v,rx,ry,shadow)
    o(u-1,v-1,rx-1,ry-1,base)
    l(u-rx+2,v-2,u-2,v-ry+1,light)
  }
  function eye(u,v,bright=false){
    r(u-1,v-1,3,4,ink)
    r(u,v,2,2,bright?gold:'#6ef4ef')
    dot(u,v-1,glint)
  }
  function feet(u,v,spread,high) {
    for(const sign of [-1,1]){
      const start=u+sign*spread,end=start+step*sign
      const base=v+lift-(sign*step<0?2:0)
      l(start,v-high,end,base-1,d,large?3:2)
      l(end-1,base,end+(large?4:2),base,s,1)
      l(end,base-1,end+2,base-1,a)
    }
  }
  function plume(u,v,f,rise) {
    poly([[u,v+3],[u-5*f,v],[u-7*f,v-rise],[u,v-6],[u+f,v+3]],s)
    l(u-f,v,u-6*f,v-rise+2,p,1)
    l(u-f,v,u-4*f,v-rise+5,a)
  }
  function leaf(u,v,side,len) {
    poly([[u,v],[u+side*2,v-6],[u+len*side,v-9],[u+(len-2)*side,v-3]],'#208761')
    l(u,v-1,u+side*(len-1),v-8,a)
    l(u+side*2,v-5,u+side*(len-2),v-8,p)
  }
  switch(kind) {
    case 'knight': case 'mage': case 'skull': case 'imp': case 'mer': {
      const v=y-(large?21:13),k=large?9:6
      if(kind==='mer'){
        l(x,v+5,x-6,y-2,s,3)
        plume(x-7,y-2,1,6+step)
      } else feet(x,y,4,y-v-2)
      poly([[x-k,v+1],[x+k-2,v+3],[x+k,y-2],[x-k-3,y-2]],s)
      l(x,v+3,x-2,y-4,a,1)
      if(kind==='imp'||kind==='mer') for(const sign of [-1,1]) plume(x+sign*4,v,-sign,k+3)
      gem(x+1,v,k+1,k,kind==='skull'?glint:p)
      if(kind==='mage'){
        poly([[x-k-3,v-2],[x-4,v-k-4],[x+3,v-k-6],[x+k+3,v-2]],s)
        l(x-k-3,v-2,x+k+2,v-2,a,1)
      }
      if(kind==='knight'||kind==='skull'){
        r(x-2,v-1,k+4,4,d)
        if(kind==='knight') {
          plume(x,v-k+1,1,k)
          gem(x-6,v+7,k,k+1,s,d,p)
          jewel(x-6,v+7)
        } else for(let j=0;j<3;j++) l(x+j*2,v+4,x+j*2,v+5,d)
      }
      eye(x+4,v,true)
      const u=x+k+4
      l(u,v-4,u,y-2,d,1);l(u,v-4,u,y-2,gold)
      jewel(u,v-4+step)
      break
    }
    case 'bird': case 'bat': {
      const v=y-(large?15:9),k=large?9:6
      for(const sign of [1,-1]){
        const u=x+sign*(k+5),top=v-k-2+step
        poly([[x,v+3],[u,v],[u,top],[x,v-2]],kind==='bat'?d:s)
        for(let j=0;j<3;j++){
          l(x+sign*3,v+j,u-sign*j,top+j*3,j===0?a:p,1)
          if(kind==='bat') l(u-sign*j,top+j*3,u-sign*j,v+1,s)
        }
      }
      gem(x,v+2,k-1,k)
      if(kind==='bat') for(const j of [-2,3]) plume(x+j,v-3,j<0?1:-1,k+2)
      else plume(x+1,v-4,1,k+1)
      gem(x+3,v-2,k,k-1)
      poly([[x+6,v-3],[x+k+6,v],[x+6,v+2]],kind==='bat'?glint:gold)
      eye(x+5,v-3)
      jewel(x,v+k)
      break
    }
    case 'horse': case 'lion': {
      const k=large?10:7,v=y-k-3
      feet(x,y,k-2,k+2)
      plume(x-k,v,1,k+step)
      gem(x-2,v+2,k+2,k-2)
      if(kind==='lion') for(let j=0;j<5;j++)gem(x+1,v-8+j*3,k-2,4,s,d)
      else l(x+3,v,x+4,v-k,p,3)
      const top=v-k+2
      gem(x+5,top,k-1,k-2)
      o(x+k+2,top+2,3,2,a)
      if(kind==='horse') l(x+6,top-3,x+k+4,top-k-2,gold,1)
      eye(x+6,top)
      break
    }
    case 'spider': case 'shell': {
      const k=large?10:6,v=y-k-2
      for(const sign of [-1,1]) for(let j=0;j<4;j++){
        const u=x+sign*(k+j+2)
        l(x,v,u,v-j*2,p,1)
        l(u,v-j*2,u+sign,y-Math.max(0,sign*step),s,1)
      }
      gem(x-2,v-2,k+1,k+1)
      if(kind==='shell') for(const j of [-4,0,4]) jewel(x+j-1,v-k)
      else plume(x-2,v-6,1,k)
      gem(x+5,v+1,k-1,k-2,s,d,p)
      eye(x+7,v,true);eye(x+3,v,true)
      break
    }
    case 'hydra': case 'serpent': {
      const v=y-(large?10:6),k=large?6:4
      for(let j=0;j<7;j++) gem(x+(j-4)*(k-1),v+Math.round(Math.sin(j+step*.4)*3),k,k)
      for(const j of kind==='hydra'?[-1,0,1]:[1]){
        const u=x+j*(k+3),top=v-2*k-(j===0?9:1)
        l(x,v,u,top,s,k-2)
        l(x+1,v,u+1,top,p,1)
        plume(u,top,1,k+1)
        gem(u,top,k,k-1)
        eye(u+2,top-1)
      }
      break
    }
    case 'titan': case 'colossus': {
      const k=large?10:6,v=y-k*2
      if(!c.hovering) feet(x,y,k-1,k+3)
      for(const sign of [-1,1]){
        const u=x+sign*(k+3)
        r(u-3,v+step*sign,7,k+4,d)
        gem(u,v,k-2,k-2,s,d,p)
        jewel(u,v+k+step*sign)
      }
      poly([[x-k,v-4],[x+k,v-4],[x+k-2,v+k],[x,v+k+4],[x-k+2,v+k]],s)
      r(x-k+1,v-2,k*2-2,k,p)
      jewel(x,v+3)
      gem(x+1,v-k,k-1,k-2)
      r(x-1,v-k-2,k+1,5,ink)
      eye(x+4,v-k)
      if(kind==='titan') for(const j of [-1,1])plume(x+5*j,v-k,-j,k-1)
      break
    }
    case 'fox': {
      plume(x-5,y-7,1,10)
      o(x-10,y-16,2,2,a)
      feet(x,y,4,6)
      gem(x-2,y-6,7,5)
      plume(x+2,y-14,1,10)
      plume(x+6,y-14,-1,9)
      gem(x+4,y-12,7,6)
      o(x+8,y-10,4,2,a)
      dot(x+11,y-11,d)
      eye(x+7,y-13)
      l(x-1,y-9,x+4,y-7,d,1)
      jewel(x+4,y-6,gold)
      break
    }
    case 'sentinel': {
      for(const sign of [-1,1]) for(let n=0;n<3;n++)
        plume(x+sign*(9+n*2),y-11-n*4,-sign,9-n)
      feet(x,y,6,10)
      gem(x,y-14,11,9,a,p,glint)
      for(const side of [-1,1]) gem(x+side*10,y-16,5,5,p,d)
      o(x,y-25,10,9,d)
      o(x,y-26,9,8,p)
      r(x-5,y-26,14,5,ink)
      l(x-3,y-25,x-1,y-24,glint)
      l(x+5,y-24,x+8,y-25,glint)
      poly([[x-8,y-28],[x-11,y-37],[x-3,y-32],[x,y-41],[x+5,y-32],[x+12,y-37],[x+8,y-28]],gold)
      jewel(x+2,y-30,'#55eada')
      jewel(x+1,y-14,'#47aee4')
      l(x+14,y-20,x+14,y-3,d,1)
      l(x+14,y-24,x+14,y-4,gold)
      jewel(x+14,y-22)
      break
    }
    case 'ray':
    case 'drake': {
      const u=x+(large?5:3),v=y-(large?12:7)
      for(let j=0;j<3;j++) l(u-3,v+j,u-(large?22:14),v+j-4+step,s,1)
      for(const sign of [-1,1]){
        const wing=sign<0?large?20:13:large?11:7
        const top=v-(large?16:9)-lift
        poly([[u,v+5],[u+sign*wing,v-1],[u+sign*wing,top],[u+sign*4,v-6]],s)
        l(u+sign*3,v-3,u+sign*wing,top,p,1)
        for(let n=0;n<3;n++) l(u+sign*4,v+n-1,u+sign*(wing-n),top+4+n*3,a)
      }
      if(large) {
        for(let j=0;j<6;j++) gem(x-9+j*3,v+2-Math.round(Math.sin(j*1.1)*5),5,5)
        plume(u+4,v-5,1,10)
        l(x-10,v,x-15,v+8,a,1)
      }
      gem(u,v,large?10:7,large?8:5)
      o(u+2,v+2,large?8:5,2,a)
      eye(u+4,v-1)
      jewel(u-2,v-3)
      break
    }
    case 'wisp':
    case 'oracle': {
      const v=y-(large?19:10)
      if(large){
        poly([[x-6,v],[x+6,v],[x+15,y+2],[x,y-3],[x-15,y+2]],d)
        for(const side of [-1,1]){
          l(x+side*12,y-1,x+side*4,v+2,s,2)
          gem(x+side*13,v+9-step*side,4,4)
          jewel(x+side*16,v+2)
        }
        l(x-14,y-2,x-14,v-10,gold)
        o(x-14,v-10,4,4,p)
        o(x-12,v-11,3,3,ink)
      } else {
        l(x,v+3,x-6,y,s,2)
        l(x-6,y,x-9,y-3,p,1)
        jewel(x-10,v-4)
      }
      const radius=large?11:7
      plume(x,v-2,1,large?14:10)
      gem(x+1,v,radius,radius,p,s,a)
      o(x+3,v+1,radius-2,radius-3,ink)
      for(const j of [-2,3]) l(x+3+j,v,x+3+j,v+2,a,1)
      jewel(x+2,v+radius,gold)
      break
    }
    case 'raptor':
    case 'brute': {
      const v=y-(large?24:13)
      l(x,y-6,x-(large?16:11),y-10,s,2)
      l(x-(large?16:11),y-10,x-(large?17:11),y-15+step,a,1)
      feet(x,y,large?8:4,large?9:5)
      gem(x,y-(large?13:7),large?13:6,large?11:5)
      if(large){
        for(const side of [-1,1]){
          gem(x+side*13,y-10,6,8,d,s,p)
          for(let j=-1;j<2;j++) l(x+side*13+j*3,y-10,x+side*14+j*3,y-6,a)
        }
        jewel(x,y-13,gold)
      }
      for(let j=0;j<3;j++) plume(x-2+j*4,v,1,large?11+j*2:7+j)
      gem(x+3,v,large?10:7,large?8:5)
      o(x+(large?10:8),v+2,large?6:4,3,s)
      l(x+6,v+2,x+(large?14:11),v+2,d)
      l(x+8,v+2,x+8,v+4,glint)
      eye(x+5,v-1,true)
      l(x+2,v-5,x+7,v-3,a)
      break
    }
    case 'stag':
    case 'ancient': {
      const v=y-(large?20:12)
      feet(x,y,large?8:5,large?12:6)
      gem(x-2,y-(large?12:7),large?12:8,large?10:6,'#a97652','#61405a',gold)
      if(large) for(const side of [-1,1]){
        l(x+side*8,v,x+side*15,y-8,'#624057',3)
        o(x+side*15,y-8,4,4,'#a97652')
        leaf(x+side*9,v,-side,8)
        leaf(x+side*11,v,side,7)
      }
      for(const side of [-1,1]){
        const u=x+side*(large?9:5)
        l(u,v-3,u+side*3,v-(large?15:9),'#d89650',1)
        l(u+side*2,v-6,u+side*6,v-8,gold)
        leaf(u,v-5,side,large?9:6)
      }
      gem(x-3,v,large?11:8,large?8:5)
      gem(x+4,v+1,large?10:6,large?9:6)
      o(x+5,v+3,large?7:5,large?6:4,d)
      eye(x+3,v+2,true); eye(x+8,v+2,true)
      jewel(x+5,v-3)
      if(large) {leaf(x,v-5,-1,10);leaf(x,v-8,1,10);gem(x,v-14,4,4,'#ff9266','#ba4054',gold)}
      break
    }
    default: throw Error('Unknown silhouette '+kind)
  }
  if(c.dex>10){
    const u=x-(large?10:6),v=y-(large?17:10)
    if(c.guild) jewel(u,v,gold)
    else if(c.art.palette==='G') leaf(u,v,-1,6)
    else if(c.art.palette==='B') l(u,v,u-4,v+6,a,1)
    else if(c.art.palette==='R') plume(u,v,1,8)
    else if(c.art.palette==='U') o(u,v,2,2,a)
    else jewel(u,v)
  }
  if(cast && i===2){
    const u=size-4,v=y-12
    l(u-3,v,u+2,v,glint)
    l(u,v-4,u,v+4,glint)
  }
  b.outline(ink)
  if(hurt && i===0) for(let j=0;j<b.data.length;j+=4)
    for(let k=0;k<3;k++) b.data[j+k]=(b.data[j+k]+255)>>1
  return b
}
for(const c of creatures){
  if(c.art.source!=='placeholder') continue
  const path='assets/creatures/'+c.dex+'/'
  const sheets=sheetsFor(c.art)
  for(const [action,{w,h,n}] of Object.entries(sheets)){
    const sheet=canvas(w*n,h)
    for(let i=0;i<n;i++){
      const f=frame(c,w,action,i)
      const k=action==='Faint'?[1,.75,.48,.2][i]:1
      sheet.blit(f,w*i,Math.round((h-3)*(1-k)),1,k)
    }
    save(path+action+'.png',sheet)
  }
  const size=sheets.Idle.w,portrait=canvas(40,40)
  const {dark,secondary}=colors.find(x=>x.id===c.art.palette).palette
  for(let y=0;y<40;y++) portrait.rect(0,y,40,1,mix(dark,secondary,y/48))
  const scale=size===32?1.75:1.25
  portrait.blit(frame(c,size,'Idle',0),Math.floor((40-size*scale)/2)-3,c.hovering?0:-4,scale)
  save(path+'portrait.png',portrait)
}
finish()
