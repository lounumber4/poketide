import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Use the real HUD, picker and player in one synchronous task. Only the fixed
// steps below advance the run, independent of rendering and machine speed.
function scenarios() {
  const {Game:game,Chests:chests,Hazards:hazards,UI,FX,RunItems,Items}=G
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const $=s=>document.querySelector(s)
  const close=(a,b)=>Math.abs(a-b)<1e-6
  const frames=(n,axis=[0,0])=>{for(let i=0;i<n;i++) game.tick(1/60,axis)}
  function start(plane=G.Regions.BY.tides) {
    game.start(3,plane)
    game.st.spawn=99
    const pl=game.player
    pl.moves=[]
    pl.S.dodge=0
    check(!hazards.zones.length && hazards.campTime===0 && !chests.pingUntil,'run reset')
    return pl
  }
  function checkField() {
    const field=chests.active
    check(field.length>=10 && field.length<=18,'active population')
    for(const ch of field) {
      check(!ch.opened && G.World.floor(ch.x,ch.y),'unopened site on floor')
      check(ch.tier===chests.tierForDistance(Math.hypot(ch.x,ch.y)),'origin tier')
      for(const other of field) if(other!==ch)
        check(Math.hypot(ch.x-other.x,ch.y-other.y)>180,'spacing')
    }
  }
  const expected=[
    ['Solar Spear','#ffd875'],['Riptide Geyser','#63d8ff'],['Mire Eruption','#c57dff'],
    ['Lava Fissure','#ff7847'],['Thorn Burst','#76ea8d']
  ]
  const random=Math.random
  let seed=441,fixed
  Math.random=()=>fixed??((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  try {
    for(const [i,plane] of G.Regions.ALL.entries()) {
      const pl=start(plane),hp=pl.hp
      checkField()
      const nearby=chests.active.filter(ch=>ch.dist>=380 && ch.dist<=650 && ch.tier.roman==='I')
      check(nearby.length>=2 && Math.hypot(nearby[0].x-nearby[1].x,nearby[0].y-nearby[1].y)>540,'starting pair')
      frames(131)
      check(!hazards.zones.length,'surge too early')
      frames(2)
      const z=hazards.zones[0]
      check(z && z.x===pl.x && z.y===pl.y && z.wind>=1.15 && z.wind<=1.45,'surge aim and windup')
      check(z.theme.name===expected[i][0] && z.theme.color===expected[i][1],plane.id+' theme')
      frames(64)
      check(pl.hp===hp,'damage before warning finished')
      game.draw()
      frames(16)
      check(pl.hp<hp && !hazards.zones.length,'surge did not resolve')
      if(i===1) check(pl.chill>1 && pl.chill<=1.1,'geyser chill')
      if(i===2) check(pl.venom>1.5 && pl.venomRate>0,'mire venom')
      if(i===3) check(Math.hypot(pl.vx,pl.vy)>100 && z.dmg>12,'lava burst')
      if(i===4) check(pl.chill>0,'thorn snare')
      frames(104)
      check(hazards.zones.length===3,plane.id+' camp escalation at '+hazards.campTime)
    }
    let pl=start()
    frames(135)
    frames(20,[1,0])
    check(hazards.campTime<.1,'anchor reset')
    frames(60,[1,0])
    check(pl.hp===pl.maxHp && FX.callouts.includes('DODGED!'),'clean dodge')
    frames(162,[1,0])
    check(hazards.zones.some(z=>z.x>pl.x),'moving bombardment')
    pl=start()
    frames(183)
    game.st.spawn=0
    frames(1)
    const [a,b]=G.EnemyMgr.list
    check(a && b && Math.hypot(a.x+b.x,a.y+b.y)<4,'camp flank')
    pl=start()
    const enemy=dex=>new G.Enemy(G.getCreature(dex),145,0,G.Enemies.TIERS[2])
    enemy(21).special(pl,145,Math.PI)
    check(hazards.zones.some(z=>z.x===pl.x && z.y===pl.y && z.wind>1),'zoner aim')
    for(const dex of [7,15]) {
      const e=enemy(dex)
      e.special(pl,145,Math.PI)
      check(e.wind>0 && e.charge[0]<0,'dash warning')
    }
    for(const dex of [25,16]) {
      G.Projectiles.clear()
      const e=enemy(dex)
      e.cool=0
      e.update(1/60,pl)
      check(e.cool>=2 && e.cool<=3.2 && G.Projectiles.all().some(p=>p.vx<0 && close(p.vy,0)),'aimed volley')
    }
    pl=start()
    enemy(4).special(pl,145,Math.PI)
    frames(42)
    check(pl.hp===pl.maxHp,'beam fired before warning')
    frames(15)
    check(pl.hp<pl.maxHp,'beam missed stationary player')

    const distances=[0,900,1900,3200]
    const rings=distances.map(chests.zoneForDistance)
    const curves={
      hpMult:[.85,1.18,1.55,2.05],dmgMult:[.85,1.15,1.45,1.85],spdMult:[.94,1.04,1.12,1.20],
      spawnRateMult:[.90,1.12,1.30,1.48],eliteChance:[0,.12,.25,.40],
      xpMult:[.72,1.30,1.95,2.75],goldMult:[.65,1.45,2.35,3.50]
    }
    for(const [key,values] of Object.entries(curves)) {
      check(rings.every((z,i)=>z[key]===values[i] && (!i || z[key]>rings[i-1][key])),key+' progression')
    }
    const wave=G.Enemies.TIERS[0]
    for(const [i,z] of rings.entries()) {
      pl=start()
      const st=game.st,d=distances[i]+100,x=-.6*d,y=.8*d
      fixed=.99
      // Hold wave and role constant. Kill back at the origin after spawning.
      for(let n=0;n<10;n++) {
        const e=G.Spawner.spawn(x,y,0,true)
        check(!e.elite && e.hp===e.maxHp && close(e.hp,wave.hp*z.hpMult) &&
          close(e.damage,wave.dmg*z.dmgMult) && close(e.speed,wave.spd*z.spdMult),'spawn stats '+z.roman)
        e.x=e.y=0
        e.hurt(999)
      }
      check(st.drops.length===10 && st.drops.every(drop=>close(drop.value,wave.xp*z.xpMult)) &&
        pl.gold===[13,29,47,70][i],'kill rewards '+z.roman)
      fixed=0
      const elite=G.Spawner.spawn(x,y,0,true)
      check(elite.elite===!!i,'elite roll '+z.roman)
      if(i) {
        const normal=G.EnemyMgr.list[0]
        check(close(elite.hp,normal.maxHp*1.35) && close(elite.damage,normal.damage*1.2) &&
          elite.speed===normal.speed,'elite stats')
        const before=pl.gold+pl.earned
        elite.hurt(999)
        check(close(st.drops.at(-1).value,2*normal.xp) && close(pl.gold+pl.earned-before,2*normal.goldDrop),'elite loot')
      }
      pl.x=x;pl.y=y;st.spawn=0
      G.Spawner.update(0,pl,st)
      check(close(st.spawn,1/(1.8*z.spawnRateMult)),'player spawn rate '+z.roman)
      const slot=G.Enemies.BOSS_SLOTS[0],boss=G.Spawner.spawn(x,y,0,false,slot)
      check(!boss.elite && boss.hp===slot.hp && boss.damage===slot.dmg && boss.xp===slot.xp && boss.goldDrop===50,'fixed boss')
      const minion=G.Spawner.summon(boss,12,x,y)
      check(minion.elite===!!i && minion.goldDrop===elite.goldDrop,'summon zone')
      fixed=undefined
    }
    pl=start()
    pl.x=-901;frames(1)
    check(FX.callouts.includes('DEEP ZONE · 1.5× LOOT'),'outward callout')
    pl.x=-899;frames(45)
    pl.x=-901;frames(1)
    check(!FX.callouts.some(label=>label.includes('ZONE')),'boundary jitter')
    pl.x=0;frames(145)
    pl.y=1900;frames(1)
    check(FX.callouts.includes('DISTANT ZONE · 2.4× LOOT'),'next outward callout')

    pl=start()
    const names=['Frontier','Deep','Distant','Outer Reach']
    const averages=distances.map((dist,i)=>{
      const tier=chests.tierForDistance(dist)
      check(tier===rings[i] && tier.name===names[i]+' Reliquary' && tier.boost===i && tier.minTier===i,'tier '+dist)
      if(i) check(chests.tierForDistance(dist-.01).boost===i-1,'boundary '+dist)
      check(tier.extraChoices===[0,0,1,2][i] && tier.bonusHeal===[0,.15,.25,.35][i] &&
        tier.bonusXpPct===[0,.15,.35,.5][i] && tier.bonusGold===[0,0,20,40][i],'bonuses '+dist)
      let sum=0,count=0
      for(let n=0;n<1000;n++) {
        const ids=RunItems.roll(pl,3+tier.extraChoices,tier)
        check(new Set(ids).size===3+tier.extraChoices,'distinct options')
        for(const id of ids) {
          const rank=Items.RARITIES.indexOf(Items.BY[id].rarity)
          check(rank>=i && (i || rank<=1),'rarity bounds')
          sum+=rank
          count++
        }
      }
      return sum/count
    })
    const exhausted=start()
    for(const item of Items.LIST) if(Items.RARITIES.indexOf(item.rarity)<=1) exhausted.items[item.id]=item.max
    const reserve=RunItems.roll(exhausted,3,rings[0])
    check(reserve.length===3 && reserve.every(id=>Items.RARITIES.indexOf(Items.BY[id].rarity)>1),'starter fallback')
    pl=start()
    const st=game.st,ch=chests.nearest(pl),cost=chests.price(),stats=G.DB.save.stats
    const opened=stats.orbsOpened||0
    pl.gold=cost
    UI.hud()
    $('#shop').click()
    UI.shop(false)
    UI.shop(false,ch)
    check(game.active && UI.screen==='run' && chests.pingUntil===2.5 && pl.gold===cost,'no remote purchase')
    pl.gold=cost-1
    pl.x=ch.x-55;pl.y=ch.y
    frames(5,[1,0])
    check(game.active && !ch.opened && FX.callouts.includes('Need '+cost+' Soul Orbs'),'unaffordable chest')
    pl.gold++
    frames(1)
    check(!game.active && $('.relics h2').textContent===ch.tier.name,'chest proximity')
    $('.relics section > button').click()
    frames(106)
    check(game.active && pl.gold===cost && !st.orbs && !ch.opened && !Object.keys(pl.items).length,'leave cooldown')
    frames(4)
    const pick=$('.relics .grid button')
    check(!game.active && pick && pl.gold===cost,'reopen after cooldown')
    pick.click()
    pick.click()
    check(game.active && ch.opened && !chests.active.includes(ch) && !pl.gold && st.orbs===1 &&
      stats.orbsOpened===opened+1 && Object.values(pl.items).join()==='1','single purchase')
    st.grants=0
    for(const x of [5700,12000,-8300,0]) {
      pl.x=x; pl.y=0
      frames(1)
      checkField()
      check(chests.active.every(site=>site.x!==ch.x || site.y!==ch.y),'backtracking respawn')
      if(x) check(chests.active.some(site=>Math.abs(site.x-x)<1000 && site.tier.roman==='IV'),'new outer sites')
    }
    for(const [i,tier] of rings.entries()) {
      pl=start()
      const site=chests.active.find(ch=>ch.tier===tier)
      Object.assign(pl,{x:site.x,y:site.y,gold:cost,hp:10})
      pl.S.choices=1
      frames(1)
      const details=$('.relics p').textContent
      check($('.relics h2').textContent===tier.name && details.includes(tier.loot),'chest details')
      if(!i) check(!$('.chest-perks'),'no starter perks')
      else check(details.includes(Math.round(100*tier.bonusHeal)+'% max HP') &&
        details.includes(Math.round(100*tier.bonusXpPct)+'% level XP') &&
        (!tier.bonusGold || details.includes(tier.bonusGold+' Soul Orb rebate')),'perk labels')
      const cards=[...document.querySelectorAll('.relics .grid button')]
      check(cards.length===4+tier.extraChoices && cards.every(b=>{
        const rank=Items.RARITIES.indexOf(b.querySelector('small').textContent.split(' ')[0])
        return rank>=i && (i || rank<=1)
      }),'live options '+tier.roman)
      // A picked relic can change max HP. Check the decrease in missing health.
      const missing=pl.maxHp-pl.hp-pl.maxHp*tier.bonusHeal
      cards[0].click()
      cards[0].click()
      check(site.opened && close(pl.maxHp-pl.hp,missing) && close(pl.xp,pl.need*tier.bonusXpPct) &&
        pl.gold===tier.bonusGold && game.st.orbs===1,'single claim '+tier.roman)
    }
    pl=start()
    pl.gold=4
    game.st.slain='Sentinel'
    UI.shop(true)
    check($('.relics h2').textContent==='Boss Relic Chest','boss title')
    $('.relics .grid button').click()
    check(game.active && pl.gold===4 && !game.st.orbs && Object.keys(pl.items).length===1 &&
      stats.orbsOpened===opened+5,'free boss reward')
    return averages
  } finally {
    Math.random=random
    game.active=false
  }
}

function layout() {
  const {Game:game,UI,Chests,RunItems}=G
  const $=s=>document.querySelector(s)
  const check=(ok,msg)=>{if(!ok) throw Error(innerWidth+'×'+innerHeight+' '+msg)}
  const fits=selector=>{
    for(const el of document.querySelectorAll(selector)) {
      const rect=el.getBoundingClientRect()
      check(el.scrollWidth<=el.clientWidth && rect.left>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight,
        'overflow on '+(el.id||el.className||el.tagName))
    }
  }
  game.start(3,G.Regions.BY.peaks)
  const pl=game.player
  pl.gold=218
  game.st.orbs=8
  const cases=[
    [84,-112,'I · Frontier','140m','0.7× Loot'],
    [-720,960,'II · Deep','1.2km','1.5× Loot'],
    [1380,1840,'III · Distant','2.3km','2.4× Loot'],
    [-2160,-2880,'IV · Outer Reach','3.6km','3.5× Loot']
  ]
  for(const withBoss of [false,true]) {
    if(withBoss) G.Spawner.spawn(180,0,0,false,G.Enemies.BOSS_SLOTS[1])
    for(const [x,y,name,dist,rate] of cases) {
      pl.x=x;pl.y=y
      UI.hud()
      check($('.zone-name').textContent===name && $('.zone-distance').textContent===dist &&
        $('.zone-loot').textContent===rate && $('.danger-zone').clientHeight>0,'badge '+name)
      check(!!$('.boss-hud')===withBoss,'boss visibility')
      fits('#hud,#hud *')
      if(withBoss) {
        const boss=$('.boss-hud').getBoundingClientRect(),box=$('.vitals').getBoundingClientRect()
        check(boss.left>=box.right || boss.top>=box.bottom,'boss overlaps vitals')
      }
    }
  }
  // Exercise the maximum grid with the two longest Epic descriptions in separate rows.
  const outer=Chests.active.find(ch=>ch.tier.roman==='IV')
  pl.x=outer.x;pl.y=outer.y
  RunItems.add(pl,'choice-comb')
  const roll=RunItems.roll
  try {
    RunItems.roll=(_,n)=>['hail-relay','phoenix-tithe','forked-wick','ash-relay','second-wick','harvest-shroud'].slice(0,n)
    UI.shop(false,outer)
  } finally {RunItems.roll=roll}
  check(document.querySelectorAll('.relics .grid button').length===6,'six options')
  check($('main').scrollHeight<=$('main').clientHeight,'relic picker height')
  fits('main,main *')
}

function mobileEdge() {
  const plane=G.Regions.BY.tides
  G.Game.start(3,plane)
  G.World.reset(plane,722)
  G.Chests.reset(plane)
  const pl=G.Game.player,ch=G.Chests.nearest(pl)
  const cv=document.createElement('canvas')
  cv.width=672; cv.height=1455
  const c=cv.getContext('2d'),labels=[]
  c.fillText=function(text,x) {
    const {e,a}=this.getTransform()
    const r=this.measureText(text).width*a/2
    labels.push({text,left:e+x*a-r,right:e+x*a+r})
  }
  pl.gold=20
  for(const x of [26,cv.width-26]) {
    pl.x=ch.x+cv.width/2-x; pl.y=ch.y
    c.setTransform(1,0,0,1,x-ch.x,cv.height/2-pl.y)
    G.Chests.draw(c,pl,12,0)
  }
  G.Game.active=false
  return labels.filter(label=>label.text==='Tier I · Open')
}

await browser(async({evaluate,send})=>{
  const averages=await evaluate('('+scenarios.toString()+')()')
  assert.equal(averages.length,4)
  assert(averages.every((v,i)=>!i || v>averages[i-1]))
  await evaluate('document.fonts.ready.then(()=>true)')
  for(const [width,height] of [[1280,800],[844,390],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
    await evaluate('('+layout.toString()+')()')
  }
  const labels=await evaluate('('+mobileEdge.toString()+')()')
  assert.equal(labels.length,2)
  assert(labels.every(label=>label.left>0 && label.right<672))
  console.log('PASS movement | 5 themes, escalation, dodge, ambient, flanks, lanes and volleys')
  console.log('PASS zones | spawn stats, intervals, kill rewards, elites, summons, bosses, throttled callouts and responsive HUD')
  console.log('PASS Reliquaries | rarity bounds, fallback, six choices, healing, XP, rebates, free boss and mean ranks',averages)
})
