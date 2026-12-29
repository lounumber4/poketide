import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Each scenario runs synchronously in Chrome, so only these ticks advance time.
function scenarios() {
  const {Game:game,EnemyMgr:enemies,Spawner,UI,BossCombat,Chests}=G
  const slots=G.Enemies.BOSS_SLOTS, dt=1/60, idle=[0,0], east=[1,0]
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const close=(a,b)=>check(Math.abs(a-b)<1e-7,a+' != '+b)
  const frames=(n,axis=idle)=>{for(let i=0;i<n;i++) game.tick(dt,axis)}
  const live=()=>enemies.list.filter(e=>e.boss&&!e.dead)
  const random=Math.random
  let seed=887,roll
  Math.random=()=>roll??((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function start(slot=0,plane=G.Regions.BY.tides,dex=3) {
    game.start(dex,plane)
    Object.assign(game.st,{time:slots[slot].at-dt,boss:slot,spawn:99,nextFormation:999,nextHunt:999})
    const p=game.player
    p.moves=[]
    p.S.dodge=0
    return p
  }
  try {
    // Keep the legacy three-second crater scenarios on their original clock.
    const shoals=[24,30,37,43,216,219,226,228]
    for(const id of shoals) G.Encounters.disabled.add(id)
    let p=start()
    p.moves=[G.Moves.instance('rimewake')]
    frames(1)
    const site=game.st.landing
    close(site.at,slots[0].at+3)
    check(!site.hurt && !site.update && !live().length,'only a ground warning')
    for(let i=0;i<180;i++) {
      if(i) frames(1)
      check(!enemies.all().length && !enemies.queryCircle(0,0,500).length,'targetable early')
      check(!G.Projectiles.nearest(enemies.list,0,0,500) && p.moves[0].t<=0,'auto-cast early')
      check(p.hp===p.maxHp && !G.Projectiles.all().length && !p.dmgDealt,'attack before impact')
      check(BossCombat.seconds(site,game.st.time)===3-Math.floor(i/60),'second '+i)
    }
    p.moves=[]
    let hits=0
    const hurt=p.hurt
    p.hurt=function(...args){hits++;return hurt.apply(this,args)}
    frames(1)
    close(game.st.time,slots[0].at+3)
    check(!game.st.landing && live().length===1 && live()[0].age===0,'exact impact')
    check(!game.st.panX && !game.st.panY,'landing pan')
    frames(35,east)
    close(p.hp,p.maxHp*.46)
    check(hits===1 && live()[0].age>0 && live()[0].x!==0,'single hit then normal movement')
    for(const x of [150,150.01]) {
      p=start()
      frames(1)
      p.x=x
      frames(180)
      close(p.hp,p.maxHp*(x===150?.46:1))
    }

    p=start(1)
    frames(1)
    const old=Spawner.boss(G.getCreature(30),0,90,0)
    enemies.list.push(old)
    const normal=Spawner.spawn(75,0,0,true),elite=Spawner.spawn(-75,0,0,true)
    elite.elite=true
    const minion=Spawner.summon(old,38,0,-150),outside=Spawner.spawn(150.01,0,0,true)
    for(const e of enemies.list) Object.assign(e,{speed:0,cool:99,shield:10})
    const before=G.DB.save.stats.totalKills
    frames(179)
    check(enemies.list.every(e=>e.hp===e.maxHp),'foe hit early')
    frames(1)
    check([normal,elite,minion].every(e=>!e.dead && e.hp===e.maxHp && !e.yielding),'crushed by landing')
    check(outside.hp===outside.maxHp && old.hp===old.maxHp && live().length===2,'splash outside or boss hit')
    check(!p.gold && !p.earned && !p.xp && !p.kills && !p.dmgDealt && !game.st.drops.length &&
      G.DB.save.stats.totalKills===before,'environmental payout')
    check(normal.hurt(1)>0 && !p.kills,'untargetable after landing')
    outside.hurt(outside.maxHp*3)
    close(p.gold+p.earned,outside.goldDrop*p.S.gold/1.5)
    check(p.kills===1 && game.st.drops.length===1,'normal kill credit')

    for(const depth of [1,12,30]) {
      p=start()
      p.x=(depth-1)*Chests.levelSize
      p.S.armor=15;p.S.reduce=.8;p.S.contactLess=.5;p.S.ward=.35
      frames(181)
      close(p.hp,p.maxHp*(1-.54*.75*.8))
      close(p.invuln,.9)
    }
    for(const mode of ['invuln','dodge','revive','sash','lethal']) {
      p=start()
      frames(180)
      if(mode==='invuln') p.invuln=.2
      else if(mode==='dodge') p.S.dodge=1
      else {
        if(mode==='revive') G.RunItems.add(p,'phoenix-tithe')
        if(mode==='sash') G.RunItems.add(p,'last-ribbon')
        p.S.dodge=0
        p.hp=1
      }
      roll=0
      frames(1)
      roll=undefined
      if(mode==='lethal') check(p.dead && game.st.over,'lethal impact')
      else if(mode==='revive') check(p.hp>1 && !p.stacks('phoenix-tithe'),'Plume')
      else if(mode==='sash') check(p.hp===1 && p.itemState.sashAt && !p.dead,'sash')
      else check(p.hp===p.maxHp,mode+' failed')
    }

    p=start()
    frames(45)
    const chest=Chests.nearest(p)
    p.gold=Chests.price()
    p.x=chest.x;p.y=chest.y
    for(const open of [()=>UI.level(),()=>UI.shop(false,chest),()=>UI.shop(true)]) {
      open()
      check(UI.screen==='run' && game.active && !chest.opened,'landing reward lock')
    }
    for(const [screen,open] of [['paused',UI.pause],['menu',UI.menu]]) {
      const {landing,time}=game.st
      open()
      check(UI.screen===screen && !game.active,screen)
      frames(240)
      check(game.st.time===time && game.st.landing===landing && !live().length,'unfrozen '+screen)
      UI.resume()
    }
    p.gold=0 // Stay outside without automatically reopening the Reliquary.
    frames(135)
    check(game.st.landing,'early after resume')
    frames(1)
    check(live().length===1 && p.hp===p.maxHp,'outside after resume')

    for(const id of shoals) G.Encounters.disabled.delete(id)
    for(const plane of G.Regions.ALL) for(const [i,slot] of slots.entries()) {
      p=start(i,plane)
      frames(1)
      const warning=game.st.landing
      check(warning.slot===i && !game.st.victory,'pending slot '+i)
      const seconds=warning.duration
      const escape=warning.dex===11?()=>p.x<76?east:idle:east
      for(let j=1;j<Math.round(seconds*60);j++) frames(1,typeof escape==='function'?escape():escape)
      check(!live().length && !game.st.victory && game.st.landing===warning,'pending win')
      frames(1,warning.dex===11?idle:east)
      const [e]=live()
      const anchor=e.encounter?.anchor??e
      check(e.slot===i && anchor.x===0 && anchor.y===0 && !game.st.victory &&
        G.Enemies.enemies[plane.id].bosses[i].includes(e.dex),'fixed spot and local pool')
      close(game.st.time,slot.at+seconds)
      close(p.hp,p.maxHp)
    }
    p=start(3)
    frames(181,east)
    game.st.time=slots[4].at
    frames(1,east)
    UI.hud()
    check(document.querySelector('.boss-hud strong').textContent===game.st.landing.c.name,'arrival priority')
    frames(179,east)
    check(live().length===2 && !game.st.victory,'final overlap')
    const final=live()[1]
    final.hp=1;final.hurt(100)
    frames(1,east)
    check(!game.st.victory && game.st.falls.length===1,'final defeat before the chest')
    frames(150,east)
    check(!game.st.victory && UI.screen==='run' && game.st.rewards[0]===final.c.name &&
      game.st.bankedXp>0,'still one boss, chest deferred')
    frames(1)
    check(!game.st.victory && live().length===1,'old boss still counts')
    p=start(4)
    // Even the shortest final warning should straddle the overtime boundary.
    game.st.time=slots[4].at+59
    frames(1)
    check(game.st.landing && !game.st.victory,'late arrival')
    game.st.time=slots[4].at+60
    frames(1)
    check(!game.st.over && game.st.landing && !live().length && game.active,'late warning survives overtime')
    p=start()
    frames(1)
    game.surrender()
    check(!game.st.landing && !game.active,'retire cancels')

    p=start()
    const regular=G.DEX.filter(c=>!c.boss).map(c=>Spawner.foe(c,0,0,G.Enemies.TIERS[0]))
    const largest=regular.reduce((a,b)=>a.r>b.r?a:b)
    largest.elite=true
    close(largest.r,17.952)
    const tallest=Math.max(...regular.map(o=>o.bodyH))
    const bosses=G.DEX.filter(c=>c.boss)
    check(bosses.length===30,'roster size')
    for(const c of bosses) {
      const e=Spawner.boss(c,0,0,0)
      check(e.scale===3 && e.anim.scale===e.scale && e.bodyH>G.Sprites.bodyHeight(c.dex,1.65) &&
        e.r>largest.r && e.bodyH>tallest &&
        e.r>G.Sprites.bodyRadius(c.dex,1.65),c.name)
      close(e.r,63.36)
      let touches=0
      p.hurt=()=>{touches++}
      p.x=e.r+p.r+.1;e.update(0,p)
      check(!touches,'contact too far')
      p.x-=.2;e.update(0,p)
      check(touches===1,'missed contact')
    }
    const caster=Spawner.boss(G.getCreature(24),0,0,2)
    BossCombat.patterns.runes(caster,p,0)
    for(const f of caster.marks) close(Math.hypot(f.x,f.y),caster.r)
    caster.marks.length=0
    BossCombat.patterns.frostNova(caster)
    BossCombat.update(caster,p,1.1)
    check(G.Projectiles.all().length===9,'frost volley')
    for(const shot of G.Projectiles.all()) close(Math.hypot(shot.x,shot.y),caster.r)
    const diver=Spawner.boss(G.getCreature(17),0,0,0)
    BossCombat.patterns.dive(diver,p)
    close(diver.marks[0].r,diver.r)

    // Find a real pocket of walkable terrain with no long cardinal exit.
    for(const id of shoals) G.Encounters.disabled.add(id)
    p=start(0,G.Regions.BY.tides,9)
    let found=false
    for(let x=0;x<100 && !found;x++) for(let y=8;y<100;y++){
      p.x=x*32+16;p.y=y*32+16
      if(!G.World.floor(p.x,p.y)) continue
      const spot=BossCombat.warn(G.getCreature(30),0,p,game.st.time)
      if(spot.x!==p.x || spot.y!==p.y) {found=true;break}
    }
    check(found && !p.hover,'grounded pocket')
    frames(1)
    const mark=game.st.landing
    const distance=()=>Math.hypot(p.x-mark.x,p.y-mark.y)
    check(distance()<mark.r,'start inside')
    frames(90,G.U.norm(p.x-mark.x,p.y-mark.y))
    check(distance()>mark.r,'blocked escape')
  } finally {Math.random=random;game.active=false}
}

function escapeAtSize() {
  const game=G.Game
  G.Settings.set('reduceMotion',true)
  game.start(9,G.Regions.BY.tides)
  const p=game.player
  p.moves=[]
  game.st.time=G.Enemies.BOSS_SLOTS[0].at;game.st.spawn=99
  game.tick(0,[0,0])
  game.draw()
  const {x,y,r}=game.st.landing, field=document.querySelector('#field')
  const panel=document.querySelector('.boss-hud')
  const clear=panel.getBoundingClientRect().bottom<innerHeight*(.5-r/field.height)
  const label=panel.querySelector('small').textContent
  for(let i=0;i<180;i++) game.tick(1/60,i<90?[0,0]:[1,0])
  game.active=false
  return {clear,label,centred:x===0 && y===0,escaped:p.x>r+p.r && p.hp===p.maxHp,
    offset:G.FX.offset(),speed:p.creature.spd*p.S.spd*1.68,landed:G.EnemyMgr.list.some(e=>e.boss)}
}

await browser(async({evaluate,send})=>{
  await evaluate('('+scenarios.toString()+')()')
  console.log('PASS landing | timing, targeting, impact, defences, kill credit, menus, five planes, overlap and timeout')
  console.log('PASS size | 30 bosses, hit and contact radii, beam, dive and volley geometry')
  for(const [width,height] of [[1280,720],[390,844],[844,390]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
    const r=await evaluate('('+escapeAtSize.toString()+')()')
    assert(r.clear && r.centred && r.escaped && r.landed && r.label.includes('3s'),JSON.stringify(r))
    assert.deepEqual(r.offset,[0,0])
    assert(Math.abs(r.speed-154.56)<1e-7)
  }
  console.log('PASS escape | slowest starter after 1.5 s reaction, three viewports, reduced motion and terrain')
})
