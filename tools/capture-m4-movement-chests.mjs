import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {browser} from './browser.mjs'

// A seeded encounter in a temporary profile. Advance the normal simulation to
// a turn through an ambient volley, then hold that frame for sprite decoding.
async function encounter() {
  const game=G.Game,plane=G.Regions.BY.tides,random=Math.random
  let seed=881
  try {
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    game.start(1,plane)
    const pl=game.player,st=game.st
    Object.assign(st,{time:300,boss:1,spawn:15,orbs:8})
    for(let i=1;i<17;i++) pl.levelUp()
    pl.kills=748; pl.xp=pl.need*.61
    pl.hp*=.83
    G.FX.clear()
    // Stage near the Tier III/IV boundary so both are in compass range.
    pl.x=15*G.Chests.levelSize
    G.Chests.update(pl,st)
    const site=G.Chests.active.find(ch=>ch.tier.roman==='III')
    const speed=pl.creature.spd*pl.S.spd*1.6
    pl.x=site.x-224+speed*6.6
    pl.y=site.y-205
    for(let i=0;i<373;i++) game.tick(1/60,[-1,0])
    const x=pl.x-80,y=pl.y+134
    for(const [dex,dx,dy] of [[33,-395,-104],[26,-334,37],[32,-355,199],[25,-196,231],
        [28,-95,244],[27,118,235],[34,342,214],[30,378,-52],[31,215,-133],[29,32,-141]]) {
      const e=G.Spawner.foe(G.getCreature(dex),x+dx,y+dy,G.Enemies.TIERS[4])
      e.cool=3
      G.EnemyMgr.list.push(e)
    }
    pl.moves=['foam-spiral','helio-thread'].map(G.Moves.instance)
    pl.moves[1].t=.68
    for(let i=0;i<50;i++) {
      if(i===46) {
        for(const [dx,dy] of [[-291,105],[107,-97],[192,147],[-112,127],[365,23],[141,67]])
          st.drops.push({x:x+dx,y:y+dy,value:3.5})
      }
      game.tick(1/60,[-.5,Math.sqrt(.75)])
    }
    pl.gold=218
    game.active=false
    await Promise.all([pl,...G.EnemyMgr.list].map(e=>G.Sprites.sheet(e.dex,e.anim.cur).img.decode()))
    await document.fonts.ready
    game.active=true
    game.draw()
    game.active=false
    const nearest=G.Chests.nearest(pl)
    const badge=document.querySelector('#depth-badge')
    await Promise.all(badge.getAnimations().map(a=>a.finished))
    return {zones:G.Hazards.zones.map(z=>z.theme.name),nearest:nearest.tier.name,
      dx:nearest.x-pl.x,dy:nearest.y-pl.y,
      outer:G.Chests.active.some(ch=>ch.tier.roman==='IV' && Math.hypot(ch.x-pl.x,ch.y-pl.y)<4200),
      hud:document.querySelector('#shop.ready')?.textContent,
      badge:badge.innerText,
      elites:G.EnemyMgr.list.filter(e=>e.elite && !e.dead).length}
  } finally { Math.random=random }
}

await browser(async({send,evaluate,wait})=>{
  const scene=await evaluate('('+encounter.toString()+')()')
  console.log(scene)
  assert.equal(scene.zones.length,2)
  assert(scene.outer && Math.abs(scene.dx)<380 && Math.abs(scene.dy)<200)
  assert.equal(scene.hud,'Soul Orb · 218 / 163 · Seek Chest')
  assert.equal(scene.badge,'Lv. 15\nDistant · 3.3×')
  assert(scene.elites>0)
  await wait(120)
  const {data}=await send('Page.captureScreenshot',{format:'png'})
  const png=Buffer.from(data,'base64')
  assert.equal(png.readUInt32BE(16),1280)
  assert.equal(png.readUInt32BE(20),800)
  const path='docs/art/m4-movement-chests.png'
  writeFileSync(path,png)
  console.log(path,'1280x800',png.length+' bytes')
})
