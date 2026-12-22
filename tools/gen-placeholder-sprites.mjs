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
  const p=mix(palette.primary,palette.secondary,(c.dex%5)*.03)
  const metal=mix(p,s,.48), edge=palette.accent
  const trimGold=trim?.primary||gold
  const rank=c.ascension.indexOf(c.dex)
  const elf=c.creatureTypes.includes('Elf'),bones=c.creatureTypes.includes('Skeleton')
  const step=action==='Walk'?[0,2,0,-2][i]:0
  const cast=action==='Attack', hurt=action==='Hurt'
  const dx=cast?[-1,-1,2,1,0][i]:hurt?-1:0
  const lift=action==='Idle'?[0,1,2,1][i]:cast?[0,-1,2,1,0][i]:Math.abs(step)/2
  // Model in local art pixels, measured up from the feet. Rasterize at cell scale.
  const b=canvas(size,size),scale=(size-2)/32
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
      const h=20+rank+(step*k)/2
      shape(d,[0,y-2],[k*7,h-4],[k*12,h],[k*10,y],[k*6,y-4])
      for(let j=0;j<3;j++){
        const u=k*(12-j*2),v=h-j*3
        shape(j%2?s:metal,[k*2,y-2],[u,v],[u-k,y-2-j],[k*5,y+j])
        line(k*2,y-1,u,v,j===0?edge:p)
        if(membrane) line(u,v,u-k,y-2-j,p)
        else {
          line(k*4,y-1,u,v-2,trimGold)
          line(k*5,y-2,u-k,v-3,p)
        }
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
    case 'soldier': case 'lancer': case 'cleric': case 'sentinel': case 'marshal':
    case 'goblin': case 'orc': case 'dwarf': case 'elf': case 'wizard': case 'siren':
    case 'vampire': case 'zombie': case 'druid': case 'dryad': case 'centaur':
    case 'lich': case 'angel': case 'mer': case 'wraith': {
      const hood=['mage','wraith','lich'].includes(kind)
      const undead=['lich','skull'].includes(kind)
      const winged=['angel','vampire','siren'].includes(kind)
      if(winged) wings(12,kind==='vampire')
      const shield=['soldier','knight','sentinel','lancer','marshal'].includes(kind)
      const wild=['dryad','druid','centaur'].includes(kind)
      const short=['goblin','dwarf'].includes(kind)
      if(kind==='mer'){
        line(0,10,3,4,s,2)
        line(3,4,-6,2,metal,2)
        shape(p,[-5,2],[-10,7],[-10,1],[-7,3])
        line(-5,2,3,5,a)
      } else if(kind==='centaur'){
        legs(-6,3,7)
        legs(2,3,8)
        line(-8,8,-12,4,trimGold,1)
        line(-7,8,3,8,s,2)
        line(-7,10,2,10,p)
      } else if(!hood) legs(0,short?5:3,short?7:9)
      if(hood||['wizard','cleric','druid','marshal','dryad'].includes(kind)){
        shape(d,[-4,15],[3,13],[6,2],[1,5],[-3,1],[-4,5],[-10,2])
        for(let j=0;j<3;j++) line(-4+j*3,12,-9+j*5,3+j%2,j===0?p:s)
      }
      shape(s,[-6,14],[-2,16],[5,14],[3,7],[-3,7])
      shape(metal,[-5,14],[0,15],[3,11],[1,8])
      line(-5,14,2,11,p)
      line(-3,8,3,8,a)
      line(4,13,7,10,s,1)
      const y=kind==='imp'||short?15:17
      if(hood) {
        shape(s,[-5,13],[-3,19],[1,22],[5,17],[4,13])
        line(-4,17,1,22,p)
        line(1,22,5,17,edge)
        shape(ink,[-2,14],[1,20],[4,17],[3,14])
        line(1,16,3,17,a)
      }
      if(!hood||undead)face(1,y,undead||bones)
      if(kind==='imp'||kind==='lich')horns(1,y+2,5,3)
      if(kind==='wizard'){
        shape(s,[-6,18],[-3,23],[0,22],[5,18])
        line(-6,18,6,18,trimGold)
        line(-3,22,2,19,p)
      }
      if(kind==='angel'){
        line(-3,13,1,8,glint,1)
        line(-1,8,4,13,trimGold)
        if(rank===2)for(const k of [-1,1])line(3*k,10,11*k,6,edge,1)
      }
      if(kind==='cleric'||kind==='angel'||kind==='siren'){
        for(const u of [-2,1,4])line(u,19,u-1,21,trimGold)
        line(-2,19,4,19,edge)
        point(1,19,glint)
      }
      if(elf||wild||kind==='goblin'||kind==='orc'){
        const ear=kind==='goblin'?-9:-6
        shape(wild?'#5fb343':p,[-1,y],[ear,y+3],[-4,y-1],[0,y-2])
        line(ear,y+3,-1,y,trimGold)
        if(wild) for(const k of [-1,1]){
          line(1+k*2,18,k*6,21,'#9f692e',1)
          line(k*5,20,k*7,22,'#8ae151')
          line(k*3,19,k*3,22,edge)
        }
        if(['orc','goblin'].includes(kind)){
          line(2,y-2,5,y-1,d)
          line(4,y-3,5,y-1,glint)
        }
      }
      if(kind==='dwarf'){
        shape('#c97434',[-2,14],[4,14],[3,7],[1,5],[-2,9])
        line(-1,13,1,7,trimGold)
        line(1,13,3,9,edge)
        line(-3,16,5,16,gold)
      }
      if(bones)for(let j=0;j<3;j++)line(-3,13-2*j,1,11-2*j,edge)
      if(shield){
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
      if(kind==='elf'){
        line(5,11,10,15,glint,1)
        line(5,13,8,10,gold)
      } else if(kind==='archer'){
        for(const k of [-1,1]){
          line(10,10,6,10+k*8,p,1)
          line(6,10+k*8,4,10,a)
        }
        line(1,10,12,10,glint)
      } else if(kind==='lancer'||kind==='marshal'){
        line(6,1,9,21,d,1)
        line(6,1,9,22,glint)
        if(kind==='marshal')shape(gold,[8,20],[-1,21],[3,19],[-2,16],[8,17])
        else shape(edge,[8,17],[10,23],[10,17])
      } else if(kind==='dwarf'||kind==='orc'){
        line(5,4,9,16,trimGold,1)
        shape(metal,[4,18],[11,16],[12,11],[3,14])
        line(4,18,11,16,glint)
      } else if(kind==='zombie'){
        line(4,12,11,13,metal,1)
        line(9,14,12,12,edge)
      } else if(kind==='goblin'&&rank>0){
        b.oval(X(8),Y(11),4,4,d)
        line(8,15,7,18,gold)
        rune(8,11,edge)
        if(rank===2)horns(1,18,5,3)
      } else if(['imp','angel','soldier','knight','goblin'].includes(kind)){
        line(7,8,10,18,d,1)
        line(7,9,10,19,edge)
        line(6,11,10,10,a)
      } else {
        line(8,2,8,17,metal,1)
        line(9,2,9,17,p)
        if(undead)shape(p,[8,17],[7,21],[2,22],[-3,20],[5,20])
        if(kind==='mer'){
          for(const k of [-2,2]) line(8+k,16,8+k,20,trimGold)
          for(let j=0;j<=rank;j++)line(-2,17+j,-6+j,20+j,a)
        }
        rune(8,17)
      }
      break
    }
    case 'giant': case 'demon': case 'statue':
    case 'titan': case 'colossus': case 'ancient': case 'brute': {
      const tree=kind==='ancient', construct=['titan','statue','colossus'].includes(kind)
      if(kind==='demon')wings(13,true)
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
      if(['brute','demon'].includes(kind))horns(0,17,6,5)
      if(tree)for(let j=-2;j<=2;j++){
        const x=4*j,y=20-Math.abs(j)
        line(x,y-3,x+1,y+1,s,3)
        line(x-2,y+2,x+1,y+3,p,1)
        line(x,y+1,x+3,y+3,'#96d445')
      }
      face(0,16)
      if(kind==='giant'){
        line(9,4,6,17,'#8d623c',1)
        line(5,19,8,14,metal,3)
        line(4,20,8,17,edge)
      }
      if(construct){
        line(-4,19,4,19,a)
        line(-4,12,3,8,p)
        if(kind==='statue')line(-10,5,-10,21,gold,1)
        if(kind==='titan')for(const k of [-1,1])rune(k*7,19,glint)
      }
      if(construct||tree)rune(0,9)
      else line(-4,8,4,12,a)
      break
    }
    case 'griffin': case 'bird': case 'drake': case 'dragon': case 'sphinx': {
      const scaled=kind!=='bird'
      wings(11,kind==='drake'||kind==='dragon')
      if(kind==='bird')for(let j=0;j<3;j++){
        line(0,9,-11+j*3,1+j*2,s,1)
        line(0,10,-11+j*3,2+j*2,a)
      }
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
        if(kind==='sphinx'){
          shape(gold,[1,9],[1,17],[6,19],[9,16],[8,9])
          for(const x of [2,4,6,8])line(x,10,x-1,16,s)
          face(6,14)
          line(3,16,9,16,gold)
          for(let j=0;j<=rank;j++)line(4+j*2,17,3+j*2,19+j,gold)
        } else if(kind==='griffin'){
          face(5,13)
          shape(gold,[7,14],[12,12],[10,9],[10,11],[7,11])
          line(7,14,11,12,glint)
          for(let j=0;j<=rank;j++)line(4,15,1+j,17+j,edge)
        } else jaws(6,13)
      } else {
        face(2,13)
        shape(a,[4,13],[9,12],[7,9],[6,11],[4,11])
        for(let j=0;j<=rank;j++)line(2,15,-3+j,18+j,edge)
      }
      break
    }
    case 'wolf': case 'boar': case 'lion': case 'pegasus':
    case 'horse': case 'beast': case 'claw': {
      if(kind==='pegasus') wings(10,false)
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
      const y=['pegasus','horse'].includes(kind)?14:11
      if(c.creatureTypes.includes('Unicorn'))line(7,17,11,22,trimGold,1)
      if(kind==='lion')b.oval(X(4),Y(12),6,7,gold)
      if(kind==='wolf')for(let j=0;j<=rank+1;j++){
        line(3-j*2,12,1-j*2,17-j,p,1)
        line(3-j*2,13,1-j*2,17-j,a)
      }
      jaws(6,y)
      if(kind==='boar'){
        line(6,8,10,8,glint,1)
        line(10,8,12,12,glint)
      }
      if(kind==='beast')for(let j=0;j<3;j++)line(-7+4*j,12,-9+4*j,17,edge,1)
      if(kind==='claw') for(let j=0;j<3;j++)line(6+j,8,7+j,4,a)
      break
    }
    case 'orrery': {
      const r=c.boss?11:9
      for(let j=0;j<36;j++){
        const t=j*Math.PI/18
        point(r*Math.cos(t),11+r*Math.sin(t),p)
        point(8*Math.cos(t),11+4*Math.sin(t)+3*Math.cos(t),gold)
      }
      for(const k of [-1,1]){
        shape(metal,[0,12+8*k],[6*k,11],[0,11],[-5*k,10])
        rune(9*k,11+2*k)
      }
      rune(0,11,glint)
      break
    }
    case 'kraken': {
      for(const k of [-1,1])for(let j=0;j<3;j++){
        const x=k*(11-j*3), y=j===0?14+k*step:5+j
        line(0,10,x-k,2+j,s,1)
        line(x-k,2+j,x,y,metal,1)
        line(x,2+j,x+k,y,p)
        line(x,y,x-k*2,y+2,a)
      }
      shape(metal,[-7,10],[-6,17],[-2,21],[4,19],[7,11],[4,7],[-3,6])
      line(-5,16,-2,20,p,1)
      line(-2,20,4,18,gold)
      line(-4,12,5,11,d,1)
      for(const x of [-1,4])line(x,11,x+1,12,edge)
      break
    }
    case 'djinn': case 'wind': case 'wave': case 'flame': {
      for(let j=0;j<4;j++){
        const x=Math.round(Math.sin(j*1.7+i)*3),y=j*2+2
        line(x-3-j,y,x+3+j,y+1,s,1)
        line(x-4-j,y,x+3+j,y+2,p)
      }
      for(const k of [-1,1]){
        line(k*3,13,k*8,10,s,2)
        line(k*8,10,k*10,15,metal,2)
        line(k*4,14,k*8,12,p)
        rune(k*10,16)
      }
      shape(metal,[-7,14],[-1,17],[7,14],[2,7],[-3,7])
      if(kind==='djinn'){
        face(1,16)
        line(-2,19,4,19,gold,1)
        line(-4,14,4,10,trimGold)
      } else {
        for(let j=-1;j<=1;j++){
          const x=3*j
          shape(p,[x-3,12],[x-2,18],[x+3,22-Math.abs(j)*3],[x+1,16],[x+2,13])
          line(x-2,18,x+3,22-Math.abs(j)*3,edge)
        }
        line(-2,15,4,16,d,1)
        line(1,15,4,16,glint)
        if(kind==='wave')line(1,20,8,19,edge,1)
      }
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
    case 'serpent': case 'leviathan': case 'hydra': {
      for(let j=0;j<3;j++){
        line(-7+j*3,3+j*2,6-j,2+j*2,d,2)
        line(-7+j*3,4+j*2,6-j,3+j*2,p)
      }
      const necks=kind==='hydra'?[-8,7,0]:[4]
      if(kind==='leviathan')for(let j=0;j<4;j++){
        line(-6,4,-11+j,11+j*2,p,1)
        line(-11+j,11+j*2,-6,10,a)
      }
      for(const u of necks){
        const y=Math.abs(u)<5?18:12+Math.sign(u*step)
        const bend=kind==='hydra'?u:-2
        line(0,5,bend,8,s,2)
        line(bend,8,u,y,metal,1)
        line(bend+1,8,u+1,y,p)
        if(kind==='hydra'){
          shape(d,[u-3,y+4],[u+4,y+1],[u+4,y-2],[u-1,y-2])
          line(u-2,y+3,u+3,y+1,p)
          line(u,y-1,u+2,y-1,edge)
          point(u+1,y+1,glint)
          if(rank===2)line(u-1,y+3,u-3,y+5,gold)
        } else jaws(u,y-1)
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
  for(let y=0;y<40;y++) portrait.rect(0,y,40,1,mix(dark,secondary,Math.floor(y/5)/10))
  const scale=40/size
  portrait.blit(frame(c,size,'Idle',0),0,c.hovering?1:-1,scale)
  save(path+'portrait.png',portrait)
}
finish()
