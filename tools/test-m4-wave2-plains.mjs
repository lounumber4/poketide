import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {harness} from './m4-harness.mjs'

const {G,start}=harness()
const {EnemyMgr:enemies,EnemyMechanics:M,MiniBoss:H,Spawner:S,Chests}=G
const rings=[[116,117,118,119],[120,121,122,124],[125,126,128,129],[131,132,133]]
const hunts=new Map([[123,5],[127,7],[130,9],[134,10]])
const levels=[2,5,8,12],dt=1/60
const close=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' != '+b)
const files=JSON.parse(readFileSync('assets/provenance-bespoke.json'))
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
for(const f of files) assert.equal(hash(f.path),f.sha256,f.path)
const plan=readFileSync('docs/M4-BESTIARY-PLAN.md','utf8')
const offline=readFileSync('offline.js','utf8')
const pool=G.Enemies.enemies.plains
for(let d=116;d<=134;d++) {
  const c=G.getCreature(d),mini=hunts.has(d)
  assert.equal(c.enemyOnly,true)
  assert.deepEqual(c.planes,['plains'])
  assert(!G.DEX.some(x=>x.dex===d) && !G.LEGACY_STARTERS.some(x=>x.dex===d))
  assert(!Object.values(G.REGION_DEX).flat().includes(d))
  assert.equal(c.miniBoss,mini)
  assert(plan.split('\n').some(s=>s.startsWith('|'+d+'|'+c.name+'|') && s.includes('**Live**')))
  assert.equal(files.filter(f=>f.dex===d).length,8)
  const key=mini?'elite-'+d:d,meta=G.SPRITE_META[key]
  for(const [name,n] of Object.entries({Idle:4,Walk:6,Attack:6,Hurt:3,Faint:5})) {
    const {w,h,n:count}=meta.a[name]
    assert.deepEqual([w,h,count],[mini?96:48,mini?96:48,n])
    assert(offline.includes('assets/creatures/'+key+'/'+name+'.png'))
  }
  if(mini) {
    assert.equal(c.minDepth,hunts.get(d))
    assert(pool.hunters.includes(d) && !pool.rings.flat().includes(d))
    assert.equal(meta.density,2)
  } else {
    const i=rings.findIndex(a=>a.includes(d))
    assert.equal(c.ring,i)
    assert(pool.rings[i].includes(d) && !pool.hunters.includes(d))
  }
}
const legacy=[1,2,12,13,14,15,16,18,19,20,21,22,23,76,77,78,79,95,96,97,110]
assert.deepEqual(pool.rings.flat().filter(d=>d<=114).sort((a,b)=>a-b),legacy)
for(const [i,l] of levels.entries()) {
  const {p}=start(0,l),seen=new Set()
  for(let j=0;j<200;j++) {
    enemies.list=[]
    const e=S.spawn(p.x,p.y,0)
    assert.equal(e.scale,[.9,1,1.15,1.22][i])
    seen.add(e.dex)
    if(e.dex<=114) assert(e.c.art.options.coolShadows && G.Enemies.RINGS[i].tiers.includes(e.c.tier))
  }
  assert.deepEqual(seen,new Set(pool.rings[i]))
}
for(const [d,l] of hunts) for(const depth of [l-1,l]) {
  const {p,st}=start(0,depth)
  const seen=new Set()
  for(let n=0;n<80;n++) {
    enemies.list=[];st.nextHunt=0
    seen.add(H.update(st,p,0).dex)
  }
  assert.equal(seen.has(d),depth===l)
}
console.log('PASS 19 exclusive spawns, 21 returning families, four thresholds, sheets and '+files.length+' hashes')

