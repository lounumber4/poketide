import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'

const {G,start}=harness()
const {EnemyMgr:enemies,EnemyMechanics:M,MiniBoss:H,Spawner:S,Environment:env,Projectiles:shots,Shoals:sea}=G
const close=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' != '+b)
const dt=1/60
const pool=G.Enemies.enemies.tides
const hunts=new Map([[143,5],[147,7],[150,9],[154,10]])
const rings=[[136,137,138,139],[140,141,142,144],[145,146,148,149],[151,152,153]]
const legacy=[3,4,25,26,27,28,29,31,32,33,34,35,36,80,81,82,83,98,99,100,111]
const files=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
const offline=readFileSync('offline.js','utf8')
assert.deepEqual(pool.hunters,[135,...hunts.keys()])
assert.deepEqual(pool.rings.flat().filter(d=>d<=114).sort((a,b)=>a-b),legacy)
for(const d of legacy) {
  const c=G.getCreature(d)
  assert(c.art.options.pearlRim && !c.mechanics && !c.enemyOnly)
  assert.equal(c.art.sheets.Idle.w,48)
}
for(let dex=136;dex<=154;dex++) {
  const c=G.getCreature(dex),mini=hunts.has(dex),key=mini?'elite-'+dex:dex
  assert.equal(c.enemyOnly,true)
  assert.equal(c.miniBoss,mini)
  assert.deepEqual(c.planes,['tides'])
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
  const {p}=start(1,level),seen=new Set()
  for(let j=0;j<240;j++) {
    enemies.list=[]
    seen.add(S.spawn(p.x,p.y,0).dex)
  }
  assert.deepEqual(seen,new Set(pool.rings[i]))
  assert.deepEqual(pool.rings[i].filter(d=>d>114),rings[i])
}
for(const [d,l] of hunts) for(const depth of [l-1,l]) {
  const {p,st}=start(1,depth),seen=new Set()
  for(let j=0;j<80;j++) {
    enemies.list=[];st.nextHunt=0
    seen.add(H.update(st,p,0).dex)
  }
  assert.equal(seen.has(d),depth===l)
}
console.log('PASS Shoals pools, four thresholds, 21 legacy families, 19 full sprite sets and',files.length,'hashes')

