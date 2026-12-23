// Shared encounter rules. All timers belong to the current run or a single boss.
G.BossEncounter = (() => {
  const tau=Math.PI*2
  const dueAt=(st,i)=>st.bossTimes?.[i]??G.Enemies.BOSS_SLOTS[i]?.at
  const lastAt=st=>dueAt(st,G.Enemies.BOSS_SLOTS.length-1)
  // A committed landing and every living boss share one reward lock.
  const locked=st=>!!st.landing || G.EnemyMgr.list.some(e=>e.boss&&!e.dead)
  // Move only future warnings. A committed landing and the final grace
  // minute run on the ordinary simulation clock even when the rate changes.
  function retime(st,oldRate,rate) {
    if(oldRate===rate || st.boss===G.Enemies.BOSS_SLOTS.length) return
    st.bossTimes=G.Enemies.BOSS_SLOTS.map((_,i)=>{
      const due=dueAt(st,i)
      return i<st.boss?due:st.time+Math.max(0,due-st.time)*oldRate/rate
    })
  }
  function spawnStep(st,dt) {
    const due=dueAt(st,st.boss)
    if(st.time+1e-9>=due || locked(st)) {
      st.lastBossTime=st.time
    }
    // The final minute also has the densest underlying wave.
    const pace=st.time+1e-9>=lastAt(st) ? .30 : .32
    st.spawnPace=st.lastBossTime==null?1:G.U.lerp(pace,1,G.U.clamp((st.time-st.lastBossTime)/5,0,1))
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
  const figures={
    10:['Briar Crown',({orb})=>{
      orb(0,0,49)
      for(let i=-2;i<=2;i++) orb(116-32*i*i,i*84,36)
    }],
    11:['Halo of Judgment',({ray,ring})=>{
      ring(6,172,26)
      for(let i=0;i<4;i++) ray(i*tau/4,0,140,16)
    }],
    17:['Gale Talons',({lane})=>{
      for(let i=-1;i<=1;i++) lane(-215,i*144,215,i*78,20)
    }],
    24:['Glass Labyrinth',({lane,orb})=>{
      orb(0,0,42)
      for(const i of [-1,1]) for(const j of [-1,1]) lane(i*168,0,0,j*168,14)
    }],
    30:['Forked Thunder',({lane})=>{
      for(let i=-2;i<2;i++) lane(108*i,i%2*96,108*(i+1),(i+1)%2*96,23)
      lane(0,0,80,-160,16)
    }],
    37:['Sunken Court',({orb,lane})=>{
      for(const s of [-1,1]) for(const i of [-1,0,1]) orb(i*125,105*s,38)
      lane(-188,0,188,0,17)
    }],
    43:['Crimson Waltz',({ray,ring})=>{
      ring(3,185,42)
      for(let i=0;i<3;i++) ray(i*tau/3,-196,196,13)
    }],
    50:['Caldera Fall',({orb})=>{
      orb(0,0,62)
      for(let i=1;i<=7;i++) orb(Math.cos(2.4*i)*i*32,Math.sin(2.4*i)*i*32,21+3*i)
    }],
    56:['Solar Wings',({lane})=>{
      lane(-165,0,165,0,16)
      for(const s of [-1,1]) for(let i=0;i<3;i++) lane(86-i*81,s*39,28-i*100,s*(230-i*48),15)
    }],
    63:['Worldsplitter',({lane,orb})=>{
      orb(0,0,54)
      for(const s of [-1,1]) {
        lane(0,0,68,s*138,25)
        lane(68,s*138,-38,s*255,19)
        lane(68,s*138,202,s*212,14)
      }
    }],
    69:['Hunting Pack',({orb,lane})=>{
      orb(0,0,38)
      for(const s of [-1,1]) for(const j of [-1,1]) lane(j*180,s*155,j*52,s*67,22)
    }],
    113:['Axis of Stars',({lane,ray})=>{
      for(const s of [-1,1]) lane(-325,s*128,325,s*128,20)
      for(const a of [-.7,.7]) ray(a,-320,320,16)
    }],
    114:['Skyfall',({ring,orb})=>{
      orb(0,0,58)
      ring(5,144,34)
      ring(10,263,28,tau/20)
    }]
  }
  function safePoint(pl,marks) {
    // A 96-unit cardinal exit takes .96 s even chilled (147.2 * .68).
    // Prefer a corridor that preserves every stroke. In a dead end omit
    // only the marks covering the best reachable exit, including the feet.
    let best=pl,score=Infinity
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      for(let d=0;d<=96;d+=8) {
        const p={x:pl.x+dx*d,y:pl.y+dy*d,r:pl.r+6}
        if(!pl.hover && !G.World.floor(p.x,p.y)) break
        const hits=marks.filter(f=>covers(f,p)).length
        if(!hits) return p
        if(hits<score || (hits===score && d===96)) {best=p;score=hits}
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
    const marks=[],wind=rage?1.45:1.8
    const orb=(x,y,r)=>marks.push({...point(x,y),r})
    const lane=(x,y,u,v,r)=>marks.push({...point(x,y),to:point(u,v),r})
    const ray=(a,l,h,r)=>lane(Math.cos(a)*l,Math.sin(a)*l,Math.cos(a)*h,Math.sin(a)*h,r)
    function ring(n,d,r,offset=0) {
      for(let i=0;i<n;i++) orb(d*Math.cos(offset+i*tau/n),d*Math.sin(offset+i*tau/n),r)
    }
    figure({lane,orb,ray,ring})
    const exit=safePoint(pl,marks)
    const strike={name,exit,wind,at:e.age+wind,hit:false,marks:marks.filter(f=>!covers(f,exit))}
    e.figure=strike
    e.pattern=name
    e.anim.play('Attack')
    for(const f of strike.marks)
      mark(e,f,f.r,{wind,figure:strike,to:f.to,fall:!f.to})
    e.cool=e.lock=wind+1.65
    G.Audio.warning()
  }
  function update(e) {
    if(!e.figure || e.age<e.figure.at) return
    if(!e.exposed) {
      e.exposed=true
      e.shield=0
      G.Audio.detonate()
      G.FX.sparks(e.x,e.y-e.bodyH*.5,'#fff2a3',16,300)
    }
    if(e.age>=e.figure.at+1.6) {
      e.exposed=false
      e.figure=null
    }
  }
  return {dueAt,lastAt,locked,retime,spawnStep,retreat,cast,update,figures,covers}
})()
