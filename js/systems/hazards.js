G.Hazards = (() => {
  const zones=[], aftermath=[]
  const themes={
    w:{name:'Sunken Sands',color:'#ffd875',life:3,speed:.8,pull:14},
    u:{name:'Riptide Geyser',color:'#63d8ff',life:.85},
    b:{name:'Mire Grasp',color:'#c57dff',life:1,snag:.45,speed:.65,pull:24},
    r:{name:'Cinderfall',color:'#ff7847',life:1.2},
    g:{name:'Briar Snare',color:'#76ea8d',life:1,snag:.65,speed:.28,pull:0}
  }
  const hostile={name:'Danger',color:G.Danger.crimson}
  let anchor,campTime,nextSurge,ambient,nextDodge
  function resetAnchor(pl) {
    anchor={x:pl.x,y:pl.y}
    campTime=0
    nextSurge=2.2
  }
  function clear() {
    zones.length=aftermath.length=0
    resetAnchor(G.Game.player)
    ambient=6.2
    nextDodge=0
  }
  function clearCourt(d) {
    for(const list of [zones,aftermath]) for(let i=list.length-1;i>=0;i--) {
      const z=list[i]
      if(G.U.dist(z.x,z.y,d.anchor.x,d.anchor.y)<=d.radius+z.r) list.splice(i,1)
    }
    if(d.p.snag) release(d.p)
    d.p.sandTime=0
    resetAnchor(d.p)
  }
  function zone(pl,x,y,r,dmg,key,wind=1.3,types,sourceName) {
    const d=G.Game.st.encounter
    if(d && !d.plan.openWorld && G.U.dist(x,y,d.anchor.x,d.anchor.y)<=d.radius+r) return
    zones.push({x,y,r,dmg,key,wind,types,sourceName,age:0,theme:themes[key]||hostile,planeHazard:!!key,
      entered:G.U.dist2(x,y,pl.x,pl.y)<=r*r})
    G.Audio.warning()
  }
  function detonate(z,pl,hit) {
    const {x,y,r,theme,key,dmg}=z, dx=pl.x-x,dy=pl.y-y
    G.Audio.detonate()
    if(z.planeHazard) {
      G.Audio.environment(G.Game.st.plane.sound)
      z.elapsed=0
      aftermath.push(z)
    } else {
      G.FX.impact.ring(x,y,6,r,theme.color,.32,5)
      G.FX.hostile.sparks(x,y,theme.color,16,r*3.4)
    }
    G.FX.shake(1.4,dx,dy)
    if(!hit || !pl.hurt(dmg,null,z)) return
    if(theme.snag && !pl.snag && pl.snagImmune<=1e-9 && !G.Game.st.landing)
      pl.snag={zone:z,left:theme.snag}
    switch(key) {
      case 'u': pl.chill=Math.max(pl.chill,1.1); break
      case 'b':
        if(pl.venom<1.6) {
          pl.venom=1.6
          pl.bossVenom=false
          pl.venomTypes=[key]
          pl.venomRate=dmg*.16
        }
        break
      case 'r': {
        const a=Math.atan2(dy,dx)
        pl.vx+=Math.cos(a)*170
        pl.vy+=Math.sin(a)*170
        break
      }
    }
  }
  // Only one patch can pull or tick, even where camp volleys overlap.
  function sandAt(pl) {
    if(G.BossItems.is(pl,'tide')) return
    for(const z of aftermath)
      if(z.key==='w' && G.U.dist2(z.x,z.y,pl.x,pl.y)<=z.r*z.r) return z
  }
  function release(pl) {
    pl.snag=null
    pl.snagImmune=1.6
  }
  function escapeNeeded(pl) {
    // Give back steering before the player reaches another warning, even
    // if a zoner cast it after our last update. Boss warnings take priority.
    return G.Game.st.landing || zones.some(z=>G.U.dist2(z.x,z.y,pl.x,pl.y)<=(z.r+pl.r+40)**2)
  }
  // The pull is a local velocity, never added to persistent knockback.
  function movement(pl,dt) {
    pl.snagImmune=Math.max(0,pl.snagImmune-dt)
    if(pl.snag && escapeNeeded(pl)) release(pl)
    const z=pl.snag?.zone || sandAt(pl)
    if(!z || G.Game.st.landing || G.Wilderness.guards(z)) return
    if(pl.snag) {
      pl.snag.left-=dt
      if(pl.snag.left<=1e-9) release(pl)
    }
    const dx=z.x-pl.x, dy=z.y-pl.y
    const k=z.theme.pull/Math.max(8,Math.hypot(dx,dy))
    return {speed:z.theme.speed,x:dx*k,y:dy*k}
  }
  function linger(dt,pl) {
    for(let i=aftermath.length-1;i>=0;i--) {
      const z=aftermath[i]
      if((z.elapsed+=dt)+1e-9>=z.theme.life) aftermath.splice(i,1)
    }
    const sand=sandAt(pl)
    if(!sand) {pl.sandTime=0; return}
    pl.sandTime+=dt
    if(pl.sandTime+1e-9>=.75) {
      pl.sandTime-=.75
      pl.sandTick(sand.dmg*.1)
    }
  }
  function update(dt,pl,st) {
    linger(dt,pl)
    // Resolve the whole volley before crediting a dodge between adjacent rings.
    let dodged=false,inside=false
    for(let i=zones.length-1;i>=0;i--) {
      const z=zones[i],d=G.U.dist(pl.x,pl.y,z.x,z.y)
      if(d<=z.r) z.entered=true
      if((z.age+=dt)+1e-9<z.wind) continue
      zones.splice(i,1)
      if(d<=z.r) inside=true
      else if(z.entered && d>z.r+pl.r) dodged=true
      detonate(z,pl,d<=z.r)
    }
    if(dodged && !inside && st.time>=nextDodge &&
       G.FX.callout(pl.x,pl.y-pl.bodyH,'DODGED!','#9fffe1')) {
      nextDodge=st.time+1.2
      G.FX.sparks(pl.x,pl.y,'#9fffe1',6,110)
    }
    // Monster casts use the same warning renderer as environmental zones.
    if(st.encounter) {resetAnchor(pl);return}
    if(pl.dead || st.arena) return
    if(G.U.dist2(pl.x,pl.y,anchor.x,anchor.y)>56**2) resetAnchor(pl)
    else campTime+=dt
    const key=st.plane.color.toLowerCase(),dmg=(10+st.time/45)*(key==='r'?1.3:1)
    if(campTime>=nextSurge) {
      nextSurge+=1.5
      zone(pl,pl.x,pl.y,65,dmg,key)
      if(campTime>=4.5) {
        const a=nextSurge*2.4
        for(const offset of [-98,98])
          zone(pl,pl.x+Math.cos(a)*offset,pl.y+Math.sin(a)*offset,57,dmg,key)
      }
    }
    if((ambient-=dt)<=0) {
      ambient=6.2-1.7*Math.min(1,st.time/900)
      // Lock in a point on the current path. Never track the player after casting.
      const {x:vx,y:vy}=pl.motion
      const a=Math.hypot(vx,vy)>10?Math.atan2(vy,vx):st.time
      const lead=G.U.clamp(Math.hypot(vx,vy)*1.24,110,270)
      const x=pl.x+Math.cos(a)*lead,y=pl.y+Math.sin(a)*lead
      zone(pl,x,y,60,dmg,key,1.35)
      if(st.time>60) {
        const side=Math.sin(st.time)>0?124:-124
        zone(pl,x-Math.sin(a)*side,y+Math.cos(a)*side,56,dmg,key,1.35)
      }
    }
    if(pl.snag && escapeNeeded(pl)) release(pl)
  }

  function lane(c,x,y,a,length,width,k) {
    const {crimson,light}=G.Danger,r=width/2
    c.save()
    c.translate(x,y); c.rotate(a)
    c.beginPath(); c.roundRect(-r,-r,length+width,width,r)
    c.fillStyle=crimson+'36'; c.fill()
    G.Danger.outline(c)
    c.clip()
    c.fillStyle=crimson+'55'; c.fillRect(-r,-r,(length+width)*k,width)
    c.beginPath()
    for(let i=length-10;i>0;i-=40) {
      c.moveTo(i-6,-5); c.lineTo(i,0); c.lineTo(i-6,5)
    }
    G.Danger.outline(c,light,2)
    c.restore()
  }
  function ground(c) {
    const reduced=G.Settings.get('reduceMotion')
    for(const z of aftermath) G.HazardArt.paint(c,z,reduced)
    for(const z of zones) if(z.planeHazard) G.HazardArt.paint(c,z,reduced)
  }
  function draw(c) {
    for(const z of aftermath) if(z.key==='w') G.HazardArt.rim(c,z)
    for(const z of zones) if(!z.planeHazard) G.HazardArt.rim(c,z)
  }
  return {clear,clearCourt,update,zone,ground,draw,lane,movement,themes,zones,aftermath,get campTime(){return campTime}}
})()