function fight(d,distance=100) {
  const {p,st}=start(1,12,1)
  p.level=12
  p.mods.cards.armor=40
  p.refreshStats()
  p.S.dodge=0
  p.moves=[]
  sea.tick(st,p,dt)
  const c=G.getCreature(d)
  const e=c.miniBoss?H.spawn(c,p.x-distance,p.y,0,12):S.foe(c,p.x-distance,p.y,S.wave(0,40),true)
  if(!e.miniBoss) enemies.list.push(e)
  e.cool=0
  function cast(kind,check=()=>{}) {
    // Let normal recovery and ordered turn selection drive follow-up casts.
    p.invuln=0
    for(let n=0;!e.intent && n<150;n++) e.update(dt,p)
    const f=e.intent,hp=p.hp
    assert.equal(f?.kind,kind,d+' '+kind)
    while(f.age+dt<f.wind-1e-7) e.update(dt,p)
    assert.equal(p.hp,hp)
    if(f.dive) {
      assert(e.submerged && !enemies.queryCircle(e.x,e.y,30).includes(e))
      const before=e.hp
      assert.equal(e.hurt(20),0)
      assert.equal(e.hp,before)
    }
    check(f)
    for(let n=0;e.intent && n<120;n++) e.update(dt,p)
    assert(!e.intent && !e.submerged && e.cool>0)
    return f
  }
  return {p,st,e,cast}
}
function bounce(s) {
  const {vx,vy}=s
  shots.update(s.bounceAt-s.t-.001,G.Game.player,enemies.list)
  assert(!s.bounced)
  shots.update(.0011,G.Game.player,enemies.list)
  assert(s.bounced && Math.hypot(s.x-s.bank.x,s.y-s.bank.y)<.1)
  close(Math.hypot(vx,vy),Math.hypot(s.vx,s.vy))
}
function displacement(p,sign) {
  const x=p.x
  p.hover=true
  p.update(dt,[0,0])
  assert((p.x-x)*sign>0)
}
{
  const {cast,p}=fight(136)
  cast('brine')
  const [s]=shots.all()
  assert(s.lob && s.vx>0 && shots.all().length===1)
  bounce(s)
  assert(s.vx<0)
  const hp=p.hp
  for(let i=0;i<30;i++) G.Combat.tick(dt,p)
  assert(p.hp<hp && !shots.all().length)
}
{
  const {p,st,cast}=fight(137)
  cast('pull')
  M.fields(st,p,.1)
  assert(p.vx<0)
  displacement(p,-1)
}
{
  const {p,e,cast}=fight(138)
  cast('push',f=>assert(!M.covers(f,{...p,x:e.x-40})))
  assert(p.vx>0 && p.hp<p.maxHp)
  displacement(p,1)
}
for(const dodge of [false,true]) {
  const {p,e,cast}=fight(139),mark=p.y
  cast('surface',()=>{if(dodge) p.y+=100})
  close(e.y,mark);close(e.x,p.x)
  assert.equal(p.hp===p.maxHp,dodge)
  assert(e.hurt(1)>0)
}
{
  const {p,cast}=fight(140)
  cast('chill')
  assert(p.chill>1 && p.hp<p.maxHp)
}
{
  const {p,e,cast}=fight(141)
  cast('surface',f=>{
    const [orb]=shots.all()
    close(orb.bounceAt,1.16*1.12)
    shots.update(1.16-.01,p,enemies.list)
    assert(orb.x>p.x && !orb.bounced && e.submerged)
  })
  assert(e.x===p.x && p.hp<p.maxHp)
}
{
  const {p,cast}=fight(142),armor=p.S.armor,base=G.Stats.taken(p.S)
  cast('salt')
  close(p.S.armor,.35*armor)
  assert(G.Stats.taken(p.S)>base)
  for(let i=0;i<201;i++) p.update(dt,[0,0])
  close(p.S.armor,armor)
}
{
  const {p,e,cast,st}=fight(143)
  cast('breaker')
  const [z]=st.foeZones
  assert(z.x>p.x && p.vx>0)
  displacement(p,1)
  const hp=p.hp
  cast('surface')
  close(Math.hypot(z.x-e.x,z.y-e.y),z.r)
  assert(p.hp<hp)
}
for(const d of [144,147]) {
  const {p,st,cast}=fight(d)
  if(d===147) {
    cast('mirrors')
    p.y+=27
    M.fields(st,p,.1)
    assert(p.vy<0)
  }
  const f=cast('brine'),list=shots.all()
  assert.equal(list.length,d===144?2:3)
  assert(list.every((s,i)=>s.bank===f.banks[i]))
  const [s]=list
  assert(s.vy<0)
  bounce(s)
  assert(s.vy>0 && (f.target.x-s.x)*s.vx+(f.target.y-s.y)*s.vy>0)
}
function paired(st,p) {
  const [left,right]=st.foeZones
  assert(left.y<p.y && right.y>p.y)
  for(const sign of [-1,1]) {
    p.vy=0;p.y+=sign*60
    M.fields(st,p,.1)
    assert(p.vy*sign>0)
    p.y-=sign*60
  }
}
{
  const {p,st,cast}=fight(145)
  cast('eddies');paired(st,p)
  cast('surge')
  assert(p.vx>0 && p.hp<p.maxHp)
}
{
  const {p,e,cast}=fight(146)
  cast('chill')
  assert(p.chill>1)
  cast('surface');close(e.x,p.x-58)
  const hp=p.hp
  cast('thrust')
  assert(p.hp<hp)
}
{
  const {p,cast}=fight(148),armor=p.S.armor
  cast('brine')
  const [s]=shots.all()
  while(s.x<p.x) G.Combat.tick(dt,p)
  assert(!s.bounced && !p.armorBreak && p.hp===p.maxHp)
  for(let i=0;i<60 && shots.all().length;i++) G.Combat.tick(dt,p)
  assert(s.bounced && p.hp<p.maxHp)
  close(p.S.armor,.35*armor)
}
{
  const {e,p}=fight(149)
  e.submersion=.5
  close(e.headY(),e.y-e.bodyH*.5)
  e.update(dt,p)
  assert(!e.intent && p.hp<p.maxHp && e.barY()<e.headY())
  close(e.cool,3.75)
  close(p.vx,4*385)
  close(p.vy,0)
  close(e.headY(),e.y-e.bodyH*.5)
  close(e.x,p.x)
  displacement(p,1)
}
{
  const {e,p,cast}=fight(150,225),x=e.x
  cast('surge')
  assert(e.x>x && p.vx>0)
  const hp=p.hp
  cast('cone')
  assert(p.hp<hp)
}
{
  const {e,p,st,cast}=fight(151)
  cast('pull');M.fields(st,p,.1)
  assert(p.vx<0)
  cast('surface')
  assert(e.x>p.x && p.hp<p.maxHp)
}
{
  const {p,cast}=fight(152)
  const f=cast('bell'),[s]=shots.all()
  assert(p.chill>0 && shots.all().length===4 && s.vx>0)
  bounce(s)
  assert(s.vx<0 && s.x-f.x<f.r)
}
{
  const {p,st,cast}=fight(153)
  cast('salt')
  assert(p.armorBreak>0)
  cast('trench')
  const [z]=st.foeZones
  assert(z.x>p.x && p.vx>0)
  p.hover=true
  for(let i=0;i<36;i++) p.update(dt,[0,0])
  assert(M.covers(z,p))
  const hp=p.hp
  M.fields(st,p,dt)
  assert(p.hp<hp)
}
for(const dodge of [false,true]) {
  const {p,e,st,cast}=fight(154)
  cast('surface');close(e.x,p.x-53)
  cast('eddies');paired(st,p)
  const hp=p.hp
  cast('wall',f=>{assert(!M.covers(f,p));if(dodge) p.y+=200})
  assert.equal(p.hp<hp,!dodge)
  assert.equal(p.vx>0,!dodge)
}
console.log('PASS all 19 combat patterns, reflected flight, timed armor, dive immunity, displacement, surface and wall escapes')

