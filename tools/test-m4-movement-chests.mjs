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
  let seed=441
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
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

    pl=start()
    const names=['Frontier','Deep','Distant','Outer Reach']
    const averages=[0,900,1900,3200].map((dist,i)=>{
      const tier=chests.tierForDistance(dist)
      check(tier.name===names[i]+' Reliquary' && tier.boost===i && tier.minTier===i,'tier '+dist)
      if(i) check(chests.tierForDistance(dist-.01).boost===i-1,'boundary '+dist)
      check(tier.extraChoices===Number(i>=2) && tier.bonusHeal===[0,.12,.2,.3][i],'bonuses')
      let sum=0,count=0
      for(let n=0;n<1000;n++) {
        const ids=RunItems.roll(pl,3+tier.extraChoices,tier)
        check(new Set(ids).size===3+tier.extraChoices,'distinct options')
        for(const id of ids) {
          const rank=Items.RARITIES.indexOf(Items.BY[id].rarity)
          check(rank>=i,'rarity floor')
          sum+=rank
          count++
        }
      }
      return sum/count
    })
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
    pl=start()
    const outer=chests.active.find(site=>site.tier.roman==='IV')
    pl.x=outer.x; pl.y=outer.y; pl.gold=cost; pl.hp=10; pl.S.choices=1
    frames(1)
    check($('.relics h2').textContent===outer.tier.name && $('.relics p').textContent.includes('30%'),'outer details')
    check(document.querySelectorAll('.relics .grid button').length===5,'extra choices')
    const hp=pl.hp
    $('.relics .grid button').click()
    check(close(pl.hp,hp+.3*pl.maxHp) && !pl.gold && outer.opened,'outer heal')
    pl=start()
    pl.gold=4
    game.st.slain='Sentinel'
    UI.shop(true)
    check($('.relics h2').textContent==='Boss Relic Chest','boss title')
    $('.relics .grid button').click()
    check(game.active && pl.gold===4 && !game.st.orbs && Object.keys(pl.items).length===1 &&
      stats.orbsOpened===opened+2,'free boss reward')
    return averages
  } finally {
    Math.random=random
    game.active=false
  }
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
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  const labels=await evaluate('('+mobileEdge.toString()+')()')
  assert.equal(labels.length,2)
  assert(labels.every(label=>label.left>0 && label.right<672))
  console.log('PASS movement | 5 themes, escalation, dodge, ambient, flanks, lanes and volleys')
  console.log('PASS Reliquaries | ping, affordability, cooldown, purchase, backtracking, heal, free boss and mean ranks',averages)
})
