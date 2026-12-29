import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {EnemyMgr:enemies,EnemyMechanics:M,MiniBoss:H,Spawner:S,Fen:F}=G

const dt=1/60
const pool=G.Enemies.enemies.bog
const hunts=new Map([[163,5],[167,7],[170,9],[174,10]])
const rings=[[156,157,158,159],[160,161,162,164],[165,166,168,169],[171,172,173]]
const legacy=[5,6,38,39,40,41,42,44,45,46,47,48,49,84,85,86,87,101,102,103,112]
const files=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
const offline=readFileSync('offline.js','utf8')
for(const c of JSON.parse(readFileSync('content/foes.json'))) {
  assert(c.dex>=115 && c.enemyOnly===true)
  const request=readFileSync('art-raw/'+c.slug+'.prompt.txt','utf8')
  assert.doesNotMatch(c.name+' '+c.slug+' '+request,/vampir|gargoyl|bat[ -]wing|blood[ -]lord/i)
}
assert.deepEqual(pool.hunters,[155,...hunts.keys()])
assert.deepEqual(pool.rings.flat().filter(d=>d<=114).sort((a,b)=>a-b),legacy)
for(const d of legacy) {
  const c=G.getCreature(d)
  assert(c.art.options.boneRim && !c.mechanics && !c.enemyOnly)
  assert.equal(c.art.sheets.Idle.w,48)
}
for(let dex=156;dex<=174;dex++) {
  const c=G.getCreature(dex),mini=hunts.has(dex),key=mini?'elite-'+dex:dex
  assert.equal(c.enemyOnly,true)
  assert.equal(c.miniBoss,mini)
  assert.deepEqual(c.planes,['bog'])
  assert(!G.DEX.some(o=>o.dex===dex) && !Object.values(G.REGION_DEX).flat().includes(dex))
  assert.equal(files.filter(f=>f.dex===dex).length,8)
  if(mini) {
    assert.equal(c.minDepth,hunts.get(dex))
    assert.equal(G.SPRITE_META[key].density,2)
  } else assert.equal(c.ring,rings.findIndex(r=>r.includes(dex)))
  for(const [name,n] of Object.entries({Idle:4,Walk:6,Attack:6,Hurt:3,Faint:5,portrait:1})) {
    const size=mini?96:name==='portrait'?40:48,path='assets/creatures/'+key+'/'+name+'.png'
    const b=readFileSync(path)
    assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[n*size,size])
    assert(offline.includes(path))
  }
}
for(const f of files) assert.equal(createHash('sha256').update(readFileSync(f.path)).digest('hex'),f.sha256,f.path)
for(const [i,level] of [2,5,8,12].entries()) {
  const {p}=start(2,level),seen=new Set()
  for(let j=0;j<240;j++) {
    enemies.list=[]
    seen.add(S.spawn(p.x,p.y,0).dex)
  }
  assert.deepEqual(seen,new Set(pool.rings[i]))
  assert.deepEqual(pool.rings[i].filter(d=>d>114),rings[i])
}
for(const [d,l] of hunts) for(const depth of [l-1,l]) {
  const {p,st}=start(2,depth),seen=new Set()
  for(let j=0;j<80;j++) {
    enemies.list=[];st.nextHunt=0
    seen.add(H.update(st,p,0).dex)
  }
  assert.equal(seen.has(d),depth===l)
}
// Freeze combat and progression data from the Wave 3 worktree, including
// the complete Wight Lord recipe. Display names and art may change.
const baseline=JSON.parse(readFileSync('content/creatures.json')).filter(c=>c.dex<=114).map(c=>[
  c.dex,c.role,c.stats,c.planes,c.rarity,c.tier,c.ascension,c.starter,c.starterSpell,c.colors,c.shadow,c.hovering])
baseline.push(JSON.parse(readFileSync('content/foes.json')).find(c=>c.dex===155))
assert.equal(createHash('sha256').update(JSON.stringify(baseline)).digest('hex'),
  'cbe3e74025f6cef6a1ff3fd48c094db70f56d9945a698c1282e45782a0a10568')
