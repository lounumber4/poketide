import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'

const catalog=JSON.parse(readFileSync('content/bosses.json'))
const drops=[
  [10,'Briarheart Ward',7],[11,'Shattered Halo',6],[17,'Galewing Plume',8],
  [24,'Mirrortide Prism',7],[30,'Stormcaller Bell',6],[37,'Sunken Signet',8],
  [43,'Wick of Dusk',7],[50,'Cinder Crucible',6],[56,'Solar Core',6],
  [63,'Tremor Idol',7],[69,'Alpha Fang',8],[113,'Compass of Shifting Ley',8],[114,'Astral Crown',8],
  [215,'Ashbell Clapper',7],[216,'Minute Feather',6],[217,'Tollfire Ruby',8],[218,'Orchard Diadem',9],
  [219,'Shoreglass Foil',7],[220,'Ninth Keywheel',8],[221,'Squallweft Cuff',6],
  [222,'Cairnrunner Heel',8],[223,'Vane of the Dawnroad',9],
  [224,'Cork of Last Spring',7],[225,"Ferryman's Notch",6],[226,'Whitecap Keel',8],[227,'Seal of Reprieve',7],
  [228,'Guestleaf Mask',8],[229,'Cindertrail Spur',6],[230,'Last Rivet',10],[231,'Kernel of Noonless Sky',8]
]
assert.deepEqual(catalog.map(b=>b.dex),drops.map(d=>d[0]))
const dir=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts','screenshots')
mkdirSync(dir,{recursive:true})
const screens=[['desktop',1280,800],['phone',390,844],['landscape',844,390]]