function tiles() {
  const result={}
  for(let y=0;y<400;y+=4) for(let x=0;x<450;x+=4) {
    const pos={x,y}
    if(G.World.floor(x,y)) result[env.water(pos)]??=pos
  }
  for(const key of ['sandbar','shallow','deep','outcrop']) assert(result[key])
  return result
}
{
  const {p,st}=start(1,1),at=tiles()
  const units=[p,...[138,36,33,135,150].map(d=>S.foe(G.getCreature(d),0,0,S.wave(0,40),true))]
  for(const [zone,sink,rate] of [['sandbar',0,1],['shallow',.25,.82],['deep',.5,.64],['outcrop',0,1]]) {
    for(const u of units) Object.assign(u,at[zone])
    assert.equal(p.attackRate,rate)
    if(sink) {
      const before=p.submersion
      sea.wade(p,dt)
      assert(p.submersion>before && p.submersion<sink)
    }
    for(const u of units) sea.wade(u,.26)
    assert.deepEqual(units.map(u=>u.submersion),[sink,sink,.48*sink,0,.48*sink,.48*sink])
  }
  Object.assign(p,at.deep,{motion:{x:90,y:0}})
  sea.wade(p,dt)
  assert(p.wake && p.wake.x===p.x)
  p.x+=5
  sea.wade(p,dt)
  close(p.x-p.wake.x,5)
  Object.assign(p,at.outcrop,{motion:{x:0,y:0}})
  sea.wade(p,.45)
  assert(!p.wake)
  env.traps.push({...at.outcrop,type:'undertow',armed:true,r:26})
  sea.wade(p,.3);close(p.submersion,.5);close(p.attackRate,.64)
  p.drowning=.85
  st.wardStock.U=1
  assert(G.Wilderness.use('U'))
  env.update(dt,p,st,[0,0])
  assert(p.drowning<.85 && p.attackRate===1 && env.speed(p)===1)
  st.time+=10.1
  close(p.attackRate,.64)
  st.landing={}
  close(p.attackRate,.64)
}
for(const [i,level] of [2,5,8,12].entries()) {
  const {p,st}=start(1,level)
  const step=n=>{for(let j=0;j<n;j++) sea.tick(st,p,dt)}
  step(168)
  const sky=st.shoals
  assert(sky.ring===i && sky.weights[i]>.998)
  assert.equal(sky.rise,[0,8,12,16][i])
  sky.next=0;step(1)
  assert.equal(sky.lanes.length,i)
  if(!i) continue
  close(sky.next,[0,13,9,6.5][i])
  const [f]=sky.lanes,hp=p.hp
  step(76)
  assert(f.age<f.wind && p.hp===hp && !p.vx)
  step(12)
  assert(p.hp<hp && p.vx*f.dx>0 && f.hit)
  p.vx=p.vy=0
  step(160)
  assert(!sky.lanes.length)
  sky.next=0;step(1)
  const [z]=sky.lanes
  assert(z.pull)
  const x=p.x,y=p.y
  p.vx=p.vy=0
  // The open seam remains still after every adjacent warning has fired.
  p.x-=z.dy*(z.r+27);p.y+=z.dx*(z.r+27)
  step(114);assert(!p.vx && !p.vy && !sea.undertow(sky,p))
  p.x=x;p.y=y
  st.wards.U=st.time+1;st.warded=true
  step(1);assert(!p.vx && p.attackRate===1)
  st.warded=false
  step(1)
  assert(p.vx*z.dx<0 && sea.undertow(sky,p) && p.attackRate===.64)
  st.landing={};step(1)
  assert(sky.lanes.includes(z) && p.attackRate===.64)
}
{
  const {p,e,st}=fight(141)
  e.update(dt,p)
  assert(e.submerged && shots.all().length)
  p.stripArmor(2)
  st.landing={}
  M.fields(st,p,dt);e.update(dt,p)
  assert(shots.all().length && e.intent && e.submerged && p.armorBreak)
}
{
  const {p,st,cast}=fight(143)
  st.wards.U=st.time+5;st.warded=true
  cast('breaker');M.fields(st,p,.1)
  assert(!p.vx && p.hp===p.maxHp)
  st.landing={};M.fields(st,p,dt);assert(st.foeZones.length)
}
console.log('PASS four climates, flood levels, surge, undertow, seam, ward, landing, flyers, waders and swimmers')