console.log('PASS 19 enemy-only foes, thresholds, 21 home regulars, 114 stat records, #155 and',files.length,'hashes')

function fight(d,distance=100,level=12) {
  const {p,st}=start(2,level,1)
  p.level=12
  p.refreshStats()
  p.S.dodge=0
  p.moves=[]
  M.fields(st,p,dt)
  const s=st.fen
  s.next=99
  function spawn(id,x=-distance,y=0) {
    const c=G.getCreature(id)
    const e=c.miniBoss?H.spawn(c,p.x+x,p.y+y,0,12):S.foe(c,p.x+x,p.y+y,S.wave(0,40),true)
    if(!c.miniBoss) enemies.list.push(e)
    e.cool=0
    return e
  }
  const e=spawn(d)
  function cast(kind,unit=e,inspect=()=>{}) {
    p.invuln=0
    for(let i=0;i<300 && !unit.intent;i++) unit.update(dt,p)
    const f=unit.intent,hp=p.hp
    assert.equal(f?.kind,kind,d+' '+kind)
    while(f.age+dt<f.wind-1e-7) unit.update(dt,p)
    assert.equal(p.hp,hp)
    inspect(f)
    for(let i=0;i<100 && unit.intent;i++) unit.update(dt,p)
    assert(!unit.intent && unit.cool>0)
    return f
  }
  function step(seconds) {
    for(let n=0;n<Math.round(seconds/dt);n++) {
      p.invuln=Math.max(0,p.invuln-dt)
      p.chill=Math.max(0,p.chill-dt)
      M.fields(st,p,dt)
    }
  }
  return {p,e,s,st,spawn,cast,step}
}
const kill=(e,extra=0)=>e.hurt(e.hp+e.maxHp*extra)
const live=()=>enemies.list.filter(e=>!e.dead)
for(const d of [156,164]) for(const dodge of [true,false]) {
  const {p,e,s,cast,step}=fight(d,45)
  if(d===164) {
    cast('hop',e,()=>assert(e.rise()>0))
    step(.1)
    assert.equal(e.x,p.x)
    assert(p.chill>0)
  }
  kill(e)
  const blast=s.fields.find(f=>f.kind==='blast')
  assert.equal(blast.wind,(d===156?.95:1)/6)
  step(.85/6)
  assert(blast && blast.age<blast.life && p.hp===p.maxHp)
  if(dodge) p.y+=140
  step(.2/6)
  assert.equal(p.hp===p.maxHp,dodge)
  assert(!s.fields.includes(blast))
}
{
  const {e,p,s,cast,step}=fight(157)
  e.hp*=.45
  const before=e.hp
  cast('drain')
  step(.05)
  assert(p.hp<p.maxHp && e.hp>before)
  const hp=p.hp
  p.x+=150;step(.1);p.x-=150;step(2)
  assert(!s.fields.length && p.hp===hp)
}
{
  const {p,cast,step}=fight(158)
  cast('venom')
  step(.05)
  const hp=p.hp
  step(.9)
  assert(p.hp<hp && hp<p.maxHp)
  const last=p.hp
  p.x+=70;step(1.4);assert.equal(p.hp,last)
}
for(const d of [159,171]) for(const extra of [0,.24,.25,.26]) {
  const {p,e,s,step}=fight(d,25)
  const burst=extra>=.25
  kill(e,extra)
  assert.equal(s.returns.length,Number(!burst))
  step(.3)
  assert.equal(p.chill>0,!burst && d===171)
  step(2.5)
  if(!burst) {
    const [rebuilt]=live()
    assert(rebuilt.returned && rebuilt.dex===d && rebuilt.hp<e.maxHp)
    kill(rebuilt)
  }
  assert.equal(s.fields.some(z=>z.poison),d===171)
  step(3)
  if(d===171) assert(p.hp<p.maxHp)
  assert(!live().length && p.kills===1)
}
// Broken grave links never resume, even if the player comes back for
// the final burst. The sentry can still be hit until the timer expires.
{
  const {p,cast,s,step}=fight(174)
  cast('route');cast('graves')
  const here=p.x
  p.x+=410;step(.05)
  const nodes=s.fields.filter(z=>z.sentry)
  assert.equal(nodes.length,3)
  assert(nodes.every(z=>!z.linked && !z.node.dead))
  p.x=here;step(4)
  assert.equal(p.hp,p.maxHp)
  assert(nodes.every(z=>z.node.dead))
}
for(const escape of [false,true]) {
  const {p,cast,step}=fight(160)
  cast('hex');step(1)
  assert(p.chill && p.hp===p.maxHp)
  if(escape) p.y+=110
  step(.5)
  assert.equal(p.hp===p.maxHp,escape)
}
{
  function loss(wet) {
    const {p,e,spawn,cast,step}=fight(161)
    if(wet) {
      p.x=e.x
      cast('venom',spawn(158))
      p.x+=100
    }
    cast('drain')
    step(1.1)
    return p.maxHp-p.hp
  }
  assert(loss(false)>0 && loss(true)>loss(false)*1.9)
}
for(const destroy of [true,false]) {
  const {spawn,cast,step}=fight(162)
  kill(spawn(39,-48))
  cast('cairn')
  const mound=live().find(o=>o.grave)
  assert(mound && enemies.queryCircle(mound.x,mound.y,10).includes(mound))
  if(destroy) kill(mound)
  step(3)
  const guard=live().find(o=>o.returned)
  assert.equal(!!guard,!destroy)
  if(guard) assert(guard.dex===39 && guard.damage>0 && guard.x===mound.x)
}
for(const d of [163,174]) for(const destroy of [false,true]) {
  const {p,s,cast,step}=fight(d)
  if(d===174) {
    cast('route');step(.1)
    assert(p.chill>0)
  }
  cast('graves')
  const nodes=live().filter(o=>o.grave)
  assert.equal(nodes.length,d===163?2:3)
  assert.equal(!!nodes[0].grave.sentry,d===174)
  for(const node of nodes.slice(1)) kill(node)
  p.x=nodes[0].x;p.y=nodes[0].y
  if(destroy) kill(nodes[0])
  step(.1)
  assert.equal(p.hp===p.maxHp,destroy)
  step(3.1)
  const hp=p.hp
  step(.7)
  assert.equal(p.hp<hp,!destroy)
  assert(!live().some(o=>o.grave) && !s.fields.some(z=>z.node))
}
{
  const {p,s,spawn,cast,step}=fight(165)
  const body=spawn(40,-149)
  kill(body)
  cast('drag')
  const [z]=s.fields
  assert(!s.corpses.length)
  step(.75)
  assert(z.body.x>body.x && z.body.x<p.x && !z.ignited && p.chill)
  step(.8)
  assert(z.ignited && z.body.x===p.x && p.hp===p.maxHp)
  step(1)
  assert(p.hp<p.maxHp)
}
{
  const {p,cast,spawn,s,step}=fight(166)
  const minion=spawn(38,95)
  cast('thread');step(.1)
  assert(p.hp<p.maxHp)
  const hp=p.hp
  minion.y+=100;step(1)
  assert(p.hp===hp && s.fields[0].to.y===minion.y)
  minion.x+=200;step(.05);assert(!s.fields.length)
}
for(const interrupt of [false,true]) {
  const {e,p,s,cast,step}=fight(167)
  cast('mire');step(.1)
  assert(s.fields.length===3 && p.hp<p.maxHp && p.chill>0)
  cast('summon')
  assert.equal(live().filter(o=>o.dex===159 && o.leader===e).length,3)
  e.hp*=.5
  const hp=e.hp
  const f=cast('consume',e,z=>{if(interrupt) kill(z.food,.5)})
  assert(f.food.dead && e.hp<=e.maxHp)
  assert.equal(e.hp>hp,!interrupt)
}
{
  const {p,cast,step}=fight(168)
  cast('web')
  p.x+=60;step(.5)
  assert(p.chill && p.hp===p.maxHp)
  p.x-=60;step(.05)
  assert(p.hp<p.maxHp)
}
for(const burst of [false,true]) {
  const {e,spawn,cast,step}=fight(169)
  kill(spawn(159))
  cast('horn')
  e.hurt(e.maxHp*(burst ? .23:.16))
  step(1.1)
  assert.equal(live().some(o=>o.returned),!burst)
  step(1.6)
  assert(live().some(o=>o.returned))
}
{
  const {p,e,cast,s,step}=fight(170,210)
  cast('charge')
  assert(e.x>p.x && p.hp<p.maxHp)
  cast('shore')
  const drifters=s.fields.filter(f=>f.kind==='shore')
  assert.equal(drifters.length,2)
  step(.65)
  assert(p.vx>0 && drifters[0].body.y!==drifters[0].from.y)
  step(1.6)
  assert(drifters.every(z=>z.ignited))
  p.invuln=0
  const hp=p.hp
  step(.12)
  assert(p.hp<hp && !s.fields.includes(drifters[0]) && s.fields.includes(drifters[1]))
  step(.75);assert(!s.fields.length)
}
{
  const {p,s,cast,step}=fight(172)
  cast('lanterns')
  step(1.3)
  assert(p.chill>0 && p.hp===p.maxHp)
  for(let i=1;i<=3;i++) {
    const z=s.fields[0],hp=p.hp
    assert.equal(z.order,i)
    p.x=z.x;p.y=z.y
    step(i===1?.15:.68)
    assert(p.hp<hp && !s.fields.includes(z))
  }
}
{
  const {p,e,cast,s,step}=fight(173)
  cast('drain');step(.2)
  assert(p.hp<p.maxHp)
  const f=cast('charge')
  assert(f.hit && e.x>p.x && f.pounce && f.trailPool.to.x===e.x)
  p.x-=70
  p.invuln=0
  const hp=p.hp
  step(.1)
  assert(s.fields.some(o=>o.poison) && p.hp<hp)
}
{
  const {p,e,cast,s,step}=fight(173)
  cast('drain')
  p.x+=360;step(.1);p.x-=360
  for(let n=0;n<30;n++) e.update(dt,p)
  assert(!s.fields.length && !e.intent && e.turn===0 && p.hp===p.maxHp)
}
console.log('PASS all 19 swamp mechanics, escapes, interrupt thresholds and reward suppression')

