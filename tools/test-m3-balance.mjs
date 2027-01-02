import {contrast} from './check-contrast.mjs'
import {load} from './schema.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'

// Keep the real game loop, including its chest/level/milestone ordering.
let seed=12345, fixed
const math=Object.create(Math)
math.random=()=>fixed??((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const G={}, canvas={getContext(){return {}}}
const ctx=createContext({G,Math:math,document:{documentElement:{lang:'en'},querySelector:()=>canvas},
  localStorage:{getItem(){return null},setItem(){}}})
const read=path=>readFileSync(path,'utf8')
for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g))
  if(!['js/core/input.js','js/main.js'].includes(file)) runInContext(read(file),ctx,{filename:file})
const game=G.Game, planes=G.Regions.ALL, slots=G.Enemies.BOSS_SLOTS
let chests=[],won,offers=0
G.UI={
  resume(){game.active=true},
  level(){offers++;G.LevelUp.offer(game.player)[0].apply()},
  shop(free,chest){
    // Faster attacks can knock the player onto a field chest. Skip it
    // through the normal path and count only free boss rewards.
    if(!free) return assert(G.Chests.burn(chest))
    assert.equal(chest,null)
    chests.push(game.st.slain)
  },
  end(win){won=win}
}
function start(dex=1,plane=planes[0]){
  chests=[];won=undefined;offers=0
  game.start(dex,plane)
  return game.player
}
function unit(dex=12,x=40,y=0,hp=1000) {
  const c=G.getCreature(dex)
  const e=new G.Enemy(c,x,y,{...slots[0],hp},c.boss)
  G.EnemyMgr.list.push(e)
  return e
}
function frames(n,fn){
  for(let i=1;i<=n;i++) fn(i/60,1/60)
}
function finite(o,keys){
  for(const k of keys.split(' ')) assert(Number.isFinite(o[k]),k+' is '+o[k])
}

const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' ≠ '+b)
const data=load()
assert.equal(planes.length,5)
assert.equal(contrast(data).length,planes.length)
const names=new Set(),types=new Set()
const ambient='motes petals spray ripples wisps spores embers ash fireflies leaves'.split(' ')
for(const [i,plane] of planes.entries()){
  const pl=start(1,plane)
  names.add(plane.blessing.name)
  assert.deepEqual([...plane.ambient],ambient.slice(i*2,i*2+2))
  for(const [k,v] of Object.entries(plane.blessing.stats)){
    const base=G.Stats.total({keywords:pl.mods.keywords})[k]
    assert(Number.isFinite(pl.S[k]) && pl.S[k]!==base && v>0,k)
  }
  G.World.reset(plane,722)
  const marks=new Set()
  for(let x=-4;x<=4;x++) for(let y=-4;y<=4;y++){
    const m=G.World.landmark(x,y)
    if(!m) continue
    assert.deepEqual(m,G.World.landmark(x,y))
    assert(G.World.floor(m.x*32+16,m.y*32+16))
    assert(!G.Terrain.path(plane,m.x,m.y,722,G.Terrain.fbm))
    types.add(m.type);marks.add(m.type)
  }
  assert.deepEqual(marks,new Set(plane.landmarks))
}
assert.equal(names.size,5);assert.equal(types.size,16)
console.log('PASS planes | 16 landmarks, 10 ambient effects, 5 active blessings, seeded placement & contrast')

