// Terrain is shaded before drops, attack artwork, bodies and critical outlines.
// Every crack stores the same short segments used for its outline and hit test.
G.Plains=(()=>{
  const tau=Math.PI*2
  const interval=[Infinity,13,9,6.5]
  const depth=p=>G.Chests.depthLevel(Math.hypot(p.x,p.y))
  function split(st,p,a,mason=false) {
    const sky=st.plains
    if(!sky?.ring || st.landing || st.encounter || sky.paths.length>=2) return
    const count=mason?4:2+sky.ring*2
    const path={age:0,mason,segments:[],planeHazard:true,key:'W',sourceName:'Ground fissure',x:p.x,y:p.y}
    const point=i=>{
      const along=(i-count/2)*43,side=i%2?8:-8
      return {x:p.x+along*Math.cos(a)-side*Math.sin(a),y:p.y+along*Math.sin(a)+side*Math.cos(a)}
    }
    for(let i=0;i<count;i++) path.segments.push({...point(i),to:point(i+1),r:13,
      light:i*.135,wind:1.12+i*.135})
    sky.paths.push(path)
    return path
  }
  function tick(st,p,dt) {
    if(st.plane.id!=='plains') return
    const level=depth(p),ring=G.Enemies.RINGS.findLastIndex(r=>level>=r.from)
    const sky=st.plains??={weights:[1,0,0,0],paths:[],next:3}
    if(ring!==sky.ring) sky.next=Math.min(sky.next,interval[ring])
    sky.ring=ring
    const k=Math.min(1,dt*2.4)
    for(let i=0;i<4;i++) sky.weights[i]+=(Number(i===ring)-sky.weights[i])*k
    if(st.landing || st.encounter || st.echo) {
      sky.paths.length=0
      sky.next=4
      sky.flare=null
      return
    }
    if(sky.flare && (sky.flare.left-=dt)<=0) sky.flare=null
    if(!ring) sky.next=3
    else if((sky.next-=dt)<=0) {
      split(st,p,st.time*1.71)
      sky.next=interval[ring]
    }
    for(const path of sky.paths) {
      path.age+=dt
      for(const s of path.segments) {
        if(s.fired || path.age<s.wind) continue
        s.fired=true
        if(!path.hit && G.Combat.segment(s,s.to,p,2*s.r)) {
          path.hit=true
          path.damaged=p.hurt(Math.max(7,p.maxHp*.065),null,path)
        }
      }
    }
    if(sky.paths.length) sky.paths=sky.paths.filter(f=>f.age<f.segments.at(-1).wind+.42)
  }
  function cracks(c,sky) {
    if(!sky) return
    c.save()
    c.lineCap=c.lineJoin='round'
    for(const path of sky.paths) {
      const lit=path.segments.filter(s=>s.light<=path.age && path.age<=s.wind+.42)
      if(!lit.length) continue
      // One uninterrupted border around the union of the active capsules.
      c.beginPath();c.moveTo(lit[0].x,lit[0].y)
      for(const s of lit) c.lineTo(s.to.x,s.to.y)
      const width=2*lit[0].r
      c.strokeStyle='#260e27';c.lineWidth=width+3;c.stroke()
      c.strokeStyle='#ffd060';c.lineWidth=width;c.stroke()
      c.strokeStyle='#56232e';c.lineWidth=width-4;c.stroke()
      for(const [i,s] of lit.entries()) {
        const dx=s.to.x-s.x,dy=s.to.y-s.y
        c.save()
        c.translate(s.x,s.y);c.rotate(Math.atan2(dy,dx))
        const d=Math.hypot(dx,dy),k=Math.min(1,(path.age-s.light)/1.12)
        const side=i%2?1:-1
        c.beginPath();c.moveTo(0,0);c.lineTo(11,3*side);c.lineTo(20,-5*side)
        c.lineTo(23,side);c.lineTo(35,-3*side);c.lineTo(d,0)
        c.moveTo(20,-5*side);c.lineTo(14,-9*side)
        c.moveTo(23,side);c.lineTo(30,8*side);c.lineTo(35,7*side)
        c.strokeStyle=s.fired?'#fff6a9':'#f56b23';c.lineWidth=s.fired?13:3+k*6;c.stroke()
        c.strokeStyle=s.fired?'#200e2a':'#fff7b7';c.lineWidth=s.fired?7:1+k*3;c.stroke()
        c.restore()
      }
    }
    c.restore()
  }
  function light(c,st,p,x,y,w,h) {
    const sky=st.plains
    if(!sky) return
    const [day,dusk,dust,eclipse]=sky.weights,opacity=G.Settings.get('effectOpacity')
    const reduced=G.Settings.get('reduceMotion')
    c.save()
    c.translate(x,y)
    if(day>.001) {
      c.globalAlpha=opacity*day
      const g=c.createLinearGradient(0,h,w,0)
      g.addColorStop(0,'#ffdb7300');g.addColorStop(1,'#ffed9552')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }
    if(dusk+dust>.001) {
      const g=c.createLinearGradient(w,0,0,h)
      g.addColorStop(0,'#ffbc4b99');g.addColorStop(.55,'#db65164a');g.addColorStop(1,'#450f36a6')
      c.globalAlpha=opacity*(dusk+.63*dust)
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }
    if(dust>.001) {
      const t=reduced?0:st.time
      c.globalAlpha=opacity*dust
      c.fillStyle='#fec16b26';c.fillRect(0,0,w,h)
      for(let j=0;j<3;j++) {
        const top=h*(.21+j*.32)+18*Math.sin(t+j)
        const g=c.createLinearGradient(0,top-70,-12,top+70)
        g.addColorStop(0,'#ffdaa000');g.addColorStop(.48,'#ffe3a047');g.addColorStop(1,'#ffd69000')
        c.fillStyle=g;c.fillRect(0,0,w,h)
        for(let i=0;i<46;i++) {
          const u=(i*173+j*221+t*(130+22*j+13*(i%5)))%(w+190)-152
          const v=top+((i*37)%120)-57+u*.082
          const len=18+(i*173)%129
          c.beginPath();c.moveTo(u,v);c.lineTo(u+len,v+.082*len)
          c.strokeStyle=i%4?'#ffe2a375':'#ffefbf9c';c.lineWidth=i%3+1;c.stroke()
        }
      }
    }
    if(eclipse>.001) {
      const cx=w*.5,cy=h*.50,r=Math.min(h,w)
      const g=c.createRadialGradient(cx,cy,0,cx,cy,r*.83)
      g.addColorStop(0,'#29113650');g.addColorStop(.45,'#20133399')
      g.addColorStop(.73,'#160e32f5');g.addColorStop(1,'#100c24')
      c.globalAlpha=eclipse*(.45+.55*opacity)
      c.fillStyle=g;c.fillRect(0,0,w,h)
      // Crown the upper horizon with a dark disc, uneven rays and a hot rim.
      const sx=w*.57,sy=24,R=42
      c.translate(sx,sy)
      c.globalAlpha=eclipse*opacity
      const corona=c.createRadialGradient(0,0,R-3,0,0,188)
      corona.addColorStop(0,'#fff2ac');corona.addColorStop(.08,'#ffab2eda')
      corona.addColorStop(.4,'#ec73274a');corona.addColorStop(1,'#f9942000')
      c.fillStyle=corona;c.fillRect(-190,-190,380,380)
      c.fillStyle='#ffc24768'
      for(let i=0;i<36;i++) {
        c.rotate(tau/36)
        c.beginPath();c.moveTo(-4,R);c.lineTo(0,60+i*31%57);c.lineTo(4,R);c.fill()
      }
      c.beginPath();c.arc(0,0,R,0,tau);c.fillStyle='#100c21';c.fill()
      c.strokeStyle='#fff1a3';c.lineWidth=3;c.stroke()
      c.translate(-sx,-sy)
    }
    const f=sky.flare
    if(f) {
      c.globalAlpha=opacity*Math.min(1,f.left*3)*(reduced?.48:.91)
      const u=p.x-x,v=p.y-y,r=Math.hypot(w,h)
      const g=c.createRadialGradient(u,v,89,u,v,290)
      g.addColorStop(0,'#20142900');g.addColorStop(1,'#180f2ce8')
      c.fillStyle=g;c.beginPath();c.moveTo(u,v)
      c.arc(u,v,r,f.a+.63,f.a+tau-.63);c.closePath();c.fill()
    }
    c.restore()
  }
  return {tick,light,split,cracks}
})()
