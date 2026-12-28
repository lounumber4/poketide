import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
import {watchBossArt} from './boss-attack-check.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'
const {G,start}=harness()
G.Input={reset(){}}
const test=trials(G)
for(const mode of [false,true]) {
  const rates=test.exercise(mode)
  console.log('PASS seeded',mode?'practice':'run','| rebirth, storms, gap, Sunburst, cauldron, cleave and inhale | Titan counts',rates)
}

// A line of travel is never a hit. The projectile must get there first,
// a swinging blade can miss most of its arc, and drops hit on impact.
{
  const A=G.EncounterActions,o={x:0,y:0},p={x:100,y:0,r:6}
  let hits=0
  const d={p,plan:{},clock:0,go(name,t,pose,call,end,tick){this.stage={name,end,tick}},
    pose(){},gap(){},sound(){},hit(){hits++}}
  A.attack(d,'bolt',1,[A.line(o,{x:200,y:0},18)])
  d.stage.tick(.45)
  assert.equal(hits,0)
  d.stage.tick(.78)
  assert.equal(hits,1,'swept contact between frames')
  d.stage.tick(1)
  assert.equal(hits,1)
  A.attack(d,'rake',1,[A.arc(o,0,1.2,160)])
  d.stage.tick(.6)
  assert.equal(hits,1,'blade has not reached the player')
  d.stage.tick(.91)
  assert.equal(hits,2)
  A.attack(d,'hammer',1,[A.blast(p,42)])
  d.stage.tick(1)
  assert.equal(hits,2)
  d.stage.end()
  assert.equal(hits,3)
  assert.equal(d.debris[0].r,42,'shatter matches contact radius')
}

