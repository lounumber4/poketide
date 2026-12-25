import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'


const dir=resolve(process.argv[2]||'artifacts/batch3/screenshots')
mkdirSync(dir,{recursive:true})
const names=['14-batch3-portraits-sheet','15-ulbriss-toxin-oozes','16-kezrath-soul-cleave',
  '17-rillovar-whirlpool-tide','18-yseldra-judgment-quadrants','19-batch3-boss-item-hud']
const save=(i,data)=>writeFileSync(resolve(dir,names[i]+'.png'),Buffer.from(data,'base64'))

// Staged positions and a fixed simulation clock. Casts, spell charges, troops,
// item drops and active HUD are all created by the live encounter systems.
async function combat(i) {
  const {Game:g,EnemyMgr:units,Spawner:S,Sprites:s,BossCombat:C}=G
  const dex=[224,225,226,227,226][i],c=G.getCreature(dex)
  let seed=722
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  G.DB.save.onboardingSeen=true
  g.start(1001,G.Regions.BY[c.planes[0]])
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
    b.y=20
    p.x=-194;p.y=-160
    C.cast(b,p);frames(175)
    p.x=-139;p.y=146
    b.index=0;C.cast(b,p);frames(175)
    p.x=212;p.y=0
    C.cast(b,p);frames(65)
    p.x=198;p.y=160
    frames(91)
    p.x=-79;p.y=-8
    rage();frames(47)
    if(b.pools.length!==2 || !b.brews[0].b || b.brews[0].touch) throw Error('Missed split')
    st.panX=65;st.panY=-14
  } else if(i===1) {
    b.x=-178;b.y=0
    for(const y of [-185,146]) foe(38,-39,y).die(null,true)
    C.cast(b,p);frames(165)
    p.x=77;p.y=12
    C.cast(b,p)
    foe(38,149,-162).die(null,true)
    foe(38,60,162).die(null,true)
    frames(44)
    if(b.beads.length!==2 || !b.charges) throw Error('Missed chains')
  } else if(i===2) {
    b.x=-305;b.y=42
    p.x=36;p.y=-92
    C.cast(b,p)
    frames(145)
    p.x=132;p.y=-46;st.panX=-172;st.panY=28
    if(!b.marks.some(m=>m.rite==='gate')) throw Error('Missed wave')
  } else if(i===3) {
    b.x=-264;b.y=36
    p.steering=0
    frames(78)
    p.x=135
    b.index=1
    C.cast(b,p);frames(67)
    p.x=20;p.y=103
    st.panX=-50;st.panY=-108
    if(b.marks[0].q!==0) throw Error('Unmarked writ')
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
  label('Sovereigns of Mire, Sea & Sky',740,116,'700 54px Pixel',pale)
  for(const [i,col] of ['#beed77','#e1acff','#85eaff','#ffda89'].entries()) {
    const dex=224+i,unit=G.getCreature(dex),key='boss-'+dex,x=212+352*i
    rect(x-166,159,332,676,'#42384d')
    rect(x-165,160,330,674,'#191725')
    const grad=c.createRadialGradient(x,385,0,x,385,210)
    grad.addColorStop(0,col+'38');grad.addColorStop(1,col+'00')
    rect(x-165,160,330,470,grad)
    rect(x-50,157,100,4,col)
    label('NO. '+dex+'    /    '+(G.Regions.BY[unit.planes[0]].name.toUpperCase()),x,199,'800 15px Text',col)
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
await browser(async({send,evaluate:ev,wait})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1320,deviceScaleFactor:1,mobile:false})
  for(let i=0;i<5;i++) {
    console.log(await ev('('+combat+')('+i+')'))
    await wait(120)
    save(i+1,(await send('Page.captureScreenshot',{format:'png'})).data)
  }
  save(0,await ev('('+sheet+')()'))
})
