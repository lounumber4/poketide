import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'

const dir=resolve(process.argv[2]||'artifacts/batch1/screenshots')
mkdirSync(dir,{recursive:true})
const names=['01-necromancer-zombie-revival','02-batch1-boss-2','03-batch1-boss-3',
  '04-batch1-boss-4','05-batch1-boss-item-hud','06-batch1-portraits-sheet']
const save=(i,data)=>writeFileSync(resolve(dir,names[i]+'.png'),Buffer.from(data,'base64'))

// Seed only the combat setup. Death, raising, phases, drops, marks and HUD
// use production code. Freeze the simulation while sheets and fonts decode.
async function combat(i) {
  const {Game:g,EnemyMgr:units,Spawner:S,Sprites:s,BossCombat:C}=G
  const dex=[215,216,217,218,215][i],c=G.getCreature(dex)
  let seed=722
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  G.DB.save.onboardingSeen=true
  g.start(1001,G.Regions.BY[c.planes[0]])
  const {player:p,st}=g
  Object.assign(st,{spawn:999,nextFormation:999,time:286,panX:[-284,-96,-112,-258,0][i],panY:[24,31,20,20,0][i],boss:3})
  G.World.reset(st.plane,722)
  G.Chests.reset(st.plane)
  G.World.openArena(p)
  while(p.level<9) p.levelUp()
  p.signature.t=90
  p.invuln=99
  if(i===0 || i===3) p.x=92
  p.need=1e6
  p.anim.dir=6
  const b=S.boss(c,-210,46,2)
  b.anim.dir=2;b.age=7
  units.list.push(b)
  const foe=(d,x,y)=>{
    const u=new G.Enemy(G.getCreature(d),x,y,{hp:270,spd:110,dmg:10,xp:0})
    u.anim.dir=x<0?2:6
    units.list.push(u)
    return u
  }
  const kill=(d,x,y)=>foe(d,x,y).hurt(9999)
  if(i===0) {
    for(const [j,[x,y]] of [[-66,166],[-436,-97],[-84,-146],[-348,173],[-256,205],[-73,-86],
      [-414,86],[-62,110],[-386,-58],[-90,207]].entries()) kill([44,40,41][j%3],x,y)
  }
  if(i===4) {
    b.die(null,true)
    for(let n=0;n<165 && g.active;n++) g.frameStep(1/60,[0,0])
    document.querySelector('.relics section > button').click()
    g.frameStep(1/60,[0,0])
    st.toastUntil=0
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}))
    if(!p.burst) throw Error('Item activation')
    for(const [x,y] of [[-185,55],[101,92],[-90,-56],[175,-12],[-112,150]]) foe(44,x,y)
    G.BossItems.advance(p,1.16)
    kill(38,-147,72)
    G.BossItems.tick(p,.01)
    G.BossItems.tick(p,.24)
    st.panX=0
  } else {
    if(i===1) {
      b.hp*=.73
      C.cast(b,p)
    } else {
      b.hp*=.46
      b.hurt(1)
    }
    for(let j=0;j<[157,106,103,106][i];j++) {
      C.update(b,p,1/60)
      b.anim.update(1/60)
      for(const u of units.list) if(u.recruit) u.update(1/60,p)
      st.time+=1/60
    }
    if(i===1) {b.x+=31;b.y+=30}
    if(i===3) {
      // Show all three living donors before the next volley.
      for(const ally of b.retinue) if(!G.BossRites.shared(ally)) throw Error('Unlinked donor')
    }
    b.trail=b.hp/b.maxHp
    for(const u of units.list) if(u.recruit) u.anim.dir=2
  }
  units.list=units.list.filter(u=>!u.dead)
  G.FX.clear()
  g.draw()
  g.active=false
  await Promise.all([document.fonts.ready,...[p,...units.list].map(u=>s.sheet(u.anim.dex,u.anim.cur).img.decode()),
    ...[...document.images].map(img=>img.decode())])
  g.active=true;g.draw();g.active=false
  if(i===4 && !document.querySelector('#boss-item.active')) throw Error('Missing HUD')
  return [c.name,b.pattern,units.list.length,st.remains.length,p.burst?.item.name]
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
  label('Sovereigns of the Four Realms',740,116,'700 54px Pixel',pale)
  for(const [i,col] of ['#acfbdd','#81daff','#ff9a6c','#c0ed78'].entries()) {
    const dex=215+i,unit=G.getCreature(dex),key='boss-'+dex,x=212+352*i
    rect(x-166,159,332,676,'#42384d')
    rect(x-165,160,330,674,'#191725')
    const grad=c.createRadialGradient(x,385,0,x,385,210)
    grad.addColorStop(0,col+'38');grad.addColorStop(1,col+'00')
    rect(x-165,160,330,470,grad)
    rect(x-50,157,100,4,col)
    label('NO. '+dex+'    /    '+G.Regions.BY[unit.planes[0]].name.toUpperCase(),x,199,'800 15px Text',col)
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
  await send('Emulation.setDeviceMetricsOverride',{width:1296,height:1024,deviceScaleFactor:1,mobile:false})
  for(let i=0;i<5;i++) {
    console.log(await ev('('+combat+')('+i+')'))
    await wait(120)
    save(i,(await send('Page.captureScreenshot',{format:'png'})).data)
  }
  save(5,await ev('('+sheet+')()'))
})
