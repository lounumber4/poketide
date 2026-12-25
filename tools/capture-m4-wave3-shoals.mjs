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
  const ids=mini?[135,143,147,150,154]:G.Enemies.enemies.tides.rings.flat().filter(d=>d>135)
  const w=mini?1432:1096,step=mini?216:114,size=mini?192:96,left=mini?385:390,dx=mini?205:136
  canvas.width=w;canvas.height=144+step*ids.length
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  await document.fonts.load('bold 24px Pixel')
  const text=(v,x,y,n,col='#fff6de')=>{
    c.fillStyle=col;c.font='bold '+n+'px Pixel';c.fillText(v,x,y)
  }
  c.fillStyle='#0c111e';c.fillRect(0,0,w,canvas.height)
  text('Sapphire Shoals    /    '+(mini?'Hunting mini-bosses':'Regulars'),42,55,34)
  text(mini?'96 × 96   /   2×':'48 × 48   /   2×',w-225,54,22,'#8be8f7')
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
    const lines=dex===154?['Lord of the','Drowned Strait']:dex===147?['Queen of the','Coral Hall']:[o.name]
    for(const [n,line] of lines.entries()) text(line,52,y+step/2+22+n*31,mini?27:24)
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

// Take each sample from a real, open shelf with the same pose and foot anchor.
async function compare() {
  const {Game:game,Environment:env,Sprites,Shoals:sea,World}=G
  const plane=G.Regions.BY.tides
  game.start(G.STARTERS[0].dex,plane)
  game.active=false
  World.reset(plane,722)
  const p=game.player,st=game.st
  const witch=G.Spawner.foe(G.getCreature(142),0,0,G.Spawner.wave(0,0),true)
  p.anim.dir=2;witch.anim.dir=6
  await Promise.all([p,witch].map(o=>Sprites.sheet(o.anim.dex,'Idle').img.decode()))
  await document.fonts.ready
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=1380;canvas.height=620
  ctx.imageSmoothingEnabled=false
  ctx.fillStyle='#0d1729';ctx.fillRect(0,0,1380,620)
  const label=(s,x,y,n,col='#fff6dc')=>{
    ctx.fillStyle=col;ctx.font='bold '+n+'px Pixel';ctx.fillText(s,x,y)
  }
  label('Sapphire Shoals   /   Waterline study',36,60,39)
  ctx.textAlign='right'
  label('THORNWARDEN    +    SALT WITCH',1344,56,20,'#8be8f7')
  ctx.textAlign='center'
  const tile=document.createElement('canvas')
  tile.width=210;tile.height=158
  const c=tile.getContext('2d')
  for(const [i,zone] of ['sandbar','shallow','deep'].entries()) {
    let best=-Infinity,pos
    for(let y=-520;y<520;y+=12) for(let x=-540;x<540;x+=12) {
      if(env.water({x:x-48,y})!==zone || env.water({x:x+48,y})!==zone) continue
      let score=0
      for(let j=-90;j<100;j+=10) for(let k=-100;k<45;k+=10)
        score+=World.floor(x+j,y+k)?Number(env.water({x:x+j,y:y+k})===zone):-8
      if(score>best) {best=score;pos={x,y}}
    }
    const {x,y}=pos
    p.x=x-48;p.y=y;witch.x=x+48;witch.y=y
    c.imageSmoothingEnabled=false
    c.setTransform(1,0,0,1,105-x,112-y)
    World.draw(c,x-105,y-112,210,158)
    for(const unit of [p,witch]) {sea.wade(unit,.4);unit.draw(c)}
    game.active=true;G.UI.hud();game.active=false
    const left=36+i*444
    ctx.fillStyle='#1a2e49';ctx.fillRect(left,102,420,479)
    label(['Dry sandbar','Shallow water','Deep water'][i],left+210,149,31)
    ctx.drawImage(tile,left,177,420,316)
    label(100*p.submersion+'% submerged',left+210,530,25)
    label([...document.querySelectorAll('.water-reading span')].map(n=>n.textContent).filter(Boolean).join(' · '),left+210,563,21,'#8bf6ee')
  }
  return canvas.toDataURL().split(',')[1]
}

