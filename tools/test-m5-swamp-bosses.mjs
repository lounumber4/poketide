import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {watchBossArt} from './boss-attack-check.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

// Continuous encounters have their own combat and render suite in test-m5-boss-rewrites.
const specs=[
  [43,88,'F# Phrygian',9,-1,'siphon','wick','procession',1.55],
  [37,78,'D harmonic minor',15,1,'lances','raise','nova',2],
  [215,90,'Ab Aeolian',10,-2,'pall','toll','echo',1.85],
]
const {G,start}=harness()
const {Game:g,Encounters:E,Spawner:S,EnemyMgr:M,Projectiles:P}=G
const plane=G.Regions.BY.bog,dt=1/60,idle=[0,0],east=[1,0]
G.Input={reset(){}}
const poses=new Set()
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
const stage=d=>d.stage?.name
function step(axis=idle) {
  const d=g.st.encounter
  if(d) {
    assert(!d.stage.call && !d.stage.zones)
    for(const b of d.owner?d.bodies:d.site.preview) {
      const p=G.BossEffects.pose(d,b)
      assert(p.sx>0&&p.sy>0&&Number.isFinite(p.lean+p.recoil))
      poses.add(p.state)
    }
  }
  g.tick(dt,axis)
}
function frames(n,axis) {for(let j=0;j<n;j++) step(axis)}
function until(d,s,axis=idle) {
  for(let i=0;i<900&&stage(d)!==s;i++) step(axis)
  assert.equal(stage(d),s,d.dex+' expected '+s+', got '+stage(d))
}
function enter(id,practice=true,setup=()=>{}) {
  if(practice) g.practice(plane,G.STARTERS[0],G.getCreature(id))
  else {
    const {p,st}=start(2,5,0,0)
    const slot=G.Enemies.enemies.bog.bosses.findIndex(pool=>pool.includes(id))
    assert(slot>=0)
    Object.assign(st,{time:G.BossEncounter.dueAt(st,slot)-dt,boss:slot,spawn:999,nextFormation:999})
    p.signature.t=500
    setup(p,st)
    const draw=S.drawBoss
    S.drawBoss=pool=>{assert(pool.includes(id));return id}
    try {step()} finally {S.drawBoss=draw}
  }
  const {st,player:p}=g
  p.signature.t=p.invuln=500
  p.S.dodge=p.S.regen=0
  const d=st.encounter
  assert(d&&st.landing.encounterId===d.id&&d.dex===id)
  assert(st.spawnLocks.has(d.id)&&d.lock&&!!d.plan.wipe===(id===37))
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,d.dex===43?2:1)
}
function shift(d) {
  d.owner.hp=d.owner.maxHp*.5
  d.owner.hurt(1)
  assert.equal(stage(d),'phase2_burst')
  assert.equal(d.phase,2)
  frames(44)
  assert.equal(stage(d),'phase2_burst')
  step()
}
const put=(p,q)=>Object.assign(p,E.pos(q))

