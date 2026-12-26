// Shared encounter rules. All timers belong to the current run or a single boss.
G.BossEncounter = (() => {
  const tau=Math.PI*2
  const slots=G.Enemies.BOSS_SLOTS, cadence=90
  const lastAt=st=>st.bossTimes?.at(-1)??slots.at(-1).at
  function dueAt(st,i) {
    if(st.arena) return Infinity
    if(i<slots.length) return st.bossTimes?.[i]??slots[i].at
    const anchor=st.endlessClock
    return (anchor?.time??lastAt(st))+(i-(anchor?.index??slots.length-1))*cadence/(anchor?.rate??1)
  }
  // A committed landing and every living boss share one reward lock.
  const locked=st=>!!st.landing || !!st.echo || G.EnemyMgr.list.some(e=>e.boss&&!e.dead)
  // Keep a single anchor for the infinite schedule. Committed landings
  // always use real simulation seconds, including the second of a pair.
  function retime(st,oldRate,rate) {
    if(oldRate===rate) return
    const index=Math.max(slots.length,st.boss)
    const time=st.time+Math.max(0,dueAt(st,index)-st.time)*oldRate/rate
    st.bossTimes=slots.map((_,i)=>{
      const due=dueAt(st,i)
      return i<st.boss?due:st.time+Math.max(0,due-st.time)*oldRate/rate
    })
    st.endlessClock={index,time,rate}
  }
  function spawnStep(st,dt) {
    const due=dueAt(st,st.boss)
    if(st.time+1e-9>=due || locked(st)) {
      st.lastBossTime=st.time
    }
    // Thin the crowd during late boss fights.
    const pace=st.time+1e-9>=lastAt(st) ? .30 : .32
    st.spawnPace=st.lastBossTime==null?1:G.U.lerp(pace,1,G.U.clamp((st.time-st.lastBossTime)/5,0,1))
    if(st.spawnLocks?.size) st.spawnPace=0
    else if(st.spawnResume!=null) {
      const k=G.U.clamp((st.time-st.spawnResume)/5,0,1)
      st.spawnPace=Math.min(st.spawnPace,k)
      if(k===1) delete st.spawnResume
    }
    // nextFlank is an absolute game time. Postpone only its unelapsed
    // portion, so a camp never accumulates a queue of missed spawns.
    if(st.nextFlank>st.time-dt) st.nextFlank+=dt*(1-st.spawnPace)
    return dt*st.spawnPace
  }
  function retreat(e,site,speed) {
    const dx=e.x-site.x,dy=e.y-site.y,d=Math.hypot(dx,dy)
    if(d<site.r+70 && !e.boss && !e.rush) {
      const push=e.speed*1.35/(d||1)
      e.vx=(d?dx:1)*push
      e.vy=dy*push
      return 0
    }
    return speed
  }

  // Coordinates relative to the locked target, along the aim and across it.
  // Each figure is one simultaneous strike, even where its strokes intersect.
  // Two strokes define each home terrain. Frenzy closes a third approach.
  const figures={
    228:['Thorn Waltz',({lane,orb,rage})=>{
      lane(-149,-73,147,33,17,'briar')
      orb(-40,84,39,'ice')
      if(rage) orb(116,-85,38,'briar')
    }],
    229:['Ember Spoor',({lane,orb,rage})=>{
      for(const s of [-1,1]) lane(-141,s*100,109,s*26,16,'push')
      if(rage) orb(-73,0,38,'magma')
    }],
    230:['Anvil Stroke',({lane,orb,rage})=>{
      lane(-112,0,150,0,20,'fissure')
      lane(106,-96,106,96,25,'magma')
      if(rage) orb(-91,92,45,'push')
    }],
    231:['Starless Meridian',({ray,orb,rage,turn})=>{
      ray(turn,-166,166,19,'pull')
      orb(78,-89,48,'pull')
      if(rage) orb(-78,89,48,'pull')
    }],
    224:['Copper Spill',({orb,lane,rage})=>{
      orb(0,0,47,'poison')
      lane(-134,95,142,65,17,'poison')
      if(rage) orb(74,-95,42,'poison')
    }],
    225:['Debt of Dust',({lane,orb,rage})=>{
      lane(-135,-103,118,42,18,'grasp')
      lane(-135,103,118,-42,18,'grasp')
      if(rage) orb(151,0,41,'grasp')
    }],
    226:['Crown of Brine',({lane,orb,rage})=>{
      lane(-126,-82,142,-34,19,'flood')
      orb(28,48,44,'flood')
      if(rage) orb(-90,108,36,'flood')
    }],
    227:['Brass Verdict',({ray,orb,rage})=>{
      ray(tau/8,-166,166,17)
      ray(-tau/8,-166,166,17)
      if(rage) orb(125,0,38)
    }],
    219:['Silver Salute',({lane,orb,rage})=>{
      lane(-165,0,145,0,18,'ice')
      orb(44,112,35,'frost')
      if(rage) orb(-44,-112,35,'frost')
    }],
    220:['Vault Seal',({lane,orb,rage})=>{
      orb(0,0,42,'push')
      lane(-95,112,95,112,18,'push')
      if(rage) lane(-95,-112,95,-112,18,'push')
    }],
    221:['Sky Stitch',({lane,orb,rage})=>{
      lane(-166,72,91,-47,16,'frost')
      orb(132,-66,39,'magma')
      if(rage) orb(-150,-100,42,'flood')
    }],
    222:['Broken Summit',({lane,orb,rage})=>{
      for(const v of [-1,1]) lane(-173,v*90,92,v*8,18,'fissure')
      if(rage) orb(158,0,47,'push')
    }],
    223:['Sunlit Salute',({lane,orb,rage})=>{
      lane(-125,-44,144,51,21,'push')
      orb(-85,103,45,'push')
      if(rage) orb(95,-106,45,'push')
    }],
    215:['Bell of Ash',({orb,lane,rage})=>{
      orb(0,0,45,'grasp')
      lane(-122,-105,115,-83,19,'pull')
      if(rage) orb(124,70,40,'grasp')
    }],
    216:['Hourglass Cut',({lane,rage})=>{
      for(const v of [-1,1]) lane(-160,85*v,160,-85*v,16,'ice')
      if(rage) lane(145,-86,145,86,18,'frost')
    }],
    217:['The Red Tithe',({orb,lane,rage})=>{
      lane(-155,-55,122,40,20,'magma')
      orb(106,-83,47,'meteor')
      if(rage) orb(-102,89,47,'magma')
    }],
    218:['Sickle Bloom',({lane,orb,rage})=>{
      for(const v of [-1,1]) lane(-138,110*v,66,0,18,'briar')
      if(rage) orb(144,0,48,'briar')
    }],
    10:['Briar Crown',({lane,orb,rage})=>{
      orb(0,0,42,'briar')
      for(const s of rage?[-1,1]:[1]) lane(-85,s*108,120,s*72,22,'briar')
    }],
    11:['Halo of Judgment',({ray,orb,rage})=>{
      ray(0,-174,174,19)
      ray(tau/4,-174,174,19)
      if(rage) orb(86,-86,46)
    }],
    17:['Gale Talons',({lane,rage})=>{
      for(let i=-1;i<=(rage?1:0);i++) lane(-215,i*144,215,i*78,20,'push')
    }],
    24:['Glass Labyrinth',({lane,orb,rage})=>{
      for(const s of [-1,1]) lane(-145,0,24,s*128,18,'ice')
      if(rage) orb(42,0,44,'ice')
    }],
    30:['Forked Thunder',({lane,orb,rage})=>{
      for(const s of [-1,1]) lane(-148,s*87,140,0,24,'flood')
      if(rage) orb(0,0,47,'flood')
    }],
    37:['Sunken Court',({orb,rage})=>{
      orb(0,0,49,'grasp')
      orb(-95,85,46,'grasp')
      if(rage) orb(95,-85,46,'grasp')
    }],
    43:['Lantern Vigil',({ray,orb,rage})=>{
      orb(120,0,40,'ambush')
      ray(0,-92,120,16,'drain')
      if(rage) ray(1.13,-174,174,16,'drain')
    }],
    50:['Caldera Fall',({orb,rage})=>{
      orb(0,0,55,'magma')
      orb(109,42,44,'magma')
      if(rage) orb(-98,-68,44,'magma')
    }],
    56:['Solar Wings',({orb,rage})=>{
      for(const s of [-1,1]) orb(45,s*68,48,'meteor')
      if(rage) orb(-46,0,54,'meteor')
    }],
    63:['Worldsplitter',({lane,orb,rage})=>{
      for(const s of [-1,1]) lane(0,0,91,s*209,24,'fissure')
      if(rage) orb(0,0,55,'push')
    }],
    69:['Hunting Pack',({lane,orb,rage})=>{
      for(const s of [-1,1]) lane(-192,s*150,50,s*34,20,'pack')
      if(rage) orb(0,0,48,'briar')
    }],
    113:['Axis of Stars',({ray,rage,turn})=>{
      for(let i=0;i<(rage?3:2);i++) ray(turn+i*tau/(rage?6:4),-292,292,15,'pull')
    }],
    114:['Skyfall',({orb,lane,rage,turn})=>{
      // Cycle a pair of different plane hazards even in the first phase.
      const cycle=['push','flood','grasp','magma','briar']
      const pick=i=>cycle[(turn+i)%cycle.length]
      orb(0,0,53,pick(0))
      lane(-172,108,172,108,24,pick(1))
      if(rage) orb(-120,-80,47,pick(2))
    }]
  }
  function reachable(pl,exit,wind) {
    // Allow 400 ms to react, then steer toward the exit each frame. A wall
    // can stop one axis while the other slides, even between open samples.
    const dt=1/60,reaction=.4,frames=Math.round((wind-reaction)/dt)
    const base=pl.creature.spd*pl.S.spd*1.68*G.DevMode.values.playerSpeed
    const p={x:pl.x,y:pl.y,r:pl.r,hover:pl.hover,snagImmune:pl.snagImmune}
    if(pl.snag?.left>reaction) p.snag={...pl.snag,left:pl.snag.left-reaction}
    for(let i=0;i<frames;i++) {
      const {x,y}=p,dx=exit.x-x,dy=exit.y-y,d=Math.hypot(dx,dy)
      const terrain=G.Hazards.movement(p,dt)
      const chill=pl.chill>reaction+i*dt ? .68 : 1
      const speed=base*Math.min(chill,terrain?.speed??1,G.Environment.speed(p))
      if(d<=Math.max(1,speed*dt/2)) return true
      G.World.move(p,(speed*(dx/d)+(terrain?.x??0))*dt,(speed*(dy/d)+(terrain?.y??0))*dt)
      if(p.x===x && p.y===y) return false
    }
    return Math.hypot(exit.x-p.x,exit.y-p.y)<=1
  }
  function safePoint(pl,marks,wind) {
    // Keep the original corridors and dead-end fallback. If a promising
    // corridor fails the walk, also try the angles between the 16 rays.
    let best=pl,score=Infinity,bearings=16
    for(let i=0;i<bearings;i++) {
      const a=(i%16+(i<16?0:.5))*tau/16,dx=Math.cos(a),dy=Math.sin(a)
      for(let d=0;d<=96;d+=8) {
        const p={x:pl.x+dx*d,y:pl.y+dy*d,r:pl.r+6}
        if(!pl.hover && !G.World.floor(p.x,p.y)) break
        const hits=marks.filter(f=>covers(f,p)).length
        if(hits>score || (hits===score && d!==96)) continue
        if(d && !reachable(pl,p,wind)) {
          bearings=32
          break
        }
        if(!hits) return p
        best=p;score=hits
      }
    }
    return best
  }
  function covers(f,p) {
    return f.to?G.Combat.segment(f,f.to,p,f.r*2):Math.hypot(f.x-p.x,f.y-p.y)<=f.r+p.r
  }
  function cast(e,pl,mark) {
    const [name,figure]=figures[e.dex],rage=e.phase===2
    const angle=Math.atan2(pl.y-e.y,pl.x-e.x),cos=Math.cos(angle),sin=Math.sin(angle)
    const point=(x,y)=>({x:pl.x+cos*x-sin*y,y:pl.y+sin*x+cos*y})
    const marks=[],wind=e.signature.timing?.figure[e.phase-1]??(rage?1.45:1.8)
    const orb=(x,y,r,effect)=>marks.push({...point(x,y),r,effect})
    const lane=(x,y,u,v,r,effect)=>marks.push({...point(x,y),to:point(u,v),r,effect})
    const ray=(a,l,h,r,effect)=>lane(Math.cos(a)*l,Math.sin(a)*l,Math.cos(a)*h,Math.sin(a)*h,r,effect)
    const turn=e.turn||0
    e.turn=turn+2
    figure({lane,orb,ray,rage,turn})
    const exit=safePoint(pl,marks,wind)
    const strike={name,exit,wind,at:e.age+wind,hit:false,marks:marks.filter(f=>!covers(f,exit))}
    // In a sealed pocket all strokes may cover the only exit. Announce
    // one offset impact instead of forcing a hit or casting an empty figure.
    if(!strike.marks.length) strike.marks.push({...point(112,0),r:34,effect:marks[0].effect})
    e.figure=strike
    e.pattern=name
    e.anim.play('Attack')
    strike.marks=strike.marks.filter(f=>mark(e,f,f.r,{wind,figure:strike,to:f.to,fall:!f.to,effect:f.effect}))
    e.cool=e.lock=wind
    G.Audio.warning()
  }
  // Only stamped shapes affect the ground, and only for this recovery.
  const terrainColors={ice:'#c5faff',flood:'#4ccfff',briar:'#84dc6b',fissure:'#ffc066'}
  function terrain(e,p,dt) {
    if(!e.exposed || !e.figure || G.Wilderness.guards(e)) return
    for(const f of e.figure.marks) {
      if(!covers(f,p)) continue
      if(f.effect==='ice') {
        const [x,y]=G.U.norm(p.motion?.x||0,p.motion?.y||0)
        p.vx+=x*dt*410;p.vy+=y*dt*410
      }
      if(['briar','flood','fissure'].includes(f.effect)) p.chill=Math.max(p.chill,.15)
    }
  }
  function terrainArt(c,e) {
    if(!e.figure) return
    const {exit,marks}=e.figure
    if(e.dex===11 && !e.exposed) {
      c.beginPath();c.arc(exit.x,exit.y,15,0,tau)
      c.fillStyle='#fff7ac69';c.fill()
      G.Danger.outline(c,'#fffdd7',3)
      c.fillRect(exit.x-3,exit.y-59,6,56)
    }
    if(!e.exposed) return
    for(const f of marks) {
      const color=terrainColors[f.effect]
      if(!color) continue
      c.save()
      c.lineCap='round'
      c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.to?.x??f.x,f.to?.y??f.y)
      c.lineWidth=f.r*2;c.strokeStyle=color+'55';c.stroke()
      c.setLineDash([7,7]);c.lineWidth=5;c.strokeStyle=color;c.stroke()
      c.restore()
    }
  }
  return {cadence,dueAt,lastAt,locked,retime,spawnStep,retreat,cast,terrain,terrainArt,figures,covers}
})()