assert.equal(G.DEX.length,107)
assert.equal(G.LEGACY_STARTERS.length,15)
assert.equal(new Set(G.LEGACY_STARTERS.map(c=>[c.hp,c.spd,c.atk].join('/'))).size,15)
assert.equal(new Set(G.LEGACY_STARTERS.map(c=>[...c.keywords,c.starterSpell,c.role].join('/'))).size,15)
const used=new Set(G.DEX.flatMap(c=>c.keywords))
assert.equal(used.size,24)
for(const k of used) assert(G.Keywords.traits[k])
assert.equal(Object.keys(G.Keywords.traits).length,25)
for(const k of Object.keys(G.Keywords.traits)){
  const {summary,stats}=G.Keywords.traits[k]
  assert(summary && Object.keys(stats).length)
  for(const key of Object.keys(stats)) {
    const s=G.Stats.total({keywords:stats})
    assert(Number.isFinite(s[key]) && s[key]!==G.Stats.total({})[key],k+' '+key)
  }
}
for(const c of G.LEGACY_STARTERS){
  const p=start(c.dex)
  for(let i=0;i<7;i++) p.levelUp()
  assert.equal(p.dex,c.ascension.at(-1))
  assert.deepEqual(p.mods.keywords,G.Keywords.bonuses(p.creature))
  assert.equal(p.mods.plane,planes[0].blessing.stats)
  finite(p,'hp maxHp atk')
}
fixed=.99
{
  const {levelSize,underlevelMult}=G.Chests
  const mult=gap=>underlevelMult((9+gap)*levelSize,10)
  for(const gap of [-5,0,.99]) close(mult(gap),1)
  for(let gap=1;gap<=12;gap++) {
    close(mult(gap),1+.28*gap**2)
    assert(mult(gap)>mult(gap-1e-9))
    close(mult(gap),mult(gap+.99))
  }
  const p=start(3),e=unit()
  p.hp=p.maxHp=1024
  const hit=(source,origin=source)=>{
    p.invuln=0
    const hp=p.hp
    assert(p.hurt(1,source,origin))
    return (hp-p.hp)/G.Stats.taken(p.S)
  }
  close(hit(e),1.45*.85)
  p.x=8*levelSize
  close(hit(e),18.92*1.45*.85)
  close(hit(null,{x:0,y:0,friendly:false}),18.92)
  close(hit(null,{x:0,y:0,boss:true}),18.92*.9)
  for(const key of ['w',undefined]) {
    G.Hazards.zone(p,p.x,p.y,62,1,key)
    const zone=G.Hazards.zones.pop()
    close(hit(null,zone),key?1:18.92)
  }
  p.x=7.5*levelSize
  close(hit(e),14.72*1.45*.85)
  for(let i=0;i<7;i++) p.levelUp()
  close(hit(e),1.45*.85)
}
{
  const p=start(3),coil='scholar-coil'
  assert(G.RunItems.add(p,coil))
  assert(!G.RunItems.add(p,coil))
  assert(!G.RunItems.pool(p,G.DB.save).some(it=>it.id===coil))
  assert.equal(game.st.grants,2)
  const next=start(3)
  assert.equal(game.st.grants,0)
  assert(G.RunItems.add(next,coil))
  assert.equal(game.st.grants,2)
  let total=0
  for(let l=1;l<30;l++) {
    if(l<=7) assert.equal(next.need,Math.ceil(7+3.1*(l-1)**1.95))
    total+=next.need
    next.levelUp()
  }
  assert.equal(total,164712)
}
console.log('PASS pacing | whole-level gap damage, retreat, catch-up, plane hazards, Coil once per run and XP to 30')
{
  const p=start(3),plume='phoenix-tithe'
  assert.equal(G.Items.BY[plume].max,1)
  const tiers=[0,5,10,17].map(n=>G.Chests.tierForDistance(n*G.Chests.levelSize))
  tiers.push({boost:2,minTier:2,extraChoices:0})
  // Even the last available relic must pass the menu roll, including in the starter reserve.
  for(const it of G.Items.LIST) if(it.id!==plume) p.items[it.id]=it.max
  const offers=(tier,r)=>G.RunItems.roll(p,3+tier.extraChoices,{...tier,rng:()=>r})
  for(const tier of tiers) {
    assert.deepEqual([...offers(tier,.049)],[plume])
    assert.equal(offers(tier,.05).length,0)
  }
  p.items={}
  assert(G.RunItems.add(p,plume))
  function checkCap(){
    assert(!G.RunItems.add(p,plume))
    assert(!G.RunItems.pool(p,G.DB.save).some(it=>it.id===plume))
    for(const tier of tiers) assert(!G.RunItems.roll(p,70,{...tier,rng:()=>0}).includes(plume))
  }
  checkCap()
  p.hurt(1e4)
  assert.equal(p.hp,Math.round(p.maxHp*.6))
  assert.equal(p.invuln,2)
  assert.equal(p.stacks(plume),0)
  checkCap()
  assert(G.RunItems.add(start(3),plume))
}
{
  const p=start(3),shards=G.DB.save.shards
  for(let i=1;i<=300;i++){
    p.earnGold(1)
    assert.equal(p.gold,Math.floor(i/1.5))
    close(p.gold+p.earned,i/1.5)
  }
  assert.equal(G.Chests.price(),12)
  assert.equal(G.DB.save.shards,shards)
  p.earnGold(1)
  close(p.earned,2/3)
  assert.equal(start(3).earned,0)
}
{
  const p=start(3),d=4.5*G.Chests.levelSize,z=G.Chests.scaleForDistance(d)
  p.x=d
  p.moves=[]
  const normal=G.Spawner.spawn(d,0,0,true)
  fixed=0
  const elite=G.Spawner.spawn(d,0,0,true)
  fixed=.99
  const boss=G.Spawner.boss(G.getCreature(226),d,0,0)
  assert(!normal.elite && elite.elite && boss.boss)
  const base=G.Enemies.TIERS[0].dmg*z.dmgMult,bossBase=slots[0].dmg*z.bossDmgMult
  const mult=1.15*G.Chests.underlevelMult(d,p.level)
  // Measure the uncapped contact curve independently of the one-hit limit.
  p.maxHp=1024
  function loss(action) {
    p.invuln=0
    p.hp=p.maxHp
    action()
    return (p.maxHp-p.hp)/G.Stats.taken(p.S)
  }
  for(const [e,raw] of [[normal,base],[elite,base*1.2],[boss,bossBase]])
    close(loss(()=>e.update(0,p)),raw*mult*(e.boss?.9:1.45)*.85*p.S.contactLess)
  normal.shoot(0,1)
  close(loss(()=>G.Combat.tick(0,p,0)),base*.8*mult)
  normal.role='zoner'
  normal.special(p,0,0)
  close(loss(()=>G.Hazards.update(1.31,p,game.st)),base*mult)
  boss.x=p.x-boss.r // The centre shot now starts at the rim.
  G.BossCombat.patterns.venom(boss,p,0)
  G.BossCombat.update(boss,p,1.1)
  close(loss(()=>G.Combat.tick(0,p,0)),bossBase*.63*mult*.9)
  close(p.venomRate,bossBase*.12*1.15)
  const hp=p.hp
  p.update(.25,[0,0])
  close(hp-p.hp,bossBase*.12*1.15*.25*.9)
  p.venom=0
  for(const key of ['w','u','b','r','g']) {
    G.Hazards.zone(p,p.x,p.y,62,10,key,0)
    close(loss(()=>G.Hazards.update(0,p,game.st)),10)
    if(key==='b') close(p.venomRate,10*.16)
  }
}
console.log('PASS playtest | Plume odds and run cap, fractional Soul Orbs, enemy hits and poison, unchanged map hazards')
{
  const p=start(),e=unit()
  G.RunItems.add(p,'gate-plate')
  close(p.S.armor,5.5)
  close(p.S.contactLess,.92)
  const hp=p.hp
  assert(p.hurt(10,e))
  close(hp-p.hp,10*1.45*.85*.94*.9*.92*45/50.5)
  assert(p.invuln>.55)
  assert(!p.hurt(1))
}
{
  const p=start(3,planes[1])
  close(p.S.dodge,.06);assert(p.hover);close(p.S.pickup,1.08)
  const beam=G.Stats.moveFor(p,p.moves[0])
  close(beam.radius,220*1.08);close(beam.cd,1.1/1.1)
}
{
  const p=start(7,planes[2]),e=unit()
  G.Combat.tick(.15,p,.15)
  assert(e.burn>0);close(p.S.burnPower,1.15*1.2)
  const hp=e.hp
  e.update(.01,p)
  close(hp-e.hp,3*1.15*1.2*Math.sqrt(p.atk))
  p.moves=[G.Moves.instance('rimewake')]
  G.Combat.tick(.01,p,.16)
  close(e.chill,.84)
}
{
  const p=start(5),e=unit()
  fixed=.01
  G.Combat.tick(.016,p,.016)
  assert(e.dead && p.bank>0)
  const boss=unit(225)
  p.moves[0].t=0
  G.Combat.tick(.016,p,.032)
  assert(!boss.dead && boss.poison>0)
  p.form(6)
  close(p.S.decay,1.1)
  const foe=unit()
  foe.poison=1
  close(foe.hurt(10),11)
}
fixed=.99
console.log('PASS traits | 25 keywords, 107 creatures, 15 distinct starters & replaced traits after ascension')

