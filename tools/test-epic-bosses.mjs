import {browser} from './browser.mjs'

// Synchronous fixed steps keep Chrome's animation loop outside each scenario.
function scenarios() {
  const {Game:game,EnemyMgr:foes,Spawner,UI,BossCombat:combat,BossEncounter:enc}=G
  const dt=1/60,idle=[0,0],east=[1,0]
  const check=(ok,message)=>{if(!ok) throw Error(message)}
  const close=(x,y)=>check(Math.abs(x-y)<1e-6,x+' != '+y)
  function frames(n,axis=idle) {for(let i=0;i<n;i++) game.frameStep(dt,axis)}
  function start(slot=0) {
    game.start(9,G.Regions.BY.tides)
    const p=game.player
    Object.assign(game.st,{time:G.Enemies.BOSS_SLOTS[slot].at-dt,boss:slot,spawn:999})
    p.S.dodge=0
    p.moves=[]
    p.invuln=500
    check(!game.st.landing && !game.st.falls.length && !game.st.impact &&
      !game.st.rewards.length && !foes.list.length && !game.st.victory,'restart')
    return p
  }
  const live=()=>foes.list.filter(e=>e.signature&&!e.dead)
  function stop() {
    const {time,impact,falls,landing}=game.st
    const state=()=>JSON.stringify([game.st.time,game.st.impact,falls.map(f=>f.age),
      live().map(e=>[e.age,e.cool,e.marks.map(m=>m.t)])])
    const before=state()
    UI.pause()
    frames(120)
    check(state()===before && game.st.time===time && game.st.impact===impact &&
      game.st.landing===landing,'pause')
    UI.resume()
  }
  G.Audio.unlock()
  // This fixture checks the legacy crater, music and overlapping figure rules.
  for(const id of [24,30,37,43,216,219,226]) G.Encounters.disabled.add(id)
  let p=start()
  frames(1)
  const site=game.st.landing
  close(site.r,150);close(site.at,100.3);close(game.st.spawnPace,.32)
  check(game.st.score==='omen','music transition')
  const grunt=Spawner.spawn(58,0,0,true)
  frames(24)
  check(grunt.x>58,'retreat')
  stop()
  start()
  for(const reduced of [false,true]) {
    G.Settings.set('reduceMotion',reduced)
    p=start()
    frames(1)
    frames(180,east)
    const e=live()[0]
    check(e && e.crater.x===0 && e.crater.y===0 && game.st.score==='march1','landing')
    stop()
    frames(1,east)
    close(e.age,dt*(reduced?1:.1))
    if(reduced) check(!G.FX.offset().some(Boolean) && !game.st.panY,'reduced motion')
    frames(110)
    check(e.figure && !e.exposed,'signature')
    stop()
    e.hp=e.maxHp/2
    e.hurt(1)
    frames(1)
    check(e.phase===2 && !e.figure && e.marks.length && game.st.score==='march2','rage')
    e.pressure=0;e.hp=1;e.hurt(1000)
    stop()
    frames(1)
    close(game.st.falls[0].age,dt*(reduced?1:.28))
    check(!e.marks.length && !e.dash && game.st.score==='coda','cancel pending attacks')
    start()
  }
  G.Settings.set('reduceMotion',false)
  p=start()
  frames(181,east)
  p.invuln=0
  p.hurt(1e6)
  frames(1)
  check(p.dead && game.st.over && !game.active && !game.st.impact && UI.screen==='end','death')
  p=start()
  frames(181,east)
  start()

  // All 30 patterns in both phases, at different bearings and backed up
  // against solid tiles. Actually move the slowest chilled starter along
  // the advertised path, with a 400 ms reaction time.
  const floor=G.World.floor
  const names=new Set()
  let tests=0
  try {
    for(const c of G.DEX.filter(c=>c.boss)) for(const phase of [1,2]) for(let i=0;i<8;i++) {
      p=start()
      const a=i*.71
      G.World.floor=i===7?(x,y)=>x>=-18 && x<17 && y>=-23 && y<45:()=>true
      const e=Spawner.boss(c,205*Math.cos(a),205*Math.sin(a),0)
      Object.assign(e,{phase,nextFigure:0})
      combat.cast(e,p)
      const {exit,name,wind}=e.figure
      names.add(name)
      check(e.marks.length>0 && e.marks.every(f=>f.t===-wind && f.power===.86),'telegraph '+name)
      const locked=e.marks.map(f=>[f.x,f.y,f.to?.x,f.to?.y])
      close(wind,[24,30].includes(c.dex)?(phase===1?1.4:1.25):(phase===1?1.8:1.45))
      check(Math.hypot(exit.x,exit.y)<=96 && !e.marks.some(f=>enc.covers(f,exit)),'exit '+name)
      p.chill=2
      p.invuln=0
      const velocity=p.creature.spd*p.S.spd*1.68*.68
      close(velocity,105.1008)
      for(let j=0;j<Math.ceil(wind/dt)+2;j++) {
        const x=exit.x-p.x,y=exit.y-p.y
        p.update(dt,j<24 || Math.hypot(x,y)<velocity*dt*.5?idle:G.U.norm(x,y))
        combat.update(e,p,dt)
        if(j===70) check(JSON.stringify(locked)===JSON.stringify(e.marks.map(f=>[f.x,f.y,f.to?.x,f.to?.y])),'tracking')
      }
      check(p.hp===p.maxHp && e.exposed && !e.marks.length && e.lock>0,'dodge '+name)
      const bonus=combat.mitigate(e,12)
      e.pressure=0
      combat.update(e,p,1.65)
      check(!e.exposed && !e.figure,'recovery')
      close(bonus,1.5*combat.mitigate(e,12))
      tests++
      G.World.floor=floor
    }
  } finally {G.World.floor=floor}
  check(names.size===30,'distinct signatures')

  // Multiple deaths in one tick must not lose or duplicate either reward.
  // The final slot can draw either Titan. Both suspend the older caster,
  // but Firmament needs live spawns to feed its inhale.
  function overlap(id) {
    const player=start(4),st=game.st
    const older=Spawner.boss(G.getCreature(69),-185,0,3)
    foes.list.push(older)
    const draw=Spawner.drawBoss
    Spawner.drawBoss=pool=>{check(pool.includes(id),'final pool '+id);return id}
    try {frames(1)} finally {Spawner.drawBoss=draw}
    const duel=st.encounter
    check(st.landing.encounter===duel && live().length===1 && older.yieldBoss===duel.id,'overlap '+id)
    check(st.spawnPace===(id===114?1:0) && !!st.spawnLocks?.has(duel.id)===(id===113),'crowd '+id)
    return {player,st,older,duel}
  }
  overlap(114)
  const {player,st,older,duel}=overlap(113)
  p=player
  frames(Math.round(st.landing.duration*60),east)
  const titan=live()[1]
  const theme='boss-'+duel.dex+'-'+duel.id+'-'
  check(titan===duel.owner && st.score===theme+'1','final layer')
  titan.hp=titan.maxHp/2;titan.hurt(50)
  frames(1)
  check(st.score===theme+'2','final rage')
  for(const e of [older,titan]) {
    e.pressure=0;e.hp=1;e.hurt(100)
    e.die('#fff',true)
  }
  check(p.kills===2 && st.falls.length===2 && st.drops.length===22,'single payouts')
  close(p.gold+p.earned,(older.goldDrop+titan.goldDrop)/1.5)
  const xp=(older.xp+titan.xp)*1.25*p.S.xp
  frames(1)
  check(st.firstClear && !st.rewards.length && game.active,'clear milestone')
  stop()
  const awarded=[]
  for(const boss of [older,titan]) {
    frames(180)
    check(UI.screen==='relics' && !game.active && st.slain===boss.c.name,'chest '+boss.dex)
    check(document.querySelector('.boss-loot .prize'),'chest art')
    const pick=document.querySelector('.relics .grid button')
    const age=st.falls[0]?.age
    frames(120)
    check(age===st.falls[0]?.age,'relic freeze')
    close(p.xp,xp)
    pick.click();pick.click()
    awarded.push(Object.values(p.items).reduce((a,b)=>a+b,0))
  }
  // Scholar Coil pays out after both chests, still ahead of ordinary XP.
  const grants=p.stacks('scholar-coil')*G.Items.BY['scholar-coil'].levels
  check(st.grants===grants,'pending bonus levels')
  for(let i=0;i<grants;i++) {
    frames(1)
    check(UI.screen==='levelup' && !game.active,'missing bonus level')
    document.querySelector('.choice').click()
    close(p.xp,xp)
  }
  check(awarded.join()==='1,2','duplicate relic')
  check(!st.over && !p.dead && game.active && !st.falls.length,'endless continues')
  // Isolate the shot from an earlier camp hit and random relic defenses.
  G.Hazards.clear()
  G.Environment.clearThreats()
  foes.list=[]
  p.items={}
  G.RunItems.rebuild(p)
  p.S.dodge=p.invuln=p.xp=0
  G.Projectiles.spawn({x:p.x,y:p.y,friendly:false,dmg:1e6})
  frames(1)
  check(st.over && p.dead && UI.screen==='end','hostile shots remain lethal after clear')
  p=start()
  frames(181,east)
  live()[0].die('#fff',true)
  frames(150)
  check(UI.screen==='relics' && !game.st.victory,'early chest')
  UI.resume()
  frames(1)
  check(game.st.score?.root,'plane theme returns')
  return tests
}

