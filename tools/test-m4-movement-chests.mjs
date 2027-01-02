import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Use the real HUD, picker and player in one synchronous task. Only the fixed
// steps below advance the run, independent of rendering and machine speed.
function scenarios() {
  const {Game:game,Chests:chests,Hazards:hazards,UI,FX,RunItems,Items}=G
  const step=chests.levelSize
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
    check(field.length>0 && field.length<=16,'compass target and active cap')
    for(const ch of field) {
      check(!ch.opened && G.World.floor(ch.x,ch.y),'unopened site on floor')
      check(ch.tier===chests.tierForDistance(Math.hypot(ch.x,ch.y)),'origin tier')
      for(const other of field) if(other!==ch)
        check(Math.hypot(ch.x-other.x,ch.y-other.y)>180,'spacing')
    }
  }
  const expected=[
    ['Sunken Sands','#ffd875'],['Riptide Geyser','#63d8ff'],['Mire Grasp','#c57dff'],
    ['Cinderfall','#ff7847'],['Briar Snare','#76ea8d']
  ]
  const random=Math.random
  let seed=441,fixed
  Math.random=()=>fixed??((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  try {
    for(const [i,plane] of G.Regions.ALL.entries()) {
      const pl=start(plane),hp=pl.hp
      checkField()
      const nearby=chests.active.filter(ch=>ch.dist>=step*.16-1 && ch.dist<=step*.26+1 && ch.tier.roman==='I')
      check(nearby.length===2 && Math.hypot(nearby[0].x-nearby[1].x,nearby[0].y-nearby[1].y)>540,'starting pair')
      check(chests.active.filter(ch=>ch.dist<step/2).length===2,'inner sector reserved for starters')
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
      if(i===4) check(pl.snag?.left>0 && !pl.chill,'thorn snare independent of chill')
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
    check(hazards.zones.some(z=>z.x===pl.x && z.y===pl.y && close(z.wind,1.3/6)),'zoner aim')
    for(const dex of [7,15]) {
      const e=enemy(dex)
      e.special(pl,145,Math.PI)
      check(close(e.wind,.82/6) && e.charge[0]<0,'dash warning')
    }
    for(const dex of [25,16]) {
      G.Projectiles.clear()
      const e=enemy(dex)
      e.cool=0
      e.update(1/60,pl)
      check(close(e.wind,.74/6-1/60) && !G.Projectiles.all().length,'aim before volley')
      for(let i=0;i<7;i++) e.update(1/60,pl)
      check(e.cool>=1.5 && e.cool<=3.2 && G.Projectiles.all().some(p=>p.vx<0 && close(p.vy,0)),'aimed volley')
    }
    pl=start()
    enemy(4).special(pl,145,Math.PI)
    frames(8)
    check(pl.hp===pl.maxHp,'beam fired before warning')
    frames(1)
    check(pl.hp<pl.maxHp,'beam missed stationary player')

    check(step===2500,'units per depth')
    const levels=[[0,1],[step-.01,1],[step,2],[4*step,5],[9*step,10],[16*step,17],[29*step,30],[50*step,51]]
    check(chests.depthLevel(-1)===1,'negative depth')
    for(const [d,level] of levels) check(chests.depthLevel(d)===level,'outward level at '+d)
    for(const [d,level] of levels.toReversed()) check(chests.depthLevel(d)===level,'retreat level at '+d)

    const distances=[0,4.5*step,9.5*step,16*step]
    const rings=distances.map(chests.zoneForDistance)
    const anchors=distances.map(chests.scaleForDistance)
    const curves={
      hpMult:[.85,1.6195,2.5695,3.928],dmgMult:[.85,1.363,2.028,3.016],spdMult:[.94,1.04,1.12,1.20],
      spawnRateMult:[.90,1.036,1.156,1.26],eliteChance:[0,.12,.25,.40],
      xpMult:[.72,1.812,3.034,4.542],goldMult:[.65,1.45,2.35,3.50],
      bossHpMult:[1,1,1.35,1.85],bossDmgMult:[1,1,1.209,1.475],
      bossXpMult:[1,1,1.8,2.84],bossGoldMult:[1,1,2,3.30]
    }
    const samples=[0,6,12,18,30,50].map(n=>n*step)
    const scales=samples.map(chests.scaleForDistance)
    for(const [key,values] of Object.entries(curves)) {
      check(anchors.every((z,i)=>close(z[key],values[i])),key+' at zone thresholds')
      check(scales.every((z,i)=>!i || z[key]>scales[i-1][key]),key+' progression through Lv. 51')
      for(const d of distances.slice(1)) {
        const before=chests.scaleForDistance(d-.0001),after=chests.scaleForDistance(d+.0001)
        check(close(before[key],after[key]),key+' discontinuity at '+d)
      }
    }
    const deep=chests.scaleForDistance(1000000)
    check(close(deep.spdMult,1.4) && close(deep.spawnRateMult,1.38) && close(deep.eliteChance,.75),'pressure limits')
    for(const key of ['hpMult','dmgMult','xpMult','goldMult','bossHpMult','bossDmgMult','bossXpMult','bossGoldMult'])
      check(deep[key]>scales.at(-1)[key] && chests.scaleForDistance(distances.at(-1)+1)[key]>anchors.at(-1)[key],key+' uncapped')
    const at30=chests.scaleForDistance(29*step)
    check(close(at30.hpMult,6.892) && close(at30.dmgMult,5.239) && close(at30.xpMult,8.4628) &&
      close(at30.goldMult,6.1) && close(at30.bossXpMult,4.92),'Depth 30 scaling')
    const wave=G.Enemies.TIERS[0]
    for(const d of new Set([...distances,...samples])) {
      pl=start()
      const st=game.st,z=chests.scaleForDistance(d),x=-.6*d,y=.8*d
      fixed=.99
      // Hold wave and role constant. Kill back at the origin after spawning.
      for(let n=0;n<10;n++) {
        const e=G.Spawner.spawn(x,y,0,true)
        check(!e.elite && e.hp===e.maxHp && close(e.hp,wave.hp*z.hpMult*.7) &&
          close(e.damage,wave.dmg*z.dmgMult*1.15) && close(e.speed,wave.spd*z.spdMult),'spawn stats '+d)
        e.x=e.y=0
        e.hurt(999)
      }
      check(st.drops.length===10 && st.drops.every(drop=>close(drop.value,wave.xp*.25*z.xpMult)) &&
        close(pl.gold+pl.earned,20*z.goldMult/1.5) && pl.gold===Math.floor(20*z.goldMult/1.5+1e-8),'kill rewards '+d)
      fixed=0
      const elite=G.Spawner.spawn(x,y,0,true)
      check(elite.elite===(d>0),'elite roll '+d)
      if(d>0) {
        const normal=G.EnemyMgr.list[0]
        check(close(elite.hp,normal.maxHp*1.35) && close(elite.damage,normal.damage*1.2) &&
          elite.speed===normal.speed,'elite stats')
        const before=pl.gold+pl.earned
        elite.hurt(999)
        check(close(st.drops.at(-1).value,2*normal.xp) && close(pl.gold+pl.earned-before,2*normal.goldDrop/1.5),'elite loot')
      }
      pl.x=x;pl.y=y;st.spawn=0
      G.Spawner.update(0,pl,st)
      check(close(st.spawn,1/(1.8*z.spawnRateMult)),'player spawn rate '+d)
      // The boss can enter a different ring from the player.
      pl.x=pl.y=0
      const slot=G.Enemies.BOSS_SLOTS[0],boss=G.Spawner.boss(G.getCreature(226),x,y,0)
      check(!boss.elite && boss.hp===boss.maxHp && close(boss.hp,slot.hp*z.bossHpMult) &&
        close(boss.damage,slot.dmg*z.bossDmgMult*1.15) && close(boss.xp,slot.xp*z.bossXpMult) &&
        close(boss.goldDrop,50*z.bossGoldMult),'boss stats '+d)
      const minion=G.Spawner.summon(boss,12,x,y)
      check(minion.elite===elite.elite && minion.goldDrop===elite.goldDrop,'summon zone')
      const gold=pl.gold+pl.earned,count=st.drops.length
      boss.x=boss.y=0
      boss.hp=1
      boss.hurt(999)
      const burst=st.drops.slice(count)
      check(burst.length===11 && close(burst.reduce((sum,drop)=>sum+drop.value,0),1.25*boss.xp) &&
        close(pl.gold+pl.earned-gold,boss.goldDrop/1.5),'boss kill rewards '+d)
      fixed=undefined
    }
    pl=start()
    pl.x=-distances[1]-1;frames(1)
    check(FX.callouts.includes('DEEP RELIQUARY · 1.5× LOOT'),'outward callout')
    pl.x=-distances[1]+1;frames(45)
    pl.x=-distances[1]-1;frames(1)
    check(!FX.callouts.some(label=>label.includes('RELIQUARY')),'boundary jitter')
    pl.x=0;frames(145)
    pl.y=distances[2];frames(1)
    check(FX.callouts.includes('DISTANT RELIQUARY · 2.4× LOOT'),'next outward callout')

    pl=start()
    const names=['Frontier','Deep','Distant','Outer Reach']
    const averages=distances.map((dist,i)=>{
      const tier=chests.tierForDistance(dist)
      check(tier===rings[i] && tier.name===names[i]+' Reliquary' && tier.boost===i && tier.minTier===i,'tier '+dist)
      if(i) check(chests.tierForDistance(dist-.01).boost===i-1,'boundary '+dist)
      check(tier.extraChoices===[0,0,1,2][i] && tier.bonusHeal===[0,.15,.25,.35][i] &&
        tier.bonusXpPct===[0,.03,.06,.10][i] && tier.bonusGold===[0,0,20,40][i],'bonuses '+dist)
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
    const leave=$('.relics section > button')
    check(leave.textContent==='Leave permanently','chest decline label')
    leave.click()
    frames(110)
    check(game.active && pl.gold===cost && !st.orbs && ch.opened && !chests.active.includes(ch) &&
      !Object.keys(pl.items).length,'declined chest reopened or paid out')
    const other=chests.nearest(pl)
    pl.x=other.x;pl.y=other.y
    frames(1)
    const pick=$('.relics .grid button')
    check(!game.active && pick && pl.gold===cost,'missing next chest')
    pick.click()
    pick.click()
    check(game.active && other.opened && !chests.active.includes(other) && !pl.gold && st.orbs===1 &&
      stats.orbsOpened===opened+1 && Object.values(pl.items).join()==='1','single purchase')
    st.grants=0
    for(const n of [1,2,3,4,18,29,-41,0]) {
      pl.x=n*step; pl.y=0
      frames(1)
      checkField()
      check(chests.active.every(site=>site.x!==ch.x || site.y!==ch.y),'backtracking respawn')
      const near=chests.nearest(pl)
      const distance=site=>Math.hypot(site.x-pl.x,site.y-pl.y)
      check(distance(near)===Math.min(...chests.active.map(distance)),'nearest site on route at '+n)
      if(Math.abs(n)>16) check(near.tier.roman==='IV','new outer sites')
    }
    for(const [i,tier] of rings.entries()) {
      pl=start()
      pl.x=tier.from+step
      frames(1)
      const site=chests.active.find(ch=>ch.tier===tier && !ch.sealed)
      Object.assign(pl,{x:site.x,y:site.y,gold:cost,hp:10})
      pl.S.choices=1
      // Rebates carry fractions from earlier drops without inheriting gold bonuses.
      pl.earnGold(1)
      pl.S.gold=1.25
      const rebate=(1+tier.bonusGold)/1.5
      frames(1)
      const details=$('.relics p').textContent
      check($('.relics h2').textContent===tier.name && details.includes(tier.loot),'chest details')
      if(!i) check(!$('.chest-perks'),'no starter perks')
      else check(details.includes(Math.round(100*tier.bonusHeal)+'% max HP') &&
        details.includes(Math.round(100*tier.bonusXpPct)+'% level XP') &&
        (!tier.bonusGold || details.includes(Math.floor(rebate)+' Soul Orb rebate')),'perk labels')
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
        pl.gold===Math.floor(rebate) && close(pl.gold+pl.earned,rebate) && game.st.orbs===1,'single claim '+tier.roman)
    }
    pl=start()
    pl.gold=4
    game.st.rewards.push('Sentinel')
    frames(1)
    check($('.relics h2').textContent==='Boss Relic Chest','boss title')
    $('.relics .grid button').click()
    check(game.active && pl.gold===4 && !game.st.orbs && Object.keys(pl.items).length===1 &&
      stats.orbsOpened===opened+5,'free boss reward')
    pl=start()
    for(const item of Items.LIST) pl.items[item.id]=item.max
    pl.earnGold(1)
    pl.S.gold=1.25
    game.st.rewards.push('Sentinel')
    frames(1)
    const fallback=$('.relics .grid button')
    check(fallback.textContent.includes('Take 84 Soul Orbs'),'boss fallback preview')
    fallback.click()
    check(game.active && pl.gold===84 && close(pl.earned,0),'boss fallback with bonus and carry')
    return averages
  } finally {
    Math.random=random
    game.active=false
  }
}

function density() {
  const {Game:game,Chests:chests,World:world}=G
  const {levelSize:step,densityForDistance:chance}=chests
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  check(chance(0)===.5 && chance(step*29)===.25,'half density, halved again at Depth 30')
  let last=chance(0)
  for(const depth of [0.25,0.5,1,4,4.5,9,9.5,16,19,29,49,1000,1e9]) {
    const prob=chance(depth*step)
    check(prob>0 && prob<last,'positive decreasing density at '+depth)
    last=prob
  }

  // Count the four adjacent sectors, well inside the active list cutoff.
  // This exercises actual placement as well as the curve.
  const plane=G.Regions.ALL[0],counts=[0,0,0],maps=256
  game.start(3,plane)
  const pl=game.player,size=step/2
  for(let seed=1;seed<=maps;seed++) {
    pl.x=0
    world.reset(plane,seed)
    chests.reset(plane)
    check(chests.active.filter(ch=>ch.dist<size && ch.tier.roman==='I').length===2,'starter pair '+seed)
    for(const [i,n] of [0,29,1000].entries()) {
      pl.x=n*step
      chests.update(pl,game.st)
      for(const ch of chests.active) {
        const offset=Math.abs(Math.round((ch.x-pl.x)/size))+Math.abs(Math.round(ch.y/size))
        if(offset===1) counts[i]++
        check(ch.tier===chests.tierForDistance(ch.dist),'tier follows actual site')
      }
    }
  }
  const rates=counts.map(n=>n/(4*maps))
  for(const [i,n] of [.5,29,1000].entries())
    check(Math.abs(rates[i]-chance(n*step))<.05,'site density at '+n)

  // Force a gap wider than the entire normal search, including its corners.
  const floor=world.floor
  pl.x=1e6*step
  const distance=(x,y)=>Math.hypot(x-pl.x,y-pl.y)
  try {
    world.floor=(x,y)=>distance(x,y)>10000 && floor(x,y)
    chests.update(pl,game.st)
  } finally {world.floor=floor}
  const target=chests.nearest(pl),cost=chests.price()
  check(chests.active.length===1 && target.tier.roman==='IV' && distance(target.x,target.y)>10000 &&
    floor(target.x,target.y),'expanded search finds a walkable site')
  pl.gold=cost
  document.querySelector('#shop').click()
  check(chests.pingUntil===2.5 && !chests.canOpen(target,pl,game.st),'long-range ping only')
  const c=document.createElement('canvas').getContext('2d'),labels=[]
  c.fillText=text=>labels.push(text)
  chests.drawCompass(c,pl.x-450,pl.y-285,900,570,pl,cost,0)
  check(labels.includes('IV') && labels.includes(chests.units(distance(target.x,target.y))),'distant compass arrow')
  pl.x=target.x;pl.y=target.y
  chests.update(pl,game.st)
  check(document.querySelector('.relics h2').textContent===target.tier.name,'walk up to pinged site')
  document.querySelector('.relics .grid button').click()
  check(target.opened && chests.nearest(pl) && !chests.active.includes(target),'next ping after claim')
  game.active=false
  return rates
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
  const badge=$('#depth-badge')
  check(badge.querySelector('svg') && !$('.vitals .danger-zone'),'single depth badge')
  const cases=[
    [.42,-.56,1,'Frontier · 0.8×','#c8a06a'],
    [-3.6,4.8,7,'Outer · 1.7×','#ff6659'],
    [6.9,9.2,12,'Deep · 2.7×','#df9bff'],
    [-10.8,-14.4,19,'Deep · 3.9×','#df9bff'],
    [-30,40,51,'Deep · 10.3×','#df9bff']
  ]
  for(const withBoss of [false,true]) {
    if(withBoss) G.EnemyMgr.list.push(G.Spawner.boss(G.getCreature(56),180,0,1))
    G.Settings.set('reduceMotion',withBoss)
    for(const [x,y,level,info,color] of cases) {
      pl.x=x*Chests.levelSize;pl.y=y*Chests.levelSize
      UI.hud()
      check(badge.querySelector('b').textContent==='Lv. '+level && badge.querySelector('span').textContent===info &&
        getComputedStyle(badge).getPropertyValue('--accent')===color,'badge '+info)
      check(badge.getAnimations().length===Number(level>1 && !withBoss),'level pulse '+level)
      check(!!$('.boss-hud')===withBoss,'boss visibility')
      fits('#hud,#hud *')
      if(withBoss) {
        const boss=$('.boss-hud').getBoundingClientRect(),box=$('.vitals').getBoundingClientRect()
        check(boss.left>=box.right || boss.top>=box.bottom,'boss overlaps vitals')
      }
    }
  }
  G.Settings.set('reduceMotion',false)
  // Aim both pointers at the badge from the bottom, the diagonal and the right.
  // Read their actual canvas transforms, including the shift for coincident arrows.
  game.draw()
  const {width:w,height:h}=$('#field'),bounds=badge.getBoundingClientRect()
  const c=document.createElement('canvas').getContext('2d'),arrows=[]
  c.roundRect=()=>arrows.push(c.getTransform())
  const sites=Chests.active.splice(0)
  for(const slope of [1.3,1,.8]) {
    arrows.length=0
    Chests.active.length=0
    for(const k of [1,1.5]) Chests.active.push({x:pl.x+w*k,y:pl.y+h*k*slope,tier:Chests.tierForDistance(16*Chests.levelSize)})
    Chests.drawCompass(c,pl.x-w/2,pl.y-h/2,w,h,pl,12,0)
    check(arrows.length===2 && arrows.every(({a,e,f})=>
      (e+52*a)*innerWidth/w<bounds.left || (f+52*a)*innerHeight/h<bounds.top),'compass overlaps badge')
    const [p,q]=arrows
    check(Math.abs(p.e-q.e)>90*p.a || Math.abs(p.f-q.f)>80*p.a,'stacked compass arrows')
  }
  Chests.active.splice(0,Chests.active.length,...sites)
  // Exercise the maximum grid with the two longest Epic descriptions in separate rows.
  pl.x=20*Chests.levelSize;pl.y=0
  Chests.update(pl,game.st)
  const outer=Chests.active.find(ch=>ch.tier.roman==='IV')
  outer.sealed=false // The paid grid needs an unsealed chest, even if every nearby site is sealed.
  pl.x=outer.x;pl.y=outer.y
  UI.shop(false,outer)
  check(UI.screen==='run' && !outer.opened,'boss locks the grid')
  G.EnemyMgr.list=[]
  RunItems.add(pl,'choice-comb')
  const roll=RunItems.roll
  try {
    RunItems.roll=(_,n)=>['hail-relay','phoenix-tithe','forked-wick','ash-relay','second-wick','harvest-shroud'].slice(0,n)
    UI.shop(false,outer)
  } finally {RunItems.roll=roll}
  check(document.querySelectorAll('.relics .grid button').length===6,'six options')
  const leave=$('.relics section > button'),box=leave.getBoundingClientRect()
  const text=document.createRange()
  text.selectNodeContents(leave)
  check(text.getClientRects().length===1,'wrapped Leave permanently')
  text.selectNodeContents($('.relics h2'))
  check([...text.getClientRects()].every(r=>r.bottom<=box.top || r.right<=box.left),'Leave overlaps title')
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
  const rates=await evaluate('('+density.toString()+')()')
  console.log('PASS density | starter pairs, rare distant ping and claim, observed sector rates',rates)
  await evaluate('document.fonts.ready.then(()=>true)')
  for(const [width,height] of [[1280,800],[844,390],[640,360],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000})
    await evaluate('('+layout.toString()+')()')
  }
  const labels=await evaluate('('+mobileEdge.toString()+')()')
  assert.equal(labels.length,2)
  assert(labels.every(label=>label.left>0 && label.right<672))
  console.log('PASS movement | 5 themes, escalation, dodge, ambient, flanks, lanes and volleys')
  console.log('PASS depth | uncapped spawns, bosses and payouts, pressure limits, retreat, level pulse and compass clearance')
  console.log('PASS Reliquaries | rarity bounds, fallback, six choices, healing, XP, rebates, free boss and mean ranks',averages)
})