// Only explicit simulation steps can advance gameplay between inspections.
function fixture() {
  const {Game:game,UI,RunItems:R,Chests:C,EnemyMgr:foes,BossItems:B}=G
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const close=(a,b)=>check(Math.abs(a-b)<1e-6,a+' vs '+b)
  const key=(code,repeat=false)=>window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code==='KeyE'?'e':code,repeat}))
  const double=b=>b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:2}))
  const leave=()=>$('.relics section > button')
  const names=()=>all('.relics .grid strong').map(e=>e.textContent).join()
  const pair='heartwood-seed'
  const full={[pair]:1,'wind-bobbin':10,'oak-heart':10,'hawk-pin':10}
  const frames=(n,axis=[0,0])=>{for(let i=0;i<n;i++) game.tick(1/60,axis)}
  let p,st,ch
  game.frameStep=()=>{}
  G.Audio.unlock()
  G.DB.save.onboardingSeen=true
  function fresh(items={},plane=G.Regions.BY.plains) {
    let seed=722
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    game.start(1001,plane)
    p=game.player;st=game.st
    Object.assign(st,{spawn:999,nextFormation:999,nextHunt:999})
    G.World.reset(st.plane,722)
    C.reset(st.plane)
    p.items={...items}
    R.rebuild(p)
    p.gold=500
    p.signature.t=90
    UI.hud()
  }
  function open(rank=0,items=full) {
    fresh(items)
    if(rank===4) {
      st.rewards.push('Briar')
      frames(1)
    } else {
      p.x=[0,6,12,20][rank]*C.levelSize
      C.update(p,st,true)
      ch=C.active.find(c=>!c.sealed && c.tier.boost===rank && (rank || c.i==null))
      check(ch,'missing rank '+rank)
      p.x=ch.x;p.y=ch.y
      game.draw()
      C.update(p,st)
    }
    check(UI.screen==='relics' && !game.active,'chest')
  }
  function boss(dex,index=0) {
    const e=G.Spawner.boss(G.getCreature(dex),180,15,index)
    e.age=5
    foes.list.push(e)
    return e
  }
  function foe(x,y=0) {
    const e=new G.Enemy(G.getCreature(12),p.x+x,p.y+y,{...G.Enemies.TIERS[0],hp:5000})
    e.stun=20
    foes.list.push(e)
    return e
  }
  function merged() {
    key('KeyE')
    check(UI.screen==='menu','title')
    G.Regions.recordDepth('peaks',9)
    check(!G.Regions.open(4) && G.Regions.recordDepth('peaks',10).unlockedPlane.id==='wilds','forest threshold')
    for(const id of ['flashstride','pennon-rush']) {
      fresh()
      p.x=-96
      p.moves.push(G.Moves.instance(id))
      foe(48)
      frames(1)
      check(p.rush && p.x===-96,'dash cast')
      const length=p.rush.m.radius
      frames(10)
      close(p.x,-96+length/2)
      frames(10)
      check(!p.rush && Math.abs(p.x+96-length)<.01,'smooth dash '+id)
    }
    fresh(full)
    p.x=5500;st.time=st.nextHunt=32
    G.MiniBoss.update(st,p,0)
    const hunter=foes.list.find(e=>e.miniBoss)
    close(hunter.hp,hunter.summonHp*1.4)
    close(st.nextHunt,67.2)
    fresh(full)
    const e=boss(10)
    st.grants=1
    frames(1)
    check(st.score==='march1','battle music')
    e.die(null,true)
    frames(1)
    check(st.falls[0].boss===e && st.score==='coda' && !st.rewards.length,'fall and music')
    frames(125)
    check(st.score===G.Audio.themes[st.plane.music] && $('.boss-loot .prize') && names()==='Soul Orb Cache,Vitality Surge,Leyline Tome,Wrath Nova' &&
      st.grants===1 && p.heldBossItem.name==='Briarheart Ward','free loot before level')
    key('KeyE')
    check(!p.burst,'key through loot')
    leave().click()
    frames(1)
    check(UI.screen==='levelup' && !st.grants,'deferred level')
  }
  function swaps() {
    open(0,{[pair]:1,'hawk-pin':1,'oak-heart':1})
    check(!$('#swap-relic'),'early swap')
    for(let rank=0;rank<5;rank++) {
      open(rank)
      const before=names(),old=leave(),card=$('.grid button'),gold=p.gold,stats=JSON.stringify(p.S)
      check(before.includes('Vitality Surge') && old.textContent==='Leave permanently','fallback and leave')
      const swap=$('#swap-relic')
      double(swap)
      check(!$('.sacrifice'),'double swap')
      swap.click()
      check(all('[data-relic]').length===4 && $('[data-relic="heartwood-seed"] b').textContent.includes('synergy'),'four choices and pair warning')
      const stale=$('[data-relic="oak-heart"]')
      double(stale)
      card.click();old.click()
      check($('.sacrifice'),'stale claim/leave')
      key('Escape')
      stale.click()
      check(names()===before,'escape changed roll')
      $('#swap-relic').click()
      $('#cancel-sacrifice').click()
      check(names()===before && JSON.stringify(p.S)===stats && p.gold===gold && !st.orbs &&
        JSON.stringify(p.items)===JSON.stringify(full),'cancel charged or changed relics')
      const hp=p.hp,max=p.maxHp
      $('#swap-relic').click()
      const remove=$('[data-relic="oak-heart"]')
      remove.click();remove.click()
      check(!p.items['oak-heart'] && p.maxHp===max-150 && p.hp===hp-150 && p.gold===gold &&
        !st.orbs && !$('#swap-relic') && $('.grid img'),'remove all and refill rank '+rank)
      const freshNames=names()
      if(rank!==4) {
        check(ch.rerolled && ch.choices.every(id=>{
          const tier=G.Items.RARITIES.indexOf(G.Items.BY[id].rarity)
          return tier>=ch.tier.minTier && tier<=(ch.tier.maxTier??4)
        }),'wrong tier')
        UI.resume()
        UI.shop(false,ch)
        check(names()===freshNames,'revisit rerolled')
      }
      p.items['oak-heart']=1
      R.rebuild(p)
      if(rank!==4) {UI.resume();UI.shop(false,ch)}
      else UI.shop(true)
      check(!$('#swap-relic'),'second sacrifice offered')
      delete p.items['oak-heart']
      R.rebuild(p)
      key('Escape')
      const decline=leave()
      decline.click();decline.click()
      swap.click();remove.click()
      check(game.active && (rank===4 || ch.opened && !C.claim(ch,p,st)) && !p.items['oak-heart'] &&
        p.gold===gold && !st.orbs && !p.xp && p.hp===hp-150,'burn refunded or paid')
    }
    for(const [id,stat] of [['wind-bobbin','spd'],['hawk-pin','crit'],['racing-dial','atkSpd'],['quiet-pendulum','dmg']]) {
      const items={[pair]:1,'oak-heart':1,'spring-vessel':1,[id]:G.Items.BY[id].max}
      open(1,items)
      if(id==='quiet-pendulum') R.tick(p,11)
      const old=p.S[stat],time=p.signature.t
      $('#swap-relic').click()
      $('[data-relic="'+id+'"]').click()
      check(p.S[stat]<old && !p.items[id] && p.signature.t===time && Number.isFinite(G.Stats.moveFor(p,p.signature).cd),'stat '+id)
    }
    open(0,{...full,'oak-heart':1})
    p.hp=1
    $('#swap-relic').click()
    $('[data-relic="oak-heart"]').click()
    check(p.hp===1 && !p.dead,'removing HP at low life')
    const price=C.price()
    $('.grid button').click()
    check(ch.opened && st.orbs===1 && p.gold===500-price,'rerolled pick cost')
    open(0,{[pair]:1,'market-script':3,'wind-bobbin':1,'hawk-pin':1})
    p.gold=C.price()
    $('#swap-relic').click()
    $('[data-relic="market-script"]').click()
    check(p.S.orbCost===1 && C.price()>p.gold && !st.orbs,'lost discount and free swap')
    $('.grid button').click()
    check(ch.opened && st.orbs===1 && p.gold===0,'honor original quote')
    fresh(full)
    st.bossChests=1
    G.Moves.levelUp(p.signature);G.Moves.levelUp(p.signature)
    st.rewards.push('First','Second')
    frames(1)
    check($('.evolution') && !$('#swap-relic'),'swap in evolution')
    $('.grid button').click()
    frames(1)
    const dmg=p.signature.dmg,range=p.S.range
    $('#swap-relic').click()
    check($('[data-relic="heartwood-seed"] b').textContent.includes('Evolution stays'),'missing evolution warning')
    $('[data-relic="heartwood-seed"]').click()
    close(p.S.range,range/1.15)
    check(p.signature.evolved && p.signature.dmg===dmg && !p.items[pair] &&
      $('.build-strip').textContent.includes('Unbound') && $('.grid img'),'evolved pair removal')
    $('.grid button').click()
    check(game.active && !st.orbs && p.gold===500,'free rerolled boss pick')
  }
  function drop(dex,index=0) {
    p.need=1e6
    boss(dex,index).die(null,true)
    frames(150)
    check($('.boss-loot') && p.heldBossItem===B.items[dex],'missing drop '+dex)
    leave().click()
    frames(1)
    check(game.active && $('.run-notice').textContent.includes(B.items[dex].name),'missing callout '+dex)
  }
  function effects(drops) {
    for(const [dex,name,duration] of drops) {
      fresh(full)
      drop(dex)
      check(p.heldBossItem.name===name && p.heldBossItem.rarity==='rare' && $('#boss-item strong').textContent===name &&
        JSON.stringify(p.items)===JSON.stringify(full),'mapping or slots '+name)
      const stats=JSON.stringify(p.S),before={...p.S},atk=p.atk
      key('KeyE',true)
      check(!p.burst,'repeat')
      key('KeyE')
      check(!p.heldBossItem && p.burst?.left===duration && duration>=5 && duration<=10,'duration '+name)
      const e=foe(56),other=foe(92,20)
      const hostile=G.Projectiles.spawn({friendly:false,x:92,y:0,vx:70})
      const t=p.signature.t
      p.hp-=30
      const hp=p.hp
      if([24,56,69].includes(dex)) G.Projectiles.spawn({x:e.x,y:e.y,hits:new Set(),m:p.signature})
      if(dex===17) {
        st.drops.push({x:510,y:0,value:1})
        st.hearts.push({x:510,y:0,size:0,expires:50})
      }
      frames(1,dex===63?[1,0]:[0,0])
      game.draw()
      const hurt=e.hp<e.maxHp
      if(dex===10) check(hurt && e.vx>0,'thorn damage and push')
      if(dex===11) {
        p.invuln=0
        check(hurt && !p.hurt(50) && p.hp===hp && p.burst.blocks===2,'beam and absorption')
      }
      if(dex===17) {
        close(p.S.spd,before.spd*1.55)
        check(st.hearts[0].x<510 && st.drops[0].x<510 && hurt,'slipstream')
      }
      if(dex===24) check(p.S.proj===before.proj+1 && hurt && other.hp<other.maxHp && p.burst.echoAt>0,'mirror volley')
      if(dex===30) check(hurt && other.hp<other.maxHp && p.burst.art.length===2,'chain')
      if(dex===37) {
        G.Hazards.aftermath.push({x:p.x,y:p.y,r:80,key:'w',theme:G.Hazards.themes.w,elapsed:0})
        check(hurt && !G.Hazards.movement(p,1/60) && !G.Shoals.safe(st),'pressure and sand immunity only')
      }
      if(dex===43) {
        close(p.S.crit,before.crit+.35)
        e.die(null,true)
        check(p.S.critDmg>before.critDmg && p.hp>hp,'wick drain')
      }
      if(dex===50) check(hurt && p.burst.burns.has(e),'slag damage')
      if(dex===56) {
        close(t-p.signature.t,1.6/60)
        check(other.hp<other.maxHp,'flare splash')
      }
      if(dex===63) check(hurt && e.vx>0 && !G.Projectiles.all().includes(hostile),'quake')
      if(dex===69) {
        close(p.atk,atk*1.45);close(p.S.spd,before.spd*1.45)
        check(p.hp>hp && other.hp<other.maxHp,'fang leech and slash')
      }
      if(dex===113) {
        close(t-p.signature.t,2/60);close(hostile.t,.5/60);close(e.stun,20-.5/60)
        close(p.S.pickup,before.pickup*2)
      }
      if(dex===114) check(hurt && p.S.reduce<before.reduce,'starfall and ward')
      const left=p.burst.left
      UI.pause();frames(3);key('KeyE')
      check(p.burst.left===left,'pause')
      UI.resume()
      foes.list=[];G.Projectiles.clear()
      frames(duration*60-2)
      check(p.burst?.left>0,'early expiry '+name)
      frames(1)
      game.draw()
      check(!p.burst && !p.heldBossItem && !$('#boss-item') && !p.mods.bossItem &&
        JSON.stringify(p.S)===stats && p.atk===atk,'stale effect '+name)
      const cd=p.signature.t
      frames(1)
      close(cd-p.signature.t,1/60)
    }
  }
  function guards() {
    fresh({},G.Regions.BY.tides)
    const water=G.Routes.water
    G.Routes.water=()=>'deep'
    try {
      p.drowning=.6
      B.give(p,{dex:37})
      key('KeyE')
      frames(1)
      check(p.attackRate===1 && G.Environment.speed(p)===1 && p.drowning<.6 && !p.submersion,'no self-sink')
      frames(480)
      check(p.attackRate<1 && G.Environment.speed(p)<1 && p.drowning>0 && p.submersion>0,'tide expired')
    } finally {G.Routes.water=water}
    fresh()
    drop(10,6)
    st.echo={index:7,at:st.time}
    frames(185)
    const echo=foes.list.find(e=>e.ascended && !e.dead)
    check(echo,'echo landing')
    echo.die(null,true)
    check(p.heldBossItem===B.items[echo.dex],'echo replacement')
    frames(156)
    leave().click()
    const held=p.heldBossItem
    UI.pause();key('KeyE');UI.resume()
    const modal=$('dialog#credits')
    modal.showModal();key('KeyE');modal.close()
    st.puzzle={};key('KeyE');st.puzzle=null
    p.dead=true;key('KeyE');p.dead=false
    check(!p.burst && p.heldBossItem===held,'blocked key consumed item')
    G.Settings.set('reduceMotion',true)
    key('KeyE')
    const active=p.burst
    boss(69).die(null,true)
    check(p.heldBossItem===B.items[69] && p.burst===active,'active and new drop')
    key('KeyE')
    frames(1);game.draw()
    check(p.burst===active,'stacked activation')
    const old=p
    fresh()
    check(!old.burst && !old.heldBossItem && !old.mods.bossItem && !p.burst && !p.heldBossItem,'restart')
    drop(17)
    key('KeyE')
    boss(30).die(null,true)
    game.surrender()
    key('KeyE')
    check(!p.burst && !p.heldBossItem && !p.mods.bossItem && st.over,'death')
    G.Settings.set('reduceMotion',false)
  }
  function showcase(dex=114) {
    fresh({[pair]:1,'hawk-pin':1})
    while(p.level<8) p.levelUp()
    drop(dex)
    frames(200)
    G.Hazards.clear()
    G.FX.clear()
    p.x=p.y=0
    const sentinel=boss(11,1)
    sentinel.x=218;sentinel.y=56;sentinel.freeze=6
    for(const [x,y] of [[-180,42],[-102,155],[40,164],[-138,-102],[18,-122],[-260,140],[118,-91]]) foe(x,y)
    p.signature.t=80
    st.wardStock.W=1
    game.draw()
  }
  function active() {
    check(p.burst && !p.heldBossItem,'tap/key activation')
    frames(163)
    game.draw()
    check(p.burst.left<6 && $('#boss-item.active') && $('#boss-item kbd').textContent.endsWith('s') &&
      $('#boss-item').style.getPropertyValue('--left') && p.burst.art.length,'active countdown and VFX')
  }
  function layout() {
    const bounds=el=>el.getBoundingClientRect()
    const collision=(a,b)=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top
    const within=el=>{
      const a=bounds(el)
      check(a.left>=0 && a.right<=innerWidth+.5 && a.top>=0 && a.bottom<=innerHeight+.5 && a.width>0,'offscreen '+el.outerHTML.slice(0,110))
      check(el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1,'overflow '+el.outerHTML.slice(0,110))
    }
    if(UI.screen==='relics') {
      const buttons=all('main button')
      for(const el of all('main,main section,main h2,main button,main img,main p,.grid,.sacrifice-list,.build-strip')) {
        if(!bounds(el).width) continue
        within(el)
        if(el.matches('button,h2,p')) for(const b of buttons) if(el!==b)
          check(!collision(bounds(el),bounds(b)),'overlap '+el.textContent+' / '+b.textContent)
      }
    } else {
      const moves=$('#moves'),chip=$('#boss-item')
      within(moves)
      for(const el of all('.vitals,.boss-hud,.boss-cue')) {
        const r=bounds(el)
        if(!r.width) continue
        for(const b of all('#moves,#boss-item')) {
          const a=bounds(b)
          if(r.right>a.left && r.left<a.right) check(a.top-r.bottom>=8,'action gap '+(a.top-r.bottom))
        }
      }
      if(!chip) return true
      const rect=bounds(chip)
      within(chip)
      for(const el of all('#moves,#shop,#pause,#mute,.vitals,.boss-hud,.boss-cue,.run-points,.run-dock,.ward-stock,#depth-badge,#dev-dock,.run-notice')) {
        if(bounds(el).width) check(!collision(rect,bounds(el)),'chip overlaps '+el.className+' '+el.id)
      }
      const {width:w,height:h}=$('#field'),c=document.createElement('canvas').getContext('2d')
      const sites=C.active.splice(0)
      const arrows=[]
      c.roundRect=()=>arrows.push(c.getTransform())
      for(const dx of [-1,-.5,0,.5,1]) {
        C.active.splice(0,C.active.length,{x:p.x+w*dx,y:p.y-h,tier:C.tierForDistance(0)})
        C.drawCompass(c,p.x-w/2,p.y-h/2,w,h,p,12,0)
      }
      C.active.splice(0,C.active.length,...sites)
      check(arrows.length && arrows.every(({a,e,f})=>!collision(rect,{
        left:(e-50*a)*innerWidth/w,right:(e+50*a)*innerWidth/w,top:(f-50*a)*innerHeight/h,bottom:(f+50*a)*innerHeight/h
      })),'compass clearance '+rect.bottom+' / '+JSON.stringify(arrows.map(({a,e,f})=>[a,e,f])))
      check(rect.height>=44,'touch target')
    }
    return true
  }
  function sixCards() {
    open(3,{[pair]:1,'choice-comb':1,'forked-wick':1,'dusk-aperture':1})
    check(all('.grid button').length===6 && $('#swap-relic'),'six choices and swap')
    layout()
    $('#swap-relic').click()
    layout()
    $('[data-relic="heartwood-seed"]').click()
    layout()
  }
  return {open,merged,swaps,effects,guards,showcase,active,layout,key,sixCards}
}