// Exercise each intermediate ladder as well as the final spell, with real targets.
assert.equal(G.Spells.length,45)
const params=new Set()
for(const def of G.Spells){
  const p=start(1,planes[1])
  p.hp=40
  const m=G.Moves.instance(def.id)
  p.moves=[m]
  const foes=[10,32,60,80,100,140,180].map(x=>unit(12,x,0,1e6))
  for(const k of Object.keys(def.params)) params.add(k)
  for(let i=0;i<=5;i++){
    if(i) {
      const before={...m}
      G.Moves.levelUp(m)
      const mods=i===5?def.ascended.mods:def.ladder[i-1].m
      for(const [key,v] of Object.entries(mods))
        close(m[key],['count','pierce','stacks'].includes(key)?before[key]+v:before[key]*v)
    }
    const eff=G.Stats.moveFor(p,m)
    for(const k of Object.keys(def.params)) if(k!=='stat') assert(Number.isFinite(eff[k]),def.id+' '+k)
    assert(eff.cd>0)
  }
  assert.equal(m.name,def.ascended.name)
  assert(m.ascended)
  frames(150,(t,dt)=>G.Combat.tick(dt,p,t))
  assert(def.kind==='buff'?p.S.reduce<.94:p.dmgDealt>0,def.id)
  for(const k of ['burn','slow','poison']) if(m[k]) assert(foes.some(e=>e[k]>0),def.id+' '+k)
  if(m.guard) assert(p.S.reduce<.94)
  if(m.knock) assert(foes.some(e=>Math.hypot(e.vx,e.vy)>0),def.id+' knockback')
  if(m.drain) assert(p.hp>40)
  for(const proj of G.Projectiles.all()) finite(proj,'x y vx vy r')
}
assert.deepEqual(params,new Set('cd dmg speed count spread pierce life size drain stat amount dur stacks radius width slow hex execute poison burn arc knock rate range guard'.split(' ')))
{
  const p=start(5),a=unit(),b=unit(12,80)
  b.slow=1
  G.Combat.tick(.01,p,0)
  close((1000-b.hp)/(1000-a.hp),.85*1.7)
  const buff=G.Moves.instance('chapel-oath')
  for(let i=0;i<10;i++) p.guard(buff)
  assert.equal(p.buffs.length,buff.stacks)
  p.update(8,[0,0]);assert.equal(p.buffs.length,0)
}
console.log('PASS spells | 45 ladders & ascensions, 15 kinds, '+params.size+' parameters, status and hit effects')

