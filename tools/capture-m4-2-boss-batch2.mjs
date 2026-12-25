import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'


const dir=resolve(process.argv[2]||'artifacts/batch2/screenshots')
mkdirSync(dir,{recursive:true})
const names=['07-batch2-portraits-sheet','08-velisca-mirror-duel','09-bronnekar-runic-shields',
  '10-neruvain-spell-chains','11-dorrunel-terrain-sentinels','12-maerelle-consecrated-banners','13-batch2-boss-item-hud']
const save=(i,data)=>writeFileSync(resolve(dir,names[i]+'.png'),Buffer.from(data,'base64'))

// Staged positions and a fixed simulation clock. Casts, spell charges, troops,
// item drops and active HUD are all created by the live encounter systems.
async function combat(i) {
  const {Game:g,EnemyMgr:units,Spawner:S,Sprites:s,BossCombat:C}=G
  const dex=[219,220,221,222,223,219][i],c=G.getCreature(dex)
  let seed=722
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  G.DB.save.onboardingSeen=true
  g.start(1001,G.Regions.BY[dex===221?'peaks':c.planes[0]])
  const {player:p,st}=g
  Object.assign(st,{spawn:999,nextFormation:999,time:286,boss:3,panX:[-65,-116,-45,-163,-60,0][i],panY:[-83,-55,-50,-19,-30,-28][i]})
  G.World.reset(st.plane,722)
  G.Chests.reset(st.plane)
  G.World.openArena({x:0,y:0,r:150})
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
      st.time+=1/60
    }
  }
  const rage=()=>{b.hp=b.maxHp*.43;b.hurt(1)}
  b.hp*=.77
  if(i===0) {
    b.y=0
    rage();frames(36)
    p.x=-94;p.y=55;st.panX=38;st.panY=-162
  } else if(i===1) {
    b.x=-165;st.panX=-167
    b.index=1
    C.cast(b,p);frames(46)
    p.x=119
  } else if(i===2) {
    for(let j=0;j<3;j++) foe(54,32,11).hurt(3000)
    p.x+=15;p.y+=6
    frames(1)
    rage();frames(59)
    p.x+=54;p.y-=87;st.panX=-82;st.panY=45
  } else if(i===3) {
    C.cast(b,p);frames(192)
    C.cast(b,p);frames(39)
    p.x=174;p.y=42
    frames(136)
    p.x=126;p.y=134
    rage();frames(40)
    p.x=-12;p.y=148;st.panX=-51;st.panY=-205
    if(!st.cairns.walls.length || !st.cairns.roller || !G.BossDuels.owned(b).length) throw Error('terrain setup')
  } else if(i===4) {
    b.x=-225
    C.cast(b,p);frames(186)
    for(const flag of G.BossDuels.owned(b)) {
      for(const [x,y] of [[flag.sun?-83:-25,flag.sun?22:82],[107,39],[-55,-84]]) foe(flag.sun?12:13,flag.x+x,flag.y+y)
    }
    G.BossDuels.gifts()
    p.x=170;p.y=8;st.panX=-162
    rage();frames(63)
  } else {
    b.die(null,true)
    for(let n=0;n<165 && g.active;n++) g.frameStep(1/60,[0,0])
    document.querySelector('.relics section > button').click()
    g.frameStep(1/60,[0,0])
    st.toastUntil=0
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}))
    if(!p.burst) throw Error('Item activation')
    const o=foe(27,-116,81)
    foe(28,-238,6);foe(27,154,118);foe(28,141,-108)
    G.BossItems.onHit(p,o,48)
    G.BossItems.advance(p,1)
    G.BossItems.tick(p,.22)
    G.BossItems.advance(p,.22)
    st.panX=0
  }
  b.trail=b.hp/b.maxHp
  units.list=units.list.filter(u=>!u.dead)
  G.FX.clear()
  g.draw()
  g.active=false
  await Promise.all([document.fonts.ready,...[p,...units.list].map(u=>s.sheet(u.anim.dex,u.anim.cur).img.decode()),
    ...[...document.images].map(img=>img.decode())])
  g.active=true;g.draw();g.active=false
  if(i===5 && !document.querySelector('#boss-item.active')) throw Error('Missing HUD')
  return [c.name,b.pattern,units.list.length,p.burst?.item.name]
}

async function sheet() {
  const canvas=document.createElement('canvas')
  canvas.width=1832;canvas.height=910
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  function label(s,x,y,font,col) {
    c.textAlign='center';c.fillStyle=col;c.font=font;c.fillText(s,x,y)
  }
  const pale='#fff5d9',gold='#f7c675'
  await document.fonts.ready
  rect(0,0,1832,910,'#0c0c18')
  label('M A N A T I D E    /    4 . 2',916,53,'800 19px Text',gold)
  label('Champions of the Shifting Road',916,116,'700 54px Pixel',pale)
  for(const [i,col] of ['#81daff','#ffca6b','#fb9072','#bdea76','#ffdd8d'].entries()) {
    const dex=219+i,unit=G.getCreature(dex),key='boss-'+dex,x=212+352*i
    rect(x-166,159,332,676,'#42384d')
    rect(x-165,160,330,674,'#191725')
    const grad=c.createRadialGradient(x,385,0,x,385,210)
    grad.addColorStop(0,col+'38');grad.addColorStop(1,col+'00')
    rect(x-165,160,330,470,grad)
    rect(x-50,157,100,4,col)
    label('NO. '+dex+'    /    '+(dex===221?'WANDERING':G.Regions.BY[unit.planes[0]].name.toUpperCase()),x,199,'800 15px Text',col)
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
  label('BOSS PORTRAIT   3×       /       BESTIARY   3×       /       ATTACK FRAME   2×',916,877,'800 16px Text',gold)
  return canvas.toDataURL().split(',')[1]
}
await browser(async({send,evaluate:ev,wait})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1200,deviceScaleFactor:1,mobile:false})
  for(let i=0;i<6;i++) {
    console.log(await ev('('+combat+')('+i+')'))
    await wait(120)
    save(i+1,(await send('Page.captureScreenshot',{format:'png'})).data)
  }
  save(0,await ev('('+sheet+')()'))
})
