// Seeded review frames. Stage the encounters and advance the real cast timers.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

const out=process.env.MANATIDE_ARTIFACTS
assert(out,'Set MANATIDE_ARTIFACTS to the review directory')
mkdirSync(out,{recursive:true})

async function lineup(mini) {
  const canvas=document.createElement('canvas')
  const ids=mini?[115,123,127,130,134]:G.Enemies.enemies.plains.rings.flat().filter(d=>d>115)
  const w=mini?1432:1096,step=mini?216:114,size=mini?192:96,left=mini?385:390,dx=mini?205:136
  canvas.width=w;canvas.height=144+step*ids.length
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  await document.fonts.load('bold 24px Pixel')
  const text=(v,x,y,n,col='#fff6de')=>{
    c.fillStyle=col;c.font='bold '+n+'px Pixel';c.fillText(v,x,y)
  }
  c.fillStyle='#0c111e';c.fillRect(0,0,w,canvas.height)
  text('Sunlit Plains    /    '+(mini?'Hunting mini-bosses':'Regulars'),42,55,34)
  text(mini?'96 × 96   /   2×':'48 × 48   /   2×',w-225,54,22,'#ffcd63')
  c.textAlign='center'
  for(const [i,s] of ['PORTRAIT','IDLE  01','IDLE  02','IDLE  03','IDLE  04'].entries())
    text(s,left+dx*i+size/2,105,17,'#b4c8e8')
  c.textAlign='left'
  for(const [i,dex] of ids.entries()) {
    const o=G.getCreature(dex),key=mini?'elite-'+dex:dex,y=120+i*step
    const idle=G.Sprites.sheet(key,'Idle').img,portrait=new Image()
    portrait.src=G.Sprites.portraitSrc(key)
    await Promise.all([idle.decode(),portrait.decode()])
    const t=mini?'Level '+o.minDepth+(i?'':'   /   reference'):['Frontier','Mid','Outer','Deep'][o.ring]
    c.fillStyle=i%2?'#1a2337':'#202b43';c.fillRect(26,y,w-52,step-4)
    c.fillStyle=o.tint;c.fillRect(26,y,4,step-4)
    text('#'+dex+'    /    '+t,52,y+step/2-13,19,o.tint)
    const name=dex===115?'Pride-King of the':o.name
    text(name,52,y+step/2+22,mini?27:24)
    if(dex===115) text('Golden Steppe',52,y+step/2+54,27)
    for(let j=0;j<5;j++) {
      const x=left+dx*j,v=y+(step-size)/2-2
      c.fillStyle='#111829';c.fillRect(x,v,size,size)
      if(!j) {
        const s=portrait.width*2
        c.drawImage(portrait,x+(size-s)/2,v+(size-s)/2,s,s)
      } else c.drawImage(idle,(j-1)*size/2,0,size/2,size/2,x,v,size,size)
    }
  }
  return canvas.toDataURL().split(',')[1]
}

