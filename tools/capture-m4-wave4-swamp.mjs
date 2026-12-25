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
  const ids=mini?[155,163,167,170,174]:G.Enemies.enemies.bog.rings.flat().filter(d=>d>155)
  const w=mini?1432:1096,step=mini?216:114,size=mini?192:96,left=mini?385:390,dx=mini?205:136
  canvas.width=w;canvas.height=144+step*ids.length
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  await document.fonts.load('bold 24px Pixel')
  const text=(v,x,y,n,col='#fff6de')=>{
    c.fillStyle=col;c.font='bold '+n+'px Pixel';c.fillText(v,x,y)
  }
  c.fillStyle='#100e1a';c.fillRect(0,0,w,canvas.height)
  text('Dreadmire Swamp    /    '+(mini?'Hunting mini-bosses':'Regulars'),42,55,34)
  text(mini?'96 × 96   /   2×':'48 × 48   /   2×',w-225,54,22,'#cbff94')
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
    c.fillStyle=i%2?'#2a1d37':'#352644';c.fillRect(26,y,w-52,step-4)
    c.fillStyle=o.tint;c.fillRect(26,y,4,step-4)
    text('#'+dex+'    /    '+t,52,y+step/2-13,19,o.tint)
    const lines=dex===174?['Monarch Under','the Fen']:[o.name]
    for(const [n,line] of lines.entries()) text(line,52,y+step/2+22+n*31,mini?27:24)
    for(let j=0;j<5;j++) {
      const x=left+dx*j,v=y+(step-size)/2-2
      c.fillStyle='#191326';c.fillRect(x,v,size,size)
      if(!j) {
        const s=portrait.width*2
        c.drawImage(portrait,x+(size-s)/2,v+(size-s)/2,s,s)
      } else c.drawImage(idle,(j-1)*size/2,0,size/2,size/2,x,v,size,size)
    }
  }
  return canvas.toDataURL().split(',')[1]
}

