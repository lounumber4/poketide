import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'

// The normal scheduler chooses from the first Elderwood pool. Fix only the
// draw and RNG, and advance production ticks rather than waiting on wall time.
function run() {
  const {Game:g,Encounters:E,EnemyMgr:M,Spawner:S,Projectiles:P,BossItems:B}=G
  const dt=1/60,plane=G.Regions.BY.wilds
  g.frameStep=()=>{}
  let seed=177
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.start(1001,plane)
  const {st,player:p}=g
  st.time=G.BossEncounter.dueAt(st,0)-dt
  st.nextFormation=st.time+8
  p.signature.t=p.invuln=99
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const step=(axis=[0,0])=>g.tick(dt,axis)
  function until(test,axis) {
    for(let i=0;i<240&&!test();i++) step(axis)
    check(test(),'timeout '+test)
  }
  const field=document.querySelector('#field')
  let view
  function draw() {
    const {w,h}=g.viewport(),paint=G.World.draw
    let transform
    G.World.draw=function(c,...args) {
      transform=c.getTransform()
      return paint.call(this,c,...args)
    }
    try {g.draw()} finally {G.World.draw=paint}
    const dims=[w,h,field.width,field.height,field.clientWidth,field.clientHeight].join('/')
    view??=dims
    check(!st.arena&&view===dims&&transform.a===1&&transform.d===1&&!st.panX&&!st.panY,'camera')
    check(st.spawnPace===1&&!st.spawnLocks?.size,'spawn lock')
    if(!st.encounter?.owner) return
    const boss=st.encounter.owner,bar=document.querySelectorAll('.boss-hud')
    check(bar.length===1&&Math.abs(parseFloat(bar[0].style.getPropertyValue('--life'))-
      100*boss.hp/boss.maxHp)<.001,'alpha HP bar')
    check(M.list.some(e=>E.ordinary(e)&&Math.abs(e.x-p.x)<w/2-e.r&&Math.abs(e.y-p.y)<h/2-e.r),'empty plane')
  }
  const crowd=[S.spawn(-404,168,0,true),S.spawn(410,222,0,true)]
  draw()
  const drawBoss=S.drawBoss
  S.drawBoss=pool=>{check(pool.includes(69),'wrong pool');return 69}
  try {step()} finally {S.drawBoss=drawBoss}
  const d=st.encounter
  draw()
  until(()=>d.remaining<=dt+.00001)
  const before=M.list.slice()
  step()
  const o=d.owner
  check(o.dex===69&&d.bodies.length===1&&d.bodies[0]===o&&!o.targets&&!o.bodies,'single alpha')
  check(M.list.filter(e=>e.boss).length===1&&d.wolves.length===3,'pack size')
  for(const w of d.wolves) check(w.anim.dex===67&&w.anim.scale<o.scale*.6&&!M.list.includes(w)&&
    !('hp' in w)&&!w.hurt&&!w.owner,'noncombat spirit')
  check([...crowd,...before].every(e=>M.list.includes(e)&&!e.dead&&!e.yielding),'entry wipe')
  draw()
  function immune() {
    // Put all three in the aura and on an otherwise clear firing line.
    const saved=d.wolves.map(E.pos),hp=M.list.map(e=>e.hp),life=p.hp
    d.wolves.forEach((w,i)=>Object.assign(w,E.at(p,Math.PI/2,18+i*21)))
    const aura=G.Moves.instance('mire-choir')
    const radius=G.Stats.moveFor(p,aura).radius
    p.moves.push(aura)
    G.Combat.tick(0,p)
    check(aura.t>0&&radius>60&&!M.queryCircle(p.x,p.y,radius).length,'aura collision')
    p.moves.pop()
    p.heldBossItem=B.items[226]
    check(B.activate(),'Whitecap Keel')
    B.tick(p,dt)
    check(p.burst.art.length===1&&d.wolves.every(w=>!w.vx&&!w.vy),'boss item acquired a wolf')
    B.clear(p)
    const nearest=P.nearest(M.list,p.x,p.y,420)
    check(nearest===o&&P.nearest(M.list,p.x,p.y,77)===null,'nearest enemy')
    p.signature.t=0
    G.Combat.tick(0,p)
    check(p.cast?.target===o,'champion lock')
    p.cast=null
    p.signature.t=99
    const m={kind:'projectile',type:'w',dmg:12,burn:1}
    const shot=P.spawn({...E.pos(p),hits:new Set(),m,vy:210})
    for(let i=0;i<21;i++) G.Combat.tick(dt,p)
    check(P.all().includes(shot)&&!shot.hits.size&&!shot.pierce&&shot.y>p.y+70,'intercepted projectile')
    check(p.hp===life&&M.list.every((e,i)=>e.hp===hp[i])&&d.wolves.every(w=>!w.burn&&!('hp' in w)),'spirit damage')
    Object.assign(shot,E.pos(p),{homing:80,vx:100,vy:0})
    G.Combat.tick(dt,p)
    check(shot.vy<0,'wrong homing direction')
    Object.assign(shot,E.pos(o))
    const full=o.hp
    G.Combat.tick(0,p)
    check(o.hp<full&&shot.hits.has(o)&&!P.all().includes(shot)&&o.scorch===1,'alpha hit')
    check(d.health().hp===o.hp,'single HP owner')
    d.wolves.forEach((w,i)=>Object.assign(w,saved[i]))
    draw()
  }
  function scene(phase) {
    const old=new Set(M.list)
    if(phase===2) {
      o.hp=o.maxHp*.5
      o.hurt(1)
      check(d.second&&d.stage.name==='phase2_burst','half health')
    }
    // Force the legacy cast clock ready. Neither pack nor howl may enqueue a mark.
    o.cool=0
    o.index=0
    G.BossCombat.cast(o,p)
    check(!o.marks.length&&!o.attacking,'legacy cast')
    until(()=>d.wolves.some(w=>w.dart?.age<0))
    const w=d.wolves.find(w=>w.dart)
    const wind=w.dart.wind
    check(wind>=.3&&d.wolves.filter(w=>w.dart).length===1,'no readable coil')
    const start=E.pos(w)
    until(()=>w.dart?.age>=.07)
    check(E.dist(start,w)>30&&d.wolves.every(v=>!M.list.includes(v)),'no visible dash')
    check(M.list.some(e=>!old.has(e)&&E.ordinary(e))&&!M.list.some(e=>e.leader===o),'ordinary spawns or legacy summons')
    draw()
    return {phase,view,wind,speed:w.dart.speed,ordinary:M.list.filter(E.ordinary).length}
  }
  function shove() {
    const at=E.pos(p),hp=p.hp
    until(()=>d.shove)
    const alpha=E.pos(o)
    until(()=>!d.shove)
    const travel=E.dist(at,p),closer=E.dist(at,alpha)-E.dist(p,alpha)
    check(closer>travel*.93&&travel>20&&travel<=44.01&&hp===p.hp,'shove '+travel+' toward '+closer)
    return Math.round(travel)
  }
  function finish() {
    until(()=>d.wolves.some(w=>w.dart))
    o.hp=1;o.pressure=0;o.hurt(100)
    check(o.dead&&d.ended&&!st.encounter&&!d.wolves.length&&!d.shove,'pack not released')
    check(st.bossesSlain===1&&st.falls.length===1&&p.heldBossItem===B.items[69],'single reward')
    g.draw()
  }
  return {immune,scene,shove,finish}
}

const capture=process.argv.includes('--capture')
const dir=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts','screens')
if(capture) mkdirSync(dir,{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('G.Sprites.preload([1001,67,G.Sprites.bossKey(69),...G.Enemies.enemies.wilds.rings[0]])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    await ev('window.pack=('+run.toString()+')();true')
    await ev('pack.immune()')
    const test=async phase=>{
      const data=await ev('pack.scene('+phase+')')
      if(capture&&(phase===1||width===1280)) {
        const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        writeFileSync(resolve(dir,'packleader-'+width+'-phase'+phase+'.png'),png)
      }
      return {...data,shove:await ev('pack.shove()')}
    }
    const a=await test(1),b=await test(2)
    assert(b.speed>a.speed&&b.wind<a.wind&&b.shove>a.shove)
    await ev('pack.finish()')
    console.log('PASS packleader',width+'x'+height,'| single HP, immunity, targeting, camera, spawns, cleanup',a,b)
  }
})
