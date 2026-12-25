import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'

// Exercise the real picker and reward queue synchronously between animation frames.
function scenarios() {
  const {Game:game,UI,Chests,Items,RunItems,Wilderness}=G
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const close=(a,b)=>Math.abs(a-b)<1e-6
  const tick=()=>game.tick(1/60,[0,0])
  const cards=()=>[...document.querySelectorAll('.relics .grid button')]
  const titles=()=>cards().map(b=>b.querySelector('strong').textContent)
  const pick=name=>cards()[titles().indexOf(name)]
  const leave=()=>document.querySelector('.relics section > button').click()
  const boons=['Vitality Surge','Leyline Tome','Wrath Nova']
  const pair='heartwood-seed'
  const full={[pair]:1,'wind-bobbin':1,'spring-vessel':1,'forked-wick':1}
  const reserved={'wind-bobbin':1,'spring-vessel':1,'oak-heart':1}
  const maxed=Object.fromEntries(Object.keys(full).map(id=>[id,Items.BY[id].max]))
  const tiers=['I','II','III','IV','boss']
  let p,st,ch
  function start(tier,items,sealed=false) {
    const plane=G.Regions.BY.plains
    game.start(1001,plane)
    p=game.player
    st=game.st
    st.spawn=99
    p.items={...items}
    RunItems.rebuild(p)
    G.World.reset(plane,722)
    Chests.reset(plane)
    if(tier!=='boss') {
      p.x=[0,6,12,20][tiers.indexOf(tier)]*Chests.levelSize
      Chests.update(p,st,true)
      ch=Chests.active.find(c=>c.tier.roman===tier && c.sealed===sealed)
      check(ch,'missing fixture '+tier+' sealed='+sealed)
      p.x=ch.x;p.y=ch.y
    } else ch=null
    p.gold=500
  }
  function open() {
    if(ch) Chests.update(p,st)
    else {st.rewards.push('Sentinel');tick()}
    check(UI.screen==='relics' && !game.active,'picker did not pause')
  }
  const empty=[]
  for(const tier of tiers) {
    start(tier,maxed)
    open()
    if(!boons.every(pick) || document.querySelector('main').textContent.includes('No relics available'))
      empty.push(tier+' ('+cards().length+' cards)')
  }
  check(!empty.length,'Missing boons at max stacks: '+empty.join(', '))

  for(const [items,counts] of [[{},[3,3,4,5,3]],[full,[2,2,1,1,1]],[reserved,[3,2,1,0,1]],[maxed,[0,0,0,0,0]]]) {
    for(const [i,tier] of tiers.entries()) {
      start(tier,items)
      const roll=RunItems.roll,rolls=[]
      try {
        RunItems.roll=(...args)=>{
          const ids=roll(...args)
          rolls.push([...ids])
          return ids
        }
        open()
      } finally {RunItems.roll=roll}
      const [ids]=rolls,n=counts[i],names=titles()
      check(rolls.length===1 && ids.length===n && ids.every((id,j)=>names[j]===Items.BY[id].name),'relic order '+tier)
      check(names.length===(n?[3,3,4,5,3][i]:ch?3:4) && new Set(names).size===names.length,'distinct slots '+tier)
      check(cards().slice(n).every(b=>b.dataset.category==='BOON'),'unfilled slot '+tier)
      if(!n) check(boons.every(pick),'missing core boon '+tier)
      if(items===reserved) {
        check(!RunItems.canAdd(p,Items.BY['racing-dial']) && RunItems.canAdd(p,Items.BY[pair]),'reservation')
        if(tier==='IV') {
          pick('Vitality Surge').click()
          check(Object.keys(p.items).length===3 && RunItems.add(p,pair),'boon stole paired socket')
        }
      }
      if(!Object.keys(items).length) {
        cards()[0].click()
        check(game.active && p.items[ids[0]]===1 && st.orbs===(ch?1:0),'normal relic pick '+tier)
      }
    }
  }
  for(const reward of ['Forked Wick','Radiant Aegis','Second Sight']) {
    start('IV',{'wind-bobbin':1,'spring-vessel':1,'forked-wick':1})
    p.S.choices=1
    open()
    const main=document.querySelector('main')
    check(new Set(titles()).size===6 && main.scrollHeight<=main.clientHeight &&
      cards().every(b=>b.querySelector('strong').clientWidth>80),'six landscape choices with one Epic')
    pick(reward).click()
    check(Object.keys(p.items).length===3 && RunItems.canAdd(p,Items.BY[pair]),'reserved socket')
    if(reward==='Forked Wick') check(p.items['forked-wick']===2,'Epic stack upgrade')
    if(reward==='Radiant Aegis') check(p.invuln===3,'hit protection')
    if(reward==='Second Sight') check(p.rerolls===1,'level reroll')
  }
  start('IV',{'forked-wick':10,'dusk-aperture':10})
  p.itemState.claimed=new Set(['phoenix-tithe'])
  open()
  check(cards().length===5 && pick('Vitality Surge') && !pick(Items.BY['phoenix-tithe'].name),'spent revive')

  start('IV',maxed)
  st.orbs=6
  p.hp=1
  p.earnGold(1)
  const price=Chests.price(),gold=p.gold,opened=G.DB.save.stats.orbsOpened||0
  open()
  const names=titles()
  check(document.querySelector('.chest-cost').textContent.includes(price+' Soul Orbs'),'cost')
  leave()
  check(game.active && ch.opened && p.gold===gold && st.orbs===6 && !p.xp && p.hp===1,'leave')
  ch=Chests.active.find(c=>c.tier.roman==='IV' && !c.sealed)
  check(ch,'missing second tier IV chest')
  p.x=ch.x;p.y=ch.y
  open()
  check(titles().join()===names.join(),'unstable boons')
  const rebate=p.goldPayout(40*G.Spawner.scale(ch.dist).reward,1)
  const tome=pick('Leyline Tome')
  st.landing={}
  tome.click()
  check(!p.xp && !ch.opened && p.gold===gold && UI.screen==='relics','locked pick')
  st.landing=null
  tome.click();tome.click()
  check(ch.opened && st.orbs===7 && gold-price+rebate.coins===p.gold && close(p.earned,rebate.carry) &&
    G.DB.save.stats.orbsOpened===opened+1 && !Chests.claim(ch,p,st),'single claim and rebate')
  check(close(p.hp,1+p.maxHp*.35*p.healFactor()) && close(p.xp,1.35*p.need) && !st.grants && game.active,'tier perks and XP once')
  tick()
  check(UI.screen==='levelup' && p.level===2 && close(p.xp,.35*7),'XP overflow')

  start('boss',maxed)
  p.level=12;p.need=G.Player.xpNeeded(12);p.xp=.9*p.need
  open()
  const free=pick('Leyline Tome')
  st.echo={}
  free.click()
  check(UI.screen==='relics' && close(p.xp,.9*p.need),'boss lock')
  st.echo=null
  st.rewards.push('Second')
  free.click();free.click()
  check(close(p.xp,2.4*p.need) && p.gold===500 && !st.orbs && game.active,'free XP once')
  tick()
  check(UI.screen==='relics' && st.slain==='Second','interrupted boss queue')
  leave()
  for(const level of [13,14]) {
    tick()
    check(UI.screen==='levelup' && p.level===level,'queued level '+level)
    document.querySelector('.levelup .selected .offer-pick').click()
  }

  for(const [i,tier] of tiers.entries()) {
    start(tier,maxed)
    open()
    pick('Leyline Tome').click()
    check(close(p.xp,p.need*([.35,.65,1,1.25,1.5][i]+(ch?.tier.bonusXpPct||0))),'Tome '+tier)
    start(tier,maxed)
    p.hp=1
    const max=p.maxHp
    open()
    const vitality=pick('Vitality Surge')
    vitality.click();vitality.click()
    const bonus=[4,6,8,10,12][i],heal=[.3,.45,.6,.65,.7][i]
    RunItems.rebuild(p)
    check(p.maxHp===max+bonus && close(p.hp,Math.min(p.maxHp,1+max*(ch?.tier.bonusHeal||0)*p.healFactor()+bonus+heal*p.maxHp)) &&
      !p.drainWindow.length && !p.bank,'Vitality '+tier)
    start(tier,maxed)
    open()
    const enemy=(dx,props={})=>Object.assign(new G.Enemy(G.getCreature(4),p.x+dx,p.y,G.Enemies.TIERS[0]),{hp:2000},props)
    const near=enemy(40),left=enemy(-60),others=[enemy(600),enemy(30,{dead:true}),enemy(30,{submerged:true}),enemy(30,{retired:true})]
    G.EnemyMgr.list=[near,left,...others]
    const nova=pick('Wrath Nova'),count=G.FX.count
    nova.click();nova.click()
    check(game.active && G.FX.count>count && near.vx>0 && left.vx<0 && near.hp===left.hp &&
      near.hp===2000-54*[1,2,4,7,8][i] && others.every(e=>e.hp===2000 && !e.vx),'nova '+tier)
  }
  start('boss',maxed)
  open()
  pick('Wrath Nova').click()
  check(game.active && !G.EnemyMgr.list.length && !p.dmgDealt && p.invuln===1,'empty nova')

  for(const tier of ['III','IV']) for(const items of [full,reserved,maxed]) {
    start(tier,items,true)
    const hp=p.maxHp
    Chests.update(p,st)
    check(st.puzzle?.ch===ch,'sealed puzzle')
    for(const tile of st.puzzle.code) Wilderness.answer(tile)
    check(ch.opened && st.orbs===1 && !st.puzzle && st.puzzleChestsSolved===1,'puzzle claim')
    if(items===full) check(p.items['forked-wick']===2 && p.maxHp===hp,'puzzle relic')
    else check(p.hp===p.maxHp && p.hp===hp+(tier==='IV'?10:8) && JSON.stringify(p.items)===JSON.stringify(items) &&
      st.alerts.some(a=>a.includes('Vitality Surge')),'full-health puzzle boon')
  }
  start('IV',maxed)
  p.level=17;p.need=G.Player.xpNeeded(17);p.refreshStats()
  st.orbs=8
  game.draw()
  open()
  return titles()
}

await browser(async({evaluate,send})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true})
  const names=await evaluate('('+scenarios+')()')
  assert.deepEqual(names,['Vitality Surge','Leyline Tome','Wrath Nova'])
  console.log('PASS I–IV, boss and puzzle | relics, reservation, boons, costs, queue, lock, double clicks and 844x390 layout')
  const output=process.argv[2]
  if(output) mkdirSync(output,{recursive:true})
  for(const [device,width,height] of [['desktop',1280,800],['phone',390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:device==='phone'})
    const overflow=await evaluate(`document.fonts.ready.then(()=>[document.documentElement,...document.querySelectorAll('main,main *')]
      .filter(e=>e.scrollWidth>e.clientWidth+1 && e.clientWidth).map(e=>e.tagName+' '+e.className))`)
    assert.deepEqual(overflow,[])
    if(output) {
      const {data}=await send('Page.captureScreenshot',{format:'png'})
      writeFileSync(resolve(output,'tier-iv-'+device+'.png'),Buffer.from(data,'base64'))
    }
    console.log('PASS Tier IV '+width+'x'+height+' | no horizontal overflow')
  }
})