// Measure actual projectile launches, including a dry crossing in mid-recovery.
for(const ordinary of [false,true]) {
  const {p,st}=start(1,1),at=tiles(),step=1/240
  const e=S.foe(G.getCreature(138),0,0,S.wave(0,40),true)
  enemies.list=[e]
  e.hp=e.maxHp=1e8
  if(ordinary) p.moves=[G.Moves.instance('helio-thread')]
  const m=p.moves[0],cd=G.Stats.moveFor(p,m).cd
  function place(tile) {
    Object.assign(p,at[tile])
    e.x=p.x+80;e.y=p.y
  }
  const intervals=[]
  for(const [tile,rate] of [['sandbar',1],['shallow',.82],['deep',.64],['sandbar',1]]) {
    place(tile)
    shots.clear()
    const clock=[]
    let id
    for(let n=0;n<1800 && clock.length<5;n++) {
      G.Combat.tick(step,p)
      const newest=shots.all().at(-1)
      if(newest && newest.id!==id) {id=newest.id;clock.push(n*step)}
    }
    assert.equal(clock.length,5)
    const interval=(clock.at(-1)-clock[0])/4
    close(interval,cd/rate,step+.0001)
    intervals.push(interval.toFixed(4))
  }
  place('deep')
  for(const mode of ['wet','dry','ward','landing']) {
    if(mode==='dry') place('sandbar')
    if(mode==='ward') {place('deep');st.wards.U=st.time+2;st.warded=true}
    if(mode==='landing') {st.warded=false;st.landing={}}
    const before=m.t
    G.Combat.tick(step,p)
    close(before-m.t,step*(mode==='wet'||mode==='landing'?.64:1))
  }
  if(!ordinary) {
    st.landing=null
    p.ultimate.charge=1
    G.Combat.tick(step,p)
    assert(p.ultimate.flare && p.ultimate.charge<1)
    const life=p.ultimate.flare.life
    G.Combat.tick(.1,p)
    close(p.ultimate.flare.life,life-.1)
  }
  console.log('PASS',m.kind,'measured intervals (s), dry / shallow / deep / dry',intervals.join(' / '))
}
for(let hero=0;hero<5;hero++) {
  const {p}=start(1,1,hero)
  Object.assign(p,tiles().deep)
  p.signature.t=1
  G.Combat.tick(.1,p);close(p.signature.t,.936)
  p.moves=[G.Moves.instance('skyshells')]
  G.Combat.tick(.1,p)
  const orb=shots.all()[0]
  close(orb.oa,orb.ospeed*.064)
}
for(const [tile,rate] of [['sandbar',1],['shallow',.82],['deep',.64]]) {
  const {p}=start(1,1)
  Object.assign(p,tiles()[tile])
  const target=S.foe(G.getCreature(138),p.x+200,p.y,S.wave(0,40),true)
  target.hp=target.maxHp=1e8
  enemies.list=[target]
  p.moves=[G.Moves.instance('budwatch')]
  const step=1/240,interval=G.Stats.moveFor(p,p.moves[0]).rate
  const fires=[]
  for(let n=0;n<600 && fires.length<3;n++) {
    G.Combat.tick(step,p)
    if(shots.all().length) {
      fires.push(n*step)
      shots.clear()
    }
  }
  assert.equal(fires.length,3)
  close((fires[2]-fires[0])/2,interval/rate,step+.0001)
}
console.log('PASS all five signatures, orbits, turret cadence, immediate recovery, ward and landing during cooldown, independent ultimate timer')