assert.equal(G.Items.LIST.length,70)
const hooks=new Set()
for(const it of G.Items.LIST){
  const p=start()
  const before=p.S
  assert(G.RunItems.add(p,it.id))
  for(const [k,v] of Object.entries(it.stats)) {
    if(k==='typeDmg') for(const [type,n] of Object.entries(v)) close(p.S.typeDmg[type],1+n)
    else assert(Number.isFinite(p.S[k]) && p.S[k]!==before[k],it.id+' '+k)
  }
  if(!it.hook) continue
  hooks.add(it.hook)
  const tick=dt=>G.RunItems.tick(p,dt)
  const hit=()=>p.hurt(10000)
  const e=unit()
  switch(it.hook){
    case 'levels': assert.equal(game.st.grants,2);break
    case 'revive':
      hit();assert(!p.dead && !p.stacks(it.id));assert.equal(p.hp,Math.round(p.maxHp*it.revive));break
    case 'superDmg':
      close(G.RunItems.superK(p,1.6),1.3);close(G.RunItems.superK(p,.6),1);break
    case 'calm':
      tick(it.every);close(p.S.dmg,1+it.step);hit();assert(p.dead);close(p.S.dmg,1);break
    case 'reserve': case 'restore': {
      p.hp=3
      tick(it.every);close(p.hp,3+p.maxHp*it.heal*p.S.heal)
      p.hp=3;tick(.1);assert.equal(p.hp,3)
      break
    }
    case 'smoke': fixed=0;p.hurt(1);close(p.invuln,it.dur);fixed=.99;break
    case 'sash':
      fixed=0;hit();assert.equal(p.hp,1);p.invuln=0;hit();assert(p.dead);fixed=.99;break
    case 'unripe':
      assert(p.S.hpPct>1 && p.armorK>1);p.form(p.chain.at(-1));close(p.S.hpPct,1);close(p.armorK,1);break
    case 'burnBlast': case 'slowBlast': {
      const other=unit()
      e[it.hook==='burnBlast'?'burn':'slow']=1
      e.hurt(1e4)
      close(1000-other.hp,it.blast.base+it.blast.perLevel)
      assert.equal(other.blastAt,game.st.time)
      break
    }
    case 'barb': tick(it.tick);close(1000-e.hp,it.dps*it.tick);break
    case 'reaper': p.kills=it.kills-1;e.hurt(1e4);close(p.S.dmg,1+it.per);break
    default: assert.fail(it.hook)
  }
}
assert.equal(hooks.size,13)
console.log('PASS relics | 70 artifacts, all 13 hooks triggered, cooldowns, damage credit & revival')

