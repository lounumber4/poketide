// Simulation and foreground warnings share the same locked lanes. Only the
// atmosphere and surface animation interpolate. Combat samples the feet now.
G.Shoals=(()=>{
  const tau=Math.PI*2
  const swimmers=new Set([25,26,27,31,32,36,80,81,135,136,137,139,141,143,144,145,147,150,151,152,154])
  const safe=st=>!!(st.landing || st.echo || G.Wilderness.guards({key:'u'}))
  const periods=[Infinity,13,9,6.5]
  function wade(unit,dt) {
    const hero=unit===G.Game.player
    if(!hero && unit.c.hovering) return
    const zone=G.Environment.water(unit)
    unit.water=zone
    const depth=hero && G.BossItems.is(unit,'tide')?0:zone==='deep'?2:zone==='shallow'?1:0
    const target=depth*(!hero && swimmers.has(unit.dex)?.12:.25)
    const delta=target-unit.submersion
    unit.submersion+=G.U.clamp(delta,-2*dt,2*dt)
    // Leave the wave at the last wet footprint, even as the body turns.
    if(unit.wake && (unit.wake.age+=dt)>.42) unit.wake=null
    if(depth && !unit.wake && !unit.dead && !G.Settings.get('reduceMotion') &&
       (hero?Math.hypot(unit.motion?.x||0,unit.motion?.y||0)>20:unit.anim.base==='Walk'))
      unit.wake={x:unit.x,y:unit.y,age:0}
  }
  function collar(c,u) {
    const {x,y,wake}=u
    const r=(u.c?21*(u.scale||1):26)
    const t=G.Settings.get('reduceMotion')?0:G.Game.st.time
    const swell=1.5*Math.sin(t*6+x*.03)
    c.save()
    c.lineCap='round'
    if(wake) {
      const k=wake.age/.42
      c.beginPath();c.ellipse(wake.x,wake.y,r*(.72+k),r*(.25+.32*k),0,0,tau)
      c.strokeStyle='rgba(167,255,252,'+(.66*(1-k))+')'
      c.lineWidth=2;c.stroke()
    }
    c.beginPath();c.ellipse(x,y+1,r+swell,5,0,0,tau)
    c.fillStyle='#28dbed53';c.fill()
    c.beginPath();c.ellipse(x,y-2,r+swell,5,0,-.23,Math.PI+.18)
    c.strokeStyle='#073558c9';c.lineWidth=5;c.stroke()
    c.strokeStyle='#99fcff';c.lineWidth=2.5;c.stroke()
    c.beginPath()
    c.ellipse(x,y-1,r+5+swell,8,0,.46,1.38)
    c.strokeStyle='#e6ffff';c.lineWidth=1.6;c.stroke()
    c.beginPath();c.ellipse(x,y-1,r+5+swell,8,0,2.24,3.01)
    c.strokeStyle='#e6ffff';c.lineWidth=1.6;c.stroke()
    c.restore()
  }
  const inside=(f,p)=>G.Combat.segment(f,f.to,{x:p.x,y:p.y,r:0},2*f.r)
  const undertow=(sky,p)=>sky?.lanes.some(f=>f.pull && f.age>=f.wind && inside(f,p))
  function surge(st,p) {
    const s=st.shoals
    s.turn++
    const a=s.turn%2?.34:-.34
    s.direction=s.turn%2?1:-1
    const dx=Math.cos(a),dy=Math.sin(a)
    // Alternate the lead current. The strips are separated by 54 still
    // world units of clearance, even at maximum pressure.
    const r=29+4*s.ring
    for(let i=0;i<s.ring;i++) {
      const side=[0,1,-1][i]*(2*r+54),span=125+42*s.ring
      const mid={x:p.x-dy*side,y:p.y+dx*side}
      const pull=(s.turn+i)%2===0
      s.lanes.push({x:mid.x-span*dx,y:mid.y-span*dy,to:{x:mid.x+span*dx,y:mid.y+span*dy},
        r,a,span,dx,dy,pull,key:'u',planeHazard:true,sourceName:'Riptide',age:0,wind:1.35+i*.22,life:pull?2.1:1.45})
    }
    G.Audio.warning()
  }
  function clear(st) {
    const sky=st.shoals
    if(!sky) return
    sky.lanes.length=0
    sky.next=4
  }
  function tick(st,p,dt) {
    const s=st.shoals??={weights:[1,0,0,0],rise:0,lanes:[],next:3,turn:0,direction:1}
    const depth=G.Chests.depthLevel(Math.hypot(p.x,p.y))
    const ring=s.ring=G.Enemies.RINGS.findLastIndex(r=>depth>=r.from)
    for(let i=0;i<4;i++) s.weights[i]+=(Number(i===ring)-s.weights[i])*Math.min(1,dt*2.5)
    s.rise=4*Math.round(s.weights[1]*2+s.weights[2]*3+s.weights[3]*4)
    if(!ring || st.landing || st.echo || st.encounter) return clear(st)
    s.next=Math.min(periods[ring],s.next)-dt
    if(s.next<=0) {
      surge(st,p)
      s.next=periods[ring]
    }
    for(let i=s.lanes.length-1;i>=0;i--) {
      const f=s.lanes[i]
      if((f.age+=dt)>=f.wind+f.life) {s.lanes.splice(i,1);continue}
      if(f.age<f.wind || !inside(f,p) || safe(st)) continue
      if(!f.hit) {
        f.hit=true
        if(!f.pull) p.hurt(Math.max(6,p.maxHp*.055),null,f)
      }
      if(G.BossItems.is(p,'keel')) continue
      const force=(f.pull?-280:410)*dt
      p.vx+=force*f.dx;p.vy+=force*f.dy
    }
  }
  function channels(c,sky) {
    if(!sky) return
    for(const f of sky.lanes) {
      const active=f.age>=f.wind, sign=f.pull?-1:1, col=f.pull?'#baabff':'#8efaff'
      const r=f.r,n=f.span*2
      c.save();c.translate(f.x,f.y);c.rotate(f.a)
      c.beginPath();c.roundRect(-r,-r,n+2*r,2*r,r)
      c.fillStyle=active?(f.pull?'#352278bd':'#087f9cba'):'#06173661';c.fill()
      G.Danger.outline(c,col,active?3:2)
      c.clip()
      if(!active) {
        const width=(n+2*r)*f.age/f.wind
        c.fillStyle=col+'35'
        c.fillRect(f.pull?n+r-width:-r,-r,width,2*r)
      }
      const t=G.Settings.get('reduceMotion')?0:sign*f.age*(active?120:28)
      // Short broken foam streaks flow in the same direction as the impulse.
      for(let j=0;j<48;j++) {
        const x=(j*149+10000*(n+2*r)+t*(.5+j%3*.33))%(n+2*r)-r
        const y=(j%2?1:-1)*(11+(j*23)%(r-12))
        c.fillStyle=j%4?col+'72':'#fcffffbd'
        c.fillRect(x,y,6+j*23%31,2)
        if(j%3===0) c.fillRect(x+8,y-3,4,2)
      }
      for(let i=-1;i<=n/81+1;i++) {
        const x=i*81+t%81
        c.beginPath();c.moveTo(x-sign*8,-6);c.lineTo(x,0);c.lineTo(x-sign*8,6)
        G.Danger.outline(c,active?'#fffde2':col,2)
      }
      c.restore()
    }
  }
  function light(c,st,x,y,w,h) {
    const {weights:[sun,mist,storm,abyss],direction}=st.shoals
    const reduced=G.Settings.get('reduceMotion'),t=reduced?0:st.time
    const opacity=G.Settings.get('effectOpacity')
    c.save();c.translate(x,y)
    const veil=c.createRadialGradient(w*.48,h*.48,28,w/2,h/2,Math.hypot(w,h)*.53)
    veil.addColorStop(0,'#10175549');veil.addColorStop(.62,'#151449a2');veil.addColorStop(1,'#060932f0')
    c.globalAlpha=(.65+.35*opacity)*(.25*mist+.64*storm+abyss)
    c.fillStyle=veil;c.fillRect(0,0,w,h)
    if(sun>.01) {
      const rays=c.createLinearGradient(0,0,w*.38,h*.78)
      rays.addColorStop(0,'#fff5b963');rays.addColorStop(1,'#8dfadd00')
      c.globalAlpha=opacity*sun;c.fillStyle=rays;c.fillRect(0,0,w,h)
    }
    if(mist+storm+abyss>.01) {
      c.globalAlpha=opacity*(mist+.63*storm+.38*abyss)
      for(let i=0;i<4;i++) {
        const v=(i+.34)*h/4+31*Math.sin(t*.51+i*4)
        const fog=c.createLinearGradient(0,v-82,22,v+82)
        fog.addColorStop(0,'#acf8ff00');fog.addColorStop(.5,'#bcf8ff50');fog.addColorStop(1,'#64cdf200')
        c.fillStyle=fog;c.fillRect(0,0,w,h)
      }
    }
    if(storm+abyss>.01) {
      c.globalAlpha=opacity*(storm+.51*abyss)
      c.beginPath()
      for(let i=0;i<Math.floor(w*h/3500);i++) {
        const u=(i*293+t*direction*239+w*1000)%w,v=(i*91+t*(429+17*(i%13)))%h
        c.moveTo(u,v);c.lineTo(u+direction*8,v+14+i%9)
      }
      c.lineWidth=1.5;c.strokeStyle='#a9e8ff81';c.stroke()
      if(!reduced && t%8.7<.32) {
        c.globalAlpha*=.32-t%8.7;c.fillStyle='#e4faff';c.fillRect(0,0,w,h)
      }
    }
    if(abyss>.01) {
      c.globalAlpha=abyss*opacity
      for(let i=0;i<65;i++) {
        const u=(i*241+8*Math.sin(t+i))%w,v=(h*1000+i*113-t*(7+i%9))%h
        c.fillStyle=i%2?'#63f7ff95':'#a894ffc5';c.fillRect(u,v,3,3)
      }
    }
    c.restore()
  }
  return {wade,collar,safe,undertow,tick,clear,light,channels}
})()
