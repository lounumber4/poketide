import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'
import {harness} from './m4-harness.mjs'

const {G,start,seed}=harness()
const {EnemyMgr,MiniBoss:H,Spawner:S,BossEncounter:enc}=G
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' != '+b)
// Species adjustments compound with the unchanged slot and Depth curves.
const health={37:1.8,43:3,217:1.1,220:.9,227:.94}
const damage={37:.86,63:.72,69:.95,217:.88,224:.87,225:.78}
const pursuit={11:1.3,215:1.65,218:1.55,219:1.5,221:1.55,222:1.6,223:1.7,227:1.5,229:1.65,230:1.6}
// Recorded on 8dd52b8b at 40s, hero level 1, x=(depth-.5)*2500, y=0.
// Counts are one hour each with open windows, scheduled duels, then slow kills.
const baseline=[
  {depth:3,interval:44,counts:[81,79,61],hp:345.5382,damage:12.524375769230765,
    regular:[42.924,8.132711538461535],bossHp:1,bossDamage:1},
  {depth:7,interval:34,counts:[105,79,79],hp:577.7755199999999,damage:19.026030807692305,
    regular:[67.1832,11.672411538461537],bossHp:1.14,bossDamage:1.0836},
  {depth:10,interval:27,counts:[132,118,118],hp:789.96708,damage:24.994007999999994,
    regular:[86.3352,14.531399999999996],bossHp:1.35,bossDamage:1.209}
]
function simulate(i,depth,duels,lifetime) {
  const {p,st}=start(i,depth,0,0)
  if(!duels) st.bossTimes=[1e6]
  const times=[]
  for(let j=0;j<=36000;j++) {
    st.time=j/10
    EnemyMgr.list=EnemyMgr.list.filter(e=>st.time<e.arrival+lifetime)
    if(duels) {
      // Model a 3s landing, 12s fight and 4s extra for each endless pair.
      if(st.time>=enc.dueAt(st,st.boss)) {
        st.boss++
        st.landing={end:st.time+15+(st.boss>5 && (st.boss-5)%3===0?4:0)}
      }
      if(st.time>=st.landing?.end) st.landing=null
      enc.spawnStep(st,.1)
    }
    const hunter=H.update(st,p,G.Enemies.TIERS.findLastIndex(t=>t.from<=st.time))
    if(!hunter) continue
    assert(!H.blocked(st) && EnemyMgr.list.length<=H.cap(depth))
    times.push(st.time)
  }
  return times
}
const seen=new Set()
for(const [i,plane] of G.Regions.ALL.entries()) {
  const row=G.Enemies.enemies[plane.id]
  for(const [tier,b] of baseline.entries()) {
    const {p}=start(i,b.depth)
    assert.equal(H.cap(b.depth),tier+1)
    for(const id of row.hunters) {
      const c=G.getCreature(id)
      if(c.minDepth>b.depth) continue
      const hunter=H.spawn(c,p.x,0,0,b.depth)
      assert.equal(hunter.hp,b.hp*1.4)
      assert.equal(hunter.maxHp,hunter.hp)
      assert.equal(hunter.damage,b.damage)
      if(id===163 || id===174) {
        G.Fen.release(hunter,p,{kind:'graves',sites:[p]},G.Game.st)
        const node=EnemyMgr.list.at(-1)
        assert(node.grave && node.hp===b.hp*.058)
      }
      seen.add(id)
    }
    seed(177)
    const regular=S.foe(G.getCreature(row.rings[0][0]),p.x,0,S.wave(0,40))
    assert.deepEqual([regular.hp,regular.damage],b.regular)
    for(const [slot,pool] of row.bosses.entries()) for(const id of pool) {
      const boss=S.boss(G.getCreature(id),p.x,0,slot)
      close(boss.hp,[2350,5400,11000,19000,22500][slot]*b.bossHp*(health[id]??1))
      close(boss.damage,[69.575,91.7125,113.85,135.9875,158.125][slot]*b.bossDamage*(damage[id]??1))
      close(G.BossCombat.speed(boss,80,200),80*(pursuit[id]??1))
    }
    const clear=simulate(i,b.depth,false,12)
    assert.equal(clear[0],40*.8)
    for(let j=1;j<clear.length;j++) close(clear[j]-clear[j-1],b.interval*.8)
    assert(Math.abs(clear.length/b.counts[0]-1.25)<.015)
    const counts=[clear.length,simulate(i,b.depth,true,12).length,simulate(i,b.depth,true,50).length]
    assert.deepEqual(counts,[[102,79,61],[132,119,119],[166,123,123]][tier])
    console.log('PASS',plane.id,'depth',b.depth,'open/duels/slow',b.counts,'->',counts,'HP',b.hp,'->',b.hp*1.4)
  }
}
assert.equal(seen.size,25)
console.log('PASS all 25 hunters at 1.4x HP, unchanged hunter damage and regular stats, tuned boss stats')

