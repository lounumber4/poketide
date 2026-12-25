import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {browser} from './browser.mjs'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {EnemyMgr:units,BossRites:R,BossCombat:C,Spawner:S,BossItems:items}=G
const batch=[215,216,217,218]
const all=[10,11,17,24,30,37,43,50,56,63,69,113,114,...batch]
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const dt=1/60
const recruits=()=>units.list.filter(e=>e.recruit && !e.dead)
function fight(dex=215) {
  const c=G.getCreature(dex)
  const {p,st}=start(G.Regions.ALL.findIndex(r=>r.id===c.planes[0]),1,0,40)
  Object.assign(p,{x:0,y:0,invuln:60,need:1e8})
  st.spawn=999
  G.World.openArena(p)
  const b=S.boss(c,-210,0,2)
  units.list.push(b)
  const step=seconds=>{
    for(let i=0;i<Math.round(seconds*60);i++) {
      st.time+=dt
      R.expire(st)
      C.update(b,p,dt)
      assert(C.zones()<=3)
    }
  }
  function foe(d=44,x=-105,y=80) {
    const e=new G.Enemy(G.getCreature(d),x,y,{hp:250,spd:120,dmg:12,xp:0})
    units.list.push(e)
    return e
  }
  function frenzy() {
    b.hp=b.maxHp/2
    b.hurt(1)
    assert.equal(b.phase,2)
    assert.equal(b.pattern,b.signature.phase2[0])
    assert(b.marks.length)
  }
  return {b,p,st,step,foe,frenzy}
}
{
  const {b,st,foe}=fight()
  foe().die(null,false)
  foe(44,650).die(null,true)
  assert.equal(st.remains.length,0)
  for(let i=0;i<35;i++) foe(38,b.x+i).hurt(1000)
  assert.equal(st.remains.length,24)
  assert.equal(st.remains[0].x,b.x+11)
  assert.equal(st.remains[0].at,st.time)
  st.time+=17.99
  R.expire(st)
  assert.equal(st.remains.length,24)
  st.time+=.02
  S.update(dt,G.Game.player,st)
  assert.equal(st.remains.length,0)
  foe().die(null,true)
  assert.equal(st.remains.length,1)
  assert.equal(fight().st.remains.length,0)
}
{
  const {b,st,foe}=fight()
  foe(159).die(null,true)
  foe(38).die(null,true)
  assert.equal(st.remains.length,2)
  assert.equal(st.fen.returns.length+st.fen.corpses.length,0)
  b.die(null,true)
  foe(159).die(null,true)
  foe(38).die(null,true)
  assert.equal(st.fen.returns.length,1)
  assert.equal(st.fen.corpses.length,1)
}
{
  const {b,p,st,step,foe}=fight()
  for(const [i,id] of [44,40,41].entries()) foe(id,b.x+80,i*55).die(null,true)
  const snapshots=st.remains.slice()
  C.cast(b,p)
  step(2)
  assert.equal(recruits().length,0)
  step(.65)
  const [slow,tank,fast]=recruits()
  assert.deepEqual(recruits().map(z=>z.source),snapshots)
  assert.deepEqual(recruits().map(z=>[z.x,z.y]),snapshots.map(z=>[z.x,z.y]))
  assert(tank.hp>slow.hp && slow.hp>fast.hp && fast.speed>slow.speed && slow.speed>tank.speed)
  assert.equal(tank.dex,40)
  assert.equal(st.remains.length,0)
  step(2.5)
  for(let i=0;i<8;i++) foe().die(null,true)
  b.index=0
  C.cast(b,p)
  step(5.1)
  assert.equal(recruits().length,6)
  b.index=0
  C.cast(b,p)
  step(5.1)
  assert.equal(recruits().length,6)
  const kills=p.kills
  tank.die(null,true)
  assert.equal(p.kills,kills)
  assert.equal(st.remains.length,5)
  b.die(null,true)
  assert(!st.remains.length && !recruits().length && !b.marks.length)
}
for(const trick of ['seal','burst','lure','frenzy']) {
  const {b,p,st,step,foe,frenzy}=fight()
  foe().die(null,true)
  if(trick==='lure') b.x-=330
  if(trick==='frenzy') frenzy()
  else C.cast(b,p)
  const f=b.marks[0]
  if(trick==='seal') Object.assign(p,f.seal)
  if(trick==='burst') b.hurt(b.maxHp)
  step(3.6)
  if(trick==='seal' || trick==='burst') assert(f.broken)
  assert.equal(recruits().length,trick==='frenzy'?1:0)
  assert.equal(st.remains.length,trick==='frenzy'?0:1)
}
console.log('PASS Ash Bell | real kills, FIFO, expiry, reset, forms, cap, cleanup, seal, burst and lure')
{
  const {b,p,step}=fight(216)
  C.cast(b,p)
  const f=b.marks[0]
  assert.equal(R.clockRate(p),1)
  step(1.2)
  close(R.clockRate(f.slow),.58)
  close(R.clockRate(f.fast),1.45)
  b.x+=53
  b.hp*=.8
  step(2.5)
  close(b.x,f.x)
  close(b.hp,b.maxHp*.84)
  close(R.clockRate(p),1)
}
{
  const {b,p,step,frenzy}=fight(216)
  frenzy()
  const f=b.marks[0]
  assert.equal(f.r,93)
  step(1.3)
  b.x+=20
  b.hp-=50
  const hp=b.hp
  Object.assign(p,f.glass)
  step(2.5)
  assert(f.broken && b.x!==f.x && hp===b.hp && R.clockRate(p)===1)
}
{
  const {b,p,step}=fight(217)
  C.cast(b,p)
  assert.equal(b.marks.filter(f=>f.real).length,1)
  const [prize,trap]=[true,false].map(real=>b.marks.find(f=>f.real===real))
  p.x=prize.x;p.y=prize.y
  const before=p.gold
  step(.1)
  assert(prize.taken && p.gold>before)
  p.invuln=0;p.S.dodge=0
  p.x=trap.x;p.y=trap.y
  step(2)
  assert(trap.taken && p.hp<p.maxHp)
}
{
  const {b,p,step,frenzy}=fight(217)
  frenzy()
  assert.equal(b.marks.length,3)
  const arc=b.marks[0]
  step(1.1)
  assert(!arc.hit && arc.ray<arc.aim)
  step(.5)
  assert(arc.hit && arc.ray>arc.aim)
}
{
  const {b,p,step,frenzy}=fight(218)
  frenzy()
  step(1.25)
  const [wing,plate,nectar]=recruits().sort((a,b)=>a.trait-b.trait)
  assert.equal(R.shared(wing),7)
  close(wing.hurt(10),6.8)
  wing.hp*=.5
  const hp=wing.hp
  wing.rising=0
  wing.update(dt,p)
  assert(wing.hp>hp)
  plate.die(null,true)
  close(wing.hurt(10),10)
  nectar.y+=500
  assert.equal(R.shared(wing),1)
  assert.equal(R.shared(nectar),0)
  step(2)
  for(let i=0;i<3;i++) {b.index=0;b.nextFigure=2;C.cast(b,p);step(3)}
  assert.equal(recruits().length,6)
  b.die(null,true)
  assert.equal(recruits().length,0)
}
console.log('PASS hourglass rewind and sever, false gold and moving flame, donor loss and range, four frenzies')
for(const dex of batch) {
  const {b,p,foe}=fight(dex)
  const item=items.items[dex]
  const values=JSON.stringify(p.S)
  b.die(null,true)
  assert.equal(p.heldBossItem,item)
  assert(item.rarity==='rare' && item.seconds>=5 && item.seconds<=10)
  assert(items.activate() && !items.activate() && !p.heldBossItem)
  const target=foe(44,128,0)
  p.hp=p.maxHp*.5
  const hp=p.hp,gold=p.gold
  if(dex===215) foe(38,110,0).die(null,true)
  if(dex===216) G.Projectiles.spawn({friendly:false,x:94,y:5})
  items.tick(p,dt)
  assert(p.burst.art.length)
  if(dex!==218) assert(target.hp<target.maxHp)
  if(dex===216) assert.equal(G.Projectiles.all().length,0)
  if(dex===217) assert(p.gold>gold)
  if(dex===218) assert(p.hp>hp && p.mods.bossItem.spd && p.mods.bossItem.reduce)
  items.advance(p,item.seconds-dt)
  assert(p.burst)
  items.advance(p,dt)
  assert(!p.burst && !p.mods.bossItem && JSON.stringify(p.S)===values)
}
const drawn=new Set()
for(const [i,region] of G.Regions.ALL.entries()) {
  const pools=G.Enemies.enemies[region.id].bosses
  for(const [slot,pool] of pools.entries()) {
    const {p,st}=start(i,3)
    st.spawn=999
    for(let j=0;j<80;j++) {
      st.boss=slot
      st.time=G.BossEncounter.dueAt(st,slot)
      st.landing=null
      S.update(0,p,st)
      assert(pool.includes(st.landing.dex))
      drawn.add(st.landing.dex)
    }
  }
}
assert.deepEqual([...drawn].sort((a,b)=>a-b),all)
assert.equal(new Set(G.Creatures.map(c=>c.dex)).size,G.Creatures.length)
assert.equal(new Set(all.map(d=>items.items[d].name)).size,17)
for(const dex of batch) {
  const records=JSON.parse(readFileSync('assets/provenance-bespoke.json')).filter(r=>r.dex===dex)
  assert.equal(records.length,16)
  assert.equal(G.SPRITE_META['boss-'+dex].density,2)
}
// Reserve all planned IDs and reject display-name collisions in the design too.
const spec=readFileSync('docs/boss-expansion-17.md','utf8')
const roster=[...spec.matchAll(/^### (\d+) · (.+?) — (.+?)$/gm)]
const rewards=[...spec.matchAll(/^\*\*Rare · (.+?) · (\d+) s\./gm)]
assert.deepEqual(roster.map(m=>+m[1]),Array.from({length:17},(_,i)=>215+i))
assert.equal(rewards.length,17)
const fold=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
const reserved=new Set(readFileSync('tools/denylist-mtg.txt','utf8').split(/\r?\n/).map(fold))
const labels=roster.flatMap(([,id,name,title],i)=>{
  const [,item,duration]=rewards[i]
  assert(+duration>=5 && +duration<=10)
  if(batch.includes(+id)) {
    assert.equal(G.getCreature(id).name,name)
    assert.equal(G.Bosses[id].name,title)
    assert.equal(items.items[id].name,item)
    assert.equal(items.items[id].seconds,+duration)
  } else assert(!G.getCreature(id))
  return [name,title,item].map(fold)
})
assert.equal(new Set(labels).size,51)
for(const name of labels) assert(!reserved.has(name),name)
// Run the project's complete content + client string matcher independently of npm test.
execFileSync(process.execPath,['tools/check-originality.mjs','--strings'])
console.log('PASS all 17 landings, four rare item lifecycles and effects, original strings and dual sprite sets')

// Exercise the actual sandbox selector, landing, draw and tap handler on a phone.
await browser(async({send,evaluate})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  const result=await evaluate(`(()=>{
    const {Game:g,EnemyMgr:m}=G,seen=[]
    const $=s=>document.querySelector(s)
    G.DB.save.onboardingSeen=true
    for(const dex of [215,216,217,218]) {
      g.start(1001,G.Regions.BY[G.getCreature(dex).planes[0]])
      const p=g.player
      p.need=1e7;p.invuln=99;p.signature.t=99
      g.st.spawn=999
      $('#dev-toggle').click()
      const menu=$('#dev-challenge')
      if(menu.hidden || menu.disabled || menu.options.length!==18) throw Error('disabled challenge')
      menu.value=dex
      menu.dispatchEvent(new Event('change'))
      if(g.st.landing?.dex!==dex || !g.active) throw Error('challenge '+dex)
      for(let j=0;j<182;j++) g.frameStep(1/60,[1,0])
      const b=m.list.find(e=>e.signature)
      if(b?.dex!==dex) throw Error('missing landing')
      b.age=4
      b.hp=b.maxHp*.45
      b.hurt(1)
      for(let j=0;j<48;j++) g.frameStep(1/60,[0,0])
      g.draw()
      const cue=$('.boss-cue')
      if(!cue.textContent || cue.scrollWidth>cue.clientWidth+1) throw Error('cue '+cue.textContent)
      b.die(null,true)
      for(let j=0;j<180 && g.active;j++) g.frameStep(1/60,[0,0])
      $('.relics section > button').click()
      g.frameStep(1/60,[0,0])
      g.draw()
      $('#boss-item').click()
      g.frameStep(1/60,[0,0])
      g.draw()
      if(!$('#boss-item.active') || p.burst?.item!==G.BossItems.items[dex]) throw Error('tap '+dex)
      const box=$('#boss-item').getBoundingClientRect()
      if(box.x<0 || box.right>innerWidth) throw Error('chip '+dex)
      seen.push(dex)
    }
    g.active=false
    return seen
  })()`)
  assert.deepEqual(result,batch)
},{signedOut:true,host:'127.0.0.1'})
console.log('PASS sandbox challenge selector, arrivals, mobile cues, collapses and active tap chips')
