// The roster is the actual spawn table, including visitors. A legend can
// visit several planes, so record the location of each kill exactly once.
G.Bestiary=(()=>{
  const key='manatide.bestiary.kills.v1'
  const counts={}
  for(const plane of G.Regions.ALL) counts[plane.id]={}
  try {
    const saved=JSON.parse(localStorage.getItem(key))
    for(const id in counts) for(const [dex,n] of Object.entries(saved?.[id]||{}))
      if(Number.isSafeInteger(n) && n>0 && G.getCreature(+dex)) counts[id][dex]=n
  } catch {} // Private storage may be unavailable. Keep session totals.
  const total=dex=>Object.values(counts).reduce((sum,row)=>sum+(row[dex]||0),0)
  const planeTotal=plane=>Object.values(counts[plane.id]).reduce((sum,n)=>sum+n,0)
  function roster(plane) {
    const pool=G.Enemies.enemies[plane.id]
    const bosses=[...new Set(pool.bosses.flat())].map(G.getCreature)
    const travels=c=>c.planes.length===G.Regions.ALL.length
    return {
      Regulars:pool.rings.flat().map(G.getCreature),
      'Mini-Bosses':pool.hunters.map(G.getCreature),
      Bosses:bosses.filter(c=>!travels(c)),
      Wandering:bosses.filter(travels)
    }
  }
  // Live leveling is endless. A complete practice tree takes 24 picks:
  // two milestones, a branch, quick charge, two relics and 3 × 6 skill ranks.
  const maxLevel=25
  function initial() {
    return {level:1,tier:1,branch:null,quick:false,evolved:false,relics:[false,false],skills:{},training:{}}
  }
  function options(hero,slot) {
    return G.Moves.poolFor(hero).filter(def=>G.Moves.slot(def)===slot)
  }
  function edit(hero,b,node,value) {
    if(node==='reset') return initial()
    if(node==='max') {
      b.level=maxLevel
      b.tier=3
      b.branch??=0
      b.quick=b.evolved=true
      b.relics.fill(true)
      for(const slot of G.Moves.slots) {
        const choices=options(hero,slot)
        const def=choices.find(s=>s.id===b.skills[slot]?.id)||
          choices.find(s=>s.id===hero.signature.evolution.drainSupport)||choices[0]
        b.skills[slot]={id:def.id,rank:6}
      }
    } else if(node==='level') b.level=G.U.clamp(b.level+value,1,maxLevel)
    else if(node==='tier') {
      b.tier=G.U.clamp(b.tier+value,1,3)
      if(b.tier<3) b.evolved=false
      if(b.tier<2) b.branch=null
    } else if(node==='branch') {
      b.branch=b.branch===value?null:value
      if(b.branch!=null) b.tier=Math.max(2,b.tier)
    } else if(node==='evolved') {
      b.evolved=!b.evolved
      if(b.evolved) {b.tier=3;b.relics[0]=true}
    } else if(node==='quick') b.quick=!b.quick
    else if(node==='relic') {
      b.relics[value]=!b.relics[value]
      if(!b.relics[0]) b.evolved=false
    } else if(G.Moves.slots.includes(node)) {
      if(typeof value==='string' && options(hero,node).some(d=>d.id===value))
        b.skills[node]={id:value,rank:b.skills[node]?.rank||1}
      else if(typeof value==='number') {
        const s=b.skills[node]??={id:options(hero,node)[0].id,rank:0}
        s.rank=G.U.clamp(s.rank+value,0,6)
        if(!s.rank) delete b.skills[node]
      }
    } else if(G.LevelUp.stats.some(([name])=>name===node)) {
      b.training[node]=G.U.clamp((b.training[node]||0)+value,0,maxLevel-1)
    }
    return b
  }
  // Rebuild from definitions, never invert rounded modifiers or reuse a
  // cached cast. No ascension, acquisition, or level-up reward callbacks.
  function player({hero,build:b}) {
    const p=new G.Player(hero.dex)
    p.level=b.level
    p.need=G.Player.xpNeeded(p.level)
    const m=p.signature
    while(m.lvl<b.tier) G.Moves.levelUp(m)
    if(b.branch!=null) G.Moves.specialize(m,m.def.branches[b.branch])
    if(b.evolved) G.LevelUp.evolve(m)
    p.ultimate.quick=b.quick
    hero.relics.forEach((r,i)=>{if(b.relics[i]) p.items[r.id]=1})
    for(const slot of G.Moves.slots) {
      const skill=b.skills[slot]
      if(!skill) continue
      const move=G.Moves.instance(skill.id)
      for(let n=1;n<skill.rank;n++) G.Moves.levelUp(move)
      p.moves.push(move)
    }
    for(const [name,,mods] of G.LevelUp.stats)
      if(b.training[name]) G.Stats.add(p.mods.cards,mods,b.training[name])
    G.RunItems.rebuild(p)
    p.hp=p.maxHp
    return p
  }
  function create(plane,hero,monster) {
    const groups=roster(plane)
    if(!G.STARTERS.includes(hero) || !Object.values(groups).flat().includes(monster)) throw Error('Invalid matchup')
    return {plane,hero,monster,groups,build:initial(),streak:0,delay:0}
  }
  const multiplier=streak=>1+streak/10
  function spawn(a,p) {
    const c=a.monster
    const vertical=a.bounds.y>a.bounds.x
    const x=vertical?0:145,y=vertical?-106:30
    p.x=-x
    p.y=vertical?166:30
    let e
    // Use a fixed mid-run stat tier so regulars can demonstrate their
    // attacks even at streak zero. Bosses use their earliest local slot.
    if(c.miniBoss) e=G.MiniBoss.spawn(c,x,y,3,c.minDepth)
    else {
      if(c.boss) {
        const slot=G.Enemies.enemies[a.plane.id].bosses.findIndex(ids=>ids.includes(c.dex))
        e=G.Spawner.boss(c,x,y,slot)
        e.resize(2)
        if(G.Encounters.profile(c.dex)) {
          p.x=p.y=0
          G.Game.st.landing=G.BossCombat.warn(c,slot,p,0)
          e.pending=true
        } else {
          e.nextFigure=0
          G.BossLegends.stalk(e)
        }
      } else {
        e=G.Spawner.foe(c,x,y,G.Enemies.TIERS[3],true)
        e.resize(1.15)
        if(e.role==='tank') {e.maxHp*=1.4;e.speed*=.8}
      }
      if(!e.pending) G.EnemyMgr.list.push(e)
    }
    const k=multiplier(a.streak)
    e.hp=e.maxHp*=k
    e.damage*=k
    if(e.summonHp) e.summonHp*=k
    a.target=e
    a.delay=0
    a.result=null
  }
  // Some swamp monsters have a second life unless the killing blow is
  // strong enough. Keep their native windup and count the final defeat once.
  const reviving=st=>st.fen?.returns.some(z=>z.body===st.arena.target)
  function kill(a,e) {
    if(e!==a.target || a.result || reviving(G.Game.st)) return
    G.Signatures.onKill(G.Game.player,e)
    const row=counts[a.plane.id]
    row[e.dex]=(row[e.dex]||0)+1
    try {localStorage.setItem(key,JSON.stringify(counts))} catch {}
    a.streak++
    a.result='win'
    a.delay=1.2
  }
  function loss(a) {
    if(a.result==='loss') return
    G.Encounters.reset(G.Game.st)
    a.streak=0
    a.result='loss'
    a.delay=1.2
  }
  function tick(dt,axis,p,st) {
    const a=st.arena
    if(a.delay) G.Audio.update(st.plane)
    if(p.dead || p.hp<=0) loss(a)
    if(a.delay) {
      if((a.delay-=dt)<=1e-9) return G.Game.restartDuel(a.result!=='loss')
      if(a.target.dead) a.target.update(dt,p)
      // Leave the player a dodge window for death bursts and burning fuses.
      if(a.result!=='loss' && (st.fen?.fields.length || st.peaks?.fields.length)) {
        st.time+=dt
        p.update(dt,axis)
        G.EnemyMechanics.fields(st,p,dt)
        if(p.dead) loss(a)
      }
      G.FX.tick(dt)
      return
    }
    st.time+=dt
    p.update(dt,axis)
    // At the starting ring this initializes sun rays and enemy mirror
    // telegraphs. The dry floor never runs the water or drowning systems.
    if(st.plane.id==='tides') G.Shoals.tick(st,p,dt)
    G.Hazards.update(dt,p,st)
    if(!p.dead) G.Spawner.update(dt,p,st)
    if(!p.dead) G.Combat.tick(dt,p)
    G.FX.tick(dt)
    G.Audio.update(st.plane,st.encounter?st:undefined)
    // Scripted charges and teleports can bypass ordinary walking collision.
    for(const unit of [p,...G.EnemyMgr.list]) G.ArenaFloor.contain(unit,a.bounds)
    if(p.dead || p.hp<=0) loss(a)
    else if(a.target.dead && !a.result && !reviving(st)) {
      // A self-detonation is a retry, never a credited kill.
      a.result='retry'
      a.delay=1.2
    }
  }
  return {key,total,planeTotal,roster,maxLevel,initial,options,edit,player,create,spawn,kill,loss,tick,multiplier}
})()
