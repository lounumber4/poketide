import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {serve} from './serve.mjs'
import {mockApi} from './mock-api.mjs'

const output=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts','m5-upgrade-hover')
mkdirSync(output,{recursive:true})
const api=mockApi(),server=await serve(0,api)
const origin='http://manatide.localhost:'+server.address().port
const errors=[]
let browser
async function open(width,height,touch=false) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.addInitScript(()=>{window.__MANATIDE_API_URL=location.origin})
  await page.goto(origin)
  await page.waitForFunction(()=>window.G?.UI?.screen)
  await page.evaluate(()=>G.DB.replace({onboardingSeen:true,settings:{sound:false,sfxVolume:0,musicVolume:0}}))
  return page
}

// Real offers, including a two-way trade, a learned skill and an empty lane.
async function draw(page) {
  return page.evaluate(async()=>{
    const {Game,UI,Moves,LevelUp}=G
    Game.start(1004,G.Regions.BY.plains)
    Game.active=false
    const p=Game.player,m=p.signature
    while(p.level<4) p.levelUp()
    Moves.levelUp(m)
    Moves.learn(p,Moves.BY_ID['helio-thread'])
    p.choices=4
    p.bans=p.rerolls=1
    const random=Math.random
    let rows
    try {
      Math.random=()=>0
      rows=LevelUp.offer(p)
    } finally {Math.random=random}
    UI.level(rows)
    await document.querySelector('.tree-root img').decode()
    await document.fonts.ready
    return {names:rows.map(r=>r.title),ids:rows.map(r=>r.id),effect:rows[0].after,
      owned:m.def.tiers[0].desc,evo:m.def.evolution,pair:p.creature.relics[0].name}
  })
}
const state=page=>page.evaluate(()=>{
  const p=G.Game.player
  return [G.UI.screen,p.level,p.moves.map(a=>[a.id,a.lvl,a.branch?.name]),p.items,p.mods.cards,
    [...p.banned],p.bans,p.rerolls,p.ultimate.quick,p.signature.evolved]
})
const shot=(page,name)=>page.screenshot({path:resolve(output,name+'.png')})
const first='.choice[aria-keyshortcuts="1"]'
const locked='[aria-label="Signature"] .tree-slot:last-child .locked'
const owned='[aria-label="Signature"] .tree-slot:first-child .taken'
async function fit(page) {
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
    'main, .levelup section, .upgrade-tree, .tree-board, .tree-sheet, .offer-detail, .tree-root'
  )].filter(e=>e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1).map(e=>e.className)),[])
}
async function desktop() {
  const page=await open(1280,800)
  const data=await draw(page),before=await state(page)
  const tip=page.getByRole('tooltip'),card=page.locator('.offer-detail')
  const tile=page.locator(first),evo=page.locator(locked)
  assert.equal(await page.locator('.tree-sheet').isVisible(),false)
  assert.equal(await card.count(),0)
  assert((await page.locator('.tree-board').boundingBox()).width>1280*.92)
  await fit(page)
  await shot(page,'1-desktop-tree-idle-1280')
  async function checkTip(node) {
    await tip.waitFor()
    assert.equal(await tip.evaluate(e=>getComputedStyle(e).pointerEvents),'none')
    const r=await tip.boundingBox(),b=await node.boundingBox()
    assert(r.x>=0 && r.y>=0 && r.x+r.width<=1280 && r.y+r.height<=800)
    assert(r.x>=b.x+b.width || r.x+r.width<=b.x || r.y>=b.y+b.height || r.y+r.height<=b.y)
    assert.equal(await page.locator('.offer-pick').count(),0)
    await fit(page)
  }
  await tile.hover()
  await checkTip(tile)
  assert.equal(await card.locator('strong').innerText(),data.names[0])
  assert.equal(await card.locator('.offer-effect').innerText(),data.effect)
  assert.equal(await card.locator('.offer-number').innerText(),'1')
  assert.match(await card.innerText(),/Thrust reach.*→/)
  assert.match(await card.innerText(),/Cost .*arc/)
  await shot(page,'2-desktop-tree-hover-available-1280')
  await page.mouse.move(2,2)
  assert.equal(await tip.count(),0)
  await page.locator(owned).hover()
  assert.match(await tip.innerText(),/Owned/)
  assert((await tip.innerText()).includes(data.owned))
  await evo.hover()
  await checkTip(evo)
  assert.equal(await evo.getAttribute('aria-disabled'),'true')
  // The left-hand position would hide both gold branches. Flip below.
  const b=await evo.boundingBox()
  assert((await tip.boundingBox()).y>=b.y+b.height)
  const text=await tip.innerText()
  for(const s of [data.evo.name,data.evo.desc.split(' With ')[0],'Locked','Signature Lv 3',data.pair,'second boss chest'])
    assert(text.includes(s),s)
  await shot(page,'3-desktop-tree-hover-locked-1280')
  // Use real coordinates because Playwright skips aria-disabled controls.
  await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await page.mouse.move(3,3)
  await evo.blur()
  await evo.focus()
  assert.equal(await tip.locator('strong').innerText(),data.evo.name)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  assert.deepEqual(await state(page),before)
  await evo.blur()
  assert.equal(await tip.count(),0)
  const nodes=await page.locator('.tree-node').all()
  assert.equal(nodes.length,42)
  for(const node of nodes) {
    await node.hover()
    await checkTip(node)
    if(await node.getAttribute('aria-disabled')) assert.match(await card.innerText(),/Locked|Owned/)
  }
  assert.deepEqual(await state(page),before)
  await tile.click()
  assert.equal(await page.evaluate(()=>G.UI.screen),'run')
  assert.equal(await page.evaluate(()=>G.Game.player.signature.branch.name),data.names[0])
  await page.mouse.move(2,2)
  await draw(page)
  await page.keyboard.press('ArrowRight')
  assert.equal(await tip.locator('strong').innerText(),data.names[0])
  await page.keyboard.press('ArrowDown')
  assert.equal(await tip.locator('strong').innerText(),data.names[1])
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>G.Game.player.signature.branch.name),data.names[1])
  const next=await draw(page)
  await page.keyboard.press('4')
  assert(await page.evaluate(id=>G.Game.player.moves.some(a=>a.id===id),next.ids[3]))
  await page.mouse.move(2,2)
  const ban=await draw(page)
  await page.getByRole('button',{name:/Ban ·/}).click()
  await page.keyboard.press('1')
  assert.equal(await page.evaluate(()=>G.Game.player.bans),1)
  const spell=page.locator('.choice[aria-keyshortcuts="4"]')
  await spell.hover()
  assert.equal(await tip.locator('strong').innerText(),ban.names[3])
  await spell.click()
  assert.deepEqual(await page.evaluate(()=>[G.UI.screen,G.Game.player.bans,...G.Game.player.banned]),['levelup',0,ban.ids[3]])
  await page.close()
  console.log('PASS desktop | full board, 42 hover positions, locked input, click, arrows, Enter and digit')
}