// Check the boundaries separately from the averages in the encounter study.
{
  const {p}=start(0,1)
  const angel=S.boss(G.getCreature(11),p.x+200,p.y,3)
  const echo=S.boss(angel.c,angel.x,angel.y,5)
  const combat=G.BossCombat
  close(combat.speed(angel,80,500),345)
  angel.lock=1
  close(combat.speed(angel,80,200),0)
  p.S.dodge=0
  const hit=(attacker,n,body=false)=>{
    p.invuln=0
    p.hp=p.maxHp
    assert(p.hurt(n,body?attacker:null,attacker))
    return (p.maxHp-p.hp)/p.maxHp
  }
  close(hit(angel,10),10*.9*G.Stats.taken(p.S)/p.maxHp)
  close(hit(angel,1e4),.62)
  close(hit(angel,1e4,true),.45)
  assert(hit(echo,1e4)>.62)
}
console.log('PASS local pursuit, windup lock, scripted strike ceiling, contact and endless damage')
{
  const {p}=start(4,1)
  const summon=id=>{
    const boss=S.boss(G.getCreature(id),p.x+200,p.y,2)
    seed(177)
    return S.summon(boss,67,p.x,p.y)
  }
  const control=summon(10)
  for(const id of [37,69]) {
    const add=summon(id)
    close(add.hp,control.hp*.75)
    close(add.damage,control.damage*.68)
    close(add.xp,control.xp)
  }
}
console.log('PASS summon health and damage, unchanged XP')

