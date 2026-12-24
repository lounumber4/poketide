// Stage ordinary wave members and advance the actual abilities to review frames.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'
const out=process.env.MANATIDE_ARTIFACTS
assert(out,'Set MANATIDE_ARTIFACTS to the review screenshot directory')
mkdirSync(out,{recursive:true})

async function scene(i,phone) {
  const {Game:game,Spawner,EnemyMgr,Sprites,EnemyMechanics:skills}=G
  let seed=4821+i
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const plane=G.Regions.ALL[i]
  G.DB.save.onboardingSeen=true
  game.start(G.STARTERS[(i+1)%5].dex,plane)
  game.active=false
  const p=game.player,st=game.st
  G.World.reset(plane,722)
  G.Chests.reset(plane)
  p.x=6250
  // Find a naturally open patch for a clear view of the windups.
  let best=-1
  for(let y=0;y<1350;y+=64) {
    if(!G.World.floor(p.x,y)) continue
    let score=0
    for(let u=-288;u<=32;u+=32) for(let v=-128;v<=96;v+=32)
      score+=Number(G.World.floor(p.x+u,y+v))
    if(score>best) {p.y=y;best=score}
  }
  for(let n=0;n<4;n++) p.levelUp()
  G.Moves.levelUp(p.signature)
  Object.assign(p,{kills:77,hp:p.maxHp*.85,xp:p.need*.45,gold:22})
  p.ultimate.charge=.46
  Object.assign(st,{time:53,peakDepth:3,deepestDepth:3,tipsUntil:0,formation:null})
  G.FX.clear()
  const spots=phone?[[-210,-207],[158,-132],[240,54],[-105,232],[88,290],[103,-315],[-250,364]]:
    [[-302,-8],[215,-117],[340,-13],[245,127],[-115,188],[71,-103],[-293,153],[135,117]]
  const members=[[12,15,20,18,19,1,12,20],[25,26,32,31,25,28,3,26],[44,46,41,38,5,44,45,41],
    [51,57,59,7,54,51,58,57],[64,67,70,72,71,64,67,70]][i]
  for(const [j,[x,y]] of spots.entries()) {
    if(!phone && ([2,4].includes(i) && [0,4,6].includes(j) || i===1 && j===4 || i===3 && j===0)) continue
    const e=Spawner.foe(G.getCreature(members[j]),p.x+x,p.y+y,Spawner.wave(0,st.time))
    e.elite=false;e.affix=null
    e.anim.dir=x<0?2:6
    e.anim.loop('Walk')
    EnemyMgr.list.push(e)
  }
  const [x,y]=phone?[-170,105]:[[-190,72],[-133,67],[-190,70],[-216,82],[-114,23]][i]
  const e=G.MiniBoss.spawn(G.getCreature(115+20*i),p.x+x,p.y+y,0,3)
  e.arrival=st.time-(phone?1.8:4)
  e.hp*=.8
  const cast=(turn,t)=>{
    e.turn=turn;e.cool=0
    for(let n=0;n<Math.round(t*60);n++) {
      skills.fields(st,p,1/60)
      e.update(1/60,p)
      G.FX.tick(1/60)
    }
  }
  if(i===0) {
    cast(1,1)
    e.anim.loop('Walk')
    e.anim.update(.65)
  } else if(i===1 || i===2) {
    cast(0,i===1?1:1.1)
    if(i===1) {p.x+=6;p.y+=35}
    else for(const [j,o] of EnemyMgr.list.filter(o=>o.leader===e).entries()) {
      const [dx,dy]=[[-101,99],[-302,152],[-305,-9]][j]
      o.x=p.x+dx;o.y=p.y+dy;o.anim.dir=2
    }
    cast(1,.74)
  } else cast(0,.75)
  await Promise.all([p,...EnemyMgr.list].map(o=>Sprites.sheet(o.anim.dex,o.anim.cur).img.decode()))
  game.active=true;game.draw();game.active=false
  await Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())])
  game.draw()
  return [e.c.name,e.intent?.kind||'rally',EnemyMgr.list.length]
}

async function lineup() {
  const canvas=document.createElement('canvas')
  canvas.width=1512;canvas.height=1280
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const text=(s,x,y,size,col='#fff2d6')=>{
    c.font='bold '+size+'px Pixel';c.fillStyle=col;c.fillText(s,x,y)
  }
  await document.fonts.load('bold 26px Pixel')
  c.fillStyle='#101421';c.fillRect(0,0,1512,1280)
  text('ManaTide    /    Hunting mini-bosses',44,58,36)
  text('96 × 96    /    2× nearest neighbour',1035,55,24,'#a4b6d4')
  for(const [i,label] of ['PORTRAIT','IDLE  01','IDLE  02','IDLE  03','IDLE  04'].entries())
    text(label,459+i*218,108,19,'#a4b6d4')
  for(const [i,dex] of [115,135,155,175,195].entries()) {
    const o=G.getCreature(dex),key='elite-'+dex,y=127+i*226
    const frames=G.Sprites.sheet(key,'Idle').img,portrait=new Image()
    portrait.src=G.Sprites.portraitSrc(key)
    await Promise.all([frames.decode(),portrait.decode()])
    c.fillStyle=i%2?'#191f31':'#20273b';c.fillRect(28,y,1456,214)
    c.fillStyle=o.tint;c.fillRect(28,y,5,214)
    text('#'+dex+'   /   '+G.Regions.BY[o.planes[0]].name,57,y+73,21,o.tint)
    const lines=[['Pride-King of the','Golden Steppe'],[o.name],[o.name],['Basalt Minotaur','Champion'],[o.name]][i]
    lines.forEach((line,j)=>text(line,57,y+118+j*36,29))
    for(let j=0;j<5;j++) {
      const x=408+218*j
      c.fillStyle='#0e122080';c.fillRect(x,y+11,192,192)
      c.drawImage(j?frames:portrait,Math.max(0,j-1)*96,0,96,96,x,y+11,192,192)
    }
  }
  return canvas.toDataURL().split(',')[1]
}
await browser(async({send,evaluate,wait})=>{
  const save=(name,data)=>writeFileSync(join(out,'pilot-'+name+'.png'),Buffer.from(data,'base64'))
  for(const [j,id] of ['plains-lion','shoals-tortoise','swamp-wight','peaks-minotaur','forest-bear','mobile-miniboss'].entries()) {
    const mobile=j===5,width=mobile?390:1280,height=mobile?844:800
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    console.log(await evaluate('('+scene+')('+(j%5)+','+mobile+')'))
    await wait(220)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const bytes=Buffer.from(data,'base64')
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height])
    save(id+(mobile?'-phone':'-desktop'),data)
  }
  save('spritesheet-lineup',await evaluate('('+lineup+')()'))
})
