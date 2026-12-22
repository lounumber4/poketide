import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {browser} from './browser.mjs'

const credit=readFileSync('LICENSE','utf8').split('\n').find(l=>l.includes('by Mnilax (')).trim()
const links=credit.match(/https:[^ )]+/g)
const colors=['W','U','B','R','G']
let current='boot'
async function test({send,evaluate:ev,wait,origin}) {
  async function until(expression,ms=6000){
    const start=Date.now()
    do {
      if(await ev(expression)) return
      await wait(30)
    }while(Date.now()-start<ms)
    throw Error('Timed out waiting for '+expression+' '+await ev('JSON.stringify([G.UI.screen,G.Game.st?.time,G.Game.player?.hp,G.Game.player?.xp,G.Game.player?.kills])'))
  }
  const screen=id=>until('G.UI.screen==='+JSON.stringify(id))
  async function click(selector){
    const position=await ev(`(()=>{
      const e=document.querySelector(${JSON.stringify(selector)})
      if(!e || e.disabled || !e.getClientRects().length) return null
      e.scrollIntoView({block:'center',behavior:'instant'})
      const r=e.getBoundingClientRect()
      return {x:r.x+r.width/2,y:r.y+r.height/2}
    })()`)
    assert(position,'Unavailable '+selector)
    for(const type of ['mousePressed','mouseReleased'])
      await send('Input.dispatchMouseEvent',{type,...position,button:'left',clickCount:1})
  }
  async function key(key,down) {
    await send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',key,code:key,windowsVirtualKeyCode:{Escape:27,ArrowLeft:37,ArrowRight:39}[key]})
  }
  async function shot(name) {
    await ev('document.fonts.ready.then(()=>true)')
    await wait(110)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    writeFileSync('artifacts/smoke/'+name+'.png',Buffer.from(data,'base64'))
  }
  await screen('menu')
  await until('!!navigator.serviceWorker?.controller',12000)
  await until('document.querySelector("#play").getClientRects().length && G.Sprites.sheetCount>=5')
  await shot('menu')
  current='attribution'
  await click('#credits')
  await until('document.querySelector("dialog").open')
  assert.equal(await ev('document.querySelector("dialog p").textContent'),credit)
  assert.deepEqual(await ev('[...document.querySelectorAll("dialog a")].map(a=>[a.href,a.innerText,a.target,a.rel])'),
    links.map(url=>[url,url,'_blank','noopener']))
  await shot('credits')
  await key('Escape',true); await key('Escape',false)
  await until('!document.querySelector("dialog").open')
  await click('#credits'); await click('dialog button')
  await until('!document.querySelector("dialog").open')
  await click('#best')
  await screen('bestiary')
  await until('document.querySelectorAll(".portrait").length===G.DEX.length && [...document.querySelectorAll(".portrait")].every(i=>i.naturalWidth===40 && i.naturalHeight===40 && i.src.startsWith(location.origin))')
  const total=await ev('G.DEX.length')
  assert.equal(await ev('document.querySelectorAll(".locked").length'),total)
  await shot('bestiary')
  assert(await ev(`[...document.querySelector('select').options].every(({value})=>{
    const select=document.querySelector('select')
    select.value=value
    select.dispatchEvent(new Event('change'))
    const ids=[...document.querySelectorAll('article')].map(b=>+b.dataset.dex)
    return ids.length && ids.join()===G.DEX.filter(c=>!value||c.colors.includes(value)||c.guild===value).map(c=>c.dex).join()
  })`))
  await click('#back')
  await click('#sanctum'); await screen('upgrades')
  await click('#upgrade-hp')
  assert.equal(await ev('G.DB.save.levels.hp'),1)
  await click('#archive'); await screen('archiveView')
  await until('document.images.length>=70 && [...document.images].every(i=>i.naturalWidth===32)')
  await click('#back'); await click('#back')
  await click('#settings'); await screen('options')
  await click('#reduceMotion')
  assert(await ev('G.Settings.get("reduceMotion")'))
  await click('#back'); await click('#missions'); await screen('goals'); await click('#back')
  await click('#summon'); await click('#summon-plains'); await screen('reveal')
  assert.equal(await ev('G.DB.save.owned.length'),1)
  await click('#back'); await click('#back')
  assert.equal(await ev('location.origin'),origin)
  await click('#best')
  assert.equal(await ev('document.querySelectorAll(".owned").length'),1)
  await click('#back')
  console.log('PASS menu | credit bytes + links, Esc + click, '+total+' portraits, filters, unlock, Sanctum, 70 icons, settings, missions, summon')
  console.log('Colour | Starter           | Move/flip | Spawn/hit | XP/Faint | Choice | Pause | Timer/menu')
  for(const [index,id] of colors.entries()){
    current=id
    // A new local profile state for each first-partner flow.
    await ev("localStorage.removeItem('manatide.save')")
    await send('Page.reload',{ignoreCache:true})
    await wait(160)
    await until('!!window.G?.UI && G.UI.screen==="menu" && !G.DB.save.owned.length')
    await click('#play')
    await screen('pick')
    assert(await ev('document.querySelectorAll(".pick .grid button").length===6 && document.querySelector("h2").textContent===G.L("choose")'))
    const dex=await ev('G.FIRST_PARTNER['+index+']')
    const offered=new Set()
    for(let j=0;j<3;j++){
      const picks=await ev('[...document.querySelectorAll(".pick [data-dex]")].map(b=>+b.dataset.dex)')
      assert.deepEqual(await ev('['+picks+'].map(d=>G.getCreature(d).colors.join(""))'),colors)
      picks.forEach(d=>offered.add(d))
      await click('#cycle')
    }
    assert.equal(offered.size,await ev('G.STARTERS.length'))
    if(!index){
      const faceUp=await ev('[...document.querySelectorAll(".pick [data-dex]")].map(b=>+b.dataset.dex)')
      await click('#random')
      await screen('planes')
      assert(await ev(`G.STARTERS.some(c=>![${faceUp}].includes(c.dex)&&document.querySelector(".planes p").textContent.startsWith(c.name+" "))`))
      await click('#back')
    }
    for(let j=0;j<2;j++){
      if(await ev(`!!document.querySelector('[data-dex="${dex}"]')`)) break
      await click('#cycle')
    }
    await click('[data-dex="'+dex+'"]')
    await screen('planes')
    await until('[...document.images].every(i=>i.naturalWidth===720)')
    await click('#plains')
    await screen('run')
    const [name,actual]=await ev('[G.Game.player.creature.name,G.Game.player.creature.colors[0]]')
    assert.equal(actual,id)
    assert.equal(name,['Radiant Seraph','Azure Sphinx','Crypt Lich','Obsidian Dragon','Emerald Hydra'][index])
    await key('ArrowRight',true)
    await until('G.Game.player.x>2 && !G.Game.player.anim.lastFlip')
    await key('ArrowRight',false)
    const x=await ev('G.Game.player.x')
    await key('ArrowLeft',true)
    await until('G.Game.player.x<'+(x-3)+' && G.Game.player.anim.lastFlip && G.Game.player.anim.dir===6')
    await key('ArrowLeft',false)
    await until('G.EnemyMgr.list.length>0')
    await click('#pause'); await screen('paused')
    const time=await ev('G.Game.st.time')
    await wait(90)
    assert.equal(await ev('G.Game.st.time'),time)
    await click('#resume')
    await until('G.Game.st.time>'+time)
    if(!index) await shot('run')
    await until('G.EnemyMgr.list.some(e=>e.dead && e.anim.cur==="Faint")')
    assert(await ev('G.Game.player.dmgDealt>0 && G.Game.player.kills>0'))
    await until('G.Game.player.xp>0 || G.Game.player.level>1')
    await screen('levelup')
    assert(await ev('G.Game.player.level>=2 && document.querySelectorAll(".choice").length>=3'))
    if(!index) await shot('level-up')
    const snapshot='JSON.stringify([G.Game.player.moves.map(m=>[m.id,m.lvl]),G.Game.player.mods.cards])'
    const before=await ev(snapshot)
    await click('.choice')
    await screen('run')
    assert.notEqual(await ev(snapshot),before)
    // Fast-forward the existing clock only. The normal fixed-step loop spawns
    // a boss and closes the run at the end of the final overtime window.
    for(let i=0;i<5;i++){
      await ev('G.Game.st.time=G.Enemies.BOSS_SLOTS['+i+'].at')
      await until('G.Game.st.boss==='+(i+1)+' && G.EnemyMgr.list.filter(e=>e.boss && e.hp>0 && e.c.boss && e.c.rarity===5).length==='+(i+1))
    }
    await ev('G.Game.st.time=G.Enemies.BOSS_SLOTS.at(-1).at+60')
    await screen('end')
    assert.equal(await ev('G.DB.save.stats.runs'),1)
    await click('#home'); await screen('menu')
    console.log('  '+id+'    | '+name.padEnd(17)+' | PASS      | PASS      | PASS     | PASS   | PASS  | PASS')
  }
  current='additional runs'
  // Test every terrain painter, a full ascension and the shop UI in live Chrome.
  for(let i=1;i<5;i++){
    await ev('G.Game.start(G.FIRST_PARTNER['+i+'],G.Regions.ALL['+i+'])')
    await until('G.Game.st.time>.15 && G.EnemyMgr.list.length>0')
    await shot('plane-'+i)
    await ev('G.Game.finish()')
    await click('#home')
  }
  await ev('G.Game.start(G.FIRST_PARTNER[0],G.Regions.ALL[0]); G.Game.player.gold=50; G.Game.grantLevels(7)')
  for(let i=0;i<7;i++){await screen('levelup'); await click('.choice')}
  await until('G.Game.player.dex===G.Game.player.chain[2] && G.Game.player.chain.slice(1).every(d=>G.DB.save.owned.includes(d))')
  await click('#shop'); await screen('relics')
  await click('.relics .grid button')
  assert.equal(await ev('Object.keys(G.Game.player.items).length'),1)
  await click('#pause'); await click('#retire'); await click('#home')
  console.log('PASS extras | 5 planes, champion ascension, Soul Orb purchase')
  current='touch'
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await send('Emulation.setTouchEmulationEnabled',{enabled:true})
  async function tap(selector){
    const point=await ev(`(()=>{const el=document.querySelector('${selector}'); el.scrollIntoView({block:'center'}); const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  await tap('#credits')
  await until('document.querySelector("dialog").open')
  assert(await ev('document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth'))
  await tap('dialog button')
  await until('!document.querySelector("dialog").open')
  await shot('touch-menu')
  await tap('#play')
  await screen('pick')
  assert(await ev('document.querySelector("main").scrollWidth<=innerWidth'))
  await shot('touch-pick')
  await tap('.pick [data-dex]')
  await screen('planes')
  assert(await ev('document.querySelector("main").scrollWidth<=innerWidth'))
  await shot('touch-planes')
  await tap('#plains')
  await screen('run')
  await until('G.Game.st.time>.2')
  assert(await ev('document.querySelector("#hud").scrollWidth<=innerWidth && [...document.querySelectorAll("#hud>*")].every(e=>e.scrollWidth<=e.clientWidth)'))
  await shot('touch-hud')
  await tap('#pause');await screen('paused')
  assert(await ev(`document.querySelector('.paused').textContent.includes(G.Game.st.plane.blessing.desc) &&
    G.Game.player.creature.keywords.every(k=>document.querySelector('.paused .traits').textContent.includes(G.Keywords.traits[k].summary))`))
  await tap('#retire');await screen('end')
  await tap('#home');await screen('menu')
  console.log('PASS touch | Credits, menu, starter, planes and HUD fit at 390 x 844')
  current='boss presentation'
  const name=await ev(`(()=>{
    G.Game.start(3,G.Regions.BY.peaks)
    const st=G.Game.st
    st.spawn=10
    st.boss=2
    const boss=new G.Enemy(G.getCreature(56),180,0,G.Enemies.BOSS_SLOTS[1],true,1)
    G.EnemyMgr.list.push(boss)
    G.BossCombat.enter(boss)
    return boss.c.name
  })()`)
  await until('document.querySelector(".boss-hud img")?.naturalWidth===40')
  assert((await ev('document.querySelector(".boss-hud").textContent')).includes(name))
  await ev('G.EnemyMgr.list[0].hp=G.EnemyMgr.list[0].maxHp/2;G.EnemyMgr.list[0].hurt(5)')
  await until('document.querySelector(".boss-hud.enraged")?.textContent.includes("PHASE II")')
  assert(await ev('[...document.querySelectorAll("#hud, #hud > *, .boss-title")].every(e=>e.scrollWidth<=e.clientWidth)'))
  await shot('touch-boss')
  await ev('G.EnemyMgr.list[0].hp=1;G.EnemyMgr.list[0].hurt(1000)')
  await screen('relics')
  assert.equal(await ev('document.querySelector(".relics h2").textContent'),'Boss Relic Chest')
  assert((await ev('document.querySelector(".relics p").textContent')).includes(name))
  assert(await ev(`document.querySelectorAll('.relics .grid button').length===3 &&
    [...document.querySelectorAll('.relics .grid small')].every(e=>/^(rare|epic|legendary) /.test(e.textContent))`))
  await tap('.relics .grid button')
  await until('Object.keys(G.Game.player.items).length===1')
  assert.equal(await ev('G.Game.player.gold'),70)
  await ev('G.Game.finish()')
  await tap('#home');await screen('menu')
  console.log('PASS boss UI | portrait, mobile phase bar, named chest, rare-or-better loot and free choice')
  current='offline reload'
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await send('Page.reload')
  await wait(350)
  await until('!!document.querySelector("#play") && window.G?.DB?.save.stats.runs>=6')
  assert(await ev('!!navigator.serviceWorker.controller && !navigator.onLine'))
  await tap('#best')
  await screen('bestiary')
  await until('document.images.length===G.DEX.length && [...document.images].every(i=>i.naturalWidth===40)')
  assert(await ev('document.querySelector(".owned") && document.querySelector(".locked") && document.querySelector("main").scrollWidth<=innerWidth'))
  console.log('PASS offline | reload, saved progress and Bestiary')
}
try { await browser(test) } catch(e) {console.error('FAIL '+current); throw e}
