import assert from 'node:assert/strict'
import themes from '../content/themes.json' with {type:'json'}
import {load,pairs,roles} from './schema.mjs'
import {pools} from './pools.mjs'
import {dimensions} from './check-sprites.mjs'

const data=load()
const {creatures:cast,foes,guilds,spells,world}=data
const {regions,enemies}=pools(data)
const range=(n,a,b,label)=>assert(n>=a&&n<=b,label+' expected '+a+'..'+b+', got '+n)
const mono=[...'WUBRG']
const group=(rows,id)=>rows.filter(c=>c.colors.join('')===id)
const count=(rows,keys,fn)=>keys.map(k=>k+'='+rows.filter(c=>fn(c)===k).length).join(' ')
const byColor=(rows,keys)=>count(rows,keys,c=>c.colors.join(''))
// Count each creature once, by its primary type. A second type or a word in
// the flavour text cannot turn a single family into three signatures.
function checkThemes(){
  const totals={vampire:0,gargoyle:0}
  const normalize=s=>s.toLowerCase().replace(/[^a-z]+/g,' ').trim()
  for(const c of cast){
    const rules=c.colors.map(id=>themes.colors[id])
    const type=normalize(c.creatureTypes[0])
    const tags=normalize(c.archetype).split(' ')
    assert(rules.some(r=>r.allowed.includes(type))&&tags.includes(type),
      '#'+c.dex+' invalid '+c.colors.join('')+' archetype '+c.archetype+' / '+type)
    const words=normalize([c.slug,c.name,c.title,c.archetype,...c.creatureTypes,...c.keywords,
      c.flavor,c.art.silhouette].join(' ')).split(' ')
    const mentions=term=>term.includes(' ')?words.join(' ').includes(term):
      words.some(w=>w===term||w===term+'s'||term.length>=4&&w.includes(term))
    const dark=c.colors.includes('B')
    const forbidden=[...rules.flatMap(r=>r.forbidden),...(dark?[]:themes.horror)]
    for(const term of forbidden){
      if(term==='gargoyl'&&c.colors[0]==='C'&&c.creatureTypes.includes('Construct'))continue
      assert(!mentions(term),'#'+c.dex+' '+c.name+' forbidden theme '+term)
    }
    for(const key of Object.keys(totals)){
      if(mentions(key.slice(0,-1))){
        assert(key==='vampire'?c.colors.join('')==='B':c.colors.join('')==='C',c.name+' misplaced '+key)
        totals[key]++
      }
    }
  }
  for(const [key,n] of Object.entries(totals))assert(n<=themes.limits[key],key+' count '+n)
  for(const id of Object.keys(themes.colors)){
    const types=group(cast,id).map(c=>c.creatureTypes[0])
    const unique=[...new Set(types)]
    assert(unique.length>=themes.minimumSignatures,id+' needs more signature archetypes')
    console.log('Theme '+id+' | '+unique.length+' families | '+count(types,unique,t=>t))
  }
  console.log('Theme limits | vampires '+totals.vampire+' | gargoyles '+totals.gargoyle)
}
checkThemes()
function distance(a,b) {
  let row=Array.from({length:b.length+1},(_,i)=>i)
  for(const x of a){
    const prev=row
    row=[prev[0]+1]
    for(let j=0;j<b.length;j++)
      row.push(Math.min(row[j]+1,prev[j+1]+1,prev[j]+Number(x!==b[j])))
  }
  return row.at(-1)
}
assert.deepEqual(cast.map(c=>c.dex),[...Array.from({length:114},(_,i)=>i+1),215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231])
assert.deepEqual(cast.filter(c=>c.starter).map(c=>c.ascension),[
  [1,2,11],[3,4,24],[5,6,37],[7,8,50],[9,10,63],[12,13,14],[15,16,17],[25,26,27],
  [28,29,30],[38,39,40],[41,42,43],[51,52,53],[54,55,56],[64,65,66],[67,68,69]
])
assert.equal(spells.length,45)
assert.equal(cast.filter(c=>c.boss).length,30)
// Every collectible has both art and a unique numeric ID.
assert.deepEqual(cast.filter(c=>c.art.source==='bespoke').map(c=>c.dex),
  [...Array.from({length:114},(_,i)=>i+1),215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231])
for(const [keys,field,totals] of [
  [[1,2,3,4,5],'rarity',[18,22,27,34,30]],
  [[0,1,2,3,4,5],'tier',[17,22,16,12,32,32]],
  [roles,'role',[15,14,10,12,8,9,7,13,11,13,10,9]]
]) assert.deepEqual(keys.map(k=>cast.filter(c=>c[field]===k).length),totals,field)
const canonical=name=>name.toLowerCase().replace(/[^a-z]/g,'').replace(/ies$/,'y')
  .replace(/(s|x|ch|sh)es$/,'$1').replace(/s$/,'')