const bosses=G.DEX.filter(c=>c.boss)
assert.equal(bosses.length,6)
assert.equal(Object.keys(G.Bosses).length,6)
assert.equal(slots.length,5)
assert.equal(new Set(bosses.map(c=>G.Bosses[c.dex].name)).size,6)
assert.equal(new Set(bosses.map(c=>G.Bosses[c.dex].phase1.join('/'))).size,6)
const attacks=new Set()
for(const c of bosses){
  const b=G.Bosses[c.dex]
  assert.equal(b.color,c.colors[0]);assert.equal(b.threshold,.5)
  for(const phase of [1,2]){
    const cycle=b['phase'+phase]
    assert(new Set(cycle).size>=2)
    for(const [idx,id] of cycle.entries()){
      assert.equal(typeof G.BossCombat.patterns[id],'function')
      attacks.add(id)
      const p=start()
      p.moves=[];p.maxHp=p.hp=5000
      const e=unit(c.dex,135)
      e.phase=phase;e.index=idx
      e.special(p,135,Math.PI)
      assert.equal(e.pattern,id)
      assert(e.marks.length && e.marks.every(f=>f.t<0 && f.r>0 && f.wind>=.8),id)
      // Freeze recasting, then let every delayed event and chained dash resolve.
      e.cool=99
      frames(330,(t,dt)=>{
        game.st.time=t
        p.update(dt,[0,0])
        e.update(dt,p)
        G.Combat.tick(dt,p,t)
        finite(e,'age cool hp x y lock trail')
        finite(p,'hp x y vx vy')
        for(const f of e.marks) finite(f,'x y t r wind')
        for(const shot of G.Projectiles.all()) finite(shot,'x y vx vy r dmg life')
      })
      assert(!e.marks.length && !e.dash,id+' unresolved')
      if(['pack','raise','howl'].includes(id)) assert(G.EnemyMgr.list.some(o=>o.leader===e))
      if(id==='rebirth') assert(e.shield===0)
    }
  }
  const p=start(),e=unit(c.dex,155)
  e.hp=e.maxHp*.51
  e.hurt(.1);assert.equal(e.phase,1)
  e.hurt(e.maxHp*.02);assert.equal(e.phase,2)
  assert.equal(e.pattern,b.phase2[0])
  if(e.dex===56) assert(e.shield>0)
  e.hp=e.maxHp
  e.hurt(1);assert.equal(e.phase,2)
}
assert.deepEqual([...attacks].sort(),[...new Set(data.bosses.flatMap(b=>[...b.phase1,...b.phase2]))].sort())
console.log('PASS bosses | 6 signatures, '+attacks.size+' distinct attacks resolved, one-way half-health transitions')