const profiles=JSON.parse(readFileSync('content/boss-encounters.json'))
const swamp=profiles.filter(p=>specs.some(([id])=>id===p.dex))
assert.equal(swamp.length,3)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,profiles.length)
assert.equal(new Set(swamp.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,12)
for(const [id,bpm,key,delta,transpose,a,b,next,exposed] of specs) {
  const profile=E.profile(id),m=profile.musicProfile
  assert.deepEqual(profile,swamp.find(p=>p.dex===id))
  assert.deepEqual([m.bpm,m.keyMode,m.phase2.bpmDelta,m.phase2.transpose],[bpm,key,delta,transpose])
  close(profile.exposed,exposed)
  assert.equal(profile.tags.includes('friendly-fire'),id===37)
  assert.equal(profile.tags.includes('arena-cage'),false)
  for(const practice of [false,true]) {
    let foe,wall,trap
    const d=enter(id,practice,(p,st)=>{
      wall=G.Routes.nearby(p.x,p.y,335)[0]
      assert(wall&&!G.World.floor(wall.x,wall.y))
      foe=S.spawn(p.x+110,p.y,0,true)
      foe.elite=true
      trap={...E.pos(p),type:'mud',slow:.5,armed:true,age:2,r:42,wind:1,life:3}
      G.Environment.traps.push(trap)
      G.Hazards.zone(p,p.x,p.y,72,22,'b')
      G.Fen.tick(st,p,dt)
      st.fen.next=0
      st.fen.fields.push({owner:foe,poison:true})
    })
    const {p,st}=d
    assert(!G.Hazards.zones.length&&!S.spawn(0,0,0))
    if(foe) {
      assert(foe.yielding&&E.dist(foe,p)>404&&G.World.floor(wall.x,wall.y))
      assert(!G.Environment.traps.includes(trap))
    }
    const left=d.remaining
    g.active=false;frames(10);close(d.remaining,left);g.active=true
    land(d)
    if(id===43||id===37) {
      const e=d.owner,slot=e.wave-1
      const scale=S.scale(Math.hypot(d.anchor.x,d.anchor.y),st,p,e.wave)
      const base=G.Enemies.BOSS_SLOTS[slot].hp*scale.bossHpMult
      close(e.maxHp,base*(id===43?3:1.8))
      close(e.hp,d.health().maxHp)
      close(e.hp,e.maxHp)
    }
    p.invuln=0
    until(d,a)
    if(id===43) until(d,b)
    for(let j=0;j<180&&p.hp===p.maxHp;j++) step()
    const loss=(p.maxHp-p.hp)/p.maxHp
    assert(loss>.1&&loss<=.32+1e-8,id+' idle damage '+loss)
    const hp=p.hp
    frames(35);close(p.hp,hp)
    p.invuln=500
    if(id!==43) until(d,b)
    shift(d)
    until(d,a)
    until(d,b)
    if(id===215) until(d,next)
    assert(!st.fen.vents.length&&!st.fen.fields.length&&!st.fen.returns.length)
    assert(!G.Hazards.zones.length&&!G.Hazards.campTime&&st.spawnLocks.size===1)
    const e=d.owner,f=d.bodies.at(-1)
    e.hp=1;e.pressure=0
    f.hurt(200);f.hurt(200)
    assert(d.ended&&!st.encounter&&!d.cage&&!st.spawnLocks.size&&!d.rushes?.length)
    if(practice) {
      assert.equal(st.arena.result,'win')
      assert.equal(st.arena.streak,1)
      assert.equal(st.falls.length+st.drops.length+p.kills,0)
      frames(73)
      assert.equal(g.st.landing.dex,id)
      g.leavePractice()
    } else {
      assert(!foe.dead&&!foe.yielding&&!G.World.floor(wall.x,wall.y))
      assert(G.Environment.traps.includes(trap)&&!trap.armed&&!trap.age)
      assert.equal(st.bossesSlain,1)
      assert.equal(st.falls.length,1)
      assert.equal(p.kills,1)
      assert.equal(p.heldBossItem,G.BossItems.items[id])
      assert(S.spawn(0,0,0))
      G.Hazards.zone(p,p.x,p.y,55,12,'b')
      assert.equal(G.Hazards.zones.length,1)
      st.fen.next=0
      step()
      assert(st.fen.vents.length)
      frames(164)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Swamp | 3 scheduled runs + 3 rematches, locked courts, hazards restored, bounded hits, single rewards')

// Pierce both cages with one projectile. One shield charge then blocks
// the siphon completely, with neither healing nor damage on either side.
{
  const d=enter(43),{p}=d
  frames(16,[0,-1]);until(d,'split')
  const [left,right]=d.bodies
  assert(d.lamp)
  const q=P.spawn({...E.pos(right),life:2,r:6,pierce:4,hits:new Set(),
    m:{dmg:10,kind:'projectile',type:'w',burn:1,knock:0}})
  G.Combat.tick(0,p)
  const hp=right.hp
  put(q,left);G.Combat.tick(0,p)
  assert(hp<left.maxHp&&hp===left.hp&&q.hits.size===1&&left.scorch===1)
  left.burn=0
  p.invuln=0
  until(d,'exposed')
  assert(!d.lamp&&left.exposed&&right.exposed)
  close(p.hp,p.maxHp);close(left.hp,hp);close(right.hp,hp);close(d.health().hp,hp)
  until(d,'siphon')
  const before=left.hp=left.maxHp*.8
  until(d,'gap');close(left.hp-before,left.maxHp*.01)
  until(d,'wick')
  put(p,d.knot);step(east)
  assert(d.lamp)
  shift(d)
  until(d,'siphon')
  put(p,d.knot);step()
  assert(d.lamp)
  until(d,'procession')
  until(d,'exposed')
  assert(!d.lamp&&stage(d)==='exposed')
}
{
  const d=enter(43)
  land(d);shift(d)
  until(d,'procession')
  const old=d.bead
  frames(10);close(E.dist(old,d.bead),20)
}
// A Cork still purges ordinary poison. The bowl no longer drags the player.
{
  const d=enter(224,false),{p}=d
  land(d)
  const start=E.pos(p)
  frames(60);close(E.dist(p,start),0)
  p.venom=5
  p.heldBossItem=G.BossItems.items[224]
  assert(G.BossItems.activate())
  step()
  assert(!p.venom)
}
// The opening harvest still spares bystanders. A final-frame weapon kill
// and a nova kill of the other grave both remain lootless.
{
  const victims=[]
  const d=enter(37,false,p=>{
    for(let j=0;j<8;j++) {
      const e=new G.Enemy(G.getCreature(38),p.x+30+j*25,p.y,{hp:45,spd:90,dmg:6,xp:80})
      M.list.push(e);victims.push(e)
    }
    P.spawn({source:victims[0],life:20,friendly:false,x:p.x+60,y:p.y})
  })
  const {p,st}=d
  land(d)
  assert.equal(d.wiped,6)
  assert(victims.slice(0,6).every(e=>e.dead))
  assert(victims.slice(6).every(e=>!e.dead&&e.yielding===d.id))
  assert(!p.kills&&!st.drops.length&&!P.all().some(q=>!q.friendly))
  until(d,'lances')
  assert.equal(d.lanes.length,2)
  until(d,'raise')
  const [left,right]=d.rushes.map(l=>l.body)
  assert(left.grave&&right.grave)
  until(d,'nova')
  const nova=E.pos(d.nova)
  p.invuln=0
  put(p,E.at(nova,Math.PI,130))
  frames(Math.ceil(d.remaining/dt)-1)
  left.hurt(1000)
  assert(left.dead&&!right.dead)
  step()
  assert(right.dead&&d.owner.exposed)
  close(p.hp,p.maxHp)
  assert(!p.kills&&!st.drops.length&&!st.remains.length&&!st.fen.returns.length&&!st.fen.corpses.length)
}
{
  const d=enter(37),p=d.p
  land(d);shift(d)
  assert.equal(d.lanes.length,3)
  put(p,E.at(p,0,55))
  until(d,'shockwave')
  put(p,E.at(d.wave,0,d.wave.inner+p.r))
  p.invuln=0
  until(d,'gap');assert(p.hp<p.maxHp)
  until(d,'raise')
  assert.equal(d.rushes.length,3)
  const [a,b,c]=d.rushes
  put(p,E.mix(a.to,b.to,.5))
  const hp=p.hp
  until(d,'nova')
  close(p.hp,hp)
  put(p,E.at(d.nova,Math.PI,130))
  until(d,'exposed')
  assert(a.body.dead&&b.body.dead&&!c.body.dead)
  close(p.hp,hp)
  d.owner.die(null,true)
  assert(c.body.dead&&!d.rushes.length)
}
// Marching ghosts collide only at their current position. The first bell locks
// its center once, then the empty center becomes safe for the echo.
for(const second of [false,true]) {
  const d=enter(215),{p}=d
  land(d)
  if(second) shift(d)
  until(d,'pall')
  const lines=d.stage.marks
  assert.equal(lines.length,second?3:2)
  assert(!d.graves&&!d.shelter&&!d.thread)
  const l=lines.find(l=>G.EncounterActions.covers(l,p))
  const mid=E.mix(l.from,l.to,.5)
  put(p,E.at(mid,E.angle(l.from,l.to)+Math.PI/2,59))
  p.invuln=0
  until(d,'march')
  frames(20)
  assert(E.dist(l.head,l.from)>160)
  until(d,'toll')
  assert(d.blink&&M.list.length===1)
  const q=d.stage.marks[0]
  put(p,E.at(q,0,106))
  until(d,'echo')
  const echo=d.stage.marks[0]
  close(E.dist(q,echo),0)
  assert(echo.r===182&&echo.inner===88&&G.EncounterActions.covers(echo,p))
  put(p,q)
  until(d,'exposed')
  close(p.hp,p.maxHp)
  close(d.remaining,1.85)
  assert(!p.kills&&!d.st.remains.length)
}
{
  const d=enter(215)
  land(d);until(d,'toll')
  put(d.p,E.at(d.stage.marks[0],0,142))
  until(d,'echo')
  put(d.p,E.at(d.stage.marks[0],0,142))
  d.p.invuln=0;until(d,'gap')
  assert(d.p.hp<d.p.maxHp)
}
{
  const d=enter(224,false),{p,st}=d
  land(d)
  until(d,'cauldron')
  const hp=d.owner.hp
  st.landing=G.BossCombat.warn(G.getCreature(43),1,p,st.time)
  const next=st.encounter
  assert(d.parked&&!d.cage&&!d.stage)
  until(next,'wick')
  next.bodies[1].die(null,true)
  step()
  assert(st.encounter===d&&stage(d)==='relocate'&&st.spawnLocks.has(d.id))
  close(d.owner.hp,hp)
  until(d,'cauldron')
  assert(d.cage===128&&d.wall.length===12)
  g.surrender()
  assert(!st.encounter&&!st.spawnLocks.size&&!d.cage)
}
assert.deepEqual([...poses].sort(),['enter','hover','windup','cast','charge','teleport_out',
  'teleport_in','channel','exposed','phase2_burst','split'].sort())
console.log('PASS counterplay | shared siphon, Cork, shockwaves, nova friendly fire, bearers and bell echo, handoff, 11 poses')

// Use the ordinary starting build and only movement input to finish each duel.
{
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  for(const [id] of specs) for(const hero of G.STARTERS) {
    g.practice(G.Regions.BY.bog,hero,G.getCreature(id))
    const {st,player:p}=g
    for(let i=0;!st.arena.result&&i<660*60;i++) g.tick(dt,evade(G,p,st,idle))
    assert.equal(st.arena.result,'win',id+' vs '+hero.name+' after '+st.time)
    assert.equal(st.arena.streak,1)
    g.leavePractice()
  }
}
console.log('PASS 15/15 movement-only practice wins')

// Real Canvas and Web Audio. browser.mjs launches Chrome headless and muted
// and fails the test on page errors, console warnings and network failures.
function scenes() {
  const {Game:g,Audio:A,Settings}=G,plane=G.Regions.BY.bog
  g.frameStep=()=>{}
  Settings.set('sound',true)
  Settings.set('musicVolume',.4)
  Settings.set('sfxVolume',.4)
  A.unlock()
  const c=document.querySelector('#field').getContext('2d')
  const text=c.fillText
  let d,labels=[],audio=[],firstDeck
  const play=A.playBossSfx
  A.playBossSfx=(...args)=>{
    const result=play(...args)
    if(result&&!result.impact) audio.push(result)
    return result
  }
  const check=(ok,msg)=>{if(!ok) throw Error([d?.dex,d?.stage?.name,msg].join(' '))}
  c.fillText=function(t,...args) {labels.push(String(t));return text.call(c,t,...args)}
  function render() {
    labels=[]
    const n=window.attacks.frames
    g.draw()
    check(window.attacks.frames===n+1,'missing attack pass')
    const s=d.stage.name,w=c.canvas.width,h=c.canvas.height
    const hud=document.querySelector('.boss-cue')
    check(!d.stage.call&&!hud?.textContent,'unexpected HUD cue')
    check(!labels.some(t=>/[a-z]+\s+[a-z]+/i.test(t)),'words on canvas '+labels)
    const bars=document.querySelectorAll('.boss-hud,.arena-foe .arena-bar')
    check(bars.length===1,'owner meter')
    const life=parseFloat(bars[0].style.getPropertyValue('--life'))
    if(d.owner) check(Math.abs(life-100*d.owner.hp/d.owner.maxHp)<.001,'owner HP')
    if(d.owner) for(const b of d.bodies) {
      const x=b.x-(d.st.arena?0:d.p.x)-(d.st.panX||0)+w/2
      const y=b.y-(d.st.arena?-40:d.p.y)-(d.st.panY||0)+h/2
      check(x>b.r&&x<w-b.r&&y<h&&y>b.bodyH,'clipped body')
      if(!d.st.arena) check((y-b.bodyH-12)*innerHeight/h>=bars[0].getBoundingClientRect().bottom,'boss behind HUD')
    }
    if(s==='procession') check(d.bead,'moving siphon')
    if(s==='lances') check(d.lanes.every(l=>l.head),'flying lances')
    if(s==='rush') check(d.rushes.every(l=>l.body.grave),'undead charge')
    if(s==='echo') check(d.stage.weapons.shots.length>8,'echo fragments')
    const info=A.inspect(),m=d.profile.musicProfile,deck=info.decks.at(-1)
    check(info.music>0&&deck?.bpm===m.bpm+(d.second?m.phase2.bpmDelta:0),'tempo')
    check(deck.root===m.rootMidi+(d.second?m.phase2.transpose:0),'pitch')
    if(d.owner&&!d.second) firstDeck=deck.generation
    if(d.second) check(deck.generation>firstDeck,'missing phase handoff')
    check(!d.owner||info.pumping,'music clock')
    check(info.voices<=48&&info.musicVoices<=24,'voice budget')
    return true
  }
  function open(id,practice) {
    Settings.set('reduceMotion',practice)
    audio=[]
    if(practice) g.practice(plane,G.STARTERS[0],G.getCreature(id))
    else {
      g.start(G.STARTERS[0].dex,plane)
      g.st.spawn=999
      // Force the usual locked-chest prompt under the player.
      const chest=G.Chests.nearest(g.player)
      Object.assign(chest,{x:g.player.x,y:g.player.y})
      const slot=G.Enemies.enemies.bog.bosses.findIndex(pool=>pool.includes(id))
      g.st.landing=G.BossCombat.warn(G.getCreature(id),slot,g.player,0)
    }
    g.player.invuln=g.player.signature.t=999
    d=g.st.encounter
    firstDeck=null
    return seek('enter',.56)
  }
  function seek(name,k=.55,shift=false) {
    if(shift) {d.owner.hp=d.owner.maxHp*.5;d.owner.hurt(1)}
    for(let i=0;i<800;i++) {
      const s=d.stage.name
      if(s===name&&d.k>=k) {
        return render()
      }
      let axis=[0,0]
      if(d.dex===43) {
        if(s==='split'&&d.owner.hp===d.owner.maxHp) d.bodies[1].hurt(85)
        if(s==='siphon'&&d.k<.34) axis=d.second?[0,1]:[1,0]
      }
      if(d.dex===37&&s==='raise'&&!d.second&&d.k>.66) axis=[0,1]
      g.tick(1/60,axis)
    }
    check(false,'missed '+name)
  }
  function finish() {
    for(const cue of ['enter','a','b','phase2']) {
      const v=audio.find(q=>q.bossId===d.dex&&q.cue===cue)
      check(v&&v.recipe===d.profile.sfxProfile[cue].recipe,'SFX '+cue)
    }
    check(!A.playBossSfx(d.dex,'a',{owner:d.id,generation:-1,run:d.st}),'stale SFX')
    const {p,st}=d
    if(!st.arena) {
      p.items={'heartwood-seed':1,'wind-bobbin':10,'oak-heart':10,'hawk-pin':10}
      G.RunItems.rebuild(p)
      p.xp=p.need-1
    }
    d.owner.die(null,true)
    g.draw()
    check(!g.st.encounter&&!g.st.spawnLocks.size,'release')
    if(!st.arena) {
      for(let j=0;j<180&&g.active;j++) g.tick(1/60,[0,0])
      function reward(screen) {
        const t=st.time
        check(G.UI.screen===screen&&G.UI.choosingReward&&!g.active,screen)
        for(let i=0;i<60;i++) A.update(st.plane,st,1/60)
        check(st.time===t&&A.inspect().music>0&&A.inspect().musicVoices>0,'silent reward '+screen)
      }
      reward('relics')
      document.querySelector('#swap-relic').click()
      check(document.querySelector('.sacrifice'),'swap')
      reward('relics')
      document.querySelector('#cancel-sacrifice').click()
      document.querySelector('.relics section > button').click()
      g.tick(1/60,[0,0])
      reward('levelup')
    }
    return true
  }
  return {open,seek,finish}
}
const capture=process.argv.includes('--capture')
if(capture) mkdirSync('artifacts/swamp',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.attacks=('+watchBossArt.toString()+')();true')
  await ev('window.swamp=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,...[43,224,37,215,225].map(id=>G.Sprites.bossKey(id))])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const practice of [false,true]) for(const [id,,,,,a,b] of specs) {
      await ev('swamp.open('+id+','+practice+')')
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        writeFileSync('artifacts/swamp/'+[width,practice?'practice':'run',id,name].join('-')+'.png',png)
      }
      const stages=({43:[a,b],37:[a,'shockwave',b,'rush','nova'],215:[a,'march',b,'echo']})[id]
      for(const s of stages) {
        await ev('swamp.seek("'+s+'")')
        await shot(s)
      }
      await ev('swamp.seek("phase2_burst",.38,true)')
      const next=specs.find(row=>row[0]===id)[7]
      await ev('swamp.seek("'+next+'",'+.62+')')
      await shot(next+'-phase2')
      await ev('swamp.finish()')
    }
    console.log('PASS',width+'x'+height,'| 6 run/practice renders, both phases, 12 SFX, chest/swap/level music, weapon art, single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
