// The thorns, buds and spores grow in world space on the hazard clock.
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
    if(s.ring!==ring || !ring) {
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
  function thicket(c,q,k,rim=false) {
    for(let i=0;i<24;i++) {
      const d=rim?q.r:q.r*Math.sqrt((i+1)/24)
      const v=offset(q,2.4*i,d)
      thorn(c,v.x,v.y+4,5+(12+i%7)*k,i%3?lime:amber)
    }
  }
  function thorn(c,x,y,h,col) {
    c.beginPath();c.moveTo(x-5,y);c.lineTo(x-3,y-h*.6)
    c.lineTo(x+4,y-h);c.lineTo(x+2,y-h*.4);c.lineTo(x+5,y);c.closePath()
    c.fillStyle=col;c.fill()
    c.strokeStyle='#27172b';c.lineWidth=1.6;c.stroke()
  }
  function root(c,z,k,active=false) {
    const a=Math.atan2(z.to.y-z.y,z.to.x-z.x),length=Math.hypot(z.to.x-z.x,z.to.y-z.y)
    const col=z.kind==='bramble'?rose:z.key==='u'?mint:lime
    c.save();c.translate(z.x,z.y);c.rotate(a)
    // Paired stems twist around one another as their thorns harden.
    for(const side of [-1,1]) {
      c.beginPath()
      for(let u=-z.r*.6;u<=length+z.r*.6;u+=4)
        c.lineTo(u,side*z.r*.42*Math.sin(u*.066))
      c.lineWidth=4+6*k;c.strokeStyle='#402333';c.stroke()
      c.lineWidth-=3;c.strokeStyle=active?'#60982d':'#b6773e';c.stroke()
      for(let u=0;u<=length+3;u+=19) {
        const y=side*z.r*.42*Math.sin(u*.066)
        c.save();c.translate(u,y);c.scale(side,side)
        thorn(c,0,2,4+(z.r*.68+3)*k,col)
        c.restore()
      }
    }
    c.restore()
  }
  function pod(c,z,k,lit=false) {
    c.save();c.translate(z.x,z.y)
    const size=(.34+.66*k)*Math.min(1.6,z.r/24)
    c.scale(size,size)
    for(let i=0;i<6;i++) {
      c.rotate(tau/6)
      c.beginPath()
      c.moveTo(-6,0);c.lineTo(-7,-10);c.lineTo(0,lit?-27:-16);c.lineTo(7,-10);c.lineTo(6,0)
      c.fillStyle=lit?'#fff6ae':'#8ed84b';c.fill()
      c.strokeStyle='#19342a';c.lineWidth=2;c.stroke()
    }
    c.beginPath();c.ellipse(0,0,8,10,0,0,tau)
    c.fillStyle=lit?'#ff532d':'#ec8123';c.fill()
    c.fillStyle=bone;c.fillRect(-4,-6,4,5)
    c.restore()
  }
  function spores(c,q,k,lit=false) {
    const t=G.Settings.get('reduceMotion')?0:q.age
    for(let i=0;i<30;i++) {
      const u=offset(q,i*2.4+t*.62,q.r*(.63+.37*k)*Math.sqrt((i+1)/30))
      const y=u.y-4*Math.sin(4*t+i)
      c.fillStyle=i%2?lime:mint
      c.fillRect(u.x-2,y-2,lit?5:3,lit?5:3)
      if(i%4===0) c.fillRect(u.x-1,y-4,2,8)
    }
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
  function sprout(c,e,f,k) {
    if(f.braceAt && !f.tunnel) bark(c,f.braceAt,k,false)
    if(f.tunnel && e.submerged) thicket(c,{x:e.x,y:e.y,r:14},.4)
    if(f.vine) root(c,f.vine,k)
    if(f.pools && !f.bud && !f.mine && !(f.kind==='herd' && f.progress!=null))
      for(const q of f.pools) pod(c,q,k*.45)
    if(f.kind==='seed') pod(c,f,k*.45)
    if(['spores','pipes','hive','fan','spore-slam'].includes(f.kind)) spores(c,f,k)
    if(f.kind==='grove-slam') thicket(c,f,k)
  }
  function ground(c,st) {
    c.save()
    const s=st.forest
    for(const z of s.fields) {
      const k=z.wind?Math.min(1,z.age/z.wind):1
      if(z.kind==='cloud') spores(c,z,k,true)
      if(z.kind==='rim') thicket(c,z,k,true)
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
    }
    c.restore()
  }
  return {tick,light,sprout,ground,root,thicket}
})()