const resize=(send,[device,width,height])=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:device!=='desktop'})
const init='window.test41=('+fixture+')();true'
await browser(async({evaluate:ev,send})=>{
  assert.deepEqual(await ev('Object.values(G.Bosses).map(b=>[b.dex,b.name])'),catalog.map(b=>[b.dex,b.name]))
  await ev(init)
  await ev('test41.merged()')
  console.log('PASS forest, both charges, hunters, fall, victory music, full boss boons and loot before levels')
  await ev('test41.swaps()')
  console.log('PASS frontier, I–IV and boss swaps, stale/double guards, cancel, burn, stats, pair and evolution')
  await ev('test41.effects('+JSON.stringify(drops)+')')
  await ev('test41.guards()')
  console.log('PASS 30 boss drops, effects, clocks, cleanup, echo, input guards, reduced motion, restart and death')
  for(const screen of screens) {
    const [device]=screen
    await resize(send,screen)
    async function shot(name) {
      await ev('Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode())]).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))')
      await ev('test41.layout()')
      const {data}=await send('Page.captureScreenshot',{format:'png'})
      writeFileSync(resolve(dir,'m41-'+name+'-'+device+'.png'),Buffer.from(data,'base64'))
    }
    await ev('test41.open(3)')
    await shot('chest')
    await ev('document.querySelector("#swap-relic").click()')
    await shot('picker')
    await ev('test41.sixCards();test41.open(4);test41.layout();test41.showcase(113);test41.layout()')
    const point=await ev('(()=>{const r=document.querySelector("#boss-item").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
    if(device==='desktop') {
      for(const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1})
      assert(await ev('G.Game.player.burst.item.key==="axis"'))
    }
    await ev('test41.showcase();G.Game.player.heldBossItem=null;G.Game.draw();test41.layout();test41.showcase()')
    await shot('held')
    if(device==='desktop') {
      await send('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyE',key:'e'})
      await send('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyE',key:'e'})
    }
    else {
      await send('Emulation.setTouchEmulationEnabled',{enabled:true})
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
    await ev('test41.active()')
    await shot('active')
    console.log('PASS',device,'chest, picker, boss HUD, compass, input and active burst')
  }
})
await browser(async({evaluate:ev,send})=>{
  await ev(init)
  for(const screen of screens) {
    await resize(send,screen)
    await ev('test41.showcase(113);test41.layout();document.querySelector("#dev-toggle").click()')
    assert(await ev('!document.querySelector("#dev-panel").hidden && !document.querySelector("#boss-item").getBoundingClientRect().width'))
    assert(await ev('test41.key("KeyE");!!G.Game.player.heldBossItem'))
    await ev('document.querySelector("#dev-toggle").click();test41.layout()')
  }
  console.log('PASS Dev Mode popover, key exclusion and chip restoration on all three screens')
},{signedOut:true,host:'127.0.0.1'})
