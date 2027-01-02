import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'
import roster from '../content/champions.json' with {type:'json'}

const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})
const launcher=readFileSync('tools/browser.mjs','utf8')
assert.match(launcher,/spawn\(exe,\['--headless=new','--mute-audio'/)
// Pin the exact five blueprint biographies, including punctuation.
const bios=roster.map(c=>[c.name,c.title,c.flavor])
assert.equal(createHash('sha256').update(JSON.stringify(bios)).digest('hex'),
  'c8344ba680ed0eecb08d236d44e54fab35b5f9d48599424600b9b9b1025f257c')
assert.deepEqual(roster.map(c=>c.colors.join('')),['G','R','B','W','U'])
const names=['green','red','black','white','blue']

// Drive the real loop synchronously with stationary enemies and no random crits.
// Replaying this setup also captures the exact release frames used in the checks.
function encounter(index) {
  const {Game:game,EnemyMgr,Regions}=G
  const check=(ok,label)=>{if(!ok) throw Error(namesake+' / '+label)}
  const hero=G.STARTERS[index],namesake=hero.name
  // Keep compass badges off the attack path and the status callouts.
  let seed=85
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  game.start(hero.dex,Regions.BY.plains)
  const p=game.player
  game.st.spawn=999
  p.S.crit=-.05
  function spawn(x,y,dex=12,hp=500) {
    const e=new G.Enemy(G.getCreature(dex),x,y,{hp,spd:1,xp:1,dmg:4})
    Object.assign(e,{role:'chase',speed:0,cool:99})
    EnemyMgr.list.push(e)
    return e
  }
  function frames(n,axis=[0,0]) {
    for(let i=0;i<n;i++) game.tick(1/60,axis)
  }
  const rear=spawn(-154,36,68)
  spawn(-255,-107,70)
  spawn(294,-135,15)
  spawn(219,153,20)
  spawn(-87,172,13)
  spawn(-368,84,15)
  spawn(372,68,70)
  const hit=e=>e.hp<e.maxHp
  const startX=p.x
  let verify
  switch(index) {
    case 0: {
      const a=spawn(106,0),b=spawn(199,0,68),side=spawn(137,88,13)
      frames(5)
      check(!G.Projectiles.all().length,'draw before release')
      frames(26)
      const shot=G.Projectiles.all().find(s=>s.friendly)
      check(shot?.vx>0 && !shot.vy && shot.hits.has(a) && shot.hits.has(b),'straight two-body pierce')
      check(hit(a)&&hit(b)&&!hit(side)&&!hit(rear)&&p.S.range===1.25,'narrow lane and range')
      verify=()=>{frames(35);check(!G.Projectiles.all().includes(shot),'arrow expiry')}
      break
    }
    case 1: {
      const a=spawn(128,-46),b=spawn(120,48,68),side=spawn(-63,-94,13),far=spawn(214,0,70)
      // A third body breaks the tie with the two foes on the left.
      const center=spawn(85,0)
      frames(1,[1,0])
      frames(10)
      check(a.scorch===1 && b.scorch===1 && center.scorch===1 && !hit(side),'first pulse covers the larger pack')
      frames(14)
      check(a.scorch===2 && b.scorch===2 && p.S.contactLess===.4,'second pulse and resistance')
      verify=()=>{
        frames(15)
        const hp=a.hp
        check(a.burn>0 && a.scorch===3 && !hit(side) && !hit(far) && !hit(rear),'bounded triple cone')
        frames(25)
        check(a.hp<hp && a.scorch===3,'burn after last pulse')
      }
      break
    }
    case 2: {
      const a=spawn(88,0,12,1),b=spawn(66,-100,68),d=spawn(73,100,13),behind=spawn(-106,-16)
      p.hp-=30
      const hp=p.hp
      frames(13)
      check(!hit(a)&&!hit(b),'heavy windup')
      frames(14)
      check(a.dead&&hit(b)&&hit(d)&&!hit(behind)&&p.hp>hp&&p.souls===1,'sector, drain and kill credit')
      verify=()=>{const hp=b.hp;frames(14);check(b.hp===hp && p.souls===1,'one hit per sweep')}
      break
    }
    case 3: {
      const a=spawn(94,0),b=spawn(108,30,68),side=spawn(76,-84,13)
      frames(8)
      check(p.x===startX&&p.y===0&&hit(a)&&hit(b)&&hit(side)&&!hit(rear),'stationary sword arc')
      verify=()=>{
        const hp=a.hp
        frames(22)
        check(p.x===startX && !p.y && !p.cast && hp===a.hp,'one hit per cut')
        const before=p.hp
        check(!p.hurt(5,null,rear)&&p.hp===before&&p.guardTime===6,'shield blocks')
        frames(24)
        check(p.hurt(5,null,rear)&&p.hp<before,'shield spent')
        EnemyMgr.list=[]
        // Advance the player clock without a new camping hazard consuming the shield.
        for(let i=0;i<340;i++) p.update(1/60,[0,0])
        check(!p.hurt(5,null,rear)&&p.guardTime===6,'shield rearmed')
      }
      break
    }
    case 4: {
      // Move the locked target away and introduce a closer one mid-channel.
      const a=spawn(134,-14)
      frames(12)
      const damage=a.maxHp-a.hp, hp=a.hp
      a.x=258; a.y=-42
      const b=spawn(98,70,68)
      frames(10)
      check(damage>0 && hp-a.hp>damage && a.chill>=.65,'beam ramp and slow')
      frames(35)
      check(p.cast?.target===a && !hit(b)&&!hit(rear),'single lock tracks moving target')
      verify=()=>{
        b.x=42; b.y=0
        frames(1,[-1,0])
        check(p.x< -90 && p.guardTime===5 && !p.cast,'blink breaks out-of-range lock')
        b.x=p.x+40
        const x=p.x
        frames(1,[-1,0])
        check(p.x>x-5 && p.guardTime>4,'blink cooldown')
        EnemyMgr.list=[]
        for(let i=0;i<301;i++) p.update(1/60,[0,0])
        spawn(p.x+36,p.y)
        frames(1,[1,0])
        check(p.x>x+80 && p.guardTime===5,'blink rearmed')
      }
      break
    }
  }
  window.finishEncounter=()=>{
    game.active=true
    verify()
    check(!p.dead && Number.isFinite(p.dmgDealt) && p.dmgDealt>0,'live damage')
    game.active=false
  }
  game.draw()
  game.active=false
}

// Three minutes of simulation time per champion, with actual spawns, UI
// upgrades, hazards, contact damage and the first boss warning enabled.
function trial(index,evade) {
  let seed=317
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const game=G.Game
  // Retain the veteran save. Legacy perks are disabled, so dodge the warnings.
  for(const {id} of G.Upgrades.LIST) G.DB.save.levels[id]=G.Upgrades.BY[id].max
  game.start(G.STARTERS[index].dex,G.Regions.BY.plains)
  const {player:p,st}=game
  let attacks=0,casting=false
  for(let i=0;st.time<180 && !st.over && i<12000;i++) {
    if(!game.active) {
      const choice=document.querySelector('.choice,.relics .grid button,.relics section > button:last-child')
      if(!choice) throw Error('Unexpected interruption at '+st.time)
      choice.click()
    }
    const a=st.time*1.65
    const aim=p.creature.signature.kind==='breath' && G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,120)
    let axis=aim && (p.cast || p.moves[0].t<=.02)?[0,0]:[Math.cos(a),Math.sin(a)]
    const boss=G.EnemyMgr.list.find(e=>e.boss && !e.dead)
    if(boss) {
      const x=boss.x-p.x,y=boss.y-p.y,breath=p.creature.signature.kind==='breath'
      const k=(Math.hypot(x,y)-(breath?165:145))/32
      // Face the boss through the breath pulses as in the Phase 4 trial.
      axis=breath && p.cast && p.cast.time>=.39 && p.cast.time<=.8 ?
        (p.cast.time<.43?G.U.norm(x,y):[0,0]) : G.U.norm(k*x-y,k*y+x)
    }
    game.tick(1/60,evade(G,p,st,axis))
    if(!casting && p.cast) attacks++
    casting=!!p.cast
  }
  game.active=false
  return {name:p.creature.name,seconds:Math.round(st.time),level:p.level,kills:p.kills,attacks,hp:Math.ceil(p.hp),warning:st.boss>0}
}

await browser(async({evaluate:ev,send,wait})=>{
  const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600})
  async function capture(name,width=1280,height=800) {
    await ev('document.fonts.ready.then(()=>Promise.all(Array.from(document.images,img=>img.decode())))')
    await wait(60)
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height])
    if(output) writeFileSync(join(output,name+'.png'),png)
  }
  await ev(`G.DB.replace({owned:[1,3,5,7,9,12,99999],foil:[9]})
    G.UI.menu();document.getElementById('play').click()`)
  assert.equal(await ev("document.querySelectorAll('.pick [data-dex]').length"),5)
  assert(await ev("!document.querySelector('#cycle,#random')"))
  for(const [w,h] of [[1280,800],[390,844]]) {
    await size(w,h)
    for(const [i,c] of roster.entries()) {
      const state=await ev(`(async()=>{
        const buttons=[...document.querySelectorAll('.pick [data-dex]')]
        const b=buttons[${i}],photo=b.querySelector('img')
        b.click()
        await photo.decode()
        await document.fonts.ready
        const $=s=>document.querySelector('.profile '+s)
        return [+b.dataset.dex,b.getAttribute('aria-pressed'),photo.naturalWidth,photo.naturalHeight,
          photo.getAttribute('src'),$('.story strong').textContent,$('.story b').textContent,$('.story p').textContent,
          $('.signature p').textContent,$('.signature small').textContent,$('.signature > b').textContent,
          document.querySelector('main').scrollWidth<=innerWidth,buttons.every(el=>el.getBoundingClientRect().right<=innerWidth),
          document.querySelector('#choose-champion').getBoundingClientRect().bottom<=innerHeight]
      })()`)
      assert.deepEqual(state,[c.dex,'true',96,96,'assets/creatures/'+c.dex+'/portrait.png',
        c.name,c.title,c.flavor,c.signature.desc,'✦ '+c.signature.name,c.identity,true,true,true])
      if(!i) await capture((w===1280?'desktop':'phone')+'-champion-select',w,h)
    }
  }
  await size(1280,800)
  assert(await ev(`G.LEGACY_STARTERS.every(c=>{
    const p=new G.Player(c.dex)
    return p.creature===c && p.moves[0].id===c.starterSpell && p.chain.join()===c.ascension.join() && p.chain.every(G.getCreature)
  }) && G.DB.save.foil.includes(9)`))
  console.log('PASS Phase 3 | muted headless browser, five profiles, 96px portraits and legacy IDs')
  await ev(`G.Sprites.preload([...G.STARTERS.map(c=>c.dex),12,13,15,20,68,70])`)
  for(const [i,name] of names.entries()) {
    await ev('('+encounter+')('+i+')')
    await capture('desktop-champ-'+name)
    await ev('finishEncounter()')
    console.log('PASS signature | '+roster[i].signature.name)
  }
  const trials=[]
  for(const i of names.keys()) {
    const result=await ev('('+trial+')('+i+','+evade+')')
    trials.push(result)
  }
  console.table(trials)
  for(const result of trials) assert(result.seconds===180 && result.warning && result.attacks>20 && result.kills>20 && result.level>1)
})

