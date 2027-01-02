// Reproducible fixtures in a temporary browser profile. Both frames use the game UI and renderer.
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

async function grimoire(){
  G.DB.save.owned=[1,2,3,5,7,9,15,226,32,45,51,64,77]
  G.DB.save.shards=785
  document.querySelector('#best').click()
  await document.fonts.ready
  await Promise.all([...document.images].map(img=>img.decode()))
  return document.images.length===G.DEX.length && [...document.images].every(i=>i.naturalWidth===40)
}
async function encounter(){
  const game=G.Game,plane=G.Regions.BY.peaks
  const original=Math.random
  try {
    let seed=881
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    game.start(77,plane)
    G.World.reset(plane,19241)
    const st=game.st,pl=game.player
    Object.assign(st,{time:545,boss:3,spawn:10,orbs:8})
    for(let i=1;i<24;i++) pl.levelUp()
    pl.gold=218; pl.kills=1537; pl.xp=pl.need*.63
    pl.moves=['foam-spiral','rimewake'].map(G.Moves.instance)
    for(const m of pl.moves) for(let i=0;i<3;i++) G.Moves.levelUp(m)
    pl.moves[1].t=.44
    G.FX.clear()
    function spawn(dex,x,y,boss=false) {
      const tier=boss?G.Enemies.BOSS_SLOTS[2]:G.Enemies.TIERS[5]
      const e=new G.Enemy(G.getCreature(dex),x,y,tier,boss,2)
      G.EnemyMgr.list.push(e)
      e.cool=5
      return e
    }
    const phoenix=spawn(56,237,28,true)
    phoenix.age=8;phoenix.hp=phoenix.maxHp*.45;phoenix.trail=.64
    G.BossCombat.enter(phoenix)
    phoenix.hurt(25)
    for(const row of [[57,-406,-78],[58,-319,99],[54,-191,-32],[51,-358,208],
        [59,-204,251],[55,372,-90],[52,342,190],[8,165,274],[61,-257,-134],
        [46,32,260],[87,397,70]]) spawn(...row)
    for(const [x,y] of [[-410,100],[402,48],[-265,180],[326,260]]) st.drops.push({x,y,value:4})
    // Time an incoming blow, a frost beam and a critical nova hit on successive ticks.
    for(let frame=0;frame<36;frame++) {
      if(frame===17) pl.hurt(31)
      if(frame===25) pl.S.crit=0
      if(frame===28) {
        pl.S.crit=1
        const shot=G.Projectiles.all().find(p=>p.vy>130 && p.vx>50)
        spawn(89,shot.x*1.35,shot.y*1.35)
      }
      if(frame===28) for(const [x,y,bonus] of [[-77,196],[-147,133],[-228,94,true],[148,181,true],[181,71],[202,-62]]) {
        st.drops.push({x,y,value:4,bonus})
      }
      game.tick(1/60,[0,0])
    }
    game.active=false
    const sprites=[pl,...G.EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur))
    await Promise.all(sprites.map(s=>s.img.decode()))
    if(sprites.some(s=>!s.ready)) throw Error('Animation did not load')
    G.FXSheets.preload('crit')
    for(let i=0;i<120 && !G.FXSheets.get('crit');i++) await new Promise(requestAnimationFrame)
    if(!G.FXSheets.get('crit')) throw Error('Missing spark sheet')
    game.active=true;game.draw();game.active=false
    await Promise.all([...document.images].map(i=>i.decode()))
    await document.fonts.ready
    if(!document.querySelector('.boss-hud.enraged') || !document.querySelector('#mute')) throw Error('Missing HUD')
    if([...document.querySelectorAll('#hud,#hud > *,.boss-title')].some(e=>e.scrollWidth>e.clientWidth)) throw Error('HUD overflow')
    return {boss:phoenix.c.name,phase:phoenix.phase,labels:G.FX.callouts,damage:pl.dmgDealt,
      trails:st.drops.filter(d=>d.prevX!=null).length,shots:G.Projectiles.all().length}
  } finally {Math.random=original}
}

await browser(async({send,evaluate,wait})=>{
  async function capture(name) {
    await wait(120)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const png=Buffer.from(data,'base64')
    assert.equal(png.readUInt32BE(16),1280)
    assert.equal(png.readUInt32BE(20),800)
    const path='docs/art/m3-pass2-'+name+'.png'
    writeFileSync(path,png)
    console.log(path,'1280x800',png.length+' bytes')
  }
  assert(await evaluate('('+grimoire.toString()+')()'))
  await capture('ui-grimoire')
  const scene=await evaluate('('+encounter.toString()+')()')
  console.log(scene)
  assert(scene.phase===2 && scene.damage>0 && scene.trails>=4 && scene.shots>0)
  assert(['CRIT!','WARD','FROST'].every(k=>scene.labels.includes(k)))
  await capture('vfx-combat')
})