async function scene(level,mobile) {
  const {Game:game,Spawner,EnemyMgr,Sprites,Shoals:sea,World}=G
  let seed=5723
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const plane=G.Regions.BY.tides
  G.DB.save.onboardingSeen=true
  G.DB.save.bestDepthByPlane.tides=level
  game.start(G.STARTERS[0].dex,plane)
  game.active=false
  const p=game.player,st=game.st
  World.reset(plane,722)
  G.Chests.reset(plane)
  Object.assign(st,{time:42+level,peakDepth:level,deepestDepth:level,tipsUntil:0})
  p.x=(level-.5)*G.Chests.levelSize
  sea.tick(st,p,1)
  const zone=level===2?'shallow':'deep'
  let best=-1
  for(let y=0;y<1440;y+=12) {
    if(!World.floor(p.x,y) || G.Environment.water({x:p.x,y})!==zone) continue
    let score=0
    for(let u=-300;u<305;u+=32) for(let v=-170;v<174;v+=32)
      score+=Number(World.floor(p.x+u,y+v))
    if(score>best) {p.y=y;best=score}
  }
  for(let i=1;i<level;i++) p.levelUp()
  if(level>=5) G.Moves.levelUp(p.signature)
  Object.assign(p,{xp:p.need*.48,kills:level*13,gold:26,hp:p.maxHp*.87,drowning:.31})
  p.ultimate.charge=.57
  if(level>=5) {
    st.shoals.next=0
    // A warning cast on the previous position as the player sidesteps.
    sea.tick(st,{x:p.x-10,y:p.y+(mobile?232:level===5?161:level===8?-155:-78)},1/60)
    sea.tick(st,p,level===12?1.38:.92)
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
    for(let n=0;n<Math.ceil(time*60);n++) e.update(1/60,p)
    return e
  }
  if(mobile) {
    cast(foe(143,-162,115),.64)
    foe(141,165,-155);foe(142,146,285);foe(144,-100,-232)
    foe(26,228,64);foe(140,-190,353);foe(33,-128,-92)
  } else if(level===2) {
    cast(foe(136,-232,65))
    G.Projectiles.update(.48,p,EnemyMgr.list)
    foe(137,238,118);foe(138,-177,91);cast(foe(139,190,-35),.48)
    foe(139,263,-83);foe(25,135,184);foe(28,-120,-48)
  } else if(level===5) {
    cast(foe(143,-153,115),.62)
    foe(140,-291,144);foe(141,302,-40);foe(142,177,119)
    foe(144,-61,-133);foe(32,295,72);foe(34,150,-94)
  } else if(level===8) {
    const queen=cast(foe(147,-167,71))
    cast(queen,.64)
    foe(146,277,-5);foe(145,180,174);foe(149,-65,177)
    foe(148,215,52);foe(83,-293,136);foe(36,-135,-131)
  } else {
    const lord=foe(154,-227,105)
    lord.turn=1
    cast(lord);cast(lord,.77)
    foe(151,259,79);foe(152,248,-85);foe(153,-265,178)
    foe(36,126,177);foe(81,65,-122)
  }
  G.FX.clear()
  p.anim.dir=2
  p.motion={x:100,y:0}
  const all=[p,...EnemyMgr.list]
  for(const unit of all) sea.wade(unit,.35)
  if(p.water!==zone) throw Error('Missing '+zone+' sample, got '+p.water)
  await Promise.all(all.map(o=>Sprites.sheet(o.anim.dex,o.anim.cur).img.decode()))
  game.active=true;game.draw();game.active=false
  document.querySelector('#dismiss-crossing')?.click()
  await Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())])
  game.draw()
  return {water:p.water,rate:p.attackRate,casts:EnemyMgr.list.map(o=>[o.dex,o.intent?.kind])}
}
await browser(async({send,evaluate,wait})=>{
  const save=(name,data)=>writeFileSync(join(out,'wave3-shoals-'+name+'.png'),Buffer.from(data,'base64'))
  for(const mini of [true,false]) save((mini?'minibosses':'regulars')+'-lineup',await evaluate('('+lineup+')('+mini+')'))
  save('submersion-compare',await evaluate('('+compare+')()'))
  for(const [name,level] of [['frontier-lv2',2],['mid-lv5',5],['outer-lv8',8],['deep-lv12',12],['phone',5]]) {
    const mobile=name==='phone',width=mobile?390:1280,height=mobile?844:800
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    console.log(name,await evaluate('('+scene+')('+[level,mobile].join(',')+')'))
    await wait(180)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const bytes=Buffer.from(data,'base64')
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height])
    save(name,data)
  }
})
