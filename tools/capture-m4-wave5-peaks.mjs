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
  const ids=mini?[175,183,187,190,194]:G.Enemies.enemies.peaks.rings.flat().filter(d=>d>175)
  const w=mini?1432:1096,step=mini?216:114,size=mini?192:96,left=mini?385:390,dx=mini?205:136
  canvas.width=w;canvas.height=144+step*ids.length
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  await document.fonts.load('bold 24px Pixel')
  const text=(v,x,y,n,col='#fff6de')=>{
    c.fillStyle=col;c.font='bold '+n+'px Pixel';c.fillText(v,x,y)
  }
  c.fillStyle='#100e1a';c.fillRect(0,0,w,canvas.height)
  text('Cinderfang Peaks    /    '+(mini?'Hunting mini-bosses':'Regulars'),42,55,34)
  text(mini?'96 × 96   /   2×':'48 × 48   /   2×',w-225,54,22,'#ffd374')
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
    c.fillStyle=i%2?'#342733':'#402c32';c.fillRect(26,y,w-52,step-4)
    c.fillStyle=o.tint;c.fillRect(26,y,4,step-4)
    text('#'+dex+'    /    '+t,52,y+step/2-13,19,o.tint)
    const lines=dex===175?['Basalt Minotaur','Champion']:dex===194?['Heart of the','Mountain']:[o.name]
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
  const plane=G.Regions.BY.peaks
  G.DB.save.onboardingSeen=true
  G.DB.save.bestDepthByPlane.peaks=level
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
    st.peaks.next=0
    const mark={x:p.x+(mobile?16:level===8?125:level===5?-60:34),y:p.y+(mobile?250:level===8?78:level===5?83:4)}
    for(let i=0;i<12 && !World.floor(mark.x,mark.y);i++) mark.y-=9
    G.Caldera.tick(st.peaks,st,mark,1/60)
    tick(level===12?100:level===8?121:53)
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
    // A completed boulder dive, an open split, a frontal reflector and
    // two overlapping windups. All the marks come from real releases.
    const roc=foe(190,-310,-24)
    aim(roc,-161,62)
    aim(roc,-161,62)
    for(let i=0;i<30 && roc.intent;i++) roc.update(1/60,p)
    const mason=foe(186,238,140)
    aim(mason,94,106)
    cast(foe(184,231,-25))
    tick(63)
    aim(foe(181,-259,156),-27,101,.72)
    aim(foe(193,216,-114),55,3,.62)
  } else if(mobile) {
    aim(foe(183,-139,96),52,-48,.56)
    foe(182,155,146);foe(180,-107,-215);foe(181,133,-214)
    foe(184,-141,287)
  } else if(level===2) {
    aim(foe(178,-172,96),59,60,.57)
    const hound=foe(176,265,-67)
    for(let i=0;i<55;i++) {hound.update(1/60,p);tick(1)}
    foe(179,-99,-91);foe(177,205,113);foe(51,-273,-10);foe(57,20,163)
  } else if(level===5) {
    aim(foe(183,-195,58),95,-14,.63)
    foe(182,249,-63);foe(180,225,93);foe(181,-91,162)
    foe(184,171,-105);foe(58,-275,146)
  } else if(level===8) {
    cast(foe(187,-244,64))
    for(let i=0;i<47;i++) {
      for(const o of EnemyMgr.list.filter(e=>e.carrier)) o.update(1/60,p)
      tick(1)
    }
    foe(185,153,-93);foe(186,251,15);foe(188,298,130)
    foe(189,-71,-105)
  } else {
    cast(foe(194,-228,53),.68)
    foe(191,253,118);foe(192,277,-40);foe(193,-55,-113)
    foe(59,-316,164)
  }
  G.FX.clear()
  // Wait for every live sprite before sampling the frame.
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
  observe(G.Caldera,'light','light')
  observe(G.Caldera,'ground','ground')
  observe(G.Caldera,'warning','warning')
  observe(G.Enemy.prototype,'draw','foe')
  observe(p,'draw','hero')
  try { game.draw() } finally { for(const reset of restore) reset() }
  if(passes[0]!=='light' || !passes.includes('ground') || passes.indexOf('ground')>passes.indexOf('foe') || !passes.includes('foe') ||
      passes.lastIndexOf('warning')>passes.indexOf('foe') || passes.at(-1)!=='hero')
    throw Error('Peaks layer order '+passes)
  const hud=document.querySelector('#hud')
  if(mobile && [...hud.querySelectorAll('*')].some(el=>{
    const b=el.getBoundingClientRect()
    return b.width>0 && b.right>innerWidth+1 && getComputedStyle(el).visibility==='visible'
  })) throw Error('Phone HUD overflows')
  return {ring:st.peaks.ring,fields:st.peaks.fields.map(z=>z.kind),vents:st.peaks.vents.length,passes,
    casts:EnemyMgr.list.map(o=>[o.dex,o.intent?.kind])}
}
await browser(async({send,evaluate,wait})=>{
  const save=(name,data)=>writeFileSync(join(out,'wave5-peaks-'+name+'.png'),Buffer.from(data,'base64'))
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