async function scene(level,mobile,showcase) {
  const {Game:game,Spawner,EnemyMgr,Sprites,EnemyMechanics:M,World}=G
  let seed=5723
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const plane=G.Regions.BY.bog
  G.DB.save.onboardingSeen=true
  G.DB.save.bestDepthByPlane.bog=level
  game.start(G.STARTERS[0].dex,plane)
  game.active=false
  const p=game.player,st=game.st
  World.reset(plane,663)
  G.Chests.reset(plane)
  Object.assign(st,{time:42+level,peakDepth:level,deepestDepth:level,tipsUntil:0})
  p.x=(level-.5)*G.Chests.levelSize
  let best=-1
  for(let y=0;y<1440;y+=12) {
    if(!World.floor(p.x,y)) continue
    let score=0
    for(let u=-300;u<305;u+=32) for(let v=-170;v<174;v+=32)
      score+=Number(World.floor(p.x+u,y+v))
    if(score>best) {p.y=y;best=score}
  }
  for(let i=1;i<level;i++) p.levelUp()
  if(level>=5) G.Moves.levelUp(p.signature)
  Object.assign(p,{xp:p.need*.48,kills:level*13,gold:26,hp:p.maxHp*.87})
  p.ultimate.charge=.57
  M.fields(st,p,1)
  const tick=n=>{for(let i=0;i<n;i++) M.fields(st,p,1/60)}
  if(level>=5 && !showcase) {
    st.fen.next=0
    const mark={x:p.x+(mobile?25:level===8?117:30),y:p.y+(mobile?270:level===8?89:113)}
    G.Bog.tick(st,mark,1/60)
    tick(level===12?100:level===8?81:53)
  }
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
  function cast(e,fraction=1) {
    e.cool=e.rest=0
    const time=e.c.mechanics[e.turn||0].wind*fraction
    for(let n=0;n<Math.ceil(time*60)+Number(fraction===1);n++) e.update(1/60,p)
    return e
  }
  function aim(e,x,y,fraction=1) {
    p.x+=x;p.y+=y
    cast(e,fraction)
    p.x-=x;p.y-=y
    return e
  }
  if(showcase) {
    const rot=foe(167,-218,80)
    aim(rot,-61,-44)
    cast(rot,.68)
    const walker=foe(159,101,112)
    walker.hurt(walker.hp)
    cast(foe(157,148,47))
    tick(54)
    foe(169,223,149);foe(159,-106,155);foe(39,279,-44)
    foe(48,-86,-128)
  } else if(mobile) {
    aim(foe(163,-151,81),75,-45)
    tick(40)
    foe(162,174,167);foe(160,-108,-216);foe(164,132,-238)
    foe(161,-205,246);foe(39,220,326)
  } else if(level===2) {
    cast(foe(157,-108,-87))
    aim(foe(158,185,55),101,48)
    const walker=foe(159,-86,92)
    walker.hurt(walker.hp)
    tick(52)
    foe(159,222,-57);foe(156,-189,104);foe(38,80,-104);foe(41,38,173)
  } else if(level===5) {
    aim(foe(163,-178,61),56,-39)
    tick(23)
    foe(162,257,-63);foe(160,208,87);foe(164,-106,158);foe(161,156,-96);foe(39,-282,135)
  } else if(level===8) {
    const rot=aim(foe(167,-182,76),-5,-14)
    cast(rot,.52)
    foe(165,182,-87);foe(166,222,42);foe(168,315,50)
    foe(169,-55,-113);foe(40,-272,133)
  } else {
    const king=aim(foe(174,-224,74),0,-70)
    aim(king,68,4)
    tick(18)
    foe(171,237,111);foe(172,293,-18);foe(173,-60,-116)
    foe(49,-306,161)
  }
  G.FX.clear()
  // Sample after the first hit flash and the collapse of any fallen guards.
  p.anim.update(.4)
  p.hitFlash=0
  for(const e of EnemyMgr.list) if(e.dead) e.update(.7,p)
  EnemyMgr.list=EnemyMgr.list.filter(e=>!e.dead)
  p.anim.dir=2
  const all=[p,...EnemyMgr.list]
  await Promise.all(all.map(o=>Sprites.sheet(o.anim.dex,o.anim.cur).img.decode()))
  game.active=true;game.draw();game.active=false
  document.querySelector('#dismiss-crossing')?.click()
  await Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())])
  // Observe the actual frame, including overlapping ground marks and casts.
  const passes=[],restore=[]
  function observe(owner,key,pass) {
    const original=owner[key]
    owner[key]=function(...args) {
      passes.push(pass)
      return original.apply(this,args)
    }
    restore.push(()=>{owner[key]=original})
  }
  observe(G.Bog,'light','light')
  observe(G.Bog,'ground','ground')
  observe(G.Bog,'warning','warning')
  observe(G.Enemy.prototype,'draw','foe')
  observe(p,'draw','hero')
  try { game.draw() } finally { for(const reset of restore) reset() }
  if(passes[0]!=='light' || passes[1]!=='ground' || !passes.includes('foe') ||
      passes.lastIndexOf('warning')>passes.indexOf('foe') || passes.at(-1)!=='hero')
    throw Error('Swamp layer order '+passes)
  const hud=document.querySelector('#hud')
  if(mobile && [...hud.querySelectorAll('*')].some(el=>{
    const b=el.getBoundingClientRect()
    return b.width>0 && b.right>innerWidth+1 && getComputedStyle(el).visibility==='visible'
  })) throw Error('Phone HUD overflows')
  return {ring:st.fen.ring,fields:st.fen.fields.map(z=>z.kind),vents:st.fen.vents.length,passes,
    casts:EnemyMgr.list.map(o=>[o.dex,o.intent?.kind])}
}
await browser(async({send,evaluate,wait})=>{
  const save=(name,data)=>writeFileSync(join(out,'wave4-swamp-'+name+'.png'),Buffer.from(data,'base64'))
  for(const mini of [true,false]) save((mini?'minibosses':'regulars')+'-lineup',await evaluate('('+lineup+')('+mini+')'))
  for(const [name,level] of [['frontier-lv2',2],['mid-lv5',5],['outer-lv8',8],['deep-lv12',12],['phone',5],['mechanic-showcase',8]]) {
    const mobile=name==='phone',width=mobile?390:1280,height=mobile?844:800
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    console.log(name,await evaluate('('+scene+')('+[level,mobile,name==='mechanic-showcase'].join(',')+')'))
    await wait(180)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const bytes=Buffer.from(data,'base64')
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height])
    save(name,data)
  }
})
