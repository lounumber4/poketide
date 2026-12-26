// Forest terrain, lighting and floor cues. All share the simulation clock.
// A warning keeps its collision boundary at every motion setting.
G.Grove=(()=>{
  const tau=2*Math.PI,period=[0,13,9,6.5]
  const amber='#ffc250',bone='#fff4cd',rose='#ff6177',mint='#87ffd1',lime='#dcf65e'
  const offset=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)})
  function open(s,p) {
    // The root crosses the player's old position. The extra attacks stay
    // parallel to it, outside the walkable strip on the open side.
    let normal
    for(let i=0;i<16;i++) {
      const a=(s.turn*5+i)*tau/16+.47
      // Check both sides of each grid crossing, including the short
      // diagonal through a tile corner that fixed intervals can miss.
      const end=offset(p,a,72),steps=[0,1]
      for(const key of ['x','y']) {
        const lo=Math.min(p[key],end[key]),hi=Math.max(p[key],end[key])
        for(let edge=32*(Math.floor(lo/32)+1);edge<hi;edge+=32)
          steps.push((edge-p[key])/(end[key]-p[key]))
      }
      steps.sort((a,b)=>a-b)
      if(G.World.floor(end.x,end.y) && steps.slice(1).every((u,j)=>{
        const q=offset(p,a,36*(u+steps[j]))
        return G.World.floor(q.x,q.y)
      })) {normal=a;break}
    }
    if(normal==null) {s.next=.75;return}
    const a=normal-tau/4
    s.exit={x:p.x,y:p.y,to:offset(p,normal,72)}
    function mark(kind,d,r,delay,life,length) {
      const q=offset(p,normal,d),start=offset(q,a,-length)
      const z={...start,r,kind,age:0,wind:1.4+delay,life,key:'g',planeHazard:true,
        sourceName:kind==='snag'?'Root snare':'Brambles'}
      if(length) z.to=offset(q,a,length)
      else Object.assign(z,offset(q,a,-75),{vx:60*Math.cos(a),vy:60*Math.sin(a)})
      s.marks.push(z)
    }
    mark('snag',0,17,0,.7,158)
    if(s.ring>=2) mark('bramble',-108,23,.31,.92,184)
    if(s.ring>=3) mark('drift',145,44,.62,2.5,0)
    s.turn++
    s.next=period[s.ring]
    G.Audio.warning()
  }
  function tick(s,st,p,dt) {
    const level=G.Chests.depthLevel(Math.hypot(p.x,p.y))
    const ring=G.Enemies.RINGS.findLastIndex(r=>level>=r.from)
    for(let i=0;i<4;i++) s.weights[i]+=(Number(i===ring)-s.weights[i])*Math.min(1,dt*2.5)
    if(s.ring!==ring || !ring || G.BossEncounter.locked(st)) {
      s.ring=ring
      s.next=4
      s.marks.length=0
      s.exit=null
      return
    }
    if((s.next-=dt)<=0 && !s.marks.length) open(s,p)
    s.marks=s.marks.filter(z=>{
      z.age+=dt
      if(z.age>=z.wind+z.life) return false
      if(z.age<z.wind) return true
      if(z.kind==='drift') {
        z.x+=z.vx*dt
        z.y+=z.vy*dt
        if(G.EnemyMechanics.covers(z,p) && !G.Wilderness.guards(z)) {
          p.chill=Math.max(.25,p.chill)
          z.hit=true
        }
      } else if(!z.hit) {
        const root=z.kind==='snag'
        z.hit=G.Forest.strike(p,z,Math.max(6,p.maxHp*(root?.045:.065)),root?.36:0)
      }
      return true
    })
    if(!s.marks.length) s.exit=null
  }
  function light(c,st,x,y,w,h) {
    const [sun,mid,outer,deep]=st.forest.weights
    const t=G.Settings.get('reduceMotion')?0:st.time
    c.save()
    c.translate(x,y)
    for(const [weight,col] of [[sun,'#d3ee6820'],[mid,'#fc8a262e'],[outer,'#05323666'],[deep,'#17174791']]) {
      if(weight<.003) continue
      c.globalAlpha=weight
      c.fillStyle=col;c.fillRect(0,0,w,h)
    }
    const shade=c.createRadialGradient(w/2,h/2,44,w/2,h/2,Math.hypot(w,h)*.57)
    shade.addColorStop(0,'#071d2600');shade.addColorStop(.65,'#08182828');shade.addColorStop(1,'#06132ab8')
    c.globalAlpha=.32*sun+.48*mid+.95*outer+.85*deep
    c.fillStyle=shade;c.fillRect(0,0,w,h)
    // A broken canopy casts groups of slanted shafts. Offset the ribbons
    // by world position so that they slide past as the camera travels.
    for(const [weight,col] of [[sun,'#fff7a4'],[mid,'#ffae39'],[outer,'#6cd3a4'],[deep,'#86aaff']]) {
      if(weight<.003) continue
      for(let i=-1;i<w/346+3;i++) {
        const u=i*346-(x*.32+y*.13)%346+9*Math.sin(t*.28+i)
        for(const [d,width] of [[0,14],[24,68],[126,7]]) {
          const g=c.createLinearGradient(0,0,0,h)
          g.addColorStop(0,col+'6b');g.addColorStop(.62,col+'1c');g.addColorStop(1,col+'00')
          c.fillStyle=g;c.globalAlpha=weight*(.9-.45*(outer+deep))
          c.beginPath();c.moveTo(u+d,0);c.lineTo(u+d+width,0)
          c.lineTo(u+d+width*2-h*.44,h);c.lineTo(u+d-h*.44,h);c.fill()
        }
      }
    }
    c.globalAlpha=.38*sun+.65*mid+.75*outer+.4*deep
    for(let i=0;i<106;i++) {
      const u=Math.round((i*353+t*(13+mid*64+outer*77+i%13))%w)
      const v=Math.round((i*i*79+t*(6+i%8)+10*Math.sin(i+t)+h)%h)
      c.fillStyle=outer>.5?'#d0ffd4':i%3?bone:amber
      c.fillRect(u,v,2+Math.round((mid+outer)*(i%5)),2)
      if(i%7===0) c.fillRect(u+1,v-1,2,4)
    }
    if(deep>.01) {
      // Small world-anchored banks of blue-white flowers.
      c.globalAlpha=deep
      for(let i=Math.floor(x/162);i*162<x+w;i++) for(let j=Math.floor(y/129);j*129<y+h;j++) {
        const u=i*162+Math.round(119*G.U.hash(i,j,8))-x
        const v=j*129+Math.round(99*G.U.hash(i,j,17))-y
        for(const [dx,dy] of [[0,0],[11,6],[-8,9]]) {
          c.fillStyle='#519eac';c.fillRect(u+dx-4,v+dy+4,9,2)
          c.fillStyle='#9cdfff';c.fillRect(u+dx-4,v+dy-1,9,3)
          c.fillStyle='#ebffff';c.fillRect(u+dx-1,v+dy-4,3,9)
          c.fillStyle='#71b1ff';c.fillRect(u+dx-1,v+dy-1,3,3)
        }
      }
    }
    c.restore()
  }
  function circle(c,q,r,col,width=2,k=1,fill) {
    c.beginPath();c.arc(q.x,q.y,r,-tau/4,tau*(k-.25))
    if(fill) {c.fillStyle=fill;c.fill()}
    G.Danger.outline(c,col,width)
  }
  function ring(c,q,k) {
    const h=q.width/2
    c.beginPath();c.arc(q.x,q.y,q.r,0,tau)
    c.strokeStyle='#f54e6250';c.lineWidth=q.width;c.stroke()
    for(const r of [q.r-h,q.r+h]) circle(c,q,r,rose,2)
    circle(c,q,q.r,bone,2,k)
  }
  function thorn(c,x,y,h,col) {
    c.beginPath();c.moveTo(x-5,y);c.lineTo(x-3,y-h*.6)
    c.lineTo(x+4,y-h);c.lineTo(x+2,y-h*.4);c.lineTo(x+5,y);c.closePath()
    c.fillStyle=col;c.fill()
    c.strokeStyle='#27172b';c.lineWidth=1.6;c.stroke()
  }
  function root(c,z,k,active=false) {
    const a=Math.atan2(z.to.y-z.y,z.to.x-z.x),length=Math.hypot(z.to.x-z.x,z.to.y-z.y)
    const col=z.kind==='vine'?lime:z.kind==='bramble'?rose:amber
    c.save();c.translate(z.x,z.y);c.rotate(a)
    c.beginPath();c.roundRect(-z.r,-z.r,length+z.r*2,2*z.r,z.r)
    c.fillStyle=active?'#9f362f99':'#43182d76';c.fill()
    G.Danger.outline(c,col,2)
    c.clip()
    c.beginPath();c.moveTo(-z.r,0)
    for(let u=-z.r;u<=length+z.r;u+=6) c.lineTo(u,4*Math.sin(u*.1))
    G.Danger.outline(c,active?lime:'#bc8346',4)
    c.fillStyle=bone;c.fillRect(-z.r,-z.r+3,(length+2*z.r)*k,2)
    for(let u=5;u<length;u+=28) thorn(c,u,7,active?22:7+11*k,col)
    c.restore()
  }
  function pod(c,z,k,lit=false) {
    circle(c,z,z.r,lit?bone:rose,2,1,lit?'#ff98458f':'#47183668')
    circle(c,z,z.r-5,amber,2,k)
    c.save();c.translate(z.x,z.y)
    for(let i=0;i<6;i++) {
      c.rotate(tau/6)
      c.beginPath()
      c.moveTo(-6,0);c.lineTo(-7,-10);c.lineTo(0,lit?-27:-16);c.lineTo(7,-10);c.lineTo(6,0)
      c.fillStyle=lit?'#fff6ae':'#8ed84b';c.fill()
      c.strokeStyle='#19342a';c.lineWidth=2;c.stroke()
    }
    circle(c,{x:0,y:0},4+k*6,bone,1.5,1,lit?'#ff532d':'#ec8123')
    c.restore()
  }
  function spores(c,q,k,lit=false) {
    c.save()
    c.setLineDash([8,5])
    circle(c,q,q.r,lit?mint:lime,2,1,lit?'#88efb541':'#4d3a2755')
    c.setLineDash([])
    if(!lit) circle(c,q,q.r-6,bone,2,k)
    for(let i=0;i<19;i++) {
      const u=offset(q,i*2.4,q.r*(.07+.75*i/19))
      c.fillStyle=i%2?lime:mint
      c.fillRect(u.x-2,u.y-2,4,4)
      if(i%4===0) c.fillRect(u.x-1,u.y-4,2,8)
    }
    c.restore()
  }
  function bark(c,q,k,lit) {
    const a=q.a-q.arc/2
    c.save();c.translate(q.x,q.y)
    if(!lit) c.setLineDash([6,6])
    c.beginPath();c.arc(0,0,q.r,a,a+q.arc);G.Danger.outline(c,amber,lit?6:2)
    c.setLineDash([])
    if(lit) {c.lineWidth=2;c.strokeStyle=bone;c.stroke()}
    for(let i=.23;i<q.arc;i+=.48) {
      c.save();c.rotate(a+i+tau/4)
      thorn(c,0,-q.r+1,lit?15:4+7*k,lit?bone:amber);c.restore()
    }
    c.restore()
  }
  function warning(c,f,k) {
    if(f.braceAt) bark(c,f.braceAt,k,false)
    if(f.route) {
      for(const l of f.route) {
        if(f.branches.includes(l)) G.Hazards.lane(c,l.x,l.y,l.a,l.length,2*l.r,k)
        else {
          c.save();c.setLineDash([6,7]);c.beginPath();c.moveTo(l.x,l.y)
          c.lineTo(l.to.x,l.to.y);G.Danger.outline(c,mint,2);c.restore()
        }
      }
    }
    if(f.tunnel) {
      c.save();c.setLineDash([4,8]);c.beginPath();c.moveTo(f.tunnel.x,f.tunnel.y)
      c.lineTo(f.x,f.y);G.Danger.outline(c,amber,4);c.restore()
    }
    if(f.vine) root(c,f.vine,k)
    if(f.kind==='fan') spores(c,f,k)
    if(f.pools && !f.bud && !f.mine && !(f.kind==='herd' && f.progress!=null))
      for(const q of f.pools) pod(c,q,k*.45)
    if(f.route || f.pools || f.kind==='heartbark') return
    if(f.branches) for(const z of f.branches) root(c,z,k)
    else if(f.to) root(c,f,k)
    else if(f.kind==='seed') pod(c,f,k*.45)
    else if(f.shape==='annulus') ring(c,f,k)
    else if(['spores','pipes','hive'].includes(f.kind)) spores(c,f,k)
    else {
      circle(c,f,f.r,rose,3,1,'#f9564238')
      circle(c,f,f.r-6,bone,2,k)
    }
  }
  function ground(c,st) {
    c.save()
    const s=st.forest
    for(const z of s.fields) {
      const k=z.wind?Math.min(1,z.age/z.wind):1
      if(z.kind==='cloud') spores(c,z,k,true)
      if(z.kind==='rim') ring(c,z,k)
      if(z.kind==='vine') root(c,z,k,true)
    }
    for(const z of s.fields) if(z.kind==='pod') pod(c,z,Math.min(1,z.age/z.wind),z.age>=z.wind)
    for(const z of s.marks) {
      const k=Math.min(1,z.age/z.wind)
      if(z.kind==='drift') spores(c,z,k,k>=1)
      else root(c,z,k,k>=1)
    }
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.bark) bark(c,{x:e.x,y:e.y,r:e.r+20,a:e.bark.a,arc:e.bark.arc},1,true)
      if(e.flank) {
        const q=e.flank.target
        c.save();c.setLineDash([4,10])
        c.beginPath();c.moveTo(e.x,e.y);c.lineTo(q.x,q.y);G.Danger.outline(c,mint,1.5)
        c.restore()
      }
    }
    c.restore()
  }
  return {tick,light,warning,ground}
})()