for(const level of [1,2,3,4,5,6,7,8,9,10,12]) {
  const {p,st,s,step}=fight(157,100,level)
  const i=level<4?0:level<7?1:level<10?2:3
  step(2.8)
  assert(s.ring===i && s.weights[i]>.998)
  s.next=0;step(dt)
  assert.equal(s.vents.length,i)
  if(!i) continue
  assert.equal(s.next,[0,13,9,6.5][i])
  const [v]=s.vents
  assert.equal(v.wind,1.4)
  step(1.3)
  assert(p.hp===p.maxHp && !p.chill && !v.hit)
  step(.16)
  assert(v.hit && p.hp<p.maxHp)
  assert.equal(p.chill>0,i===3)
  const hp=p.hp
  step(1.1)
  assert.equal(p.hp<hp,i>1)
  const vents=s.vents.length
  st.landing={};step(dt)
  assert.equal(s.vents.length,vents)
}
{
  const {p,s,st,spawn,cast,step}=fight(174)
  st.wardStock.B=1
  assert(G.Wilderness.use('B'))
  s.next=0
  cast('route');cast('graves')
  cast('venom',spawn(158))
  kill(spawn(156,-25))
  kill(spawn(171,-20))
  step(1.8)
  assert(p.hp===p.maxHp && !p.chill && p.vx===0)
  assert(s.returns.length && s.fields.length && s.vents.length)
  st.landing={};step(dt)
  assert(s.returns.length && s.fields.length && s.vents.length && live().some(o=>o.grave))
}
{
  const {spawn,step,s,e}=fight(167)
  for(let i=0;i<16;i++) {kill(spawn(159));kill(spawn(38))}
  assert.equal(s.returns.length,F.caps.returns)
  assert.equal(s.corpses.length,F.caps.corpses)
  step(3)
  for(let i=0;i<20;i++) S.summon(e,159,e.x,e.y)
  assert.equal(live().filter(o=>o.returned||o.leader===e).length,F.caps.adds)
}
console.log('PASS ring boundaries, warning windows, damage ticks, Protection from Black, landing and caps')