// Fixed-step run from starter through natural XP, ascension, first boss and loot.
fixed=undefined
seed=12345
{
  const p=start()
  let first,shifted=false,burst=false
  for(let frame=0;frame<60*260 && !game.st.over && !chests.length;frame++){
    const t=game.st.time
    game.tick(1/60,[Math.cos(t*1.7),Math.sin(t*1.7)])
    if(p.gold>=75 && !p.stacks('bastion-weave')) {
      p.gold-=75;G.RunItems.add(p,'bastion-weave')
    }
    const e=G.EnemyMgr.list.find(x=>x.boss)
    if(e && !first) {first=e;assert.equal(e.phase,1)}
    if(e?.phase===2 && !e.dead) shifted=true
    if(game.st.drops.some(d=>d.bonus)) burst=true
    finite(p,'x y hp maxHp level xp gold need dmgDealt')
  }
  assert(first && shifted && first.dead && chests.length===1,'first boss progression')
  assert.equal(chests[0],first.c.name)
  // The earlier boss now supplies the XP for the last form after the relic.
  for(let i=0;i<16 && p.level<8;i++) game.tick(1/60,[1,0])
  assert(offers>=7 && p.dex===p.chain.at(-1) && p.kills>50)
  assert(burst && !game.st.drops.some(d=>d.bonus),'bonus drops fly home before the chest')
  console.log('PASS progression | '+p.kills+' kills, level '+p.level+', '+first.c.name+' in '+first.age.toFixed(2)+' s, chest awarded')
}
for(const [i,slot] of slots.entries()){
  const p=start(),st=game.st
  st.time=slot.at
  st.boss=i
  st.spawn=10
  st.nextFormation=Infinity // Isolate the reward and lethal projectile from marching enemies.
  p.moves=[]
  game.tick(1/60,[0,0])
  frames(180,(_,dt)=>game.tick(dt,[1,0]))
  const e=G.EnemyMgr.list.find(x=>x.boss)
  assert.equal(e.slot,i)
  const reward=G.Spawner.scale(0,{...st,time:st.time-e.age},p,i+1).reward
  // Deal the finishing tick inside the game loop.
  e.hp=1;e.burn=1;e.scorch=2;e.dot=0
  game.tick(1/60,[0,0])
  e.hurt(100)
  assert.equal(p.gold,Math.floor((50+20*i)*reward/1.5))
  close(p.gold+p.earned,(50+20*i)*reward/1.5)
  assert.equal(st.drops.filter(d=>d.bonus).length,11)
  close(st.drops.reduce((a,d)=>a+d.value,0),slot.xp*1.25*reward)
  assert.equal(st.falls.length,1)
  assert.equal(chests.length,0)
  for(let frame=0;frame<155 && !chests.length;frame++) game.tick(1/60,[0,0])
  assert.deepEqual(chests,[e.c.name]);assert.equal(won,undefined)
  for(const r of [0,.3,.7,.99]){
    const ids=G.RunItems.roll(p,3,{boost:2,minTier:2,rng:()=>r})
    assert.equal(new Set(ids).size,3)
    assert(ids.every(id=>G.Items.RARITIES.indexOf(G.Items.BY[id].rarity)>=2))
  }
  if(i===4){
    assert(st.firstClear && !st.over)
    // The banked level cards rebuild p.S before impact. Keep the projectile
    // outside the dodge roll even after ascension restores its passive.
    fixed=.99
    p.S.dodge=p.invuln=0
    G.Projectiles.spawn({x:p.x,y:p.y,friendly:false,dmg:10000})
    frames(90,(_,dt)=>game.tick(dt,[0,0]))
    assert.equal(won,false)
    assert(p.dead && st.over)
    assert(!st.drops.some(d=>d.bonus))
  }
}
console.log('PASS rewards | 5 slots, gold & crystal bursts, rare-or-better chests and death after clear')

