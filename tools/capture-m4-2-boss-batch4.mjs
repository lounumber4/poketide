import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'


const dir=resolve(process.argv[2]||'artifacts/batch4/screenshots')
mkdirSync(dir,{recursive:true})
const names=['20-batch4-portraits-sheet','21-pellithorn-petal-swap','22-vorskai-flanking-pack',
  '23-braskenne-scrap-turrets','24-othruun-gravity-asteroids','25-batch4-boss-item-hud','26-all-17-bosses-collage']
const save=(i,data)=>writeFileSync(resolve(dir,names[i]+'.png'),Buffer.from(data,'base64'))

// Staged positions and a fixed simulation clock. Casts, spell charges, troops,
// item drops and active HUD are all created by the live encounter systems.
async function combat(i) {
  const {Game:g,EnemyMgr:units,Spawner:S,Sprites:s,BossCombat:C}=G
  const dex=[228,229,230,231,231][i],c=G.getCreature(dex)
  let seed=722
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  G.DB.save.onboardingSeen=true
  g.start(1001,G.Regions.BY[i===0?"wilds":i>=3?"tides":c.planes[0]])
  const {player:p,st}=g
  Object.assign(st,{spawn:999,nextFormation:999,time:286,boss:3,panX:[-90,-114,-72,-126,0][i],panY:[-51,-27,-45,-45,-28][i]})
  G.World.reset(st.plane,722)
  G.Chests.reset(st.plane)
  G.World.openArena({x:0,y:0,r:280})
  while(p.level<9) p.levelUp()
  p.signature.t=90
  p.invuln=99
  p.need=1e6
  p.anim.dir=6
  const b=S.boss(c,-258,48,2)
  b.anim.dir=2;b.age=7
  units.list.push(b)
  const foe=(d,x,y)=>{
    const u=new G.Enemy(G.getCreature(d),x,y,{hp:270,spd:110,dmg:10,xp:0})
    u.anim.dir=x<0?2:6
    units.list.push(u)
    return u
  }
  const frames=n=>{
    for(let j=0;j<n;j++) {
      C.update(b,p,1/60)
      b.anim.update(1/60)
      for(const o of units.list) if(o.recruit) o.update(1/60,p)
      S.separate(units.list)
      st.time+=1/60
    }
  }
  const rage=()=>{b.hp=b.maxHp*.43;b.hurt(1)}
  b.hp*=.77
  if(i===0) {
    b.x=-224;b.y=58
    rage()
    for(let i=0;i<3;i++) {
      G.Projectiles.spawn({x:b.x,y:b.y,m:p.signature,hits:new Set()})
      G.Combat.tick(0,p)
    }
    frames(115)
    if(!b.marks[0]?.fired || b.pile?.petals.length!==3) throw Error('Missed exchange')
    st.panX=-65;st.panY=41
  } else if(i===1) {
    b.x=-395;b.y=110
    p.steering=-Math.PI/2;p.motion={x:0,y:-174}
    frames(100)
    rage();frames(124)
    if(b.marks.length!==3 || !st.scent.marked) throw Error('Missed flank')
    st.panX=-102;st.panY=-19
  } else if(i===2) {
    b.x=-155;b.y=50
    p.x=123;p.y=30
    for(let j=0;j<5;j++) {b.hurt(1);frames(40)}
    C.cast(b,p);frames(220)
    if(!b.retinue.some(o=>o.loaded)) throw Error('Missed loading')
    rage();frames(218)
    b.nextFigure=3
    C.cast(b,p);frames(177)
    for(let j=0;j<8;j++) {b.hurt(1);frames(40)}
    b.x-=84;b.y-=113
    C.cast(b,p);frames(46)
    if(!b.retinue.some(o=>o.walking) || !b.scrap.length) throw Error('Missed foundry')
    st.panX=-145;st.panY=-85
  } else if(i===3) {
    b.x=-110;b.y=40
    p.x=-6;p.y=-251
    rage();frames(230)
    p.x-=60
    st.panX=-15-p.x;st.panY=-73-p.y
    if(!b.marks.every(m=>m.fired) || st.aperture.spin!==-1) throw Error('Missed reversal')
  } else {
    b.die(null,true)
    for(let n=0;n<165 && g.active;n++) g.frameStep(1/60,[0,0])
    document.querySelector('.relics section > button').click()
    g.frameStep(1/60,[0,0])
    st.toastUntil=0;st.alerts.length=0
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}))
    if(!p.burst) throw Error('Item activation')
    foe(27,-86,105);foe(28,-235,14);foe(27,154,118);foe(28,141,-108)
    p.steering=-.55
    for(let j=0;j<86;j++) {G.BossItems.tick(p,1/60);G.BossItems.advance(p,1/60)}
  }
  b.trail=b.hp/b.maxHp
  units.list=units.list.filter(u=>!u.dead)
  G.FX.clear()
  g.draw()
  g.active=false
  await Promise.all([document.fonts.ready,...[p,...units.list].map(u=>s.sheet(u.anim.dex,u.anim.cur).img.decode()),
    ...[...document.images].map(img=>img.decode())])
  g.active=true;g.draw();g.active=false
  if(i===4 && !document.querySelector('#boss-item.active')) throw Error('Missing HUD')
  return [c.name,b.pattern,units.list.length,p.burst?.item.name]
}