// Run the same seeded combat checks in the VM and in the actual page.
function trials(G,render=false) {
  const {Game:g,EnemyMgr:m,Encounters:E,Spawner:S}=G
  let d,p,st
  const frame=1/60
  function check(v,reason) {
    if(!v) throw Error(d?.dex+' '+d?.stage?.name+' '+reason)
  }
  const step=(n,axis=[0,0])=>{for(let i=0;i<n;i++) g.tick(frame,axis)}
  function until(test,n=240) {
    while(!test()&&n-->0) step(1)
    check(test(),'timeout '+test)
  }
  function open(id,practice=false,preview=false) {
    const planes=G.Regions.ALL
    const index=({56:3,224:2,225:2,114:4,30:1,17:0,69:4,43:2,231:4})[id]
    const plane=planes[index]??planes.find(o=>G.Enemies.enemies[o.id].bosses.flat().includes(id))
    const c=G.getCreature(id)
    const slot=G.Enemies.enemies[plane.id].bosses.findIndex(a=>a.includes(id))
    if(practice) g.practice(plane,G.STARTERS[0],c)
    else {
      g.start(1001,plane)
      G.World.reset(plane,177)
      G.Chests.reset(plane)
      Object.assign(g.st,{time:42,tipsUntil:0,spawn:999,nextFormation:999})
      g.st.landing=G.BossCombat.warn(c,slot,g.player,g.st.time)
    }
    p=g.player;st=g.st;d=st.encounter
    p.invuln=p.signature.t=999
    p.S.regen=p.S.dodge=0
    if(!preview) until(()=>d.owner)
    return d
  }
  function draw() {
    if(!render) return
    g.draw()
    const info=G.Audio.inspect(),deck=info.decks.at(-1),music=d.profile.musicProfile
    check(deck?.bpm===music.bpm+(d.phase>1?music.phase2.bpmDelta:0),'tempo')
    check(deck.root===music.rootMidi+(d.phase>1?music.phase2.transpose:0),'root')
    check(info.voices<=48 && info.musicVoices<=24,'mix budget')
    const bar=document.querySelector('.boss-hud,.arena-foe .arena-bar')
    const e=d.owner.bodies?d.health():d.owner
    check(Math.abs(parseFloat(bar.style.getPropertyValue('--life'))-100*e.hp/e.maxHp)<.01,'health meter')
  }
  function foe(q) {
    const e=new G.Enemy(G.getCreature(1),q.x,q.y,{hp:900,dmg:1,spd:1,xp:0})
    e.cool=999
    e.stun=999
    m.list.push(e)
    return e
  }
  function kill(b) {
    b.hp=1;b.pressure=0
    b.hurt(120)
    b.die(null,true)
  }
  function finish() {
    const {owner:e}=d
    kill(e)
    check(e.dead && !st.encounter && !st.spawnLocks?.size,'release')
    if(st.arena) {
      check(st.arena.result==='win' && st.arena.streak===1 && !p.kills,'single win')
      step(73)
      check(g.st.landing?.dex===e.dex,'rematch')
      g.leavePractice()
    } else {
      check(st.bossesSlain===1 && st.falls.length===1 && p.heldBossItem===G.BossItems.items[e.dex],'reward')
    }
  }
  function phoenix(practice) {
    open(56,practice)
    const e=d.owner,scale=e.scale,hp=d.baseHp
    check(e.maxHp===hp*.2 && d.bodies.length===1 && d.lock,'first bird')
    step(42)
    check(!d.lunge && !d.stage.zones && !d.stage.marks,'no windup')
    draw()
    let old
    until(()=>{if(d.lunge) return true;old=E.pos(e)})
    check(E.dist(e,old)>0 && E.dist(e,p)<E.dist(old,p),'active lunge')
    draw()
    p.invuln=0
    until(()=>!d.lunge)
    check(p.hp<p.maxHp,'scratch')
    p.invuln=999
    kill(e)
    check(d.stage.name==='ashes' && !e.dead && !m.queryCircle(p.x,p.y,500).length,'ash guard')
    step(31);draw()
    check(d.cinders.length && !G.BossItems.activate() && !e.hurt(99999),'ash input')
    until(()=>d.phase===2)
    const b=d.bodies[1]
    check(d.bodies.length===2 && d.bodies.every(o=>o.maxHp===hp*.2),'split HP')
    check(d.health().hp===hp*.4,'combined health')
    b.hurt(20)
    check(e.hp===e.maxHp && b.hp<b.maxHp,'independent HP')
    step(23)
    const first=d.storms[0]
    check(E.dist(first,p)===0 && !d.stage.zones,'storm origin')
    step(19,[1,0])
    check(d.storms.length===2 && E.dist(d.storms[1],p)<12 && E.dist(first,p)>36,'following storm')
    draw()
    const near=foe(E.at(p,0,81)),far=foe(E.at(p,0,410))
    const before=d.health().hp
    check(G.BossItems.activate() && !G.BossItems.activate(),'one charge')
    check(before-d.health().hp>hp*.24 && near.hp<near.maxHp && far.hp===far.maxHp,'blast coverage')
    const one=practice?b:e,two=practice?e:b
    kill(one)
    check(!two.ash && d.stage.name==='twins' && !st.bossesSlain,'premature defeat')
    check(G.Projectiles.nearest([e],p.x,p.y,600)===two,'survivor targeting')
    kill(two)
    check(d.stage.name==='ashes' && d.cinders.length===2 && !e.hurt(99999),'twin ashes')
    until(()=>d.phase===3)
    check(e.maxHp===hp*.5 && e.scale>scale && d.bodies.length===1,'final bird')
    step(26)
    const f=d.storms[0]
    check(f && E.dist(f,p)===0 && f.half>0 && !d.stage.zones && !d.lunge,'gap')
    check(f.flames.length>30&&f.flames.every(q=>Math.abs(E.dist(q,f)-f.r)<.01&&
      E.dist(q,E.at(f,f.gap,f.r))>48),'live flames leave the escape route open')
    draw()
    const health=p.hp
    p.invuln=0
    Object.assign(p,E.at(f,f.gap,f.r))
    step(1)
    check(p.hp===health,'escape gap')
    Object.assign(p,E.at(f,f.gap+Math.PI,f.r))
    step(1)
    check(p.hp<health && !G.BossItems.special(),'live ring')
    finish()
  }
  function mire(practice) {
    open(224,practice)
    const e=d.owner,weak=d.wall.find(o=>o.weak),normal=d.wall.find(o=>!o.weak)
    check(d.lock && d.cage && !e.hurt(9999),'sealed')
    step(54);const low=d.fill
    p.invuln=0
    const losses=[]
    for(let i=0;i<3;i++) {
      const hp=p.hp
      step(60)
      losses.push(hp-p.hp)
    }
    check(d.fill>low && losses[0]>0 && losses[0]<losses[1] && losses[1]<losses[2],'drowning '+losses)
    draw()
    G.World.move(p,360*Math.cos(weak.a),360*Math.sin(weak.a))
    check(E.dist(d.anchor,p)<=d.cage-p.r+.001,'containment')
    check(G.Projectiles.nearest(m.list,p.x,p.y,300)===weak,'aim at crack')
    check(weak.hurt(9)===normal.hurt(9)*3,'weak side')
    p.invuln=999
    p.signature.t=0
    until(()=>!d.cage)
    check(weak.hp===0 && normal.hp>0 && e.exposed && e.hurt(10)>0,'auto attack breakout')
    draw()
    p.signature.t=999
    step(355)
    check(!d.cage && e.exposed,'damage window')
    e.hp=e.maxHp*.49;e.hurt(1)
    step(7)
    check(d.cage && !e.exposed && !e.hurt(99) && d.second,'retrap')
    d.wall[0].hurt(10000)
    finish()
  }
  function reaper(practice) {
    open(225,practice)
    const e=d.owner
    check(!d.cage && !d.lock,'open pursuit')
    until(()=>d.stage.name==='sweep')
    for(const phase of [1,2]) {
      if(phase===2) {
        e.hp=e.maxHp*.48;e.hurt(1)
        check(d.stage.name==='whirl','phase change')
      }
      const start=E.pos(e),a=d.blade
      const victim=foe(E.at(e,a+.25,145))
      Object.assign(p,E.at(e,a+.25,167))
      p.invuln=0
      const hp=p.hp
      step(4)
      check(p.hp<hp && victim.hp<victim.maxHp && !p.kills,'cleave '+phase)
      check(!d.stage.marks && !d.stage.zones,'no warning')
      if(phase===2) {
        p.invuln=999
        step(45)
        check(d.blade-a>Math.PI*2 && E.dist(start,e)>30,'moving spin')
      }
      draw()
    }
    finish()
  }
  function titan(practice) {
    open(114,practice)
    const e=d.owner
    check(!d.cage && !d.lock,'open sky')
    const target=foe(E.at(e,0,95)),old=E.pos(target)
    e.hp*=.72
    const hp=e.hp
    until(()=>d.pulls.length)
    step(23)
    check(E.dist(target,old)>8 && !target.dead,'inhale')
    draw()
    until(()=>target.dead)
    const f=d.meteors.find(q=>q.foe===target)
    check(f && e.hp>hp && !p.kills,'consumed hail')
    draw()
    until(()=>f.age+frame>=f.fall)
    Object.assign(p,E.pos(f))
    p.invuln=0
    until(()=>!d.meteors.includes(f))
    check(p.hp<p.maxHp,'meteor hit')
    p.invuln=999
    until(()=>d.pass?.age>=0)
    draw()
    const before=p.hp=p.maxHp
    Object.assign(p,E.at(e,E.angle(e,d.pass.to),37))
    p.invuln=0
    step(1)
    check(d.pass.hit && p.hp<before,'physical sweep')
    p.invuln=999
    const count=()=>{
      const drops=new Set(),passes=new Set()
      let last=d.breath,breaths=0
      for(let i=0;i<600;i++) {
        step(1)
        if(d.breath>last) breaths++
        last=d.breath
        if(d.pass) passes.add(d.pass)
        for(const q of d.meteors) drops.add(q)
      }
      return [drops.size,passes.size,breaths]
    }
    const slow=count()
    e.hp=e.maxHp*.49;e.hurt(1)
    const fast=count()
    check(fast.every((n,i)=>n>slow[i]),'cadence '+slow+' / '+fast)
    draw()
    finish()
    return [slow,fast]
  }
  function exercise(practice) {
    phoenix(practice);mire(practice);reaper(practice)
    return titan(practice)
  }
  return {open,step,until,exercise,get d(){return d}}
}

