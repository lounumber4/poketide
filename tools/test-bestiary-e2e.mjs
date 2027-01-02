// Run against the installed Chrome and a loopback-only account fixture.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import {serve} from './serve.mjs'

const output=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts/bestiary')
mkdirSync(output,{recursive:true})
const user={id:'practice',email:'practice@example.test'}
const diagnostics={consoleErrors:[],pageErrors:[],failedRequests:[],writes:[],external:[]}
const server=await serve(0,{handle(req,res){
  if(req.method!=='GET' || req.url!=='/api/me') diagnostics.writes.push(req.method+' '+req.url)
  res.writeHead(200,{'Content-Type':'application/json'})
  res.end(JSON.stringify({user,save:{}}))
}})
const origin='http://manatide.localhost:'+server.address().port
let browser
try {
  browser=await chromium.launch({headless:true,args:['--mute-audio'],channel:'chrome'})
  const context=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true,isMobile:true})
  context.on('request',r=>{
    if(!r.url().startsWith(origin+'/')) diagnostics.external.push(r.url())
    if(!['GET','HEAD'].includes(r.method())) diagnostics.writes.push(r.method()+' '+r.url())
  })
  context.on('requestfailed',r=>diagnostics.failedRequests.push(r.url()+' '+r.failure().errorText))
  context.on('response',r=>{if(r.status()>=400) diagnostics.failedRequests.push(r.status()+' '+r.url())})
  const page=await context.newPage()
  page.on('console',m=>{if(m.type()==='error') diagnostics.consoleErrors.push(m.text())})
  page.on('pageerror',e=>diagnostics.pageErrors.push(e.stack))
  page.setDefaultTimeout(12000)
  await page.addInitScript(user=>{
    window.__MANATIDE_API_URL=location.origin
    localStorage.setItem('manatide.session',JSON.stringify({user,token:'local-fixture'}))
  },user)
  const ev=fn=>page.evaluate(fn)
  const wait=fn=>page.waitForFunction(fn)
  const click=s=>page.locator(s).click()
  const tab=name=>page.getByRole('button',{name,exact:true}).click()
  const ready=()=>ev(async()=>{
    await document.fonts.ready
    await Promise.all(Array.from(document.images,img=>img.decode()))
  })
  async function fit() {
    await ready()
    const clipped=await ev(()=>Array.from(document.querySelectorAll('main,main *,#hud,#hud *'))
      .filter(e=>e.clientWidth && (e.scrollWidth>e.clientWidth+1 ||
        (e.matches('button') && e.scrollHeight>e.clientHeight+2)))
      .map(e=>[e.id||e.className||e.tagName,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]))
    assert.deepEqual(clipped,[])
    assert(await ev(()=>document.querySelector('main').scrollHeight<=innerHeight))
  }
  async function shot(name) {
    await fit()
    await page.screenshot({path:resolve(output,name+'.png')})
    console.log('Captured',name,page.viewportSize())
  }
  const build=()=>ev(()=>{
    const p=G.Game.player
    return {level:p.level,hp:p.maxHp,attack:p.atk,items:p.items,tier:p.signature.lvl,
      evolved:!!p.signature.evolved,branch:p.signature.branch?.name,quick:p.ultimate.quick,
      skills:p.moves.slice(1).map(m=>[m.id,m.lvl,!!m.ascended])}
  })
  const duel=()=>ev(()=>{
    const {target:e,streak}=G.Game.st.arena
    return {dex:e.dex,maxHp:e.maxHp,damage:e.damage,streak,total:G.Bestiary.total(e.dex)}
  })
  const clear=()=>ev(()=>!G.Game.st && !G.Game.player && !G.Game.active &&
    !G.EnemyMgr.list.length && !G.Projectiles.all().length && !G.Hazards.zones.length &&
    !G.Combat.fieldCount && !G.Audio.inspect().music && document.querySelector('#field').hidden &&
    !document.querySelector('.arena-hud'))
  await page.goto(origin)
  await page.waitForSelector('#bestiary')
  await ev(()=>navigator.serviceWorker.ready.then(()=>true))
  const before=await ev(()=>G.DB.snapshot())
  assert(await ev(()=>!G.DevMode.enabled && G.Auth.isSignedIn()))
  await click('#bestiary')
  assert.deepEqual(await page.locator('[data-plane] strong').allTextContents(),
    ['Sunlit Plains','Sapphire Shoals','Dreadmire Swamp','Cinderfang Peaks','Elderwood Forest'])
  assert.equal(await page.locator('[data-champion]').count(),5)
  assert.equal(await page.locator('[data-plane] span:text-is("0 killed")').count(),5)
  await click('[data-plane=peaks]')
  await click('[data-champion="1004"]')
  await ready()
  assert.equal(await page.locator('.arena-kills').count(),35)
  await shot('01-bestiary-plane-picker-desktop')
  await click('#enter-arena')
  await wait(()=>G.Game.st.time>.25)
  assert(await ev(()=>{
    const {st,player}=G.Game
    return st.plane.id==='peaks' && st.arena.target.dex===7 && G.Audio.inspect().music>0 &&
      !G.Routes.nearby(0,0,600).length && !G.World.landmark(0,0) && !G.Chests.active.length &&
      !G.Environment.walls.size && !G.Environment.traps.length && !G.Environment.embers.length &&
      !G.Hazards.zones.length && G.EnemyMgr.list.length===1 && !st.boss && !st.landing &&
      st.peakDepth===1 && G.Environment.speed(player)===1 && !document.querySelector('#depth-badge')
  }))
  await page.keyboard.press('Escape')
  const t=await ev(()=>G.Game.st.time)
  await page.waitForTimeout(120)
  assert.equal(await ev(()=>G.Game.st.time),t)
  assert.equal(await ev(()=>G.Audio.inspect().music),0)
  const base=await build()
  await click('#level-up')
  const two=await build()
  assert(two.level===2 && two.hp>base.hp && two.attack>base.attack)
  await click('#level-max')
  const full=await build()
  assert(full.level===25 && full.tier===3 && full.evolved && full.quick && full.skills.length===3 &&
    full.skills.every(s=>s[2]) && full.hp>two.hp && full.attack>two.attack)
  await click('#level-down')
  assert.equal((await build()).level,24)
  await tab('Skills')
  await click('[aria-label="Decrease Strike"]')
  assert(!(await build()).skills[0][2])
  await page.locator('select[aria-label=Strike]').selectOption('flint-sweep')
  assert.equal((await build()).skills[0][0],'flint-sweep')
  await tab('Training')
  await click('[aria-label="Increase Resolve"]')
  assert.equal((await build()).hp,full.hp+18)
  await click('[aria-label="Decrease Resolve"]')
  await click('#level-reset')
  assert.deepEqual(await build(),base)
  await tab('Signature')
  await click('[aria-label="Increase tier"]')
  await click('button[data-node=branch]:has-text("Keen Edge")')
  assert.equal((await build()).branch,'Keen Edge')
  await click('[aria-label="Decrease tier"]')
  assert.deepEqual(await build(),base)
  await click('#level-up')
  await page.locator('[data-node=branch]').last().click()
  const chosen=await build()
  await tab('Wandering')
  await ready()
  assert.equal(await page.locator('[data-monster]').count(),1)
  await click('[data-monster="114"]')
  await page.keyboard.press('p')
  await wait(()=>G.Game.active && G.Game.st.time>.3 && G.Game.st.arena.target.boss)
  assert.equal((await duel()).dex,114)
  await ev(()=>{
    const e=G.Game.st.arena.target
    G.Spawner.minion(e,0,0)
    G.Projectiles.spawn({friendly:false,x:240,y:80,life:5,vx:0,vy:0})
    G.Hazards.zone(G.Game.player,50,50,30,10,null,4)
    G.UI.pause()
  })
  await tab('Bosses')
  await ready()
  await click('[data-monster="56"]')
  // The 5.0 arrival telegraph owns the pending boss until it lands.
  assert.equal(await page.locator('#resume').innerText(),'Start duel')
  assert(await ev(()=>G.Game.st.arena.target.pending && G.Game.st.landing?.dex===56 &&
    !G.Projectiles.all().length && !G.Hazards.zones.length && !G.EnemyMgr.list.length))
  await click('#resume')
  await wait(()=>G.Game.active && G.EnemyMgr.list.includes(G.Game.st.arena.target))
  assert(await ev(()=>G.Game.st.arena.target.boss && !G.Projectiles.all().length &&
    !G.Hazards.zones.length && G.EnemyMgr.list.length===1))
  await page.keyboard.press('Escape')
  await tab('Mini-Bosses')
  await ready()
  await click('[data-monster="175"]')
  await shot('02-bestiary-pause-controls-desktop')
  const first=await duel()
  assert.equal(first.streak,0)
  await click('#resume')
  await wait(()=>G.Game.st.time>.22)
  await ev(()=>G.Game.st.arena.target.hurt(1e7))
  await wait(()=>G.Game.st.arena.result==='win')
  await wait(()=>!G.Game.st.arena.delay && G.Game.st.arena.streak===1)
  const next=await duel()
  assert.equal(next.total,1)
  assert.equal(next.maxHp,first.maxHp*1.1)
  assert.equal(next.damage,first.damage*1.1)
  assert.match(await page.locator('.arena-record').innerText(),/Streak 1\s*·\s*\+10%\s*Total killed: 1/)
  // Windup age stops advancing during the charge (1.15 / 6 seconds).
  await wait(()=>{
    const f=G.Game.st.arena.target.intent
    return f?.kind==='charge' && f.age>=f.wind && f.progress>0
  })
  await shot('03-bestiary-arena-combat-desktop')
  await ev(()=>{const p=G.Game.player;p.hp=0;p.dead=true})
  await wait(()=>G.Game.st.arena.result==='loss')
  assert.match(await page.locator('.arena-banner').innerText(),/Respawning/)
  await wait(()=>!G.Game.st.arena.delay)
  assert(await ev(()=>G.UI.screen==='arena' && G.Game.active && !G.Game.st.over &&
    G.Game.player.hp===G.Game.player.maxHp && !G.Game.player.dead))
  assert.deepEqual(await build(),chosen)
  assert.deepEqual(await duel(),{...first,total:1})
  await page.keyboard.press('p')
  await tab('Regulars')
  await ready()
  await click('[data-monster="51"]')
  await click('#level-max')
  await click('#resume')
  await wait(()=>G.Bestiary.total(51)===1)
  await click('#pause')
  await click('#change-plane')
  assert(await clear())
  await ready()
  assert.equal(await page.locator('[data-plane=peaks] span').innerText(),'2 killed')
  await click('[data-plane=tides]')
  await ready()
  await click('#enter-arena')
  await wait(()=>G.Game.st.time>.25)
  assert(await ev(()=>G.Game.st.plane.id==='tides' && G.Environment.speed(G.Game.player)===1 &&
    G.Game.player.attackRate===1 && G.Audio.inspect().music>0))
  await click('#pause')
  await click('#arena-menu')
  assert(await clear())
  assert.deepEqual(await ev(()=>G.DB.snapshot()),before)
  console.log('PASS desktop | pause, builds, bosses, cleanup, scaling, death, actual auto-attack kill, plane change')
  await page.setViewportSize({width:390,height:844})
  await page.reload()
  await page.tap('#bestiary')
  await page.tap('[data-plane=peaks]')
  await fit()
  assert.equal(await page.locator('[data-plane=peaks] span').innerText(),'2 killed')
  assert.equal(await page.locator('[data-monster="51"] .arena-kills').innerText(),'1')
  await page.tap('[data-champion="1001"]')
  await tab('Bosses')
  await fit()
  assert.equal(await page.locator('[data-monster]').count(),6)
  assert(await ev(()=>{
    const list=document.querySelector('.arena-list')
    return list.scrollHeight<=list.clientHeight
  }))
  await page.tap('[data-monster="114"]')
  assert.equal(await page.locator('.arena-summary b').innerText(),'Sylvara vs Firmament Titan')
  await tab('Mini-Bosses')
  await ready()
  assert.equal(await page.locator('[data-monster="175"] .arena-kills').innerText(),'1')
  await page.tap('[data-monster="175"]')
  await page.tap('#enter-arena')
  await wait(()=>G.Game.st.time>.15)
  await page.tap('#pause')
  await fit()
  await tab('Champion')
  await fit()
  await page.tap('#level-up')
  assert.equal((await build()).level,2)
  await page.tap('#resume')
  await wait(()=>G.Game.st.time>.5)
  await shot('04-bestiary-arena-mobile')
  const x=await ev(()=>G.Game.player.x)
  const session=await context.newCDPSession(page)
  for(const [type,touchPoints] of [['touchStart',[{x:160,y:500}]],['touchMove',[{x:260,y:500}]]])
    await session.send('Input.dispatchTouchEvent',{type,touchPoints})
  await page.waitForFunction(x=>G.Game.player.x>x+10,x)
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await wait(()=>G.Input.axis()[0]===0)
  await session.detach()
  await page.waitForTimeout(150)
  await page.tap('#pause')
  assert.equal(await ev(()=>G.UI.screen),'arena-pause')
  await page.tap('#arena-menu')
  assert(await clear())
  assert.deepEqual(await ev(()=>G.DB.snapshot()),before)
  await page.waitForTimeout(450)
  console.log('PASS mobile | persisted counts, panel fit, touch controls, drag movement and teardown')
  for(const rows of Object.values(diagnostics)) assert.deepEqual(rows,[])
  console.log('PASS 0 console errors, 0 page errors, 0 failed requests, 0 writes, 0 external requests')
} finally {
  console.log(JSON.stringify(diagnostics))
  await browser?.close()
  server.close()
}