async function scene(level,mobile,bear) {
  const {Game:game,Spawner,EnemyMgr,Sprites,EnemyMechanics:M}=G
  let seed=5723
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const plane=G.Regions.BY[bear?'wilds':'plains']
  G.DB.save.onboardingSeen=true
  G.DB.save.bestDepthByPlane[plane.id]=level
  game.start(G.STARTERS[1].dex,plane)
  game.active=false
  const p=game.player,st=game.st
  G.World.reset(plane,722)
  G.Chests.reset(plane)
  p.x=(level-.5)*G.Chests.levelSize
  let best=-1
  for(let y=0;y<1540;y+=64) {
    if(!G.World.floor(p.x,y)) continue
    let score=0
    for(let u=-300;u<305;u+=32) for(let v=-170;v<174;v+=32)
      score+=Number(G.World.floor(p.x+u,y+v))
    if(score>best) {p.y=y;best=score}
  }
  for(let i=1;i<level;i++) p.levelUp()
  if(level>=5) G.Moves.levelUp(p.signature)
  Object.assign(p,{xp:p.need*.48,kills:level*13,gold:26,hp:p.maxHp*.87})
  p.ultimate.charge=.57
  Object.assign(st,{time:42+level,peakDepth:level,deepestDepth:level,tipsUntil:0})
  G.FX.clear()
  M.fields(st,p,1)
  function foe(dex,x,y) {
    const c=G.getCreature(dex)
    const e=c.miniBoss?G.MiniBoss.spawn(c,p.x+x,p.y+y,0,level):
      Spawner.foe(c,p.x+x,p.y+y,Spawner.wave(0,st.time),true)
    if(!c.miniBoss) EnemyMgr.list.push(e)
    e.arrival=st.time-6
    e.anim.dir=x<0?2:6
    if(e.miniBoss) e.hp*=.78
    return e
  }
  function cast(e,turn=0,fraction=1) {
    e.turn=turn;e.cool=e.rest=0
    const time=e.c.mechanics[turn].wind*fraction
    for(let n=0;n<Math.ceil(time*60);n++) e.update(1/60,p)
    return e
  }
  function cracks(x,y,a) {
    const f=G.Plains.split(st,{x:p.x+x,y:p.y+y},a)
    f.age=1.05
  }
  if(bear) {
    cast(foe(195,-122,43),0,.72)
    foe(64,240,98);foe(69,154,-136);foe(70,333,-28);foe(72,56,180)
  } else if(mobile) {
    const e=foe(123,-151,115)
    foe(120,-219,260);foe(13,-67,314)
    cast(e);cast(e,1,.56)
    foe(121,188,-185);foe(124,152,208);foe(16,-112,-239);foe(122,85,-330)
    cracks(158,328,-.35)
  } else if(level===2) {
    foe(116,-246,8);cast(foe(117,-203,118))
    cast(foe(118,216,99),0,.55)
    foe(119,105,-105);foe(18,320,-12);foe(20,112,181)
    foe(12,-153,-114);foe(15,-321,180)
  } else if(level===5) {
    const e=foe(123,-159,82)
    foe(120,-287,35);foe(13,-238,161)
    cast(e);cast(e,1,.59)
    foe(122,305,2);foe(124,155,-117);foe(21,92,196)
    cast(foe(121,197,163))
    foe(16,-29,-149)
  } else if(level===8) {
    cast(foe(127,-193,65),0,.63)
    foe(126,-306,155);foe(128,275,-75);foe(129,319,74)
    foe(22,155,-121);foe(125,167,124)
    cracks(125,34,-.93)
  } else {
    const e=foe(134,-179,79)
    foe(132,-279,113);foe(79,-65,188)
    cast(e);cast(e,1,.69)
    foe(133,299,13);foe(131,184,119);foe(23,184,-111)
    cracks(103,13,-.92)
  }
  G.FX.clear()
  const all=[p,...EnemyMgr.list]
  await Promise.all(all.map(o=>Sprites.sheet(o.anim.dex,o.anim.cur).img.decode()))
  await Sprites.sheet(126,'Idle').img.decode()
  game.active=true;game.draw();game.active=false
  document.querySelector('#dismiss-crossing')?.click()
  await Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())])
  game.draw()
  return EnemyMgr.list.map(o=>[o.dex,o.intent?.kind||o.solar?.owner.dex])
}
await browser(async({send,evaluate,wait})=>{
  const save=(name,data)=>writeFileSync(join(out,'wave2-'+name+'.png'),Buffer.from(data,'base64'))
  for(const mini of [true,false]) save('plains-'+(mini?'minibosses':'regulars')+'-lineup',
    await evaluate('('+lineup+')('+mini+')'))
  for(const [name,level] of [['frontier-lv2',2],['mid-lv5',5],['outer-lv8',8],['deep-lv12',12],['phone',5],['bear',3]]) {
    const mobile=name==='phone',bear=name==='bear',width=mobile?390:1280,height=mobile?844:800
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    console.log(name,await evaluate('('+scene+')('+[level,mobile,bear].join(',')+')'))
    await wait(180)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const bytes=Buffer.from(data,'base64')
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height])
    save(bear?'bear-nameplate-fix':'plains-'+name,data)
  }
})
