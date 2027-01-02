import assert from 'node:assert/strict'
import {browser} from './browser.mjs'
import {harness} from './m4-harness.mjs'

const {G,start,seed}=harness()
const {RunItems:R,Items,Chests}=G
const weighted=R.pickIndex
const uniform=(_,items,draw)=>Math.floor(draw*items.length)
const zones=[0,6,12,20].map(n=>Chests.zoneForDistance(n*Chests.levelSize))

// Repeat the same menus with the old within-tier picker. Compare every slot,
// including later draws without replacement and exhausted rarity fallbacks.
function sample(p,tier,count,picker) {
  seed(20270102)
  const color=p.creature.colors[0],shares=[0,0,0,0],rarities=[]
  let green=0
  R.pickIndex=picker
  try {
    for(let i=0;i<count;i++) {
      const ids=Chests.choices({tier},p)
      assert.equal(ids.length,3+tier.extraChoices)
      assert.equal(new Set(ids).size,ids.length)
      for(const id of ids) {
        const {rarity,colors}=Items.BY[id]
        rarities.push(rarity)
        const category=colors.includes('C')?1:!colors.includes(color)?3:colors.length===1?0:2
        shares[category]++
        if(id==='green-quill') green++
      }
    }
  } finally {R.pickIndex=weighted}
  return {shares,green,rarities}
}

assert.equal(G.STARTERS.length,5)
for(const it of Items.LIST) if(it.stats.typeDmg)
  assert.deepEqual(it.colors,Object.keys(it.stats.typeDmg).map(key=>key.toUpperCase()))
for(const [i,hero] of G.STARTERS.entries()) {
  const {p}=start(0,1,i)
  const [color]=hero.colors
  for(const {id} of hero.relics) assert.deepEqual(Items.BY[id].colors,[color])
  const before=sample(p,zones[0],10000,uniform),after=sample(p,zones[0],10000,weighted)
  assert.deepEqual(after.rarities,before.rarities)
  assert(after.shares[0]>2*before.shares[0] && after.shares[0]-before.shares[0]>3000)
  assert(after.shares[3]>0 && after.shares[3]<before.shares[3]/2)
  if(color==='B') assert(after.green>0 && after.green<before.green/3 && after.green<300)
  const summary=s=>s.shares.map(n=>(100*n/s.rarities.length).toFixed(2)).join('/')+'%, Green Quill '+s.green
  console.log('PASS Frontier',color,'| 10,000 menus, 30,000 slots | mono/neutral/matching multi/off |',
    summary(before),'->',summary(after),'| common',after.rarities.filter(r=>r==='common').length)

  p.luck=40
  for(const tier of zones.slice(1)) {
    const old=sample(p,tier,500,uniform),now=sample(p,tier,500,weighted)
    assert.deepEqual(now.rarities,old.rarities)
  }
}

// Exact ratios on a balanced fixture, including an unmatched two-color item.
const black=G.STARTERS.findIndex(c=>c.colors[0]==='B')
const {p}=start(0,1,black)
const items=['black-quill','colorless-quill','mire-bead','green-quill','phoenix-tithe'].map(id=>Items.BY[id])
const counts=items.map(()=>0)
for(let i=0;i<740;i++) counts[weighted(p,items,(i+.5)/740)]++
assert.deepEqual(counts,[400,100,200,20,20])
console.log('PASS relative weights and identical slot rarities I–IV at base and boosted luck')

// Trace the actual UI and instant awards, including the shared picker result,
// so a source that rolls independently or discards the selection fails here.
function sources() {
  const {Game:game,Chests:C,RunItems:R}=G,plane=G.Regions.BY.plains
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const pick=R.pickIndex,picks=[]
  let p,st
  R.pickIndex=(pl,list,draw)=>{
    check(pl===p && list.every(it=>it.rarity===list[0].rarity),'wrong champion or mixed tiers')
    const i=pick(pl,list,draw)
    picks.push(list[i])
    return i
  }
  function fresh(full=false) {
    game.start(1003,plane)
    p=game.player;st=game.st
    G.World.reset(plane,722)
    C.reset(plane)
    p.gold=500
    if(full) {
      for(const id of ['hollow-signet','wind-bobbin','hawk-pin','oak-heart']) p.items[id]=G.Items.BY[id].max
      R.rebuild(p)
    }
    picks.length=0
  }
  function open(rank,sealed=false) {
    p.x=[0,6,12,20][rank]*C.levelSize
    C.update(p,st,true)
    const ch=C.active.find(c=>c.tier.boost===rank && c.sealed===sealed)
    check(ch,'missing chest '+rank)
    p.x=ch.x;p.y=ch.y
    C.update(p,st)
  }
  for(let rank=0;rank<6;rank++) for(const full of [false,true]) {
    fresh(full)
    if(rank<4) open(rank)
    else {
      st.highestEndlessWave=rank===5?1:0
      st.rewards.push('Boss')
      game.tick(1/60,[0,0])
    }
    if(full) {
      check(!picks.length && document.querySelector('.relics .grid button'),'missing fallback')
      document.querySelector('#swap-relic').click()
      document.querySelector('[data-relic="oak-heart"]').click()
    }
    const names=[...document.querySelectorAll('.relics .grid strong')].map(el=>el.textContent)
    check(picks.length===[3,3,4,5,3,3][rank] && picks.every((it,i)=>it.name===names[i]),'chest '+rank+' swap '+full)
  }
  for(const rank of [2,3]) {
    fresh()
    open(rank,true)
    for(const tile of st.puzzle.code) G.Wilderness.answer(tile)
    check(picks.length===1 && p.stacks(picks[0].id)===1,'puzzle '+rank)
  }
  fresh()
  G.MiniBoss.reward({x:0,y:0,xp:100,depth:3},p,st)
  check(picks.length===1 && p.stacks(picks[0].id)===1,'hunter')

  fresh()
  p.signature.lvl=3
  const random=Math.random
  try {
    for(const [i,category] of ['RELIC','BRANCH','BRANCH','ULTIMATE','RELIC'].entries()) {
      picks.length=0
      Math.random=()=>(i+.5)/5
      const [row]=G.LevelUp.offer(p,true)
      check(row.category===category && picks.length===Number(category==='RELIC') && row.item===picks[0],'reroll '+i)
    }
  } finally {Math.random=random;R.pickIndex=pick}
}
await browser(async({evaluate})=>evaluate('('+sources+')()'))
console.log('PASS weighted sources | I–IV, boss, endless, swaps, sealed, hunter and level-up rerolls')