function fight(d,distance=150) {
  const {p,st}=start(0,12,1)
  p.S.dodge=p.invuln=0
  p.level=12
  M.fields(st,p,dt)
  const add=(id,x=-distance,y=0)=>{
    const c=G.getCreature(id)
    if(c.miniBoss) return H.spawn(c,p.x+x,p.y+y,0,12)
    const o=S.foe(c,p.x+x,p.y+y,S.wave(0,40),true)
    enemies.list.push(o)
    return o
  }
  const e=add(d)
  function cast(kind,check=()=>{}) {
    e.cool=e.rest=p.invuln=0
    const hp=p.hp
    e.update(dt,p)
    const f=e.intent
    assert.equal(f?.kind,kind,'cast '+d+' '+kind)
    for(let n=0;n<Math.round(f.wind*60)-2;n++) e.update(dt,p)
    assert.equal(p.hp,hp)
    assert.equal(f.progress,undefined)
    check(f)
    for(let n=0;n<120 && e.intent;n++) e.update(dt,p)
    assert(!e.intent && e.cool>0)
    return f
  }
  return {e,p,st,cast,add}
}
{
  const {e,cast}=fight(116)
  assert.equal(e.hurt(4,null,-1,0),2)
  assert.equal(e.hurt(4,null,1,0),4)
  assert(!e.guard)
  cast('guard')
  assert.equal(e.hurt(4,null,-1,0,0,{kind:'meteor'}),4)
  assert(!e.guard)
}
{
  const {e,p,cast,add}=fight(117)
  const o=add(12,-110),other=add(12,-220,80)
  cast('link')
  assert(o.solar && !other.solar)
  const x=o.x
  o.hover=true
  o.update(dt,p)
  close(o.x-x,o.speed*1.22*dt)
  e.y+=260;o.update(dt,p)
  assert(!o.solar)
  e.y-=260;cast('link')
  e.die(null,false)
  assert(!o.solar)
}
{
  const {e,p,cast}=fight(118),x=e.x,hp=p.hp
  const f=cast('charge')
  close(e.x-x,f.length)
  assert(f.hit && p.hp<hp && e.cool>=4)
  e.update(1,p)
  close(e.x,x+f.length)
  const b=fight(118)
  assert(!b.cast('charge',()=>b.p.y+=90).hit)
}
for(const d of [119,124]) {
  const {p,st,cast}=fight(d),kind=d===119?'flare':'dive',hp=p.hp
  cast(kind)
  assert(st.plains.flare.left>0)
  if(d===124) assert(p.hp<hp)
  M.fields(st,p,2)
  assert(!st.plains.flare)
  const b=fight(d)
  b.cast(kind,()=>b.p.y+=260)
  assert(!b.st.plains.flare)
}
{
  const {e,p,cast,add}=fight(120),hp=p.hp
  add(116,-100)
  assert(G.Solar.steer(e,p))
  cast('thrust',f=>assert(e.guard && f.x>e.x && f.y!==e.y))
  assert(p.hp<hp)
}
{
  const {e,p,add,cast}=fight(121)
  const group=[add(116,-90),add(116,-205)]
  const other=add(12,-148)
  cast('link')
  assert(!other.solar)
  for(const o of group) {
    assert(o.guard.owner===e && o.solar.owner===e)
    o.hurt(1,null,1,0)
    assert(!o.guard)
    G.Solar.tick(o,2.21,G.Game.st,p)
    assert(o.guard)
  }
  e.die(null,false)
  assert(group.every(o=>!o.guard && !o.solar))
}
{
  const {p,add,cast}=fight(122)
  const beacon=add(121,-87,96)
  const f=cast('charge')
  assert.equal(f.tracks[0].length,2)
  close(f.beacon.x,beacon.x)
  assert(!M.covers(f,{x:beacon.x,y:p.y,r:p.r}) && f.hit)
}
{
  const {add,cast,p}=fight(123)
  const pair=[add(12,-108),add(13,-155,39)]
  cast('rally')
  assert(pair.every(o=>o.guard && o.station && o.rally))
  assert(pair[0].station.across*pair[1].station.across<0)
  const f=cast('charge',s=>{
    const [[a],[b]]=s.tracks
    close(a.a,b.a)
    assert(!M.covers(s,{x:p.x,y:p.y+53,r:p.r}))
    p.y+=106
  })
  assert(f.hit && f.tracks[1][0].rider)
}
{
  const {e,add,cast}=fight(125)
  const o=add(12,-134)
  cast('guard')
  assert.equal(o.hurt(4,null,-1,0),2)
  o.hurt(1,null,1,0)
  assert(!o.guard && !e.guard)
}
{
  const {e,p,add,cast}=fight(126)
  add(116,-70,-39)
  const first=cast('charge')
  p.y+=38
  const second=cast('charge')
  assert(first.hit && second.hit && Math.cos(first.a-second.a)<0 && !e.turn)
}
{
  const {e,p,cast}=fight(127,210)
  const f=cast('sectors')
  assert(f.fans.length===3 && e.lit.length===2 && p.hp<p.maxHp)
  const a=f.fans[2].a
  assert(!M.covers(f,{x:f.x+150*Math.cos(a),y:f.y+150*Math.sin(a),r:p.r}))
  const pair=e.lit
  const rush=cast('charge',()=>{p.x=f.x+170*Math.cos(pair[1]);p.y=f.y+170*Math.sin(pair[1])})
  assert.deepEqual(rush.tracks.map(([l])=>l.a),pair)
  assert(rush.hit && !e.lit && !e.turn)
}
{
  const {p,e,st,add,cast}=fight(128)
  const o=add(12,-50)
  cast('link')
  assert(o.solar.owner===e)
  e.y+=300
  const hp=p.hp
  o.update(dt,p)
  assert(!o.solar && st.reflections.length===1)
  close(st.reflections[0].wind,1/6)
  M.fields(st,p,.15);assert.equal(p.hp,hp)
  M.fields(st,p,.02)
  assert(p.hp<hp && st.plains.flare)
}
{
  const {p,e,add,cast}=fight(129),o=add(12,-76),speed=o.speed
  cast('plant')
  const b=e.banner,x=b.x
  b.update(dt,p);S.separate(enemies.list)
  assert.equal(x,b.x)
  assert(enemies.queryCircle(b.x,b.y,1).includes(b) && o.speed>speed)
  b.hurt(2*b.hp,null,1,0,20)
  assert(b.dead && !e.dead && !o.rally && !p.kills)
  close(o.speed,speed)
}
{
  const {p,e,add,cast,st}=fight(130,240)
  const o=add(116,-210)
  cast('rally')
  assert(o.lift && o.rise()>0 && o.rally && o.guard)
  assert(cast('charge').hit)
  const hp=p.hp
  cast('landing')
  assert(p.hp<hp && st.plains.flare && !e.turn)
}
{
  const {p,e,cast,st}=fight(131)
  cast('dive')
  assert(st.plains.flare)
  assert(cast('charge').hit)
  assert(e.x>p.x && e.guard && e.hurt(2,null,1,0)===1)
}
{
  const {e,st,cast,add}=fight(132),o=add(12)
  cast('guard')
  assert(e.guard && o.guard && o.station && st.plains.paths[0].mason)
}
{
  const {p,cast}=fight(133)
  const f=cast('charge',s=>{
    const [[a],[b]]=s.tracks
    assert(a.a<b.a && !M.covers(s,{x:p.x,y:p.y+25,r:p.r}))
    assert(enemies.list.includes(s.partner) && s.partner.outrider===s)
    p.y=b.y+150*Math.tan(b.a)
  })
  assert(f.hit && f.partner.dead)
  close(f.partner.x,f.tracks[1][0].to.x)
  const b=fight(133)
  const broken=b.cast('charge',s=>{
    const [, [l]]=s.tracks
    b.p.y=l.y+150*Math.tan(l.a)
    s.partner.hurt(s.partner.hp*2)
  })
  assert(!broken.hit && broken.tracks.length===1 && !b.p.kills)
}
{
  const {e,add,cast,st}=fight(134)
  const o=add(12)
  cast('guard')
  assert(o.guard && o.station.forward===0 && e.guard)
  cast('flare')
  assert(st.plains.flare)
  const f=cast('charge')
  assert(f.hit && f.tracks.length===3 && !e.turn)
}
console.log('PASS 116–134 guard, links, flares, turns, outriders, breakable standard and four signature loops')

