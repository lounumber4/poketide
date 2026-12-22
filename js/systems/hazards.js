G.Hazards = (() => {
  const tau=Math.PI*2, zones=[]
  const themes={
    w:{name:'Solar Spear',color:'#ffd875'},
    u:{name:'Riptide Geyser',color:'#63d8ff'},
    b:{name:'Mire Eruption',color:'#c57dff'},
    r:{name:'Lava Fissure',color:'#ff7847'},
    g:{name:'Thorn Burst',color:'#76ea8d'}
  }
  const hostile={name:'Danger',color:'#ff796a'}
  let anchor,campTime,nextSurge,ambient,nextDodge
  function resetAnchor(pl) {
    anchor={x:pl.x,y:pl.y}
    campTime=0
    nextSurge=2.2
  }
  function clear() {
    zones.length=0
    resetAnchor(G.Game.player)
    ambient=6.2
    nextDodge=0
  }
  function zone(pl,x,y,r,dmg,key,wind=1.3) {
    zones.push({x,y,r,dmg,key,wind,age:0,theme:themes[key]||hostile,planeHazard:!!key,
      entered:G.U.dist2(x,y,pl.x,pl.y)<=r*r})
    G.Audio.warning()
  }
  function detonate(z,pl,hit) {
    const {x,y,r,theme,key,dmg}=z, dx=pl.x-x,dy=pl.y-y
    G.Audio.detonate()
    G.FX.ring(x,y,6,r,theme.color,.32,5)
    G.FX.sparks(x,y,theme.color,16,r*3.4)
    G.FX.shake(1.4,dx,dy)
    if(key==='w') G.FX.line(x,y-185,x,y,theme.color,22)
    if(!hit || !pl.hurt(dmg,null,z)) return
    switch(key) {
      case 'u': pl.chill=Math.max(pl.chill,1.1); break
      case 'b':
        if(pl.venom<1.6) {
          pl.venom=1.6
          pl.venomRate=dmg*.16
        }
        break
      case 'r': {
        const a=Math.atan2(dy,dx)
        pl.vx+=Math.cos(a)*170
        pl.vy+=Math.sin(a)*170
        break
      }
      case 'g':
        pl.chill=Math.max(pl.chill,.85)
        G.FX.ring(pl.x,pl.y,32,8,theme.color,.4)
        break
    }
  }
  function update(dt,pl,st) {
    // Resolve the whole volley before crediting a dodge between adjacent rings.
    let dodged=false,inside=false
    for(let i=zones.length-1;i>=0;i--) {
      const z=zones[i],d=G.U.dist(pl.x,pl.y,z.x,z.y)
      if(d<=z.r) z.entered=true
      if((z.age+=dt)<z.wind) continue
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
    if(pl.dead) return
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
  }

  function lane(c,x,y,a,length,width,k) {
    c.save()
    c.translate(x,y); c.rotate(a)
    c.fillStyle='#260d19aa'; c.fillRect(0,-width/2-2,length,width+4)
    c.fillStyle='#ff604755'; c.fillRect(0,-width/2,length*k,width)
    c.strokeStyle='#ff8e64'; c.lineWidth=2
    c.strokeRect(0,-width/2,length,width)
    c.strokeStyle='#fff6ce'
    c.beginPath()
    for(let i=length-10;i>0;i-=40) {
      c.moveTo(i-6,-5); c.lineTo(i,0); c.lineTo(i-6,5)
    }
    c.stroke()
    c.restore()
  }
  function draw(c) {
    const reduced=G.Settings.get('reduceMotion')
    for(const z of zones) {
      const {x,y,r,key,theme}=z, col=theme.color,k=z.age/z.wind
      const pulse=reduced?0:Math.sin(k*16)
      c.save()
      c.translate(x,y)
      // Draw the hit radius at full height, unlike decorative ground ellipses.
      c.beginPath(); c.arc(0,0,r,0,tau)
      c.fillStyle='#180b21aa'; c.fill()
      c.strokeStyle='#130c1a'; c.lineWidth=7; c.stroke()
      c.strokeStyle=col; c.lineWidth=3; c.stroke()
      c.beginPath(); c.arc(0,0,r*k,0,tau)
      c.fillStyle=col+'50'; c.fill()
      c.strokeStyle=col+'bc'; c.lineWidth=2; c.stroke()
      c.beginPath(); c.arc(0,0,r-6,-tau/4,tau*(k-.25))
      c.strokeStyle='#fff6de'; c.lineWidth=3; c.stroke()
      c.fillStyle=col
      for(let i=0;i<12;i++) {
        c.rotate(tau/12)
        c.fillRect(-1,r-4,2,7)
        if(i%3===0) {
          c.beginPath()
          c.moveTo(-6,r+9); c.lineTo(6,r+9); c.lineTo(0,r-2)
          c.closePath(); c.fill()
        }
      }
      c.strokeStyle=col
      c.beginPath(); c.arc(0,0,15+pulse*2,0,tau); c.stroke()
      // Each plane leaves a distinct silhouette at the center of the warning.
      c.lineWidth=3
      c.beginPath()
      if(key==='u') {
        c.arc(0,0,10,0,5); c.arc(0,0,5,5,10)
      } else if(key==='r') {
        c.moveTo(4,-11); c.lineTo(-5,1); c.lineTo(4,-1); c.lineTo(-4,11)
      } else if(key==='b') {
        c.arc(0,-2,7,0,tau); c.moveTo(-4,9); c.lineTo(4,9)
      } else {
        if(key==='g') c.rotate(tau/8)
        for(let i=0;i<4;i++) {
          c.rotate(tau/4)
          c.moveTo(0,4); c.lineTo(0,11)
          if(key==='g') c.lineTo(5,6)
        }
      }
      c.stroke()
      c.restore()
    }
  }
  return {clear,update,zone,draw,lane,themes,zones,get campTime(){return campTime}}
})()