async function pixels() {
  const {Game:game,Sprites,Environment:env,Shoals:sea}=G
  game.start(G.STARTERS[0].dex,G.Regions.BY.tides)
  game.active=false
  const p=game.player
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.imageSmoothingEnabled=false
  await Sprites.sheet(p.dex,'Idle').img.decode()
  const results=[]
  for(const zone of ['sandbar','shallow','deep']) {
    for(let x=0;x<600;x++) {
      p.x=x
      if(env.water(p)===zone) break
    }
    if(env.water(p)!==zone) throw Error(zone)
    sea.wade(p,.3)
    c.clearRect(0,0,256,256)
    p.anim.draw(c,128,160,{sink:p.bodyH*p.submersion})
    const data=c.getImageData(0,0,256,256).data
    let top=256,last=-1,wash=0
    for(let i=0;i<data.length;i+=4) if(data[i+3]) {
      const y=Math.floor(i/1024)
      top=Math.min(top,y);last=Math.max(last,y)
      if(y>=160 && data[i+3]<255 && data[i+2]>data[i]) wash++
    }
    c.clearRect(0,0,256,256)
    c.save();c.translate(128-p.x,160-p.y)
    p.draw(c)
    c.restore()
    const collar=c.getImageData(92,152,72,18).data
    let foam=0
    for(let i=0;i<collar.length;i+=4)
      if(collar[i]===153 && collar[i+1]===252 && collar[i+2]===255) foam++
    game.active=true;G.UI.hud();game.active=false
    results.push({top,last,wash,foam,hud:document.querySelector('.breath').textContent})
  }
  return results
}
await browser(async({evaluate})=>{
  const [dry,shallow,deep]=await evaluate('('+pixels+')()')
  assert(dry.top<shallow.top && shallow.top<deep.top)
  assert.equal(dry.last,159)
  assert(!dry.wash && !dry.foam && !dry.hud.includes('ATK'))
  for(const [sample,rate] of [[shallow,82],[deep,64]]) {
    assert(sample.wash>10 && sample.last<171 && sample.foam>8,JSON.stringify(sample))
    assert(sample.hud.includes('ATK SPD '+rate+'%'))
  }
  console.log('PASS live canvas clip, tint, ripple collar, HUD',dry,shallow,deep)
})
