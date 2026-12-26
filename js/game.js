G.FXMarker = function(c,x,y,r,col) {
  c.strokeStyle=col
  c.lineWidth=2
  c.beginPath()
  c.ellipse(x,y,r,r*.65,0,0,Math.PI*2)
  c.stroke()
}

G.Game = (() => {
  const canvas=document.querySelector('#field'), c=canvas.getContext('2d')
  let pl,st,active=false
  function clearCombat() {
    G.Encounters.reset(st)
    if(pl) G.BossItems.clear(pl)
    G.EnemyMgr.list=[]
    G.Projectiles.clear()
    G.Combat.clear()
    G.FX.clear()
  }
  function battle(plane) {
    return {plane,remains:[],peakDepth:1,time:0,spawn:0,boss:0,bossChests:0,landing:null,drops:[],hearts:[],rewards:[],falls:[],impact:0,
      enemyFields:[],formationCount:0,nextFormation:31,grants:0,bankedXp:0,orbs:0}
  }
  // A rehearsal uses the same renderer and transient pools, but never arms
  // the run loop, creates a record or opens the run HUD.
  function reset(dex,plane,demo) {
    active=false
    clearCombat()
    G.World.reset(plane,demo?43:undefined)
    pl=new G.Player(dex,plane)
    st=battle(plane)
    if(demo) st.demo=demo
    G.Hazards.clear()
    G.Chests.reset(plane)
    canvas.hidden=false
  }
  function start(dex,plane) {
    reset(dex,plane)
    G.Audio.sync()
    G.Records.init(st,pl)
    if(G.DevMode.sandbox) G.DevMode.markRun(st)
    G.UI.resume()
  }
  function preview(demo) {
    reset(demo.dex,demo.plane,demo)
  }
  function practice(plane,hero,monster) {
    active=false
    G.Encounters.reset(st)
    const arena=G.Bestiary.create(plane,hero,monster)
    G.World.reset(plane,undefined,true)
    restartDuel(false,arena)
    G.Chests.reset(plane)
    canvas.hidden=false
    G.UI.resume()
  }
  function restartDuel(keepVitals=false,arena=st.arena) {
    const previous=pl
    clearCombat()
    st={...battle(arena.plane),arena}
    pl=G.Bestiary.player(arena)
    if(keepVitals) {
      pl.hp=previous.hp
      pl.ultimate.charge=previous.ultimate.charge
      pl.souls=previous.souls
      pl.wisps=previous.wisps
    }
    G.Hazards.clear()
    arena.bounds=G.ArenaFloor.bounds(viewport())
    G.Bestiary.spawn(arena,pl)
  }
  function leavePractice() {
    if(!st?.arena) return
    active=false
    G.Audio.sync()
    G.Input.reset()
    clearCombat()
    G.Hazards.clear()
    canvas.hidden=true
    st=pl=null
  }
  function trackDepth(depth,dt=0) {
    if(st.demo || st.arena) return
    G.Records.depth(st,depth,dt)
    st.peakDepth=Math.max(st.peakDepth,depth)
    if(depth<=(G.DB.save.bestDepthByPlane[st.plane.id]||0)) return
    const {unlockedPlane}=G.Regions.recordDepth(st.plane.id,depth)
    if(unlockedPlane) st.unlockedPlane=unlockedPlane
  }
  function finish() {
    if(!st || st.demo || st.over || (!pl.dead && pl.hp>0)) return
    if(st.arena) return G.Bestiary.loss(st.arena)
    pl.hp=0
    pl.dead=true
    G.BossItems.clear(pl)
    pl.rush=null
    st.over=true
    G.Encounters.reset(st)
    st.remains.length=0
    st.hearts.length=0
    st.landing=st.echo=st.puzzle=null
    st.grants=st.bankedXp=0
    st.falls.length=st.rewards.length=st.impact=0
    active=false
    trackDepth(G.Chests.depthLevel(Math.hypot(pl.x,pl.y)))
    st.entry=G.Records.settle(st,pl)
    G.UI.end(false,G.Eco.settle(pl,st,st.firstClear))
  }
  function surrender() {
    if(!st || st.demo || st.over) return
    st.surrendered=true
    pl.hp=0
    finish()
  }
  function collect(dt,locked) {
    G.Hearts.collect(st,pl,dt)
    // Very fast builds can outrun the magnet. Collect overflow at the
    // same rate and with the same boss lock as an ordinary pickup.
    for(let i=st.drops.length-1;i>=0;i--){
      const d=st.drops[i],dist=Math.hypot(d.x-pl.x,d.y-pl.y)
      if(d.burst>0) {
        d.burst-=dt
        d.x+=dt*d.vx*d.burst
        d.y+=dt*d.vy*d.burst
        continue
      }
      if(dist<22 || st.drops.length>256) {
        // Only boss drops carry bonus, including all ten burst shards.
        const xp=d.value*pl.S.xp*(d.bonus?G.DevMode.values.bossXp:1.3*G.DevMode.values.enemyXp)
        if(locked) st.bankedXp+=xp
        else pl.xp+=xp
        G.Audio.pickup(d.bonus)
        G.FX.sheet(pl.x,pl.y,'popxp')
        st.drops.splice(i,1)
      } else if(d.bonus || dist<215*pl.S.pickup || st.drops.length>140) {
        const k=Math.min(1,dt*(G.BossItems.is(pl,'gale')?990:d.bonus?700:480)/dist)
        d.prevX=G.U.damp(d.prevX??d.x,d.x,13,dt)
        d.prevY=G.U.damp(d.prevY??d.y,d.y,13,dt)
        d.x+=(pl.x-d.x)*k; d.y+=(pl.y-d.y)*k
      } else d.prevX=d.prevY=undefined
    }
  }
  function aftermath(dt) {
    for(const f of st.falls) {
      f.age+=dt
      f.boss.anim.update(dt)
    }
    while(st.falls.length && st.falls[0].age>=st.falls[0].duration) {
      const boss=st.falls.shift().boss
      // A player kiting one boss forever can still kill reinforcements.
      if(st.rewards.length<8) st.rewards.push(boss.c.name)
      else pl.earnGold(boss.goldDrop)
    }
  }
  function advance() {
    if(st.grants>0) st.grants--
    else pl.xp-=pl.need
    pl.levelUp()
  }
  function offerReward() {
    if(st.puzzle || st.falls.length) return false
    if(!st.bankedXp && !st.rewards.length && !st.grants && pl.xp<pl.need) return false
    if(G.BossEncounter.locked(st)) return false
    // Resolve every chest in kill order. Closing a picker resumes here
    // before the world advances, including grants from the chosen relic.
    if(st.rewards.length) {
      st.bossChests++
      const evolution=G.LevelUp.evolution(pl,st)
      st.slain=st.rewards.shift()
      G.UI.shop(true,null,evolution)
      return true
    }
    pl.xp+=st.bankedXp
    st.bankedXp=0
    if(st.grants>0 || pl.xp>=pl.need) {
      advance()
      G.UI.level()
      return true
    }
    return false
  }
  function tick(dt,axis) {
    if(!active || G.DevMode.paused) return
    if(dt>1/60+1e-9 && (st.encounter || (!st.arena && st.time+dt>=G.BossEncounter.dueAt(st,st.boss)))) {
      while(dt>1e-9 && active) {
        const step=Math.min(dt,1/60)
        tick(step,axis)
        dt-=step
      }
      return
    }
    if(st.arena) return G.Bestiary.tick(dt,axis,pl,st)
    if(pl.dead || pl.hp<=0) return finish()
    const moving=axis[0] || axis[1]
    const escaping=st.puzzle && moving && G.Wilderness.cancel()
    if(!escaping && offerReward()) return
    st.time+=dt
    aftermath(dt)
    G.Spawner.schedule(dt,pl,st)
    pl.update(dt,axis)
    trackDepth(G.Chests.depthLevel(Math.hypot(pl.x,pl.y)),dt)
    G.Environment.update(dt,pl,st)
    if(st.puzzle) G.Wilderness.hold(pl,st.puzzle)
    if(!pl.dead) G.Hazards.update(dt,pl,st)
    if(pl.dead) return finish()
    G.BossItems.tick(pl,dt)
    G.Spawner.update(dt,pl,st)
    if(st.puzzle && G.BossEncounter.locked(st)) G.Wilderness.cancel()
    if(pl.dead) return finish()
    G.Combat.tick(dt,pl)
    if(st.shoals || st.encounter?.plan.water) G.Shoals.wade(pl,dt)
    if(st.shoals) {
      for(const e of G.EnemyMgr.list) G.Shoals.wade(e,dt)
    }
    if(pl.dead) return finish()
    G.FX.tick(dt)
    G.BossEffects.track(st,pl,dt)
    G.Audio.update(st.plane,st)
    const locked=G.BossEncounter.locked(st)
    collect(dt,locked)
    G.BossItems.advance(pl,dt)
    if(st.titanSlain && !st.firstClear && !G.EnemyMgr.list.some(e=>e.boss&&!e.ascended&&!e.dead)) {
      st.firstClear=true
      st.alerts.unshift('First Clear Achieved · Endless Continues!')
      G.Records.check(st,true)
    }
    G.Records.check(st)
    if(!locked && offerReward()) return
    if(!st.puzzle && !st.falls.length) G.Chests.update(pl,st,moving)
  }
  function dropTrail(d) {
    if(d.prevX!=null && !G.Settings.get('reduceMotion')) {
      const tint=G.U.TYPE_COLOR[d.bonus?'w':'u']
      const trail=c.createLinearGradient(d.prevX,d.prevY,d.x,d.y)
      trail.addColorStop(0,tint+'00')
      trail.addColorStop(.78,tint)
      trail.addColorStop(1,'#fffde4')
      c.save()
      c.beginPath()
      c.moveTo(d.prevX,d.prevY); c.lineTo(d.x,d.y)
      c.strokeStyle=trail
      c.lineWidth=3; c.stroke()
      c.lineWidth=8; c.globalAlpha*=.32; c.stroke()
      c.restore()
    }
  }
  // The first equipped spell keeps its silhouette above supporting weapons.
  function effects(x,y,w,h) {
    const opacity=G.Settings.get('effectOpacity')
    c.save()
    c.globalAlpha=.36
    G.World.ambient(c,w,h,st.time)
    for(const d of st.drops) dropTrail(d)
    c.globalAlpha*=G.Settings.get('dangerOpacity')
    G.FX.drawHostile(c)
    c.globalAlpha=opacity*.45
    if(active && G.FX.flash) {
      c.fillStyle='rgba(255,212,97,'+G.FX.flash+')'
      c.fillRect(x,y,w,h)
    }
    G.Combat.drawTrails(c)
    G.FX.draw(c)
    c.globalAlpha=opacity*.7
    G.Combat.drawWeapon(c,false)
    c.globalAlpha=opacity
    G.Combat.drawWeapon(c,true)
    c.restore()
  }
  function viewport(width=globalThis.innerWidth||900,height=globalThis.innerHeight||570) {
    if(st?.arena) return G.ArenaFloor.viewport(width,height)
    const scale=st?.encounter?Math.max(.58,Math.min(width/1050,height/(st.encounter.plan.framing?.height??785))):
      Math.max(.58,Math.min(width/900,height/570))
    return {w:Math.round(width/scale),h:Math.round(height/scale)}
  }
  function draw() {
    if(canvas.hidden || !pl) return
    const {w,h,panY=st.panY||0}=st.demo?st.demo.viewport():viewport()
    if(canvas.width!==w||canvas.height!==h) {canvas.width=w; canvas.height=h}
    c.imageSmoothingEnabled=false
    const [dx,dy]=G.FX.offset()
    const tremor=G.BossEffects.tremor(st)
    const {arena}=st
    if(arena) arena.bounds=G.ArenaFloor.bounds({w,h})
    const x=Math.round((arena?0:pl.x)-w/2+(st.panX||0)+dx+tremor*Math.sin(st.time*42))
    const y=Math.round((arena?-40:pl.y)-h/2+panY+dy+tremor*Math.cos(st.time*36))
    c.setTransform(1,0,0,1,-x,-y)
    G.World.draw(c,x,y,w,h)
    G.Plains.light(c,st,pl,x,y,w,h)
    if(st.shoals) G.Shoals.light(c,st,x,y,w,h)
    if(st.fen) G.Bog.light(c,st,x,y,w,h)
    if(st.peaks) G.Caldera.light(c,st,x,y,w,h)
    if(st.forest) G.Grove.light(c,st,x,y,w,h)
    if(arena) G.ArenaFloor.draw(c,arena,x,y,w,h)
    G.BossEffects.ground(c,st,pl,x,y,w,h)
    effects(x,y,w,h)
    if(pl.burst) G.BossItemArt.draw(c,pl)
    // Solid pickups and hazard artwork stay above even a full volley.
    for(const d of st.drops) G.VFX.draw(c,'shard',d.bonus?'w':'u',d.x,d.y,{scale:d.bonus?1.4:1,angle:Math.PI/2})
    const cost=arena?0:G.Chests.price(pl,st)
    if(!arena) G.Chests.draw(c,pl,cost,st.time)
    const danger=G.Settings.get('dangerOpacity')
    c.save()
    c.globalAlpha=danger
    if(st.landing) G.BossCombat.shadow(c,st.landing,st.time)
    G.Hazards.ground(c)
    if(!arena) G.Scenery.ground(c)
    c.restore()
    for(const heart of st.hearts) G.Hearts.draw(c,heart,st.time)
    c.save()
    c.globalAlpha=danger
    G.Tactics.ground(c,st)
    if(st.fen || st.peaks || st.forest) groundWarnings()
    G.EnemyMechanics.ground(c,st)
    G.BossRiteArt.ground(c,st)
    G.FX.drawImpacts(c)
    c.restore()
    if(st.encounter) G.PlainsArt.ground(c,st.encounter,x,y,w,h)
    for(const e of G.EnemyMgr.list) e.draw(c)
    // Keep narrow playable openings above large sprites, below the runner.
    st.encounter?.plan.art?.front(c,st.encounter)
    if(pl.rush) G.Combat.drawRush(c,pl)
    for(const f of st.falls) G.BossEffects.fall(c,f)
    pl.draw(c)
    G.Wilderness.halo(c,pl,st)
    if(pl.snag) G.HazardArt.bind(c,pl)
    if(!st.demo) {
      G.UI.hud()
      if(!arena && !st.puzzle && !st.falls.length && !st.encounter) G.Chests.drawCompass(c,x,y,w,h,pl,cost,st.time)
    }
    if(!arena) G.BossEffects.banner(c,st,pl,w,h)
    // Critical boundaries and airborne threats get the last combat pass.
    c.save()
    c.globalAlpha=danger
    if(!st.fen && !st.peaks && !st.forest) groundWarnings()
    else if(st.fen) G.EnemyMechanics.draw(c,st)
    G.Combat.drawHostileShots(c)
    c.restore()
    G.FX.drawLabels(c)
    if(!arena) G.MiniBoss.labels(c,x,y,w,h,st)
    if(st.encounter) G.PlainsArt.draw(c,st.encounter,x,y,w,h)
  }
  function groundWarnings() {
    for(const e of G.EnemyMgr.list) if(!e.dead && e.wind>0) e.drawWarning(c)
    G.Formations.draw(c,st.formation)
    if(!st.fen && !st.peaks && !st.forest) G.EnemyMechanics.draw(c,st)
    G.Combat.drawDanger(c)
    G.Hazards.draw(c)
    if(!st.arena) G.Scenery.danger(c)
    G.BossCombat.draw(c)
    if(st.landing) G.BossCombat.warning(c,st.landing,st.time,pl)
  }
  // Only the display clock dilates. Every system still receives the same
  // simulation delta, including movement, cooldowns and the landing timer.
  function frameStep(dt,axis) {
    if(!active || G.DevMode.paused) return
    // Keep drawing the opening HUD and reading input, without advancing
    // any combat clocks. The first movement also counts as acknowledgement.
    if(st.time<st.tipsUntil) {
      if(!axis[0] && !axis[1]) return
      st.tipsUntil=0
    }
    if(st.impact>0) {
      const hold=Math.min(dt,st.impact)
      st.impact-=hold
      if(!G.Settings.get('reduceMotion') && !st.landing) dt-=hold*(st.falls.length ? .72 : .9)
    }
    tick(dt,axis)
  }
  return {start,preview,practice,restartDuel,leavePractice,finish,surrender,tick,frameStep,draw,viewport,trackDepth,get player(){return pl},get st(){return st},
    get active(){return active && !G.DevMode.paused},set active(v){active=v;G.Audio.sync()},grantLevels(n){st.grants+=n}}
})()
