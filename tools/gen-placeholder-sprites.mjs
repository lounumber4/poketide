import {load} from './schema.mjs'
import {sheetsFor} from './art-contract.mjs'
import {canvas,output,mix} from './pixel.mjs'
const {creatures,colors}=load()
const {save,finish}=output('gen-placeholder-sprites.mjs')
const ink='#080810',glint='#fff9e8',gold='#e2b968'

function frame(c,size,action,i) {
  const palette=colors.find(x=>x.id===c.art.palette).palette
  const trim=colors.find(x=>x.id===c.colors[1])?.palette
  const {silhouette:kind}=c.art
  const d=palette.dark,s=palette.secondary,a=trim?.primary||palette.accent
  const p=mix(palette.primary,palette.secondary,(c.dex%5)*.06)
  const metal=mix(p,s,.5), edge=palette.accent
  const step=action==='Walk'?[0,2,0,-2][i]:0
  const cast=action==='Attack', hurt=action==='Hurt'
  const dx=cast?[-1,-1,2,1,0][i]:hurt?-1:0
  const lift=action==='Idle'?[0,1,2,1][i]:cast?[0,-1,2,1,0][i]:Math.abs(step)/2
  // Model in local art pixels, measured up from the feet. Rasterize at cell scale.
  const b=canvas(size,size),scale=size/32
  const X=u=>Math.round(size/2+dx+u*scale)
  const Y=v=>Math.round(size-4-(c.hovering?3:0)-v*scale-lift)
  const point=(x,y,t)=>b.dot(X(x),Y(y),t)
  const line=(x,y,u,v,t,w=0)=>b.line(X(x),Y(y),X(u),Y(v),t,Math.round(w*scale))
  const shape=(t,...xy)=>b.poly(xy.map(([x,y])=>[X(x),Y(y)]),t)
  function rune(x,y,t=a){
    shape(t,[x,y+3],[x+2,y],[x,y-2],[x-2,y])
    line(x,y,x,y+1,glint)
  }
  function horns(x,y,w,h){
    for(const k of [-1,1]){
      shape(metal,[x+k,y],[x+k*w,y+h],[x+3*k,y-2])
      line(x+2*k,y,x+w*k,y+h,a)
    }
  }
  function face(x,y,skull=false){
    shape(skull?edge:p,[x-3,y+1],[x-1,y+3],[x+2,y+2],[x+3,y],[x+2,y-3],[x,y-4],[x-2,y-2])
    line(x-2,y+1,x,y+2,edge)
    line(x-2,y,x+3,y,ink,1)
    line(x,y,x+2,y+1,a)
    point(x+2,y+1,glint)
    line(x-2,y-1,x-1,y-3,s)
    if(skull) for(const u of [0,2]) line(x+u,y-2,x+u,y-3,d)
  }
  function legs(x,w,h){
    for(const k of [-1,1]){
      const u=x+w*k+step*k, v=Math.max(0,-step*k/2)
      line(x+2*k,h,u,v+1,d,1.5)
      line(u,v,u+2,v,s,1)
      line(u-1,v+1,u-1,h-2,metal)
      line(u,v+1,u+2,v+1,p)
    }
  }
  function wings(y,membrane){
    for(const k of [-1,1]){
      const h=21+(step*k)/2
      shape(d,[0,y-2],[k*7,h-4],[k*12,h],[k*10,y],[k*6,y-4])
      for(let j=0;j<3;j++){
        const u=k*(12-j*2),v=h-j*3
        shape(j%2?s:metal,[k*2,y-2],[u,v],[u-k,y-2-j],[k*5,y+j])
        line(k*2,y-1,u,v,j===0?edge:p)
        if(membrane) line(u,v,u-k,y-2-j,p)
      }
    }
  }
  function jaws(x,y){
    shape(s,[x-4,y+2],[x-2,y+5],[x+1,y+3],[x+5,y+1],[x+4,y-2],[x,y-2])
    line(x-4,y+5,x,y+3,edge)
    line(x,y+3,x+5,y+1,p)
    line(x-1,y+1,x+2,y+2,ink)
    point(x+1,y+1,a)
    line(x+1,y,x+4,y,ink)
    line(x+3,y,x+3,y-1,glint)
  }
  switch(kind){
    case 'knight': case 'mage': case 'skull': case 'archer': case 'imp':
    case 'lich': case 'angel': case 'mer': case 'wraith': {
      const hood=['mage','wraith','lich'].includes(kind)
      const undead=['lich','skull'].includes(kind)
      if(kind==='angel') wings(12,false)
      if(kind==='mer'){
        line(0,10,3,4,s,2)
        line(3,4,-6,2,metal,2)
        shape(p,[-5,2],[-10,7],[-10,1],[-7,3])
        line(-5,2,3,5,a)
      } else if(!hood) legs(0,3,9)
      if(kind!=='mer'&&kind!=='angel'){
        shape(d,[-4,15],[3,13],[6,2],[1,5],[-3,1],[-4,5],[-10,2])
        for(let j=0;j<3;j++) line(-4+j*3,12,-9+j*5,3+j%2,j===0?p:s)
      }
      shape(s,[-6,14],[-2,16],[5,14],[3,7],[-3,7])
      shape(metal,[-5,14],[0,15],[3,11],[1,8])
      line(-5,14,2,11,p)
      line(-3,8,3,8,a)
      line(4,13,7,10,s,1)
      const y=kind==='imp'?15:17
      if(hood) {
        shape(s,[-5,13],[-3,19],[1,22],[5,17],[4,13])
        line(-4,17,1,22,p)
        line(1,22,5,17,edge)
        shape(ink,[-2,14],[1,20],[4,17],[3,14])
        line(1,16,3,17,a)
      }
      if(!hood||undead)face(1,y,undead)
      if(kind==='imp'||kind==='lich'||c.boss)horns(1,y+2,5,3)
      if(kind==='knight'){
        line(-1,20,-5,22,p,1)
        shape(s,[-9,13],[-4,15],[0,12],[-1,7],[-5,4],[-9,7])
        line(-9,12,-4,15,edge)
        line(-9,12,-5,4,p)
        rune(-5,10)
      } else {
        line(-4,14,-6,9,s,1)
        line(-5,14,-7,10,p)
        line(-7,9,-5,7,a)
      }
      if(kind==='archer'){
        for(const k of [-1,1]){
          line(10,10,6,10+k*8,p,1)
          line(6,10+k*8,4,10,a)
        }
        line(1,10,12,10,glint)
      } else if(kind==='imp'||kind==='angel'||kind==='knight'){
        line(7,8,10,18,d,1)
        line(7,9,10,19,edge)
        line(6,11,10,10,a)
      } else {
        line(8,2,8,17,metal,1)
        line(9,2,9,17,p)
        if(undead)shape(p,[8,17],[7,21],[2,22],[-3,20],[5,20])
        if(kind==='mer')for(const k of [-2,2]) line(8+k,16,8+k,20,edge)
        rune(8,17)
      }
      break
    }
    case 'titan': case 'colossus': case 'ancient': case 'brute': {
      const tree=kind==='ancient', construct=kind==='titan'||kind==='colossus'
      if(!c.hovering)legs(0,5,9)
      else shape(metal,[-4,9],[4,9],[0,1])
      for(const k of [-1,1]){
        line(6*k,14,9*k,5+step*k,d,2)
        line(8*k,13,10*k,6+step*k,p)
        line(8*k,5+step*k,11*k,4+step*k,metal,1)
        shape(s,[3*k,11],[6*k,17],[10*k,18],[11*k,12],[7*k,10])
        line(4*k,14,10*k,18,edge)
        if(tree){
          line(6*k,14,9*k,22,a)
          line(8*k,18,11*k,20,p)
          line(4*k,6,10*k,1,s)
        }
      }
      shape(s,[-7,14],[7,14],[4,6],[0,4],[-5,7])
      for(let j=0;j<3;j++)line(-6+j,14-2*j,0,11-j*2,metal)
      if(!construct||c.boss) horns(0,17,5,5)
      face(0,16,tree)
      if(c.dex===59)point(0,16,glint)
      if(construct||tree)rune(0,9)
      else line(-4,8,4,12,a)
      break
    }
    case 'bird': case 'bat': case 'dragon': case 'sphinx': case 'gargoyle': {
      const scaled=['dragon','gargoyle','sphinx'].includes(kind)
      wings(11,kind!=='bird'&&kind!=='sphinx')
      if(scaled){
        line(0,7,-8,4,s,2)
        line(-7,4,-11,9,p,1)
        line(-11,9,-10,11,a)
      }
      legs(0,3,7)
      shape(metal,[-5,11],[2,14],[6,9],[2,4],[-2,5])
      line(-3,10,2,6,p)
      if(scaled){
        line(2,9,5,13,s,2)
        if(kind==='sphinx')face(5,14)
        else jaws(6,13)
      } else {
        face(2,13)
        if(kind==='bird')shape(a,[4,13],[9,12],[7,9],[6,11],[4,11])
        else horns(2,14,4,4)
      }
      break
    }
    case 'horse': case 'stag': case 'beast': case 'claw': {
      for(const k of [-1,1]){
        const u=k*5+k*step
        line(k*4,8,u,1,d,1)
        line(k*4-1,8,u-1,1,p)
        line(u-1,1,u+2,1,s)
      }
      line(-6,10,-11,13+step,p,1)
      shape(s,[-9,9],[-7,13],[3,12],[6,16],[7,7],[2,5],[-5,6])
      for(let j=0;j<4;j++){
        const x=-7+3*j
        shape(metal,[x,11],[x-1,15-j%2],[x+4,9],[x+2,7])
        line(x,13-j%2,x+3,10,p)
      }
      const y=kind==='beast'||kind==='claw'?11:14
      if(kind==='stag')horns(5,17,6,5)
      else if(c.dex===22) line(7,17,11,22,edge,1)
      else line(4,y+3,1,y+6,a)
      jaws(6,y)
      if(kind==='claw') for(let j=0;j<3;j++)line(6+j,8,7+j,4,a)
      break
    }
    case 'spider': {
      for(const k of [-1,1]) for(let j=0;j<4;j++){
        const u=k*(11-j*2),v=13-j
        line(0,6,u,v,metal,1)
        line(u,v,u+k,2+Math.max(k*step,0),s)
        line(u,v,u-k,v-3,a)
      }
      shape(s,[-7,10],[-5,17],[-1,20],[4,14],[3,6])
      line(-7,10,-1,20,p)
      rune(-2,14)
      face(3,8)
      for(const x of [2,5])line(x,6,x+1,3,a)
      break
    }
    case 'serpent': case 'hydra': {
      for(let j=0;j<3;j++){
        line(-7+j*3,3+j*2,6-j,2+j*2,d,2)
        line(-7+j*3,4+j*2,6-j,3+j*2,p)
      }
      const necks=kind==='serpent'?[4]:c.dex===68?[-5,5]:[-7,0,6]
      for(const u of necks){
        const y=Math.abs(u)<5?17:12
        line(0,5,u-2,10,s,2)
        line(u-2,10,u,y,metal,1)
        line(u-1,9,u+1,y,p)
        jaws(u,y)
      }
      break
    }
    default: throw Error('Unknown silhouette '+kind)
  }
  // Colour the inner edge before closing the contour. Aged gold marks the guild.
  if(c.guild)rune(-3,10,gold)
  if(cast&&i===2) line(7,16,12,10,glint)
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const j=4*(x+y*size)
    if(!b.data[j+3])continue
    if(!b.data[j-4*size+3]||!b.data[j+7]&&x>size/2){
      if(x>size/2||y<size/2)b.dot(x,y,(x+y+c.dex)%4?p:edge)
    }
  }
  b.outline(ink)
  if(hurt&&i===0)for(let j=0;j<b.data.length;j+=4){
    if(!b.data[j+3]||b.data[j]===8)continue
    for(let k=0;k<3;k++)b.data[j+k]=(b.data[j+k]+255)>>1
  }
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
  const scale=48/size
  portrait.blit(frame(c,size,'Idle',0),-4,c.hovering?0:-3,scale)
  save(path+'portrait.png',portrait)
}
finish()