function spawns() {
  const {Game:game,Spawner,EnemyMgr:foes}=G,dt=1/60
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  game.start(9,G.Regions.BY.plains)
  const st=game.st,p=game.player
  const spawn=Spawner.spawn
  const boss=Spawner.boss(G.getCreature(37),300,0,0)
  boss.update=()=>{}
  const times=[]
  Spawner.spawn=()=>times.push(st.time)
  const run=n=>{for(let i=0;i<n;i++) {st.time+=dt;Spawner.update(dt,p,st)}}
  try {
    // Identical wave, depth and duration. Count actual attempts, without
    // ever filling the population cap or triggering a level-up.
    st.boss=3
    st.nextFormation=Infinity
    st.time=185
    run(3600)
    const normal=times.length
    times.length=0
    st.time=185;st.spawn=0
    foes.list.push(boss)
    run(3600)
    const slowed=times.length
    check(slowed/normal>=.3 && slowed/normal<=.35,'spawn ratio '+slowed+'/'+normal)
    const summoner=Spawner.foe(G.getCreature(12),75,0,G.Enemies.TIERS[0])
    Object.assign(summoner,{role:'summoner',cool:1,speed:0})
    for(let i=0;i<180;i++) summoner.update(dt,p)
    check(times.length===slowed,'summoner unaffected')
    for(let i=0;i<12;i++) summoner.update(dt,p)
    check(summoner.wind>0,'summoner channel')
    for(let i=0;i<64;i++) summoner.update(dt,p)
    check(foes.list.filter(e=>e.caller===summoner).length===2,'summoner stopped')
    for(let i=0;i<3;i++) {
      G.BossCombat.patterns.raise(boss)
      G.BossCombat.update(boss,p,2)
    }
    check(foes.list.filter(e=>e.leader===boss).length===4,'uncapped summons')
    const other=Spawner.boss(G.getCreature(10),180,0,1)
    other.update=()=>{}
    foes.list=[other]
    run(360)
    check(st.spawnPace===.32,'second boss')
    foes.list=[]
    times.length=0
    run(150)
    check(Math.abs(st.spawnPace-.66)<1e-6,'ramp midpoint')
    run(151)
    check(st.spawnPace===1 && times.length>6 && times.length<14,'five second ramp')
    check(times.every((t,i)=>!i || t-times[i-1]>.29),'catch-up flood')
    times.length=0
    run(600)
    // At 4:16 in the Frontier the normal rate is ~3.22 * .90. The
    // spawner rounds each interval up to the next simulation tick.
    check(times.length>=28 && times.length<=30,'normal pace restored')
    check(times.slice(1).every((t,i)=>t-times[i]<.36),'normal intervals')
    // Camping adds another spawn on a seven-second clock. That clock
    // should now take about 22 seconds per flank.
    G.Hazards.update(3.1,p,st)
    foes.list=[boss];times.length=0
    run(1800)
    const flanks=times.filter((t,i)=>t===times[i-1])
    check(flanks.length===2 && flanks[1]-flanks[0]>=21,'camp flank')
    return {normal,slowed,flanks:flanks.length}
  } finally {Spawner.spawn=spawn;game.active=false}
}

await browser(async({evaluate})=>{
  console.log('PASS epic bosses | '+await evaluate('('+scenarios+')()')+
    ' escapes, exposure, score layers, menus, motion, restart, defeat, double chest and endless')
  console.log('PASS spawns | clocks, overlap, ramp and minions',await evaluate('('+spawns+')()'))
})
