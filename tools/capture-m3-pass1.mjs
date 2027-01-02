// Reproducible in-engine proof sheets. Only the labels and panel frames are
// specific to the showcase. The map, particles and sprite poses use live code.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {browser} from './browser.mjs'

async function showcase(){
  const art=[
    [716,[[220,70,-145],[12,-14,24],[22,61,284]]],
    [5228,[[226,66,-139],[25,-61,48],[32,66,284]]],
    [46253,[[225,-55,-22],[41,76,58],[38,-63,240]]],
    [26352,[[56,64,-91],[51,-63,60],[54,62,290]]],
    [7033,[[69,65,-119],[64,-61,69],[67,72,292]]]
  ]
  await G.Sprites.preload(art.flatMap(([,cast])=>cast.map(([id])=>id)))
  await document.fonts.load('700 38px Pixel')
  const sheet=document.createElement('canvas')
  sheet.width=innerWidth;sheet.height=innerHeight
  const ctx=sheet.getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.fillStyle='#0b0b14';ctx.fillRect(0,0,sheet.width,sheet.height)
  ctx.textAlign='center'
  for(const [i,[seed,cast]] of art.entries()){
    const plane=G.Regions.ALL[i],accent=G.U.TYPE_COLOR[plane.color.toLowerCase()]
    G.World.reset(plane,seed)
    const view=document.createElement('canvas')
    view.width=336;view.height=704
    const c=view.getContext('2d')
    c.imageSmoothingEnabled=false
    c.translate(168,368)
    G.World.draw(c,-168,-368,336,704)
    // Also exercise any rarer variants outside the selected viewport.
    for(const type of plane.landmarks) G.Tiles.propSprite(i,type)
    for(const [id,x,y] of cast){
      if(!G.Sprites.sheet(id,'Idle')?.ready) throw Error('Missing sprite '+id)
      const scale=G.getCreature(id).boss?1.55:1.25
      const pose=new G.Sprites.Animator(id,scale)
      pose.dir=x<0?2:6
      pose.update(.21)
      G.Sprites.drawShadow(c,id,x,y,scale);pose.draw(c,x,y)
    }
    G.World.ambient(c,336,704,7.2)
    ctx.save()
    ctx.translate(24+i*520,24)
    ctx.fillStyle='#171521';ctx.fillRect(0,0,504,1232)
    ctx.drawImage(view,0,96,504,1056)
    ctx.fillStyle=accent
    ctx.fillRect(0,0,504,5)
    ctx.font='700 38px Pixel'
    if(ctx.measureText(plane.name).width>484) throw Error('Plane label overflow')
    ctx.fillText(plane.name,252,62)
    ctx.font='700 29px Pixel'
    ctx.fillText('✦  '+plane.blessing.name+'  ✦',252,1201)
    ctx.restore()
  }
  sheet.id='showcase'
  sheet.style.cssText='position:fixed;inset:0;z-index:10'
  document.body.append(sheet)
}
async function encounter(){
  document.querySelector('#showcase').remove()
  const plane=G.Regions.BY.peaks
  const game=G.Game
  const random=Math.random
  try{
    let seed=912
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    game.start(3,plane)
    const st=game.st,p=game.player
    G.World.reset(plane,19241)
    st.spawn=10;st.time=545;st.boss=3
    for(let i=1;i<26;i++) p.levelUp()
    p.gold=154;p.kills=1592;p.xp=p.need*.61;p.hp*=.84;st.orbs=14
    p.moves=['rimewake','skyshells','foam-spiral','sleet-shuttle'].map(G.Moves.instance)
    for(const m of p.moves) for(let i=0;i<3;i++) G.Moves.levelUp(m)
    G.FX.clear()
    const spawn=(id,x,y,boss=false)=>{
      const e=new G.Enemy(G.getCreature(id),x,y,boss?G.Enemies.BOSS_SLOTS[2]:G.Enemies.TIERS[5],boss,2)
      e.cool=5
      G.EnemyMgr.list.push(e)
      return e
    }
    const boss=spawn(56,216,12,true)
    G.BossCombat.enter(boss)
    boss.age=7.1;boss.trail=.59;boss.hp=boss.maxHp*.41
    boss.hurt(90)
    for(const [id,x,y] of [[57,-390,-77],[58,-293,63],[51,-337,211],[59,-146,234],
      [60,-215,-132],[54,-270,-38],[61,360,-121],[55,355,116],[52,253,213],
      [8,81,256],[7,402,234],[88,-388,60]]) spawn(id,x,y)
    for(const [x,y] of [[-338,68],[-275,122],[401,-12],[215,158],[-174,193],[-415,-17]])
      st.drops.push({x,y,value:4})
    p.moves[0].t=.49
    p.moves[1].t=0
    p.moves[2].t=.05
    p.moves[3].t=.22
    for(let i=0;i<36;i++) game.tick(1/60,[0,0])
    game.active=false
    const sheets=[p,...G.EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur))
    await Promise.all(sheets.map(s=>s.img.decode()))
    if(sheets.some(s=>!s.ready)) throw Error('Missing combat animation')
    game.active=true;game.draw();game.active=false
    await Promise.all([...document.images].map(i=>i.decode()))
    await document.fonts.ready
    const panel=document.querySelector('.boss-hud.enraged')
    if(!panel?.textContent.includes(boss.c.name)||!panel.textContent.includes('PHASE II')) throw Error('Missing phase bar')
    if([...document.querySelectorAll('#hud, #hud > *, .boss-title')].some(e=>e.scrollWidth>e.clientWidth))
      throw Error('HUD overflow')
    return {boss:boss.c.name,phase:boss.phase,marks:boss.marks.length,projectiles:G.Projectiles.all().length,
      enemies:G.EnemyMgr.list.length,damage:p.dmgDealt}
  } finally {Math.random=random}
}

await browser(async({send,evaluate,wait})=>{
  const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  async function capture(name,w,h){
    await wait(150)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const png=Buffer.from(data,'base64')
    assert(png.length>50000)
    assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h)
    const path='docs/art/m3-pass1-'+name+'.png'
    writeFileSync(path,png)
    console.log(path,w+'x'+h,png.length+' bytes')
  }
  await size(2632,1280)
  await evaluate('('+showcase.toString()+')()')
  await capture('planes',2632,1280)
  await size(1920,1140)
  const scene=await evaluate('('+encounter.toString()+')()')
  assert(scene.marks && scene.projectiles && scene.damage>0 && scene.enemies>5)
  console.log(scene)
  await capture('boss-combat',1920,1140)
})