{
  const {p,st}=start(0,2,1)
  for(const [i,level] of levels.entries()) {
    p.x=(level-.5)*Chests.levelSize
    M.fields(st,p,dt)
    const sky=st.plains
    assert.equal(sky.ring,i)
    if(i) assert(sky.weights[i]>0 && sky.weights[i]<.1)
    for(let j=0;j<180;j++) M.fields(st,p,dt)
    assert(sky.weights[i]>.99)
    if(!i) {assert(!sky.paths.length);continue}
    sky.next=0
    sky.paths=[]
    M.fields(st,p,dt)
    const path=sky.paths[0],hp=p.hp
    assert.equal(path.segments.length,2+i*2)
    assert.equal(sky.next,[0,13,9,6.5][i])
    for(const [n,s] of path.segments.entries()) {
      close(s.wind-s.light,1.12)
      if(n) assert(path.segments[n-1].light<s.light)
    }
    M.fields(st,p,1)
    assert.equal(p.hp,hp)
    assert(!path.segments.some(s=>s.fired))
    p.invuln=p.S.dodge=0
    if(i===2) p.y+=350
    M.fields(st,p,.72)
    assert.equal(p.hp<hp,i!==2)
    assert.equal(!!path.damaged,i!==2)
    st.landing={};M.fields(st,p,dt);st.landing=null
    assert(sky.paths.includes(path))
  }
}
{
  globalThis.innerWidth=900;globalThis.innerHeight=570
  G.UI.hudBottom=()=>60;G.UI.depthBounds=()=>({top:525})
  const {p,st}=start(4,3)
  const bear=H.spawn(G.getCreature(195),p.x-115,p.y+36,0,3)
  bear.cool=0;bear.arrival=0
  bear.update(.76/6,p)
  assert.equal(bear.intent.shape,'annulus')
  const rects=[]
  let vy=0
  const c=new Proxy({measureText:()=>({width:100}),translate:(x,y)=>vy=y,
    roundRect:(x,y,w,h)=>rects.push([vy+y,vy+y+h])},{get:(o,k)=>o[k]||(()=>{})})
  H.labels(c,p.x-450,p.y-285,900,570,st)
  assert(rects[0][1]<bear.y-bear.rise()-bear.bodyH)
  bear.y=p.y-130
  H.labels(c,p.x-450,p.y-285,900,570,st)
  assert(rects[1][0]>bear.y)
}
console.log('PASS atmosphere interpolation, sequenced damage, dodge, landing continuity and raised Bear label')