async function mobile(width,height) {
  const page=await open(width,height,true)
  const data=await draw(page),before=await state(page)
  const tap=async selector=>{
    const r=await page.locator(selector).boundingBox()
    await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
  }
  const card=page.locator('.tree-sheet .offer-detail'),pick=page.locator('.offer-pick')
  await tap(locked)
  assert.match(await card.innerText(),/Locked/)
  assert((await card.innerText()).includes(data.evo.name))
  assert((await card.innerText()).includes(data.pair))
  assert.equal(await pick.count(),0)
  await fit(page)
  await tap(owned)
  assert.match(await card.innerText(),/Owned/)
  assert.equal(await pick.count(),0)
  await tap('.choice[aria-keyshortcuts="2"]')
  assert.equal(await card.locator('strong').innerText(),data.names[1])
  assert.equal(await pick.innerText(),'Choose Upgrade')
  assert.deepEqual(await state(page),before)
  await fit(page)
  if(width===390) await shot(page,'4-mobile-tree-preview-390')
  await pick.tap()
  assert.equal(await page.evaluate(()=>G.UI.screen),'run')
  assert.equal(await page.evaluate(()=>G.Game.player.signature.branch.name),data.names[1])
  const next=await draw(page)
  await page.getByRole('button',{name:/Ban ·/}).tap()
  await tap(locked)
  assert.equal(await pick.count(),0)
  await page.keyboard.press('1')
  assert.equal(await page.evaluate(()=>G.Game.player.bans),1)
  await tap('.choice[aria-keyshortcuts="4"]')
  assert.equal(await pick.innerText(),'Ban Spell')
  assert.equal(await page.evaluate(()=>G.Game.player.bans),1)
  await pick.tap()
  assert.deepEqual(await page.evaluate(()=>[G.UI.screen,G.Game.player.bans,...G.Game.player.banned]),['levelup',0,next.ids[3]])
  if(width===390) {
    // Longest evolution explanation includes an ascended support synergy.
    await page.setViewportSize({width:375,height:667})
    await page.evaluate(()=>{
      const p=G.Game.player
      while(!p.moves[1].ascended) G.Moves.levelUp(p.moves[1])
      G.UI.level()
    })
    await tap(locked)
    assert((await card.innerText()).includes(data.evo.desc))
    assert.equal(await pick.count(),0)
    await fit(page)
  }
  await page.close()
  console.log('PASS touch',width+'×'+height,'| fit, inspect locked and owned, preview, confirm, ban')
}

try {
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--headless=new','--mute-audio']})
  await desktop()
  await mobile(390,844)
  await mobile(1024,768)
  assert.deepEqual(errors,[])
  assert(!api.calls.some(c=>c.method!=='GET'))
  console.log('PASS 0 console errors or page errors')
} finally {
  await browser?.close()
  server.close()
  api.close()
}