// Run production logic in fixed steps. Keep requestAnimationFrame alive for
// modal music, UI animation and painting between the reference frames.
function fixture() {
  const {Game:game,Audio,UI,EnemyMgr,Spawner,Settings}=G
  const check=(ok,reason)=>{if(!ok) throw Error(reason)}
  const $=s=>document.querySelector(s)
  const frames=n=>{for(let i=0;i<n;i++) game.tick(1/60,[0,0])}
  game.frameStep=()=>{}
  Audio.unlock()
  const osc=AudioContext.prototype.createOscillator,notes=[]
  AudioContext.prototype.createOscillator=function(){
    const node=osc.call(this)
    notes.push(node)
    return node
  }
  const music=()=>notes.filter(n=>n.envelope).length
  let p,st,boss,progress,atDeath,atChest
  function fresh(slot=0,plane=0) {
    let rng=722
    Math.random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296)
    game.start(G.STARTERS[0].dex,G.Regions.ALL[plane])
    p=game.player
    st=game.st
    G.World.reset(st.plane,722)
    G.Chests.reset(st.plane)
    Object.assign(st,{time:105,boss:1,spawn:999,nextFormation:999})
    while(p.level<5) p.levelUp()
    p.moves[0].t=60
    p.S.xp=1
    G.FX.clear()
    boss=Spawner.boss(G.getCreature(slot>=4?113:17),160,12,slot)
    boss.age=5
    EnemyMgr.list.push(boss)
    frames(1)
    check(st.score===(slot>=4?'titan1':'march1'),'battle score')
  }
  async function scene() {
    fresh()
    st.drops.push({x:p.x,y:p.y,value:200})
    game.grantLevels(1)
    frames(1)
    check(st.bankedXp===260 && p.level===5 && UI.screen==='run','duel lock')
    const before=music()
    boss.die(null,true)
    atDeath=music()
    check(st.score==='coda' && atDeath>=before+6,'immediate sting on music bus')
    check(!p.hurt(1e6) && !p.dead,'defeat protection')
    st.drops.push({x:p.x,y:p.y,value:10})
    progress=0
    await Promise.all([G.Sprites.sheet(boss.anim.dex,'Faint').img.decode(),
      G.Sprites.sheet(p.anim.dex,'Idle').img.decode(),document.fonts.ready])
  }
  function pose(frame) {
    frames(frame-progress)
    progress=frame
    check(st.falls.length===1 && st.score==='coda' && st.bankedXp===260 &&
      st.grants===1 && UI.screen==='run' && p.level===5,'no early payout')
    UI.level()
    check(UI.screen==='run','fall blocks direct level picker')
    const ctx=$('#field').getContext('2d'),draw=ctx.drawImage
    const sheet=G.Sprites.sheet(boss.anim.dex,'Faint').img
    const pixels=ctx.fillRect
    let alpha=0,gems=0
    ctx.drawImage=function(img,...args){
      if(img===sheet) alpha=this.globalAlpha
      return draw.call(this,img,...args)
    }
    ctx.fillRect=function(...args){
      if(this.fillStyle==='#ffcf69') gems++
      return pixels.apply(this,args)
    }
    try {game.draw()} finally {ctx.drawImage=draw;ctx.fillRect=pixels}
    check($('.run-notice').hidden && $('.run-points').hidden,'clear banner')
    check(alpha>0 && gems>15,'boss sprite and victory FX at frame '+frame)
    if(frame>=48) check(!EnemyMgr.list.includes(boss) && music()>atDeath,'fall outlives enemy and coda plays')
    if(frame>=75) check(alpha<.8,'late fade')
    return boss.anim.frame
  }
  function chest() {
    // Select a deterministic real loot roll containing the once-per-run Coil.
    const roll=G.RunItems.roll
    let rng=6
    G.RunItems.roll=(pl,n,opts)=>roll(pl,n,{...opts,rng:()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296)})
    try {frames(135-progress)} finally {G.RunItems.roll=roll}
    check(!game.active && $('.boss-loot .prize') && !st.falls.length && st.bossChests===1 &&
      p.level===5 && st.bankedXp===260 && st.grants===1,'loot before any levels')
    check(p.xp===boss.xp*1.25+13 && st.score===Audio.themes[st.plane.music] &&
      Audio.inspect().music>0,'plane score and pickup burst')
    atChest=st.time
    return music()
  }
  function take() {
    UI.level()
    const coil=Array.from(document.querySelectorAll('.boss-loot .grid button')).find(b=>b.innerText.includes('Scholar Coil'))
    check(coil,'missing Scholar Coil')
    coil.click();coil.click()
    check(st.grants===3 && p.stacks('scholar-coil')===1,'one claim')
    frames(1)
    check(UI.screen==='levelup' && p.level===6 && st.grants===2 && !st.bankedXp &&
      st.time===atChest && Audio.inspect().music>0,'first level')
    return music()
  }
  function drain() {
    let xp=boss.xp*1.25+13+260
    for(let level=6;level<=20;level++) {
      if(level>8) xp-=G.Player.xpNeeded(level-1)
      check(UI.screen==='levelup' && p.level===level && p.xp===xp && st.time===atChest,'choice '+level)
      $('.levelup .offer-pick, .levelup .upgrade-tree:not(.touch) .choice[aria-keyshortcuts="1"]').click()
      frames(1)
      if(level>=8 && xp<G.Player.xpNeeded(level)) break
    }
    check(game.active && p.level>=10 && !st.grants && !st.rewards.length && p.xp===xp &&
      st.time>atChest && !UI.choosingReward && Audio.inspect().music>0,'no dropped or repeated choices')
    return p.level-5
  }
  async function ordinaryRewards() {
    game.start(G.STARTERS[0].dex,G.Regions.BY.plains)
    const {player,st}=game
    st.spawn=999
    frames(1)
    const score=st.score,gain=Audio.inspect().music
    check(score && gain>0,'run music')
    async function playing(screen) {
      const time=st.time,before=music()
      check(UI.screen===screen && !game.active && Audio.inspect().music===gain,screen+' gain')
      for(let i=0;i<120 && music()===before;i++) await new Promise(requestAnimationFrame)
      check(st.time===time && st.score===score && music()>before,screen+' music clock')
    }
    player.xp=player.need
    frames(1)
    await playing('levelup')
    $('.levelup .selected .offer-pick').click()
    const ch=G.Chests.nearest(player)
    Object.assign(player,{x:ch.x,y:ch.y,gold:500})
    G.Chests.update(player,st)
    await playing('relics')
    $('.relics section > button').click()
    check(game.active && st.score===score && Audio.inspect().music===gain,'resume run music')
  }
  function edges() {
    Settings.set('reduceMotion',true)
    Settings.set('sfxVolume',0)
    for(let i=0;i<5;i++) {
      fresh(4,i)
      const before=music()
      boss.die(null,true)
      check(st.score==='coda' && music()>=before+13,'Titan fanfare')
      frames(85)
      check(!G.FX.offset().some(Boolean) && !G.FX.flash && !st.panX && !st.panY &&
        st.firstClear && st.falls.length && music()>before+13,'reduced Titan aftermath')
      UI.pause()
      check(!Audio.inspect().music,'pause')
      UI.resume()
      frames(75)
      check(st.score===Audio.themes[st.plane.music] && Audio.inspect().music && $('.boss-loot'),'resume into loot')
    }
    Settings.set('reduceMotion',false)
    Settings.set('sfxVolume',.75)
    fresh(4)
    const early=Spawner.boss(G.getCreature(17),-180,0,1)
    EnemyMgr.list.push(early)
    const before=music()
    boss.die(null,true)
    early.die(null,true)
    check(music()===before+13,'shared simultaneous sting')
    frames(125)
    check(!p.hurt(1e6) && p.hp>0,'protected through longer Titan fall')
    Settings.set('sound',false)
    check(!Audio.inspect().music,'mute')
    Settings.set('sound',true)
    frames(1)
    check(st.score==='coda' && music()>before+19,'resume coda')
    fresh(7)
    st.echo={index:7,at:st.time+4}
    boss.die(null,true)
    frames(154)
    check(boss.ascended && !st.firstClear && st.score==='omen' && game.active &&
      st.rewards.length===1 && st.bankedXp>0,'echo holds XP and loot')
    frames(90)
    check(st.landing?.encounter===st.encounter &&
      st.score==='boss-'+st.landing.dex+'-'+st.encounter.id+'-enter','echo arrival')
    game.surrender()
    check(!st.rewards.length && !st.bankedXp && !Audio.inspect().music,'quit cancels')
    fresh()
    const other=Spawner.boss(G.getCreature(30),-235,0,1)
    EnemyMgr.list.push(other)
    boss.die(null,true)
    frames(123)
    check(st.score==='march1' && st.rewards.length===1 && game.active,'surviving boss')
    other.die(null,true)
    frames(125)
    check(st.slain===boss.c.name && st.rewards[0]===other.c.name && st.bankedXp>0,'ordered chests')
    fresh()
    const ch=G.Chests.nearest(p)
    st.puzzle={ch,x:p.x,y:p.y}
    boss.die(null,true)
    check(!st.puzzle && !ch.opened,'puzzle released without purchase')
    p.dead=true
    frames(1)
    check(st.over && !st.falls.length && !st.rewards.length && !Audio.inspect().music,'simultaneous death')
    fresh()
    boss.die(null,true)
    frames(30)
    game.start(G.STARTERS[1].dex,G.Regions.ALL[1])
    frames(1)
    check(!game.st.falls.length && game.st.score===Audio.themes.blueCurrent && Audio.inspect().music,'restart')
    game.surrender()
    AudioContext.prototype.createOscillator=osc
  }
  return {scene,pose,chest,take,drain,ordinaryRewards,edges,music}
}