const all=cast.concat(foes)
assert.equal(new Set(all.map(c=>canonical(c.name))).size,all.length,'spacing or plural duplicate')
for(const [i,a] of all.entries()) for(const b of all.slice(i+1))
  assert(distance(a.name.toLowerCase(),b.name.toLowerCase())>2,a.name+' too close to '+b.name)
console.log('Catalog | '+cast.length+' | '+byColor(cast,[...mono,'C']))
assert.equal(group(cast,'C').length,6,'colorless')
assert.equal(cast.filter(c=>c.guild).length,36,'guild total')
for(const id of mono){
  const members=group(cast,id)
  assert.equal(members.length,({W:18,U:18,B:18,R:18,G:17})[id],id)
  assert.equal(members.filter(c=>c.boss).length,({W:5,U:5,B:5,R:5,G:5})[id],id+' bosses')
  for(const r of [1,2,3,4,5]) assert(members.some(c=>c.rarity===r),id+' missing rarity '+r)
  assert(members.some(c=>c.rarity===1&&c.role==='chase'),id+' needs swarmers')
  assert(group(spells,id).length>=6,id+' spells')
  const lines=members.filter(c=>c.starter)
  assert(lines.length>=3,id+' starter lines')
  console.log(id+' starters | '+lines.map(c=>c.ascension.join('>')).join(' '))
}
for(const {id,name} of guilds){
  range(group(cast,id).length,3,4,id)
  assert(group(spells,id).length,id+' spell')
  console.log(id+' '+name+' | '+group(cast,id).length+' creatures | spells '+group(spells,id).length)
}
console.log('Rarity | '+count(cast,[1,2,3,4,5],c=>c.rarity))
console.log('Roles | '+count(cast,roles,c=>c.role))
for(const role of roles) assert(cast.some(c=>c.role===role),'missing role '+role)
console.log('Tiers | '+count(cast,[0,1,2,3,4,5],c=>c.tier))
const byDex=new Map(all.map(c=>[c.dex,c]))
const spawns=[]
const reached=new Set(),bosses=new Set()
assert.deepEqual(world.waves.BOSS_SLOTS.map(s=>s.at),[97.3,194.6,291.9,389.2,486.5])
for(const {id} of world.planes){
  const {rings,hunters,bosses:slots}=enemies[id]
  assert(regions[id].some(d=>byDex.get(d).rarity>=4),id+' pity pool empty')
  for(const d of regions[id]) {
    assert(!byDex.get(d).enemyOnly)
    reached.add(d)
  }
  assert.equal(rings.length,4)
  for(const [i,t] of rings.entries()) assert(t.length,id+' has empty ring '+i)
  assert(hunters.length,id+' missing hunter')
  for(const d of rings.flat().concat(hunters)){
    const c=byDex.get(d)
    assert.equal(c.planes[0],id)
    assert.equal(!!c.miniBoss,hunters.includes(d))
    spawns.push(d)
    if(c.miniBoss) {
      for(const [act,n] of Object.entries({Idle:4,Walk:6,Attack:6,Hurt:3,Faint:5,portrait:1}))
        assert.deepEqual(dimensions('assets/creatures/elite-'+d+'/'+act+'.png'),[96*n,96])
    }
  }
  for(const [i,s] of slots.entries()){
    assert(s.length,id+' has empty boss slot '+i)
    for(const d of s){
      assert.equal(byDex.get(d).rarity,5,'boss '+d)
      reached.add(d)
      bosses.add(d)
    }
  }
  const counts=lists=>lists.map(a=>a.length).join('/')
  console.log(id+' | summon '+regions[id].length+' | rings '+counts(rings)+' | hunters '+hunters.length+' | bosses '+counts(slots))
}
assert.deepEqual(spawns.sort((a,b)=>a-b),all.filter(c=>!c.boss).map(c=>c.dex).sort((a,b)=>a-b))
console.log('Exclusive spawns | '+spawns.length+' | bespoke enemy-only '+foes.length)
for(const c of cast) {
  assert(reached.has(c.dex),'unreachable '+c.name)
  assert(!c.boss||bosses.has(c.dex),'ineligible boss '+c.name)
}
console.log('Reachable '+reached.size+'/'+cast.length+' | boss pool '+bosses.size+' | '+cast.filter(c=>c.boss).map(c=>c.name).join(', '))
const kinds=new Set(spells.map(s=>s.kind))
assert(spells.length>=45 && group(spells,'C').length>=3 && kinds.size===15,'spell coverage')
console.log('Spells '+spells.length+' | '+byColor(spells,[...mono,...pairs,'C']))
console.log('Kinds '+kinds.size+' | '+[...kinds].join(' '))