await browser(async({evaluate:ev,send,origin,wait,api})=>{
  async function until(expr) {
    for(let i=0;i<200;i++) {
      if(await ev(expr)) return
      await wait(50)
    }
    throw Error('Timed out waiting for '+expr)
  }
  async function click(id) {
    const point=await ev(`(()=>{
      const button=document.getElementById('${id}'),r=button.getBoundingClientRect()
      const x=r.x+r.width/2,y=r.y+r.height/2
      return document.elementFromPoint(x,y)===button?{x,y}:null
    })()`)
    assert(point,id+' is not clickable')
    for(const type of ['mousePressed','mouseReleased'])
      await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1})
  }
  await until('!!navigator.serviceWorker.controller')
  await ev(`(async()=>{
    sessionStorage.manatide_dev_mode_session='0'
    sessionStorage.manatide_dev_local_exit='1'
    const cache=await caches.open((await caches.keys()).find(k=>k.startsWith('manatide.')))
    for(const file of ['js/main.js','js/core/dev-mode.js','js/core/auth.js','js/core/db.js','js/dev-panel.js'])
      await cache.put(file,new Response('window.staleScript=true',{headers:{'Content-Type':'text/javascript'}}))
    await cache.put('css/game.css',new Response('#dev-dock{display:none}',{headers:{'Content-Type':'text/css'}}))
    window.previous=true
  })()`)
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await send('Page.navigate',{url:origin+'/?dev=1'})
  await until("!window.previous && window.G?.UI?.screen==='menu'")
  assert(await ev(`!window.staleScript && G.DevMode.enabled && G.DevMode.sandbox &&
    !sessionStorage.manatide_dev_local_exit && sessionStorage.manatide_dev_mode_session==='1' &&
    document.querySelectorAll('#dev-panel input[type=number]').length===14`))
  await ev("document.querySelector('dialog#credits').showModal()")
  await until("!!document.querySelector('dialog#credits #dev-toggle')")
  await click('dev-toggle')
  await click('dev-close')
  await ev("document.querySelector('dialog#credits').close()")
  await send('Page.bringToFront')
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  await ev("G.Game.start(G.STARTERS[0].dex,G.Regions.BY.plains);document.querySelector('#field').requestFullscreen()")
  await until("!!document.fullscreenElement?.querySelector('#dev-toggle')")
  await click('dev-toggle')
  assert(await ev("G.DevMode.paused && G.Game.st.devSandbox && !!document.querySelector('#dev-enemySpeed')"))
  await click('dev-close')
  await ev("document.querySelector('#dev-dock').remove();document.querySelector('#dev-panel').remove()")
  await until("!!document.querySelector('#dev-toggle') && !!document.querySelector('#dev-panel')")
  await click('dev-toggle')
  await click('dev-close')
  await ev('document.exitFullscreen()')
  await until("!!document.querySelector('body > #dev-layer')")
  await ev("document.querySelector('#dev-layer').remove(); window.dispatchEvent(new Event('focus'))")
  await click('dev-toggle')
  assert(await ev("G.DevMode.paused && document.querySelectorAll('#dev-toggle').length===1"))
  assert.equal(api.calls.length,0)
  console.log('PASS Phase 3 | offline ?dev=1, stale assets, modal and fullscreen clicks, detached controls, sandbox')
},{host:'127.0.0.1',signedOut:true})
