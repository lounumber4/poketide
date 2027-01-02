import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {browser} from './browser.mjs'

const credit=readFileSync('LICENSE','utf8').split('\n').find(l=>l.includes('by Mnilax (')).trim()
const links=credit.match(/https:[^ )]+/g)
const colors=['G','R','B','W','U']
let current='boot'
// Cross each boundary with real movement in a single frame, without waiting
// for the player to walk fifty depth levels in real time.
function depthRun() {
  const game=G.Game,pl=game.player,badge=document.querySelector('#depth-badge')
  const states=[]
  function step(dir) {
    game.tick(1/60,[dir,0])
    game.draw()
    const r=badge.getBoundingClientRect(),style=getComputedStyle(badge)
    if(!r.width || !r.height || r.left<0 || r.top<0 || Math.abs(innerWidth-r.right-12)>1 ||
       Math.abs(innerHeight-r.bottom-(innerHeight<=520?8:innerWidth<1200?88:12))>1 ||
       (innerHeight>520 && innerWidth<1200 && r.bottom>=document.querySelector('.run-dock').getBoundingClientRect().top) || style.position!=='fixed' || style.pointerEvents!=='none' ||
       [badge,...badge.children].some(el=>el.scrollWidth>el.clientWidth || el.scrollHeight>el.clientHeight))
      throw Error('Depth badge placement or overflow at '+innerWidth+'x'+innerHeight)
    states.push([badge.querySelector('b').textContent,badge.querySelector('span').textContent])
  }
  pl.x=0
  step(0)
  for(const boundary of [G.Chests.levelSize,50*G.Chests.levelSize]) {
    // Cross from the same distance on each side. A shore can straddle
    // the boundary, so the return step may be shorter than the first.
    pl.x=boundary-.1
    step(1)
    pl.x=boundary+.1
    step(-1)
  }
  return states
}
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
  const sizes=[[1280,800],[390,844],[844,390]]
  async function fit(initial=0) {
    const name=await ev('G.UI.screen')
    for(const [width,height] of [...sizes.filter((_,i)=>i!==initial),sizes[initial]]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
      const overflow=await ev(`document.fonts.ready.then(()=>[...document.querySelectorAll("main,#hud,#hud > *,.boss-title,dialog[open]")]
        .filter(e=>e.scrollWidth>e.clientWidth).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth]))`)
      assert.deepEqual(overflow,[],name+' overflow at '+width+'x'+height+': '+JSON.stringify(overflow))
      if(name==='auth' && width===390) assert(await ev(`(()=>{
        const top=()=>document.querySelector('.auth-tabs').getBoundingClientRect().top
        const before=top()
        document.querySelector('#auth-tab-register').click()
        const after=top()
        document.querySelector('#auth-tab-login').click()
        return before===after && top()===before
      })()`),'mobile auth tabs shifted')
      if(name==='relics') assert(await ev('document.querySelector("main").scrollHeight<=innerHeight'),
        'relic picker too tall at '+width+'x'+height)
      if(name==='run') assert(await ev(`(()=>{
        const boss=document.querySelector('.boss-hud')?.getBoundingClientRect()
        const shop=document.querySelector('#shop').getBoundingClientRect()
        return !boss || boss.top>=shop.bottom || boss.right<=shop.left
      })()`),'boss covers the Soul Orb counter at '+width+'x'+height)
    }
  }
  async function volume(id,value) {
    assert.equal(await ev(`(()=>{
      const input=document.querySelector('#${id}')
      if(input.type!=='range'||input.min!=='0'||input.max!=='100') return
      input.value=${value}
      input.dispatchEvent(new Event('input'))
      return G.Settings.get(input.id)
    })()`),value/100)
  }
  // Observe the real gain nodes routed into the compressor on the first gesture.
  async function observeMixer() {
    await ev(`(()=>{
      const connect=AudioNode.prototype.connect
      const channels=[]
      window.mixerLevels=()=>channels.map(node=>Math.round(node.gain.value*100))
      AudioNode.prototype.connect=function(dest,...rest) {
        if(this instanceof GainNode && dest instanceof DynamicsCompressorNode) channels.push(this)
        if(channels.length===2) AudioNode.prototype.connect=connect
        return connect.call(this,dest,...rest)
      }
    })()`)
  }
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
  // Keep testing the pages behind the temporarily hidden menu entries.
  async function openHiddenPage(id) {
    const entry='document.querySelector(".menu nav #'+id+'[hidden]:disabled")'
    assert(await ev('!'+entry+'.getClientRects().length'),id+' must be hidden')
    await ev(entry+'.onclick()')
  }
  async function key(key,down) {
    await send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',key,code:key,windowsVirtualKeyCode:{Escape:27,ArrowLeft:37,ArrowRight:39}[key]})
  }
  async function shot(name) {
    await ev('document.fonts.ready.then(()=>true)')
    await wait(110)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    writeFileSync((process.env.MANATIDE_ARTIFACTS||'artifacts')+'/smoke/'+name+'.png',Buffer.from(data,'base64'))
  }
  async function ping() {
    await until('!!document.querySelector("#shop.ready:enabled")')
    assert((await ev('document.querySelector("#shop").textContent')).includes('Seek Chest'))
    const gold=await ev('G.Game.player.gold')
    await click('#shop')
    assert(await ev(`G.Game.active && G.UI.screen==='run' && !document.querySelector('.relics') &&
      G.Chests.pingUntil>G.Game.st.time && G.Game.player.gold===${gold} && !G.Game.st.orbs`))
  }
  async function resolveReward() {
    // Scholar Coil queues two level pickers immediately after the relic picker.
    const levels=await ev('G.Game.player.stacks("scholar-coil")*G.Items.BY["scholar-coil"].levels')
    for(let i=0;i<levels;i++){await screen('levelup'); await click('.choice')}
    await screen('run')
  }
  current='account gate'
  await screen('auth')
  assert.equal(await ev('localStorage.length'),0)
  await fit()
  await click('#auth-credits')
  await until('document.querySelector("dialog#credits").open')
  assert.equal(await ev('document.querySelector("dialog p").textContent'),credit)
  assert.deepEqual(await ev('[...document.querySelectorAll("dialog a")].map(a=>a.href)'),links)
  await click('dialog button')
  await ev(`(async()=>{
    const email='smoke@example.test',password='smoke-only'
    const res=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email,password,marketingOptIn:false,initialSave:null})})
    if(!res.ok) throw Error('Could not prepare local account')
    document.querySelector('#auth-email').value=email
    document.querySelector('#auth-password').value=password
  })()`)
  await click('#auth-submit')
  await screen('menu')
  assert.equal(await ev('document.querySelector("#account-email").textContent'),'smoke@example.test')
  console.log('PASS gate | empty storage, public attribution and links, local sign-in')
  await until('!!navigator.serviceWorker?.controller',12000)
  await until('document.querySelector("#play").getClientRects().length && G.Sprites.sheetCount>=5')
  assert.deepEqual(await ev('[...document.querySelectorAll(".menu nav button")].filter(b=>b.getClientRects().length).map(b=>b.id)'),['leaderboards','mastery','settings','credits'])
  assert(await ev('!document.querySelector(".menu .progress, .menu .balance")'))
  await shot('menu')
  await fit()
  current='practice opponent'
  assert(await ev(`(()=>{
    const $=s=>document.querySelector(s)
    if(!$('#bestiary').textContent.includes('1v1 Practice')) return false
    $('#bestiary').click()
    $('[data-plane=wilds]').click()
    const tab=name=>[...document.querySelectorAll('.arena-roster .arena-tabs button')].find(b=>b.textContent===name).click()
    tab('Bosses')
    for(const plane of ['wilds','peaks']) {
      $('[data-plane='+plane+']').click()
      const card=$('.arena-list button[aria-pressed=true]')
      if(card.ariaPressed!=='true' || !G.getCreature(+card.dataset.monster).boss ||
         !$('.arena-summary').textContent.includes(card.querySelector('b').textContent)) return false
    }
    const id=+$('.arena-list button[aria-pressed=true]').dataset.monster
    $('#enter-arena').click()
    if(G.Game.st.arena.target.dex!==id) return false
    G.UI.pause()
    if($('#resume').textContent!=='Resume') return false
    tab('Wandering')
    $('[data-monster="114"]').click()
    if($('#resume').textContent!=='Start duel') return false
    $('#resume').click()
    const ok=G.Game.st.arena.target.dex===114
    G.UI.menu()
    return ok
  })()`))
  console.log('PASS practice | visible selection, plane changes, footer, arena target and fresh duel')
  current='attribution'
  await click('#credits')
  await until('document.querySelector("dialog").open')
  assert.equal(await ev('document.querySelector("dialog p").textContent'),credit)
  assert.deepEqual(await ev('[...document.querySelectorAll("dialog a")].map(a=>[a.href,a.innerText,a.target,a.rel])'),
    links.map(url=>[url,url,'_blank','noopener']))
  await shot('credits')
  await fit()
  await key('Escape',true); await key('Escape',false)
  await until('!document.querySelector("dialog").open')
  await click('#credits'); await click('dialog button')
  await until('!document.querySelector("dialog").open')
  await openHiddenPage('best')
  await screen('bestiary')
  await until('document.querySelectorAll(".portrait").length===G.DEX.length && [...document.querySelectorAll(".portrait")].every(i=>i.naturalWidth===40 && i.naturalHeight===40 && i.src.startsWith(location.origin))')
  const total=await ev('G.DEX.length')
  assert.equal(await ev('document.querySelectorAll(".locked").length'),total)
  await shot('bestiary')
  await fit()
  assert(await ev('document.images.length===107 && [...document.images].every(i=>i.naturalWidth===40)'))
  assert(await ev(`[...document.querySelector('select').options].every(({value})=>{
    const select=document.querySelector('select')
    select.value=value
    select.dispatchEvent(new Event('change'))
    const ids=[...document.querySelectorAll('article')].map(b=>+b.dataset.dex)
    return ids.length && ids.join()===G.DEX.filter(c=>!value||c.colors.includes(value)||c.guild===value).map(c=>c.dex).join()
  })`))
  await click('#back')
  await openHiddenPage('sanctum'); await screen('upgrades')
  await click('#upgrade-hp')
  assert.equal(await ev('G.DB.save.levels.hp'),1)
  assert(await ev(`G.DB.save.shards===60 && document.querySelector('.balance').textContent.includes('60 Mana Shards') &&
    document.querySelectorAll('#upgrade-hp .filled').length===1 && document.querySelectorAll('#upgrade-hp .empty').length===9 &&
    document.querySelector('#upgrade-hp .preview').textContent.includes('16 HP')`))
  await fit()
  await shot('sanctum')
  await click('#archive'); await screen('archiveView')
  await until('document.images.length>=70 && [...document.images].every(i=>i.naturalWidth===32)')
  await fit()
  await click('#back'); await click('#back')
  await click('#settings'); await screen('options')
  await volume('sfxVolume',32)
  await volume('musicVolume',21)
  await click('#reduceMotion')
  assert(await ev('G.Settings.get("reduceMotion")'))
  await fit()
  await shot('options')
  await send('Page.reload')
  await until('!!window.G?.UI && G.UI.screen==="menu" && G.DB.save.levels.hp===1')
  await click('#settings')
  assert(await ev(`document.querySelector('#sfxVolume').value==='32' && document.querySelector('#musicVolume').value==='21' &&
    document.querySelector('#reduceMotion').getAttribute('aria-pressed')==='true'`))
  await click('#back'); await openHiddenPage('missions'); await screen('goals'); await fit(); await click('#back')
  await openHiddenPage('summon')
  await fit()
  assert(await ev(`document.querySelector('#summon-plains progress').max===8 &&
    document.querySelector('#summon-plains .pity').textContent.includes('0 / 8')`))
  await click('#summon-plains'); await screen('reveal')
  await fit()
  assert.equal(await ev('G.DB.save.owned.length'),1)
  await click('#back')
  assert(await ev(`document.querySelector('#summon-plains progress').value===G.DB.save.pity.plains`))
  await click('#back')
  assert.equal(await ev('location.origin'),origin)
  await openHiddenPage('best')
  assert.equal(await ev('document.querySelectorAll(".owned").length'),1)
  assert(await ev(`(()=>{
    const filters=[...document.querySelectorAll('.filters select')]
    const owned=G.getCreature(G.DB.save.owned[0])
    const filter=(...values)=>{
      filters.forEach((s,i)=>s.value=values[i])
      filters[0].dispatchEvent(new Event('change'))
      return [...document.querySelectorAll('article')].map(el=>+el.dataset.dex)
    }
    if(filters.length!==3 || filters[1].options.length!==new Set(G.DEX.map(c=>c.role)).size+1) return false
    if(filter(owned.colors[0],owned.role,'unlocked').join()!==String(owned.dex)) return false
    const guild=G.DEX.find(c=>c.guild && c.dex!==owned.dex)
    const expected=G.DEX.filter(c=>c.guild===guild.guild && c.role===guild.role && c.dex!==owned.dex)
    if(filter(guild.guild,guild.role,'locked').join()!==expected.map(c=>c.dex).join()) return false
    if(filter('','','locked').length!==106) return false
    return filter('','','all').length===107
  })()`))
  await until('document.images.length===107 && [...document.images].every(i=>i.naturalWidth===40)')
  await click('#back')
  console.log('PASS menu | credit bytes + links, Esc + click, '+total+' portraits, filters, unlock, Sanctum, 70 icons, settings, missions, summon')
  console.log('Colour | Starter           | Move/flip | Spawn/hit | XP/Faint | Choice | Pause | Timer/menu')
  for(const [index,id] of colors.entries()){
    current=id
    // Reset both sides of this test account before each first-partner flow.
    assert(await ev('G.DB.replace({}); G.Auth.syncNow()'))
    await send('Page.reload',{ignoreCache:true})
    await wait(160)
    await until('!!window.G?.UI && G.UI.screen==="menu" && !G.DB.save.owned.length')
    await observeMixer()
    await click('#play')
    await screen('pick')
    assert.deepEqual(await ev('mixerLevels()'),[75,0])
    if(!index) await fit()
    assert(await ev('document.querySelectorAll(".pick .grid button").length===5 && document.querySelector("h2").textContent===G.L("choose")'))
    const dex=await ev('G.STARTERS['+index+'].dex')
    assert.deepEqual(await ev('[...document.querySelectorAll(".pick [data-dex]")].map(b=>G.getCreature(+b.dataset.dex).colors.join(""))'),colors)
    await click('[data-dex="'+dex+'"]')
    assert(await ev(`['.pick-hint','#choose-champion'].every(s=>{
      const r=document.querySelector(s).getBoundingClientRect()
      return r.top>=0 && r.bottom<=innerHeight
    })`),'controls or Choose plane below the fold')
    await click('#choose-champion')
    await screen('planes')
    await until('[...document.images].every(i=>i.naturalWidth===720)')
    if(!index) {
      await fit()
      assert(await ev(`['plains','island','swamp','mountain','forest'].every(id=>document.getElementById(id)?.tagName==='BUTTON')`))
    }
    await click('#plains')
    await screen('demo')
    // Seed the actual run after the disposable rehearsal.
    await ev('let seed=317;Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296')
    await click('#demo-skip')
    await screen('run')
    assert.deepEqual(await ev('mixerLevels()'),[75,45])
    assert(await ev(`(()=>{
      const g=G.Game,p=g.player
      for(let i=0;i<1200;i++) g.frameStep(1/60,[0,0])
      return document.querySelector('#got-it') && g.st.time===0 && p.hp===p.maxHp &&
        !G.EnemyMgr.list.length && !G.Hazards.zones.length && !G.Hazards.campTime
    })()`),'combat advanced behind tips')
    if(index===1) await click('#got-it')
    if(index>=2) {
      const code=['Space','Enter','Escape'][index-2]
      for(const type of ['keyDown','keyUp'])
        await send('Input.dispatchKeyEvent',{type,code,key:code==='Space'?' ':code})
    }
    if(index) await until('G.Game.st.time>0 && !document.querySelector("#got-it")')
    const [name,actual]=await ev('[G.Game.player.creature.name,G.Game.player.creature.colors[0]]')
    assert.equal(actual,id)
    assert.equal(name,['Sylvara Thornwarden','Rhogar Ashenmaw','Vhalrik, the Pale Sovereign','Kaelis Dawnmane','Ilyrien Starweaver'][index])
    await key('ArrowRight',true)
    await until('G.Game.player.x>2 && !G.Game.player.anim.lastFlip')
    await key('ArrowRight',false)
    assert(await ev('!document.querySelector("#got-it")'))
    const x=await ev('G.Game.player.x')
    await key('ArrowLeft',true)
    await until('G.Game.player.x<'+(x-3)+' && G.Game.player.anim.lastFlip && G.Game.player.anim.dir===6')
    await key('ArrowLeft',false)
    await until('G.EnemyMgr.list.length>0')
    await click('#pause'); await screen('paused')
    assert.deepEqual(await ev('mixerLevels()'),[75,0])
    const time=await ev('G.Game.st.time')
    await wait(90)
    assert.equal(await ev('G.Game.st.time'),time)
    await click('#resume')
    await until('G.Game.st.time>'+time)
    if(!index) await shot('run')
    await until('G.EnemyMgr.list.some(e=>e.dead && e.anim.cur==="Faint")')
    assert(await ev('G.Game.player.dmgDealt>0 && G.Game.player.kills>0'))
    // Long-range kills can leave several waves of XP beyond the magnet.
    // Walk toward the closest shard and let the normal pickup open the card.
    const deadline=Date.now()+15000
    while(Date.now()<deadline && await ev('G.UI.screen==="run"')) {
      const direction=await ev(`(()=>{
        const {player:p,st}=G.Game
        const d=G.Projectiles.nearest(st.drops,p.x,p.y,1000)
        if(!d || G.U.dist(p.x,p.y,d.x,d.y)<180) return
        const x=d.x-p.x,y=d.y-p.y
        return Math.abs(x)>Math.abs(y)?(x>0?'ArrowRight':'ArrowLeft'):(y>0?'ArrowDown':'ArrowUp')
      })()`)
      if(direction) await key(direction,true)
      await wait(140)
      if(direction) await key(direction,false)
    }
    assert(await ev('G.Game.player.xp>0 || G.Game.player.level>1'))
    await screen('levelup')
    assert(await ev('G.Game.player.level>=2 && document.querySelectorAll(".choice").length>=3'))
    if(!index) await shot('level-up')
    const snapshot='JSON.stringify([G.Game.player.moves.map(m=>[m.id,m.lvl]),G.Game.player.mods.cards])'
    const before=await ev(snapshot)
    await click('.choice')
    await screen('run')
    assert.notEqual(await ev(snapshot),before)
    // Fast-forward to each warning, leave the circle, then let the normal
    // loop resolve impact and verify overtime no longer ends the run.
    for(let i=0;i<5;i++){
      await ev('G.Game.st.time=G.Enemies.BOSS_SLOTS['+i+'].at')
      await until('G.Game.st.landing?.slot==='+i)
      await ev('G.Game.player.x+=210; G.Game.st.time=G.Game.st.landing.at')
      await until('G.Game.st.boss==='+(i+1)+' && G.EnemyMgr.list.filter(e=>e.boss && e.hp>0 && e.c.boss && e.c.rarity===5).length==='+(i+1))
    }
    await ev('G.Game.st.time=G.Enemies.BOSS_SLOTS.at(-1).at+60')
    await until('G.Game.st.time>G.Enemies.BOSS_SLOTS.at(-1).at+60.05 && G.Game.active')
    await ev('G.Game.player.hp=0')
    await screen('end')
    assert.deepEqual(await ev('mixerLevels()'),[75,0])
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
    await ev('G.Game.surrender()')
    assert.equal(await ev('document.querySelector(".end h2").textContent'),'Surrendered')
    await click('#home')
  }
  await ev('G.Game.start(G.FIRST_PARTNER[0],G.Regions.ALL[0]); G.Game.st.spawn=30; G.Game.player.gold=50; G.Game.grantLevels(7)')
  for(let i=0;i<7;i++){await screen('levelup'); await click('.choice')}
  await until('G.Game.player.dex===G.Game.player.chain.at(-1) && G.Game.player.chain.slice(1).every(d=>G.DB.save.owned.includes(d))')
  await ping()
  await ev(`(()=>{
    const pl=G.Game.player,ch=G.Chests.nearest(pl)
    pl.x=ch.x-70; pl.y=ch.y
  })()`)
  await key('ArrowRight',true)
  await screen('relics')
  await key('ArrowRight',false)
  assert(await ev(`document.querySelector('.relics h2').textContent==='Frontier Reliquary' &&
    document.querySelector('.relics p').textContent.includes('Modest Common–Uncommon') && !document.querySelector('.chest-perks') &&
    [...document.querySelectorAll('.relics .grid small')].every(e=>/^(common|uncommon) /.test(e.textContent)) &&
    document.querySelector('.relics p').textContent.includes('Costs 12 Soul Orbs') && G.Game.player.gold===50`))
  await fit()
  await click('.relics .grid button')
  await resolveReward()
  assert(await ev('Object.keys(G.Game.player.items).length===1 && G.Game.st.orbs===1 && G.Game.player.gold===38'))
  await click('#pause'); await click('#retire'); await click('#home')
  console.log('PASS extras | 5 planes, champion ascension, compass ping and walk-up Reliquary purchase')
  current='mixer and combat feedback'
  await ev(`G.Game.start(1,G.Regions.ALL[0]);G.Game.st.spawn=30`)
  await click('#mute')
  assert.deepEqual(await ev('mixerLevels()'),[0,0])
  assert(await ev(`!G.Settings.get('sound') && !JSON.parse(localStorage.getItem('manatide.save')).settings.sound`))
  await click('#pause');await screen('paused')
  await fit()
  await shot('pause')
  assert.equal(await ev('document.querySelector("#sound").getAttribute("aria-pressed")'),'false')
  await click('#sound')
  await volume('musicVolume',0)
  await volume('sfxVolume',62)
  await click('#reduceMotion')
  await click('#resume')
  assert.deepEqual(await ev('mixerLevels()'),[62,0])
  assert(await ev(`G.Settings.get('sound') && G.Settings.get('reduceMotion') && document.querySelector('#mute').title==='Mute audio'`))
  assert(await ev(`(()=>{
    const pl=G.Game.player
    pl.hurt(3)
    pl.S.crit=1
    pl.moves=[G.Moves.instance('rimewake')]
    G.Spawner.spawn(140,0,0)
    G.Game.tick(1/60,[0,0])
    G.Game.draw()
    return ['WARD','CRIT!'].every(label=>G.FX.callouts.includes(label)) && G.FX.offset().every(v=>v===0)
  })()`))
  await ev('G.Game.player.choices=4;G.Game.grantLevels(1)')
  await screen('levelup')
  await fit()
  await key('4',true);await key('4',false)
  await screen('run')
  assert(await ev('Object.keys(G.Game.player.mods.cards).length>0'))
  await ev('G.Game.player.gold=80; G.Game.player.earned=0')
  await ping()
  await ev(`(()=>{
    const pl=G.Game.player
    let ch
    for(let i=20;i<40 && !ch;i++) {
      pl.x=i*G.Chests.levelSize; pl.y=0
      G.Chests.update(pl,G.Game.st,true)
      ch=G.Chests.active.find(site=>site.tier.roman==='IV' && !site.sealed)
    }
    pl.x=ch.x; pl.y=ch.y
  })()`)
  await screen('relics')
  assert(await ev(`document.querySelector('.relics h2').textContent==='Outer Reach Reliquary' &&
    document.querySelectorAll('.relics .grid button').length===5 &&
    ['35% max HP','10% level XP','26 Soul Orb rebate'].every(s=>document.querySelector('.chest-perks').textContent.includes(s)) &&
    [...document.querySelectorAll('.relics .grid small')].every(e=>/^(epic|legendary) /.test(e.textContent))`))
  await fit()
  await shot('outer-reach')
  await key('2',true);await key('2',false)
  await resolveReward()
  assert(await ev('Object.keys(G.Game.player.items).length===1 && G.Game.st.orbs===1 && G.Game.player.gold===94'))
  await ev('G.Game.surrender()')
  await fit()
  await click('#home')
  console.log('PASS polish | combined filters, rank pips, pity, saved mixer, live gain nodes, WARD + CRIT!, motion, choice keys')
  current='depth badge'
  await ev('G.Game.start(3,G.Regions.BY.tides); G.Game.st.spawn=60')
  for(const [width,height] of sizes) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
    const states=await ev('document.fonts.ready.then('+depthRun.toString()+')')
    assert.deepEqual(states,[['Lv. 1','Frontier · 0.7×'],['Lv. 2','Frontier · 0.8×'],['Lv. 1','Frontier · 0.8×'],
      ['Lv. 51','Deep · 10.3×'],['Lv. 50','Deep · 10.3×']],width+'x'+height+' depth')
  }
  await ev('G.Game.surrender()')
  assert(await ev('!document.querySelector("#depth-badge").getClientRects().length'))
  await click('#home')
  console.log('PASS depth badge | outward and inward movement, live multiplier, zero overflow at all three sizes')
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
  await tap('#choose-champion')
  await screen('planes')
  assert(await ev('document.querySelector("main").scrollWidth<=innerWidth'))
  await shot('touch-planes')
  await tap('#plains')
  await screen('run')
  await until('G.Game.st.time>.2')
  await tap('#shop')
  await until('G.Game.active && G.Chests.pingUntil>G.Game.st.time')
  assert(await ev('document.querySelector("#shop:enabled:not(.ready)")!==null'))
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
  await until('document.querySelector(".boss-hud img")?.naturalWidth===96')
  assert(await ev('document.querySelector(".boss-hud img").src.endsWith("/boss-56/portrait.png")'))
  assert((await ev('document.querySelector(".boss-hud").textContent')).includes(name))
  await ev('G.EnemyMgr.list[0].hp=G.EnemyMgr.list[0].maxHp/2;G.EnemyMgr.list[0].hurt(5)')
  await until('document.querySelector(".boss-hud.enraged")?.textContent.includes("PHASE II")')
  await ev('G.Game.player.gold=218; G.Game.st.orbs=8')
  await fit(1)
  assert(await ev('[...document.querySelectorAll("#hud, #hud > *, .boss-title")].every(e=>e.scrollWidth<=e.clientWidth)'))
  await shot('touch-boss')
  await ev('G.Game.player.gold=0; G.Game.st.orbs=0')
  await ev('G.EnemyMgr.list[0].hp=1;G.EnemyMgr.list[0].hurt(1000)')
  await screen('relics')
  await fit(1)
  assert.equal(await ev('document.querySelector(".relics h2").textContent'),'Boss Relic Chest')
  assert((await ev('document.querySelector(".relics p").textContent')).includes(name))
  assert(await ev(`document.querySelectorAll('.relics .grid button').length===3 &&
    [...document.querySelectorAll('.relics .grid small')].every(e=>/^(rare|epic|legendary) /.test(e.textContent))`))
  await tap('.relics .grid button')
  await until('Object.keys(G.Game.player.items).length===1')
  assert.equal(await ev('G.Game.player.gold'),46)
  await ev('G.Game.surrender()')
  await tap('#home');await screen('menu')
  console.log('PASS boss UI | portrait, mobile phase bar, named chest, rare-or-better loot and free choice')
  console.log('PASS layout | 1280x800, 390x844 and 844x390, including HUD and boss title')
  current='offline reload'
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await send('Page.reload')
  await wait(350)
  await until('!!document.querySelector("#play") && window.G?.DB?.save.stats.runs>=6')
  assert(await ev('!!navigator.serviceWorker.controller && !navigator.onLine'))
  await openHiddenPage('best')
  await screen('bestiary')
  await until('document.images.length===G.DEX.length && [...document.images].every(i=>i.naturalWidth===40)')
  assert(await ev('document.querySelector(".owned") && document.querySelector(".locked") && document.querySelector("main").scrollWidth<=innerWidth'))
  await ev('G.Game.start(3,G.Regions.ALL[1]); G.Game.st.spawn=10')
  await tap('#shop')
  await until('G.Chests.active.filter(ch=>ch.dist<G.Chests.levelSize/2).length===2 && G.Chests.pingUntil>0 && G.Hazards.zones.length>0')
  console.log('PASS offline | reload, saved progress, Bestiary, Reliquaries and plane hazards')
}
try { await browser(test,{signedOut:true}) } catch(e) {console.error('FAIL '+current); throw e}