async function sheet() {
  const canvas=document.createElement('canvas')
  canvas.width=1480;canvas.height=910
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  function label(s,x,y,font,col) {
    c.textAlign='center';c.fillStyle=col;c.font=font;c.fillText(s,x,y)
  }
  const pale='#fff5d9',gold='#f7c675'
  await document.fonts.ready
  rect(0,0,1480,910,'#0c0c18')
  label('M A N A T I D E    /    4 . 2',740,53,'800 19px Text',gold)
  label('The Last Four Sovereigns',740,116,'700 54px Pixel',pale)
  for(const [i,col] of ['#9defae','#ffa262','#ff8864','#c2baff'].entries()) {
    const dex=228+i,unit=G.getCreature(dex),key='boss-'+dex,x=212+352*i
    rect(x-166,159,332,676,'#42384d')
    rect(x-165,160,330,674,'#191725')
    const grad=c.createRadialGradient(x,385,0,x,385,210)
    grad.addColorStop(0,col+'38');grad.addColorStop(1,col+'00')
    rect(x-165,160,330,470,grad)
    rect(x-50,157,100,4,col)
    label('NO. '+dex+'    /    '+(unit.planes.length===5?'WANDERING':G.Regions.BY[unit.planes[0]].name.toUpperCase()),x,199,'800 15px Text',col)
    const portrait=G.Sprites.portrait(key).img,attack=G.Sprites.sheet(key,'Attack').img,base=G.Sprites.portrait(dex).img
    await Promise.all([portrait.decode(),attack.decode(),base.decode()])
    c.drawImage(portrait,x-144,225,288,288)
    label(unit.name,x,555,'700 42px Pixel',pale)
    label(unit.title,x,586,'800 19px Text',col)
    rect(x-132,610,264,1,'#544254')
    c.drawImage(base,x-139,651,120,120)
    c.drawImage(attack,3*96,0,96,96,x-26,613,192,192)
    label('BUST',x-78,809,'800 14px Text',gold)
    label('ATTACK',x+68,809,'800 14px Text',gold)
  }
  label('BOSS PORTRAIT   3×       /       BESTIARY   3×       /       ATTACK FRAME   2×',740,877,'800 16px Text',gold)
  return canvas.toDataURL().split(',')[1]
}
async function collage() {
  const cv=document.createElement('canvas')
  cv.width=1824;cv.height=1350
  const c=cv.getContext('2d')
  c.imageSmoothingEnabled=false
  await document.fonts.ready
  function rect(x,y,w,h,col) {c.fillStyle=col;c.fillRect(x,y,w,h)}
  function label(text,x,y,font,col) {
    c.fillStyle=col;c.font=font;c.textAlign='center';c.fillText(text,x,y)
  }
  const gold='#f5c476',cream='#fff3dc'
  rect(0,0,cv.width,cv.height,'#0c0c18')
  label('M A N A T I D E    /    4 . 2',912,49,'800 20px Text',gold)
  label('Seventeen Sovereigns',912,112,'700 56px Pixel',cream)
  for(const x of [84,1278]) rect(x,93,462,2,'#755137')
  const names={W:'White',U:'Blue',B:'Black',R:'Red',G:'Green',C:'Colorless'}
  const inks={W:'#ffda89',U:'#85eaff',B:'#e1acff',G:'#a1ed82',R:'#ff9965',C:'#cdc4ff'}
  let dex=215
  for(const [row,n] of [6,6,5].entries()) for(let i=0;i<n;i++,dex++) {
    const unit=G.getCreature(dex),col=inks[unit.colors[0]]
    const x=912+(i-(n-1)/2)*294,y=156+row*383
    rect(x-138,y,276,364,'#4a4056')
    rect(x-137,y+1,274,362,'#191725')
    const halo=c.createRadialGradient(x,y+155,4,x,y+155,159)
    halo.addColorStop(0,col+'47');halo.addColorStop(1,col+'00')
    rect(x-136,y+1,272,300,halo)
    rect(x-36,y-1,72,4,col)
    label('NO. '+dex,x,y+34,'800 16px Text',col)
    const image=G.Sprites.portrait('boss-'+dex).img
    await image.decode()
    c.drawImage(image,x-96,y+58,192,192)
    label(unit.name,x,y+298,'700 36px Pixel',cream)
    const place=unit.planes.length===5?'Wandering':G.Regions.BY[unit.planes[0]].name
    label(place+'  ·  '+unit.colors.map(k=>names[k]).join(' / '),x,y+333,'800 16px Text',col)
  }
  return cv.toDataURL().split(',')[1]
}
await browser(async({send,evaluate:ev,wait})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1320,deviceScaleFactor:1,mobile:false})
  for(let i=0;i<5;i++) {
    console.log(await ev('('+combat+')('+i+')'))
    await wait(120)
    save(i+1,(await send('Page.captureScreenshot',{format:'png'})).data)
  }
  save(0,await ev('('+sheet+')()'))
  save(6,await ev('('+collage+')()'))
})