// Preserve scheduled arrivals, reward isolation, and the five unmodified
// starter matchups for every plan moved out of the fixed-sequence suites.
const cases=[[56,3],[224,2],[225,2],[114,4]]
for(const [id,index] of cases) {
  const {p,st}=start(index,5,0,0)
  const slot=G.Enemies.enemies[st.plane.id].bosses.findIndex(pool=>pool.includes(id))
  st.boss=slot
  st.time=G.BossEncounter.dueAt(st,slot)-1/60
  st.nextFormation=st.spawn=999
  p.invuln=p.signature.t=999
  const mob=G.Spawner.spawn(p.x+95,p.y,0,true)
  const draw=G.Spawner.drawBoss
  G.Spawner.drawBoss=pool=>{assert(pool.includes(id));return id}
  try {G.Game.tick(1/60,[0,0])} finally {G.Spawner.drawBoss=draw}
  const d=st.encounter
  assert.equal(d.dex,id)
  const paused=d.remaining
  G.Game.active=false
  G.Game.tick(.3,[1,0])
  assert.equal(paused,d.remaining)
  G.Game.active=true
  const open=id===225 || id===114
  assert.equal(!!mob.yielding,!open)
  const full=G.Spawner.boss(d.site.c,d.site.x,d.site.y,slot).maxHp
  while(st.landing) G.Game.tick(1/60,[0,0])
  assert.equal(d.owner.maxHp,id===56?full*.2:full)
  assert.equal(d.lock,!open)
  const n=G.EnemyMgr.list.length
  st.spawn=0
  G.Game.tick(1/60,[0,0])
  assert.equal(st.spawnPace,open?1:0)
  assert.equal(G.EnemyMgr.list.length,n+Number(open))
  assert(!mob.dead)
  G.Game.surrender()
  assert(!st.encounter && !st.spawnLocks?.size && !mob.yielding)
}
console.log('PASS all four scheduled landings, scaling, pause, crowd policy and cleanup')

