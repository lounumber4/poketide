import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Exercise the scheduler and renderer together. Sample the world transform
// before the HUD resets it, including the ordinary combat shake offset.
function run(id) {
  const {Game:g,Spawner:S,EnemyMgr:m,Encounters:E}=G
  const plane=G.Regions.BY[G.getCreature(id).planes[0]]
  const slot=G.Enemies.enemies[plane.id].bosses.findIndex(pool=>pool.includes(id))
  const check=(ok,why)=>{if(!ok) throw Error(id+' '+why)}
  const dt=1/60,frames=(n,axis=[0,0])=>{for(let i=0;i<n;i++) g.tick(dt,axis)}
  g.start(G.STARTERS[0].dex,plane)
  const {st,player:p}=g
  st.boss=slot
  st.time=G.BossEncounter.dueAt(st,slot)-dt
  const formation=st.formation=G.Formations.plan(plane.id,p,0)
  formation.left=4
  p.invuln=p.signature.t=100
  const field=document.querySelector('#field')
  const samples=[]
  function sample(stage) {
    const {w,h}=g.viewport(),[dx,dy]=G.FX.offset()
    const draw=G.World.draw
    let camera
    G.World.draw=function(c,...args) {
      camera=c.getTransform()
      return draw.call(this,c,...args)
    }
    try {g.draw()} finally {G.World.draw=draw}
    const scale=field.clientWidth/field.width,scaleY=field.clientHeight/field.height
    const first=samples[0]
    check(!st.arena && field.width===w && field.height===h && scale>0,stage+' canvas')
    check(!first || (first.w===w && first.h===h && first.scale===scale && first.scaleY===scaleY),stage+' zoom')
    check(camera.a===1 && camera.d===1 && !st.panX && !st.panY &&
      camera.e===-Math.round(p.x-w/2+dx) && camera.f===-Math.round(p.y-h/2+dy),stage+' follow')
    check(st.spawnPace===1 && !st.spawnLocks?.size,stage+' pace')
    const visible=m.list.filter(e=>E.ordinary(e) && !e.yielding &&
      Math.abs(e.x-p.x)<w/2-e.r && Math.abs(e.y-p.y)<h/2-e.r).length
    check(visible>0,stage+' empty screen')
    samples.push({stage,w,h,scale,scaleY,visible})
  }
  function foe(x,y) {
    const e=new G.Enemy(G.getCreature(G.Enemies.enemies[plane.id].rings[0][0]),x,y,{hp:500,spd:18,dmg:1,xp:8})
    e.role='chase'
    e.cool=30
    m.list.push(e)
    return e
  }
  const crowd=[foe(-180,104),foe(175,120),foe(85,-120),foe(-110,-60)]
  const shot=G.Projectiles.spawn({x:214,y:80,life:20,friendly:false,source:crowd[0]})
  const trap={x:180,y:140,r:10,wind:12,life:15,age:0,dmg:1}
  st.enemyFields.push(trap)
  G.Hazards.zone(p,140,90,32,1,'w',15)
  const zone=G.Hazards.zones[0]
  sample('before')
  const draw=S.drawBoss
  S.drawBoss=pool=>{check(pool.includes(id),'pool');return id}
  try {frames(1)} finally {S.drawBoss=draw}
  const d=st.encounter
  check(d.dex===id && !d.profile.tags.includes('spawn-lock'),'wrong preview')
  const clear=d.plan.clearNearby
  check(!!clear===[37,50,63].includes(id),'entrance policy')
  frames(16,[1,0])
  sample('warning')
  check(p.x>0 && crowd[0].x>-180,'movement frozen or reversed')
  check(crowd.every(e=>!e.dead && !e.yielding),'preview held crowd')
  frames(Math.round(d.remaining/dt)-1)
  check(st.landing && !d.owner && st.formation===formation && formation.left<3,'formation interrupted')
  const before=m.list.filter(e=>!e.boss && !e.dead)
  const rings=[],ring=G.FX.impact.ring
  let edge,outside,elite,hunter
  if(clear) {
    const {x,y}=d.points[0],r=clear.radius
    check(r>0 && r<=150,'unbounded clear')
    edge=foe(x+r,y)
    outside=foe(x-r-1,y)
    elite=foe(x,y-40)
    elite.elite=true
    hunter=G.MiniBoss.spawn(G.getCreature(G.Enemies.enemies[plane.id].hunters[0]),x,y+46,0,3)
    // Keep the two boundary probes exactly one world unit apart in radius.
    for(const e of [edge,outside,elite,hunter]) e.freeze=1
    G.FX.impact.ring=(...args)=>{rings.push(args);ring(...args)}
  }
  try {frames(1)} finally {G.FX.impact.ring=ring}
  const boss=d.owner
  check(boss && !st.landing,'landing')
  check(st.enemyFields.includes(trap) && trap.age>1 && G.Hazards.zones.includes(zone) &&
    zone.age>1 && G.Projectiles.all().includes(shot) && shot.t>1 && shot.life===20,'frozen or cleared hazards')
  if(clear) {
    check(edge.dead && !outside.dead && !elite.dead && !hunter.dead,'radius or exemptions')
    check(rings.some(([x,y,,r,color])=>x===boss.x && y===boss.y &&
      r===clear.radius && color===clear.color),'missing impact')
    check(!p.kills && !st.drops.length,'entrance paid out')
  } else check(before.every(e=>m.list.includes(e) && !e.dead && !e.yielding),'lost enemies')
  sample('landed')
  function spawns(stage) {
    const old=new Set(m.list)
    st.spawn=.12
    frames(12,[0,1])
    check(m.list.some(e=>!old.has(e) && !e.boss && !e.dead && !e.yielding),stage+' spawn')
    check(crowd.every(e=>!e.yielding && (clear || (!e.dead && m.list.includes(e)))),stage+' held crowd')
    sample(stage)
  }
  spawns('fight')
  if(id===56) {
    for(const phase of [2,3]) {
      for(const b of d.bodies) b.die(null,true)
      check(d.stage.name==='ashes','missing ashes')
      spawns('ashes-'+phase)
      frames(Math.ceil(d.remaining/dt))
      check(d.phase===phase && d.bodies.length===(phase===2?2:1),'rebirth')
      spawns('rebirth-'+phase)
    }
  } else {
    if(boss.sealed) d.wall.find(q=>q.weak).hurt(Infinity)
    boss.hp=boss.maxHp*.49
    boss.hurt(1)
    check(d.phase===2,'phase change')
    spawns('phase-2')
  }
  const target=foe(p.x+60,p.y)
  target.die(null,true)
  check(st.drops.some(q=>q.x===target.x && q.y===target.y && q.value===target.xp),'missing pickup')
  boss.die(null,true)
  check(!st.encounter && boss.dead,'release')
  spawns('after')
  return {id,name:boss.c.name,plane:plane.id,radius:clear?.radius??0,samples}
}

await browser(async({evaluate,send})=>{
  await evaluate(`G.Game.frameStep=()=>{}
    G.DB.save.onboardingSeen=true
    let seed=56
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    G.Settings.set('reduceMotion',false)
    G.Sprites.preload([1,1001,...G.DEX.filter(c=>c.boss).map(c=>G.Sprites.bossKey(c.dex))])`)
  const ids=await evaluate('G.DEX.filter(c=>c.boss).map(c=>c.dex)')
  assert.equal(new Set(ids).size,30)
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const id of ids) {
      const row=await evaluate('('+run+')('+id+')')
      console.log('Camera',width,height,JSON.stringify(row))
    }
    console.log('PASS',width+'x'+height,'| 30 normal runs, follow, phases, rebirths, spawns, pickups, 3 local impacts')
  }
})
