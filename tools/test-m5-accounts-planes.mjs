import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {browser} from './browser.mjs'

const credit=readFileSync('LICENSE','utf8').split('\n').find(l=>l.includes('by Mnilax (')).trim()
const a='a-long-address-for-testing-account-truncation-on-small-screens@example.test'
const b='second@example.test'
const ids=['plains','tides','bog','peaks','wilds']
const names=['Sunlit Plains','Sapphire Shoals','Dreadmire Swamp','Cinderfang Peaks','Elderwood Forest']
const thresholds=[0,5,10,15,10]

// browser() mounts the Worker with an in-memory D1 adapter on the local HTTP server.
await browser(async({send,evaluate:ev,wait,api})=>{
  const click=selector=>ev('document.querySelector('+JSON.stringify(selector)+').click()')
  const openHiddenPage=id=>ev('document.querySelector(".menu nav #'+id+'[hidden]:disabled").onclick()')
  async function until(test,label) {
    for(let i=0;i<200;i++) {
      if(await test()) return
      await wait(30)
    }
    throw Error('Timed out waiting for '+label+' | '+await ev('document.querySelector("#auth-error")?.textContent'))
  }
  const screen=id=>until(()=>ev('window.G?.UI?.screen==='+JSON.stringify(id)),id)
  async function fit() {
    const name=await ev('G.UI.screen')
    for(const [width,height] of [[390,844],[844,390],[1280,800]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
      const overflow=await ev(`document.fonts.ready.then(()=>[...document.querySelectorAll(
        'html,body,main,main *,dialog[open],#hud,#hud>*'
      )].filter(e=>e.clientWidth && e.id!=='account-email' && e.scrollWidth>e.clientWidth)
        .map(e=>[e.id||e.className||e.tagName,e.scrollWidth,e.clientWidth]))`)
      assert.deepEqual(overflow,[],name+' overflow at '+width+'x'+height+' '+JSON.stringify(overflow))
      if(name==='auth') assert(await ev(`['#auth-credits','#auth-submit'].every(selector=>{
        const r=document.querySelector(selector).getBoundingClientRect()
        return r.width>0 && r.top>=0 && r.bottom<=innerHeight
      })`),'gate controls outside '+width+'x'+height)
      if(name==='menu') assert(await ev(`document.querySelector('main').scrollHeight<=innerHeight &&
        getComputedStyle(document.querySelector('#account-email')).textOverflow==='ellipsis'`))
    }
  }
  async function submit(email,create,optIn=false) {
    await click(create?'#auth-tab-register':'#auth-tab-login')
    await ev(`document.querySelector('#auth-email').value=${JSON.stringify(email)}
      document.querySelector('#auth-password').value='a-local-fixture'`)
    if(optIn) await click('#auth-marketing')
    await click('#auth-submit')
    await screen('menu')
    assert.equal(await ev('document.querySelector("#account-email").textContent'),email)
    assert(await ev('G.Auth.isSignedIn() && !!G.Auth.getSession().token && G.Auth.getSession().cachedAt>0'))
  }
  async function logout() {
    await click('#sign-out')
    await screen('auth')
    assert(await ev(`!G.Auth.isSignedIn() && !localStorage.getItem('manatide.session') &&
      !localStorage.getItem('manatide.save') && !G.DB.hasProgress(G.DB.save) && G.DB.save===window.original`))
  }
  async function planes() {
    await click('#play')
    await click('.pick [data-dex]')
    await click('#choose-champion')
    await screen('planes')
    return ev(`[...document.querySelectorAll('.planes .grid button')].map(el=>({
      name:el.querySelector('strong').textContent,disabled:el.disabled,cta:el.querySelector('.cta').textContent,
      record:el.querySelector('.record').textContent
    }))`)
  }
  const open=()=>ev('G.Regions.ALL.map((_,i)=>G.Regions.open(i))')
  const load=()=>ev('JSON.parse(localStorage.getItem("manatide.save."+G.Auth.getUser().id))')
  const puts=()=>api.calls.filter(c=>c.method==='PUT' && c.path==='/api/save').length
  assert.equal(await ev('G.UI.screen'),'auth')
  assert.equal(await ev('localStorage.length'),0)
  assert(await ev('window.original=G.DB.save; !G.DB.hasProgress(window.original)'))
  await fit()
  await click('#auth-credits')
  assert(await ev('document.querySelector("dialog#credits").open && !G.Auth.isSignedIn()'))
  assert.equal(await ev('document.querySelector("#credits p").textContent'),credit)
  assert.deepEqual(await ev('[...document.querySelectorAll("#credits a")].map(a=>a.href)'),credit.match(/https:[^ )]+/g))
  await click('#credits button')
  await click('#auth-tab-register')
  assert(await ev('!document.querySelector("#auth-marketing").checked'))
  await fit()
  assert.equal(api.calls.length,0)
  console.log('PASS account gate | public credits, exact attribution, both links and both tabs at all three sizes')

  await submit(a,true,true)
  const user=await ev('G.Auth.getUser()')
  assert(user.marketingOptIn && !user.addonUnlocked && user.realmId==='default')
  assert.equal(api.save(a),null)
  await fit()
  // Champion levels cannot open planes.
  await ev('G.DB.save.best.plains=99')
  assert.deepEqual(await planes(),names.map((name,i)=>({
    name,disabled:i>0,record:'Best: —',
    cta:i?'Locked · Reach Depth Lv. '+thresholds[i]+' on '+names[i-1]:'Enter →'
  })))
  await fit()
  assert.equal(await ev('G.Regions.requirement(0)'),null)
  for(let i=1;i<ids.length;i++) {
    const depth=thresholds[i]
    const record=n=>ev(`(()=>{
      const r=G.Regions.recordDepth('${ids[i-1]}',${n})
      return [r.newBest,r.unlockedPlane?.id||null,r.bestDepth,G.Regions.open(${i})]
    })()`)
    assert.deepEqual(await record(depth-1),[true,null,depth-1,false])
    if(i===1) {
      // Flush the preceding depth edit so writes during the demo are attributable.
      assert(await ev('G.Auth.syncNow()'))
      const before=puts()
      await click('#plains')
      await screen('demo')
      await wait(850)
      assert.equal(puts(),before)
      assert.equal((await load()).owned.length,0)
      await click('#demo-skip')
      await screen('run')
      // Move across the first boundary in one actual simulation step.
      assert(await ev(`(()=>{
        const {player,st}=G.Game
        st.spawn=60
        player.x=4*G.Chests.levelSize-.1
        G.Game.tick(1/60,[1,0])
        G.Game.draw()
        player.x=0
        G.Game.draw()
        const toast=document.querySelector('.plane-unlock')
        return toast?.textContent.includes('Plane Unlocked: Sapphire Shoals!') &&
          getComputedStyle(toast).pointerEvents==='none' && st.peakDepth===5 && G.Regions.open(1)
      })()`))
      await fit()
      assert.equal((await load()).bestDepthByPlane.plains,5)
      await until(()=>api.save(a)?.bestDepthByPlane.plains===5,'in-run upload')
      assert(puts()>0)
      await click('#pause')
      await click('#retire')
      assert.equal(await ev(`[...document.querySelectorAll(".end .run-totals>div")].find(el=>el.firstChild.textContent==="Best depth").lastChild.textContent`),'Lv. 5')
      await click('#home')
      assert.deepEqual((await planes()).map(p=>p.disabled),[false,false,true,true,true])
      await fit()
      await click('#back')
      await click('#back')
    } else assert.deepEqual(await record(depth),[true,ids[i],depth,true])
    assert.deepEqual(await record(depth),[false,null,depth,true])
    assert.deepEqual(await record(depth-1),[false,null,depth,true])
  }
  const progress={plains:5,tides:10,bog:15,peaks:10,wilds:0}
  await until(()=>api.save(a)?.bestDepthByPlane.peaks===progress.peaks,'cloud unlocks')
  assert.deepEqual(api.save(a).bestDepthByPlane,progress)
  assert.equal(api.save(a).stats.runs,1)
  assert.equal(api.save(a).owned.length,1)
  assert(await ev('window.original===G.DB.save'))
  console.log('PASS depth unlocks | four transitions, locked requirements, live callout, peak after retreat, cached and uploaded')

  await openHiddenPage('missions')
  await click('.goals .grid button')
  await click('#back')
  await logout()
  assert.deepEqual(api.save(a).claimed,['First crossing'])
  await submit(b,true)
  assert.equal(api.save(b),null)
  assert.equal((await load()).bestDepthByPlane.plains,0)
  assert.deepEqual(await open(),[true,false,false,false,false])
  assert(await ev('!G.DB.hasProgress(G.DB.save) && !G.Auth.getUser().marketingOptIn'))
  await openHiddenPage('sanctum')
  await click('#upgrade-hp')
  await click('#back')
  await openHiddenPage('summon')
  await click('#summon-plains')
  await click('#back')
  await click('#back')
  await until(()=>api.save(b)?.owned.length===1,'upgrade and summon upload')
  assert.equal(api.save(b).levels.hp,1)
  // Sign out with a second commit queued behind an in-flight PUT.
  await ev(`G.Settings.set("musicVolume",0.2)
    G.Auth.syncNow()
    G.Settings.set("sound",false)`)
  await logout()
  assert.equal(api.save(b).settings.sound,false)
  assert.equal(api.save(b).settings.musicVolume,.2)
  assert.equal(api.save(b).claimed.length,0)
  // Force a real server restore by removing A's scoped cache.
  await ev(`localStorage.removeItem('manatide.save.${user.id}')`)
  await submit(a,false)
  assert.deepEqual(await open(),[true,true,true,true,true])
  assert.deepEqual((await load()).bestDepthByPlane,progress)
  assert(await ev('G.Settings.get("sound") && window.original===G.DB.save'))
  assert.equal(api.calls.filter(c=>c.path==='/api/auth/logout').length,2)
  assert.equal(await ev('G.DB.save.levels.hp||0'),0)
  console.log('PASS account switch | mission, upgrade, summon, settings, queued saves, server restore and stable save reference')

  await until(()=>ev('!!navigator.serviceWorker.controller'),'offline cache')
  const network=offline=>send('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:0,uploadThroughput:0})
  async function reload() {
    await ev('window.beforeReload=true')
    await send('Page.reload')
    await until(()=>ev('!window.beforeReload && !!window.G?.UI'),'reload')
  }
  await network(true)
  await reload()
  await screen('menu')
  assert.deepEqual(await ev('G.Auth.restore()'),{authenticated:true,online:false})
  assert.deepEqual((await load()).bestDepthByPlane,progress)
  await ev('G.Regions.recordDepth("wilds",8)')
  assert.equal(await ev('G.Auth.syncNow()'),false)
  assert.equal(api.save(a).bestDepthByPlane.wilds,0)
  await reload()
  assert.equal((await load()).bestDepthByPlane.wilds,8)
  await network(false)
  await until(()=>api.save(a).bestDepthByPlane.wilds===8,'reconnect upload')
  assert.deepEqual(await ev('G.Auth.restore()'),{authenticated:true,online:true})
  assert(api.calls.some(c=>c.path==='/api/me' && c.method==='GET' && c.status===200))
  // Simulate an account that has only played offline and has no server save yet.
  await ev('window.original=G.DB.save')
  await logout()
  const offline='offline@example.test'
  await submit(offline,true)
  await network(true)
  await ev('G.Regions.recordDepth("plains",6)')
  await logout()
  assert.equal(api.save(offline),null)
  await network(false)
  await submit(offline,false)
  assert.equal((await load()).bestDepthByPlane.plains,6)
  await until(()=>api.save(offline)?.bestDepthByPlane.plains===6,'first upload after offline sign-out')
  assert.deepEqual(await open(),[true,true,false,false,false])
  // A session rejected on boot must never become an anonymous import.
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    const fetchApi=window.fetch
    window.fetch=(url,options)=>url.endsWith('/api/me') ?
      Promise.resolve(Response.json({error:'Unauthorized.'},{status:401})) : fetchApi(url,options)
  `})
  await reload()
  await screen('auth')
  assert(await ev('!G.Auth.isSignedIn() && !G.DB.hasProgress(G.DB.save) && !localStorage.getItem("manatide.session")'))
  console.log('PASS offline | cached boot, offline edits, reconnect sync, online validation and expired session')

  // Pre-retune accounts stored integer levels at 200 units per step. Load one
  // through the real save path and make sure a shorter new run cannot relock it.
  await ev(`G.DB.replace({owned:[3],bestDepthByPlane:{plains:30,tides:10,bog:15,peaks:20}})`)
  await reload()
  await screen('auth')
  assert.deepEqual(await open(),[true,true,true,true,true])
  await ev('G.Regions.recordDepth("plains",G.Chests.depthLevel(5800))')
  assert.deepEqual(await ev('G.DB.save.bestDepthByPlane'),{...progress,plains:30,peaks:20})
  assert.deepEqual(await open(),[true,true,true,true,true])
  console.log('PASS legacy depths | all five planes stay open after reload and a shorter run')

  await ev(`G.DB.replace({shards:731,levels:{hp:1},settings:{sfxVolume:4,musicVolume:-1},
    bestDepthByPlane:{plains:7.8,tides:-2,bog:'invalid'},claimed:null,owned:null})`)
  await submit('legacy@example.test',true)
  const legacy=api.save('legacy@example.test')
  assert.deepEqual(legacy.bestDepthByPlane,{plains:7,tides:0,bog:0,peaks:0,wilds:0})
  assert.deepEqual(legacy.settings,{sound:true,reduceMotion:false,sfxVolume:1,musicVolume:0,effectOpacity:.8})
  assert.deepEqual(legacy.owned,[])
  assert.deepEqual(legacy.claimed,[])
  assert.equal(legacy.levels.hp,1)
  assert.equal(legacy.shards,731)
  console.log('PASS migration | anonymous progress, depth normalization, volume clamps and defaults')
},{signedOut:true})
