import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import {roles} from './schema.mjs'

const read=path=>readFileSync(path,'utf8')
let stored,roll=0
function load() {
  const G={}
  const ctx=createContext({G,Math:Object.assign(Object.create(Math),{random:()=>roll}),
    document:{documentElement:{lang:'en'}},
    localStorage:{getItem:()=>stored,setItem:(_,value)=>stored=value}})
  for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
    if(!['js/core/input.js','js/main.js','js/game.js'].includes(file)) runInContext(read(file),ctx,{filename:file})
  }
  return G
}
const G=load()
const {DEX,Upgrades,Audio,Settings,FX,Summon,DB:{save}}=G
assert.equal(DEX.length,107)
for(const [i,c] of DEX.entries()){
  assert(c.dex>(DEX[i-1]?.dex??0) && G.getCreature(c.dex)===c)
  assert(roles.includes(c.role))
  assert(c.colors.length && c.colors.every(key=>G.Colors.some(color=>color.id===key)))
  if(c.colors.length===2) assert(G.GUILD_BY[c.guild] && c.guild===c.colors.join(''))
  else assert(!c.guild)
  assert(c.planes.length && c.planes.every(key=>G.Regions.BY[key] && G.REGION_DEX[key].includes(c.dex)))
  assert(c.keywords.length && c.keywords.every(k=>G.Keywords.traits[k]?.summary))
  assert(c.hp>0 && c.spd>0 && c.atk>0 && c.rarity>=1 && c.rarity<=5)
  assert(c.flavor && c.title && c.creatureTypes.length && G.Moves.BY_ID[c.starterSpell]?.name)
}
for(const {id,max} of Upgrades.LIST) {
  let previous=0
  for(let rank=0;rank<max;rank++) {
    const cost=Upgrades.cost(id,rank)
    assert(Number.isInteger(cost) && cost>previous,id+' cost at '+rank)
    previous=cost
    assert.notDeepEqual(Upgrades.perks({[id]:rank}),Upgrades.perks({[id]:rank+1}))
  }
  assert.deepEqual(Upgrades.perks({[id]:max+100}),Upgrades.perks({[id]:max}))
  assert.deepEqual(Upgrades.perks({[id]:-1}),Upgrades.perks())
}
assert.equal(Summon.price,60)
assert.equal(Summon.guarantee,8)
for(const plane of G.Regions.ALL) {
  const pool=G.REGION_DEX[plane.id].map(G.getCreature)
  assert(pool.every(c=>c.planes.includes(plane.id)))
  // Aim halfway through the first low-rank interval of this weighted pool.
  const weights=pool.map(c=>Summon.weights[c.rarity-1])
  const total=numbers=>numbers.reduce((a,b)=>a+b,0)
  const low=pool.findIndex(c=>c.rarity<4)
  roll=(total(weights.slice(0,low))+weights[low]/2)/total(weights)
  save.owned=[]
  save.shards=600
  for(let i=1;i<=7;i++) {
    const result=Summon.pull(plane)
    assert.equal(result.creature.dex,pool[low].dex)
    assert.equal(result.duplicate,i>1)
    assert.equal(save.pity[plane.id],i)
    assert.equal(save.shards,600-60*i+25*(i-1))
  }
  save.shards=59
  assert.equal(Summon.pull(plane),undefined)
  assert.equal(save.pity[plane.id],7)
  save.shards=60
  assert(Summon.pull(plane).creature.rarity>=4)
  assert.equal(save.pity[plane.id],0)
}
save.shards=120
roll=.04
assert(!Summon.pull(G.Regions.ALL[0]).foil)
roll=.0399
const foil=Summon.pull(G.Regions.ALL[0])
assert(foil.foil && save.foil.includes(foil.creature.dex))
console.log('PASS collection | 107 complete cards, 18 upgrade ladders and caps, all 5 guarantees, refunds and foil threshold')

assert.equal(Settings.get('sfxVolume'),.75)
assert.equal(Settings.get('musicVolume'),.45)
assert(Settings.get('sound') && !Settings.get('reduceMotion'))
for(const [key,value] of Object.entries({sfxVolume:1.5,musicVolume:-1})) Settings.set(key,value)
assert.equal(Settings.get('sfxVolume'),1)
assert.equal(Settings.get('musicVolume'),0)
Settings.set('sfxVolume',.36)
Settings.set('musicVolume',.63)
Settings.toggle('reduceMotion')
Settings.toggle('sound')
const reload=load()
assert.deepEqual({...reload.DB.save.settings},{sound:false,reduceMotion:true,sfxVolume:.36,musicVolume:.63,effectOpacity:.8})
stored=JSON.stringify({settings:{sound:false,reduceMotion:true}})
assert.deepEqual({...load().DB.save.settings},{sound:false,reduceMotion:true,sfxVolume:.75,musicVolume:.45,effectOpacity:.8})
Settings.toggle('sound')
Settings.toggle('reduceMotion')
// No window, navigator, Web Audio or canvas in this context.
Audio.unlock()
Audio.sync()
Audio.tone(440)
for(const plane of G.Regions.ALL) Audio.update(plane)
for(const c of G.Colors) {Audio.cast(c.id);Audio.hit(c.id,true)}
for(const key of ['ward','lifelink','frost','burn','deathtouch','dodge']) Audio.keyword(key)
for(const key of ['click','confirm','back','upgrade','summon']) Audio.ui(key)
for(const key of ['pickup','levelUp','ascend','chest','relic','bossEntrance','bossPhase','bossDefeat','hurt']) Audio[key]()
console.log('PASS mixer | every audio cue in Node, old saves, volume clamping, mute and motion persistence')

FX.clear()
FX.sparks(1,2,'#99ffff',8,90)
assert(FX.castRing(1,2,'#ffff99',40))
assert(!FX.castRing(1,2,'#ffff99',40))
assert(FX.callout(0,0,'CRIT!','#ff0'))
assert(!FX.callout(500,0,'CRIT!','#ff0'))
for(const [i,label] of ['WARD','BURN','POISON','STUN','DODGE'].entries())
  assert(FX.callout(130*(i+1),0,label,'#fff'))
assert(!FX.callout(900,0,'FROST','#fff'))
assert.equal(FX.callouts.length,6)
FX.shake(5,1,0)
assert.deepEqual([...FX.offset()],[5,0])
FX.tick(.2)
assert(Math.abs(FX.offset()[0])<1 && !FX.callout(0,0,'CRIT!','#ff0'))
FX.tick(.4)
assert.equal(FX.callouts.length,0)
assert(FX.callout(0,0,'CRIT!','#ff0'))
FX.ascend(0,0)
assert(FX.flash>0 && FX.callouts.includes('ASCENDED!'))
Settings.set('reduceMotion',true)
assert.equal(FX.flash,0)
assert.deepEqual([...FX.offset()],[0,0])
FX.tick(1)
FX.shake(8,-1,1)
FX.ascend(0,0)
assert.equal(FX.flash,0)
assert.deepEqual([...FX.offset()],[0,0])
FX.clear()
assert.equal(FX.callouts.length,0)
assert(FX.castRing(0,0,'#fff') && FX.callout(0,0,'ASCENDED!','#fff'))
console.log('PASS effects | VM-safe sparks, cast cooldown, 6 callouts, shake decay, reduced motion and reset')