// The opening bonus is fixed at spawn. Keep the first upgrade accessible,
// including on a slow run where the clock outruns player levels.
{
  fixed=.99
  const p=start(3),st=game.st,d=4*G.Chests.levelSize
  const z=G.Chests.scaleForDistance(d)
  close(G.Spawner.spawn(d,0,0,true).hp,31.2*z.hpMult*.7)
  st.time=66
  for(let i=1;i<4;i++) p.levelUp()
  const wave=G.Spawner.wave(1,st.time)
  close(G.Spawner.spawn(d,0,1,true).hp,wave.hp*z.hpMult*.7)
  for(let i=4;i<7;i++) p.levelUp()
  const normal=G.Spawner.spawn(d,0,1,true)
  const boost=1-66/300
  close(normal.hp,wave.hp*z.hpMult*.7*(1+2.1*boost))
  close(normal.xp,wave.xp*.25*z.xpMult*(1+.65*boost))
  close(normal.goldDrop,2*z.goldMult*(1+.33*boost))
  close(normal.damage,wave.dmg*z.dmgMult*1.15)
  const home=G.Spawner.spawn(0,0,1,true)
  close(home.goldDrop,2*.65)
  // Sunlit tanks now enter at Outer. Compare against a role-neutral
  // spawn at the same position and clock, including its depth multiplier.
  const outer=6*G.Chests.levelSize,pool=G.Enemies.enemies.plains.rings[2]
  fixed=(pool.indexOf(14)+.5)/pool.length
  const plain=G.Spawner.spawn(outer,0,1,true)
  const tank=G.Spawner.spawn(outer,0,1)
  assert.equal(tank.dex,14)
  assert.equal(tank.role,'tank')
  close(tank.hp,plain.hp*1.4)
  fixed=0
  const elite=G.Spawner.spawn(d,0,1,true)
  close(elite.hp,normal.hp*1.35)
  close(elite.xp,normal.xp*2)
  const boss=G.Spawner.boss(G.getCreature(226),d,0,0)
  close(boss.hp,slots[0].hp*z.bossHpMult)
  fixed=.99
  const original=normal.hp
  st.time=300
  const late=G.Spawner.spawn(d,0,3,true)
  close(late.hp,G.Spawner.wave(3,300).hp*z.hpMult*.7)
  close(late.goldDrop,2*z.goldMult)
  close(normal.hp,original)
  const deep=G.Spawner.spawn(d*10,0,3,true)
  assert(deep.hp>late.hp)

  // Only new elites change payout after the first free boss chest.
  st.slain=boss.c.name
  close(G.Spawner.spawn(d,0,3,true).goldDrop,late.goldDrop)
  fixed=0
  const rewarded=G.Spawner.spawn(d,0,3,true)
  assert(rewarded.elite)
  close(rewarded.goldDrop,late.goldDrop*1.45)
  close(rewarded.xp,late.xp*2)
  close(elite.goldDrop,normal.goldDrop*2)
  fixed=.99

  // Execute a shielded target through the real spell path, then land on
  // another at full health. Only the spell should award XP, Orbs and a kill.
  G.EnemyMgr.list=[normal]
  normal.x=75
  normal.shield=2
  p.S.execute=1
  G.Combat.tick(1/60,p,st.time)
  assert(normal.dead && normal.hp===0 && p.kills===1)
  close(st.drops[0].value,normal.xp)
  close(p.gold+p.earned,normal.goldDrop*p.S.gold/1.5)
  G.EnemyMgr.list.push(elite)
  elite.shield=2
  G.BossCombat.land({x:d,y:0,r:150},boss,p)
  assert(!elite.dead && elite.hp===elite.maxHp && p.kills===1 && st.drops.length===1)
  close(p.gold+p.earned,normal.goldDrop*p.S.gold/1.5)
}
{
  const p=start(),e=unit(12,150,0,100)
  const rects=[]
  const ctx={fillRect(x,y,w,h){rects.push([this.fillStyle,w,h])}}
  e.hurt(20)
  e.hurt(30)
  assert(e.flash>0 && e.hp===50 && e.trailHp===100)
  e.drawHealth(ctx,0)
  assert(rects.some(([color,w])=>color==='#fff3ce' && w===46))
  assert(rects.some(([color,w,h])=>color==='#f34c65' && w===23 && h===8))
  G.DB.save.settings.reduceMotion=true
  rects.length=0
  e.drawHealth(ctx,0)
  assert(!rects.some(([color])=>color==='#fff3ce'||color==='#fff9df'))
  G.DB.save.settings.reduceMotion=false
  frames(4,(_,dt)=>e.update(dt,p))
  close(e.trailHp,100)
  frames(6,(_,dt)=>e.update(dt,p))
  assert(e.trailHp>e.hp && e.trailHp<100)
  frames(20,(_,dt)=>e.update(dt,p))
  close(e.trailHp,e.hp)
}
console.log('PASS enemy HP | opening curve, payouts, endless growth, execute, landing, trail and reduced motion')