{
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  for(const [id,index] of cases) for(const hero of G.STARTERS) {
    g.practice(G.Regions.ALL[index],hero,G.getCreature(id))
    const {st,player:p}=g
    for(let i=0;!st.arena.result && i<960*60;i++) g.tick(1/60,evade(G,p,st,[0,0]))
    assert.equal(st.arena.result,'win',id+' vs '+hero.name+' after '+st.time)
    assert.equal(st.arena.streak,1)
    g.leavePractice()
  }
}
console.log('PASS 20/20 movement-only practice wins')

// Compare the same lit terrain, camera and instant before and after the
// complete combat pass. Sampling the outer band separately catches fades
// that leave the center clear. Copy to a readback surface to avoid forcing
// the game's canvas into software rendering.
function terrain() {
  const field=document.querySelector('#field'),copy=document.createElement('canvas')
  const ctx=copy.getContext('2d',{willReadFrequently:true})
  function pixels() {
    copy.width=field.width;copy.height=field.height
    ctx.drawImage(field,0,0)
    return ctx.getImageData(0,0,copy.width,copy.height).data
  }
  const ground=G.BossEffects.ground
  let before
  function sample() {
    G.BossEffects.ground=(...a)=>{before=pixels();ground(...a)}
    try {G.Game.draw()} finally {G.BossEffects.ground=ground}
    const after=pixels(),w=field.width,h=field.height
    const match=[0,0],total=[0,0]
    for(let y=4;y<h;y+=9) for(let x=4;x<w;x+=9) {
      const i=4*(y*w+x)
      const band=+(x<w*.15 || x>w*.85 || y<h*.15 || y>h*.85)
      if(before[i]+before[i+1]+before[i+2]<55) continue
      total[band]++
      if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])<=6)
        match[band]++
    }
    return match.map((n,i)=>Math.round(n*100/total[i]))
  }
  const result=[]
  for(const c of G.DEX.filter(c=>c.boss)) {
    const d=qa.open(c.dex,false,true)
    qa.step(Math.floor(d.site.duration*42))
    const intro=sample()
    qa.until(()=>d.owner)
    qa.step(28)
    result.push([c.dex,d.st.plane.id,...intro,...sample()])
  }
  return result
}

