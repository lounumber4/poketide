import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {harness} from './m4-harness.mjs'
import {watchBossArt} from './boss-attack-check.mjs'
import {browser} from './browser.mjs'
import {evade} from './trial-steering.mjs'

const specs=[
  [69,144,'E Dorian',8,2,'pounce','bite','leap',1.65],
]
const {G,start}=harness()
const {Game:g,Encounters:E,Spawner:S,EnemyMgr:M,Projectiles:P}=G
const plane=G.Regions.BY.wilds,dt=1/60,idle=[0,0],east=[1,0]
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
    const {p,st}=start(4,5,0,0)
    const slot=G.Enemies.enemies.wilds.bosses.findIndex(pool=>pool.includes(id))
    assert(slot>=0)
    Object.assign(st,{time:G.BossEncounter.dueAt(st,slot)-dt,boss:slot,spawn:999,nextFormation:999,nextHunt:999})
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
  assert(!st.spawnLocks?.size && !d.lock)
  assert.equal(!!d.plan.clearNearby,false)
  return d
}
function land(d) {
  frames(Math.round(d.site.duration*60)-1)
  assert.equal(stage(d),'enter')
  assert(!M.list.some(e=>e.boss))
  step()
  assert.equal(M.list.filter(e=>e.boss).length,1)
  assert.equal(d.bodies.length,1)
  if(d.dex===69) assert.equal(d.wolves.length,3)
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
const forest=profiles.filter(p=>specs.some(([id])=>id===p.dex))
assert.equal(forest.length,1)
assert.equal(new Set(profiles.map(b=>b.musicProfile.motifSequence.join())).size,profiles.length)
assert.equal(new Set(forest.flatMap(b=>Object.values(b.sfxProfile).map(s=>s.recipe))).size,4)
for(const [id,bpm,key,delta,transpose,a,b,next,exposed] of specs) {
  const profile=E.profile(id),m=profile.musicProfile
  assert.deepEqual(profile,forest.find(p=>p.dex===id))
  assert.deepEqual([m.bpm,m.keyMode,m.phase2.bpmDelta,m.phase2.transpose],[bpm,key,delta,transpose])
  close(profile.exposed,exposed)
  assert.equal(profile.tags.includes('friendly-fire'),false)
  assert.equal(profile.tags.includes('spawn-lock'),false)
  for(const practice of [false,true]) {
    let foe,wall,trap,lash
    const d=enter(id,practice,(p,st)=>{
      wall=G.Routes.nearby(p.x,p.y,335).find(q=>E.dist(q,p)<335)
      assert(wall&&!G.World.floor(wall.x,wall.y))
      foe=S.spawn(p.x+110,p.y,0,true)
      foe.elite=true
      trap={...E.pos(p),type:'briars',slow:.5,armed:true,age:2,r:42,wind:1,life:3}
      G.Environment.traps.push(trap)
      lash={...E.pos(p),key:'g',r:44,age:.8,wind:1.03,theme:G.Hazards.themes.g,planeHazard:true}
      G.Environment.lashes.push(lash)
      G.Hazards.zone(p,p.x,p.y,72,22,'g')
      G.Forest.tick(st,p,dt)
      st.forest.next=0
    })
    const {p,st}=d
    assert.equal(G.Hazards.zones.length,practice?0:1)
    if(foe) {
      assert(!foe.yielding&&E.dist(foe,p)<120&&!G.World.floor(wall.x,wall.y))
      assert(G.Environment.traps.includes(trap)&&G.Environment.lashes.includes(lash))
    }
    const left=d.remaining
    g.active=false;frames(10);close(d.remaining,left);g.active=true
    land(d)
    if(!practice) assert(S.minion(d.owner,p.x+240,p.y)&&S.summon(d.owner,177,p.x-240,p.y))
    until(d,a)
    // Isolate boss damage from live enemy contact and plane hazards.
    if(practice) {
      p.invuln=0
      for(let j=0;j<360&&p.hp===p.maxHp;j++) step()
      const loss=(p.maxHp-p.hp)/p.maxHp
      assert(loss>.1&&loss<=.32+1e-8,id+' idle damage '+loss)
      const hp=p.hp
      frames(35);close(p.hp,hp)
      p.invuln=500
    }
    until(d,b)
    shift(d)
    until(d,next)
    assert(!st.spawnLocks?.size && st.spawnPace===1)
    if(practice) assert(!G.Hazards.zones.length && !G.Hazards.campTime)
    const e=d.owner,f=d.bodies.at(-1)
    e.hp=1;e.pressure=0
    f.hurt(200);f.hurt(200)
    assert(d.ended&&!st.encounter&&!d.stage&&!st.spawnLocks?.size&&!d.bodies.length)
    if(practice) {
      assert.equal(st.arena.result,'win')
      assert.equal(st.arena.streak,1)
      assert.equal(st.falls.length+st.drops.length+p.kills,0)
      frames(73)
      assert.equal(g.st.landing.dex,id)
      g.leavePractice()
    } else {
      assert(!foe.dead&&!foe.yielding&&!G.World.floor(wall.x,wall.y))
      assert(!G.Environment.traps.includes(trap) && trap.age>=trap.life)
      assert(G.Environment.lashes.includes(lash) && lash.age===.8)
      assert.equal(st.bossesSlain,1)
      assert.equal(st.falls.length,1)
      assert.equal(p.kills,1)
      assert.equal(p.heldBossItem,G.BossItems.items[id])
      assert(S.spawn(0,0,0))
      G.Hazards.zone(p,p.x,p.y,55,12,'g')
      assert(G.Hazards.zones.length>=1)
      st.forest.next=0
      step()
      assert(st.forest.marks.length)
      frames(164)
      assert.equal(st.bossChests,1)
    }
  }
}
console.log('PASS Forest | Packlord run + rematch, live terrain and hazards, bounded hits, single rewards')

function ordinary(q) {
  const e=new G.Enemy(G.getCreature(38),q.x,q.y,{hp:100,spd:100,dmg:6,xp:80})
  e.speed=0
  e.cool=100
  M.list.push(e)
  return e
}
// Landing beside ordinary enemies must leave them alive.
{
  const id=69
  let prey,elite,safe
  const d=enter(id,false,p=>{
    const q=E.at(p,-.32,154)
    prey=ordinary(q)
    elite=ordinary(q);elite.elite=true
    safe=ordinary(E.at(p,0,92))
    P.spawn({source:prey,life:20,friendly:false,x:p.x+60,y:p.y})
  })
  const {p,st}=d,gold=p.gold
  p.hp=1;p.invuln=0
  land(d);frames(8)
  assert(!p.dead&&p.hp===1&&!prey.dead&&!elite.dead&&!safe.dead)
  assert(!p.kills&&!st.drops.length&&!st.remains.length&&P.all().some(q=>!q.friendly))
  close(p.gold,gold)
}
// Both attacks commit at the windup. A sidestep beats the leap, but a
// stationary runner is in reach of the follow-up bite in either phase.
for(const second of [false,true]) {
  const d=enter(69),{p}=d
  land(d)
  if(second) shift(d)
  until(d,'pounce')
  assert(d.bodies[0]===d.owner && M.list.length===1 && !d.owner.bodies)
  const start=E.pos(d.owner),a=d.aim
  assert.equal(d.poseState,'windup')
  p.invuln=0
  put(p,E.at(p,a+Math.PI/2,114))
  until(d,'leap')
  close(d.aim,a)
  close(E.dist(start,d.owner),0)
  until(d,'gap')
  assert(E.dist(start,d.owner)>60)
  close(p.hp,p.maxHp)
  until(d,'bite')
  assert.equal(d.poseState,'windup')
  until(d,'snap')
  close(p.hp,p.maxHp)
  until(d,'gap')
  assert(p.hp<p.maxHp&&!p.kills)
  g.leavePractice()
  assert(!d.wolves.length&&!d.shove)
}
// A committed dart can miss completely. Running into it instead reduces
// its impulse without taking control away from the player.
for(const resist of [false,true]) {
  const d=enter(69),p=d.p
  land(d)
  while(!d.wolves.some(w=>w.dart)&&d.clock<2) step()
  const w=d.wolves.find(w=>w.dart)
  assert(w&&w.dart.age<0)
  const a=w.dart.aim+(resist?Math.PI:Math.PI/2)
  const axis=[Math.cos(a),Math.sin(a)],start=E.pos(p)
  let impulse=0
  for(let i=0;i<48;i++) {
    step(axis)
    if(d.shove) impulse=d.shove.speed*.16
  }
  assert(!w.dart&&!p.noRush&&E.dist(p,start)>105)
  if(resist) assert(impulse>0&&impulse<=12)
  else assert.equal(impulse,0)
  g.leavePractice()
}
{
  const d=enter(69)
  land(d)
  const pack=[...d.wolves]
  for(const second of [false,true]) {
    if(second) shift(d)
    const turns=new Set(),participants=new Set()
    let last
    for(let i=0;i<600;i++) {
      step()
      const active=pack.filter(w=>w.dart)
      assert(active.length<=1)
      const w=active[0]
      if(!w||turns.has(w.dart)) continue
      if(last) {
        const interval=d.clock-last
        assert(interval>=(second?1.52:2.12)&&interval<(second?1.6:2.2))
      }
      last=d.clock
      turns.add(w.dart)
      participants.add(w)
    }
    assert(turns.size>=(second?6:4)&&participants.size===3)
  }
  g.leavePractice()
}
for(const pose of ['enter','windup','charge','phase2_burst']) assert(poses.has(pose),pose)
console.log('PASS Packlord | pounce, bite, shove and flanking wolves')

// Use the ordinary starting build and only movement input to finish each duel.
{
  const {G}=harness(),g=G.Game
  G.Input={reset(){}}
  for(const [id] of specs) for(const hero of G.STARTERS) {
    g.practice(G.Regions.BY.wilds,hero,G.getCreature(id))
    const {st,player:p}=g
    for(let i=0;!st.arena.result&&i<960*60;i++) g.tick(dt,evade(G,p,st,idle))
    assert.equal(st.arena.result,'win',id+' vs '+hero.name+' after '+st.time)
    assert.equal(st.arena.streak,1)
    g.leavePractice()
  }
}
console.log('PASS 5/5 movement-only practice wins')

// Real Canvas and Web Audio. browser.mjs launches Chrome headless and muted
// and fails the test on page errors, console warnings and network failures.
function scenes() {
  const {Game:g,Audio:A,Settings}=G,plane=G.Regions.BY.wilds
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
    if(d.owner && d.st.arena) for(const b of d.bodies) {
      const x=b.x+w/2,y=b.y+40+h/2
      check(x>b.r&&x<w-b.r&&y<h&&y>b.bodyH,'clipped practice body')
    }
    if(!d.st.arena) check(!d.st.panX&&!d.st.panY,'unexpected camera pan')
    if(d.dex===69&&d.owner) check(d.bodies.length===1&&d.wolves.length===3&&!d.stage.marks,'alpha and spirits')
    if(s==='rake') check(d.stage.weapons.blades.length===1,'stone rake')
    if(s==='seed'||s==='bloom') check(d.stage.weapons.drops.length>0,'descending payload')
    if(s==='afterstep') check(d.prints.some(q=>!q.spent),'falling rocks')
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
      const slot=G.Enemies.enemies.wilds.bosses.findIndex(pool=>pool.includes(id))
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
      g.tick(1/60,[0,0])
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
    check(!g.st.encounter&&!g.st.spawnLocks?.size,'release')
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
if(capture) mkdirSync('artifacts/m5-forest',{recursive:true})
await browser(async({send,evaluate:ev})=>{
  await ev('window.attacks=('+watchBossArt.toString()+')();true')
  await ev('window.forest=('+scenes.toString()+')()')
  await ev('G.Sprites.preload([1001,67,...[69].map(id=>G.Sprites.bossKey(id))])')
  for(const [width,height] of [[1280,800],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
    for(const practice of [false,true]) for(const [id,,,,,a,b] of specs) {
      await ev('forest.open('+id+','+practice+')')
      const shot=async name=>{
        if(!capture) return
        const {data}=await send('Page.captureScreenshot',{format:'png'})
        const png=Buffer.from(data,'base64')
        assert.equal(png.readUInt32BE(16),width)
        assert.equal(png.readUInt32BE(20),height)
        const preview=width===1280&&!practice&&id===69&&name==='pounce'
        const file=preview?'forest-preview-1280':[width,practice?'practice':'run',id,name].join('-')
        writeFileSync('artifacts/m5-forest/'+file+'.png',png)
      }
      await shot('enter')
      for(const s of [a,b]) {
        await ev('forest.seek("'+s+'",'+.55+')')
        await shot(s)
      }
      await ev('forest.seek("phase2_burst",.38,true)')
      const next=specs.find(row=>row[0]===id)[7]
      await ev('forest.seek("'+next+'",'+.56+')')
      await shot(next+'-phase2')
      await ev('forest.finish()')
    }
    console.log('PASS',width+'x'+height,'| 2 run/practice renders, both phases, 4 SFX, chest/swap/level music, weapon art, single HP bar')
  }
  assert(!await ev("performance.getEntriesByType('resource').some(r=>/\\.(wav|mp3|ogg|flac|m4a)(\\?|$)/i.test(r.name))"))
})