const dir=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts','screenshots')
mkdirSync(dir,{recursive:true})
await browser(async({send,evaluate:ev,wait})=>{
  await ev('window.polish=('+fixture+')();true')
  for(const [name,width,height] of [['desktop',1280,800],['phone',390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:name==='phone'})
    async function capture(label) {
      await ev('Promise.all([document.fonts.ready,...Array.from(document.images,img=>img.decode())]);')
      await wait(220)
      const {data}=await send('Page.captureScreenshot',{format:'png'})
      const png=Buffer.from(data,'base64')
      assert.equal(png.readUInt32BE(16),width)
      assert.equal(png.readUInt32BE(20),height)
      writeFileSync(resolve(dir,name+'-'+label+'.png'),png)
    }
    await ev('polish.scene()')
    const poses=[]
    for(const frame of [9,48,78]) {
      poses.push(await ev('polish.pose('+frame+')'))
      await capture('fall-'+frame)
    }
    assert.equal(new Set(poses).size,3)
    for(const [step,label] of [['chest','1-boss-chest'],['take','2-level-up']]) {
      const before=await ev('polish.'+step+'()')
      await capture(label)
      await wait(600)
      assert(await ev('polish.music()')>before,'music clock during '+label)
    }
    console.log('PASS',name,'collapse frames',poses,'chest, Scholar Coil,',await ev('polish.drain()'),'levels and plane music')
  }
  await ev('polish.ordinaryRewards()')
  console.log('PASS level-up and exploration chest keep the score playing while the world is paused')
  await ev('polish.edges()')
  console.log('PASS reduced motion, Titans on five planes, echo, overlap, puzzle, death, pause, quit and restart')
})