await browser(async({evaluate:ev,send})=>{
  await ev('window.attacks=('+watchBossArt.toString()+')();true')
  await ev('window.qa=('+trials.toString()+')(G,true); true')
  await ev(`(async()=>{
    G.Game.frameStep=()=>{}
    G.DB.save.onboardingSeen=true
    let seed=279
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    G.Settings.set('sound',true)
    G.Settings.set('musicVolume',.4)
    G.Audio.unlock()
    await G.Sprites.preload([1,1001,...G.DEX.filter(c=>c.boss).map(c=>G.Sprites.bossKey(c.dex))])
  })()`)
  for(const [width,height] of [[1280,800],[390,844]]) {
    const mobile=width===390
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    if(mobile) await send('Emulation.setTouchEmulationEnabled',{enabled:true})
    const rows=await ev('('+terrain.toString()+')()')
    const minima=[2,3,4,5].map(i=>Math.min(...rows.map(r=>r[i])))
    console.log('Terrain % |',width,'| intro center/edge, combat center/edge',minima)
    assert.equal(rows.length,30)
    assert.equal(new Set(rows.map(r=>r[1])).size,5)
    for(const row of rows) {
      assert(row[2]>50 && row[3]>80 && row[4]>50 && row[5]>80,'obscured terrain '+row)
    }
    const carried=await ev(`(()=>{
      const {p}=qa.open(17)
      const items=Object.values(G.BossItems.items)
      for(const item of items) {
        p.heldBossItem=item
        if(!G.BossItems.activate()) throw Error('activation '+item.key)
        if(p.burst.prints) p.burst.prints.push({...G.Encounters.pos(p),a:0,left:1})
        G.Game.draw()
        G.BossItems.clear(p)
      }
      return items.length
    })()`)
    assert.equal(carried,30)
    console.log('PASS',width,'| all 30 carried boss items render during combat without floor zones')
    for(const practice of [false,true]) {
      const rates=await ev('qa.exercise('+practice+')')
      console.log('PASS',width+'x'+height,practice?'practice':'run','| four combat plans, HP, music, Titan counts',rates)
      const item=await ev(`(()=>{
        const d=qa.open(56,${practice})
        qa.step(10)
        G.Game.draw()
        const b=document.querySelector('#boss-item')
        const r=b.getBoundingClientRect()
        return {x:r.x+r.width/2,y:r.y+r.height/2,hp:d.owner.hp,label:b.textContent}
      })()`)
      assert.match(item.label,/Sunburst/)
      const {x,y}=item
      if(mobile) {
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
        await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      } else {
        for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'e',code:'KeyE'})
      }
      assert(await ev('qa.d.owner.hp<'+item.hp+' && !G.BossItems.special() && !G.BossItems.activate()'),'Sunburst input')
    }
  }
})
