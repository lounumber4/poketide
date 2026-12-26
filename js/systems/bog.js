// Depth changes only the terrain wash. Threats, creatures and UI are
// composited afterwards. Every ring uses world-space collision radii.
G.Bog=(()=>{
  const tau=2*Math.PI,period=[0,13,9,6.5]
  const bone='#fff5cc',lime='#b5ff67',lilac='#e7acff',hot='#ff875b'
  function tick(st,p,dt) {
    const s=st.fen,depth=G.Chests.depthLevel(Math.hypot(p.x,p.y))
    const ring=s.ring=G.Enemies.RINGS.findLastIndex(r=>depth>=r.from)
    for(let i=0;i<4;i++) s.weights[i]+=(Number(i===ring)-s.weights[i])*Math.min(1,dt*2.5)
    if(!ring || st.landing || st.echo || st.encounter) {
      s.vents.length=0
      s.next=4
      return
    }
    s.next=Math.min(period[ring],s.next)-dt
    if(s.next<=0) {
      const a=(++s.turn%2?1:-1)*.53
      for(let i=0;i<ring;i++) {
        const d=[0,174,-174][i]
        s.vents.push({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a),age:0,r:43+ring*5,
          ring,key:'b',planeHazard:true,sourceName:'Mire vent',wind:1.4+i*.26,life:[0,.75,2.3,2.9][ring],next:0})
      }
      s.next=period[ring]
      G.Audio.warning()
    }
    s.vents=s.vents.filter(z=>{
      const active=(z.age+=dt)-z.wind
      if(active>=z.life) return false
      if(active<0 || G.Wilderness.guards(z) || Math.hypot(z.x-p.x,z.y-p.y)>z.r) return true
      if(z.ring===3) p.chill=Math.max(p.chill,.22)
      if(active>=z.next) {
        const power=z.hit ? .028 : .055
        z.hit=true
        z.next=active+1.05
        p.hurt(Math.max(5,p.maxHp*power),null,z)
      }
      return true
    })
  }
  function glow(c,x,y,r,col) {
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function wisp(c,x,y) {
    x=Math.round(x);y=Math.round(y)
    glow(c,x,y,22,'#47ffd686')
    c.fillStyle='#70ffdc';c.fillRect(x-4,y-3,8,7);c.fillRect(x-2,y-7,4,6)
    c.fillRect(x+1,y-10,2,4)
    c.fillStyle='#ecffcb';c.fillRect(x-2,y-1,4,4)
  }
  function light(c,st,x,y,w,h) {
    const [front,mid,outer,deep]=st.fen.weights
    const t=G.Settings.get('reduceMotion')?0:st.time
    c.save()
    const opacity=c.globalAlpha
    c.translate(x,y)
    for(const [weight,color] of [[mid,'#7e73942b'],[outer,'#47b7513d'],[deep,'#5c1a9d47']]) {
      if(weight<.002) continue
      c.globalAlpha=opacity*weight;c.fillStyle=color;c.fillRect(0,0,w,h)
    }
    if(deep>.01) {
      c.globalAlpha=opacity*deep
      const u=Math.round(w*.74),v=Math.round(h*(w<h?.24:.18))
      glow(c,u,v,127,'#da80ff90')
      // A stepped moon and short broken reflection on the black water.
      for(let j=-11;j<=11;j++) {
        const r=Math.round(Math.sqrt(128-j*j))*3
        c.fillStyle=j<-6?'#f5dfff':j<1?'#e0b7ff':j<7?'#c58aff':'#aa6aed'
        c.fillRect(u-r,v+3*j,2*r,3)
      }
      c.fillStyle='#9e67d97a'
      for(const [a,b,r] of [[-19,-9,6],[-12,-14,3],[11,7,7],[8,14,4],[22,-2,4]])
        c.fillRect(u+a,v+b,r,r)
      for(let j=0;j<9;j++) {
        const r=32-3*j
        c.fillStyle='#d7a5ff8a';c.fillRect(u-r+Math.round(9*Math.sin(t+j*2)),v+39+j*5,r*2,2)
      }
    }
    // Low sheets of mist and a broken tide of green phosphorescence.
    c.globalAlpha=opacity*(.25*front+.9*mid+.8*outer+.64*deep)
    for(let i=0;i<14;i++) {
      const u=((i*283+t*(i%2?13:8))%(w+320))-160,v=(i*179)%h
      c.save();c.translate(u,v);c.scale(1,.21)
      glow(c,0,0,204,outer>.5?'#b8ff696b':'#bdc7e85e')
      c.restore()
    }
    c.globalAlpha=opacity*(.27*front+.52*mid+.88*outer+.76*deep)
    for(let i=0;i<66;i++) {
      const u=Math.round((i*317+11*t)%w),v=Math.round((i*i*197+7*h-(t*13)%(2*h))%h)
      c.fillStyle=outer>.5?'#caff6f':'#d5ffcd'
      c.fillRect(u,v,i%4?2:3,i%4?2:3)
      if(i%7===0 && mid+outer>.05) wisp(c,u,v)
    }
    if(deep>.01) {
      c.globalAlpha=opacity*deep*.84
      for(let i=0;i<16;i++) {
        const u=(w*i/16+t*19)%w
        wisp(c,u,h*.75+39*Math.sin(u*.009)+6*Math.sin(t*2+i))
      }
    }
    c.restore()
  }
  function ring(c,z,r,color,k=1,width=2) {
    c.beginPath()
    c.arc(z.x,z.y,r,-tau/4,tau*(k-.25))
    G.Danger.outline(c,color,width)
  }
  function seal(c,z,color,k,fill=color+'24') {
    c.beginPath();c.arc(z.x,z.y,z.r,0,tau)
    c.fillStyle=fill;c.fill()
    G.Danger.outline(c,color,2)
    if(k>0) ring(c,z,z.r-5,bone,Math.min(k,1),2.5)
  }
  function line(c,a,b,col,r=0) {
    c.save()
    c.lineCap='round'
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
    if(r) {
      c.strokeStyle=col+'ae';c.lineWidth=2*r+4;c.stroke()
      c.strokeStyle='#311942';c.lineWidth=2*r;c.stroke()
      c.strokeStyle=col+'37';c.stroke()
    }
    G.Danger.outline(c,col,3)
    c.setLineDash([5,9]);c.strokeStyle=bone;c.lineWidth=1.5;c.stroke()
    c.restore()
  }
  function bones(c,z,col=bone) {
    c.save();c.translate(z.x,z.y)
    for(const a of [-.52,.52]) {
      c.save();c.rotate(a)
      c.beginPath();c.moveTo(-10,0);c.lineTo(10,0)
      for(const x of [-10,10]) {c.moveTo(x,-3);c.lineTo(x,3)}
      G.Danger.outline(c,col,3);c.restore()
    }
    c.restore()
  }
  function marker(c,z) {
    const {x,y,node}=z
    c.fillStyle='#251c39'
    c.beginPath();c.roundRect(x-13,y-32,26,35,[11,11,1,1]);c.fill()
    G.Danger.outline(c,node.flash?'#ffffff':'#bfa6d5',3)
    c.fillStyle=z.linked?lime:'#85798c'
    c.fillRect(x-6,y-20,12,3);c.fillRect(x-2,y-25,4,18)
    c.fillStyle='#12091b';c.fillRect(x-17,y-43,34,7)
    c.fillStyle=hot;c.fillRect(x-15,y-41,30*node.hp/node.maxHp,3)
  }
  function warning(c,f,k) {
    if(f.pools) for(const z of f.pools) seal(c,z,f.kind==='mire'?lime:lilac,k)
    else if(f.kind==='summon') {
      ring(c,f,f.r,lilac,k,3)
      for(const site of f.sites) {
        seal(c,{...site,r:23},lime,k,'#20132bd1')
        bones(c,site)
      }
    }
    else if(f.kind==='graves' || f.kind==='shore') {
      for(const site of f.sites) seal(c,{...site,r:f.r},lilac,k)
    } else if(f.kind==='thread') line(c,f,f.to,lime,f.r)
    else if(f.kind==='consume') {
      if(f.food && !f.food.dead) {
        line(c,f,f.food,lime);ring(c,f.food,28,bone,k,4)
      }
    } else if(f.kind==='drain' || f.kind==='horn') {
      ring(c,f,f.r,lilac,k)
      if(f.kind==='drain') line(c,f,G.Game.player,lilac)
    } else if(f.kind==='drag') {
      line(c,f.body,f,bone);seal(c,f,hot,k)
    } else return false
    return true
  }
  function vent(c,z) {
    const k=z.age/z.wind,active=k>=1
    const col=active?z.ring===3?lilac:lime:hot
    seal(c,z,col,active?1-(z.age-z.wind)/z.life:k,active?'#250b35c2':'#ad255325')
    c.save();c.translate(z.x,z.y)
    for(let i=0;i<6;i++) {
      c.rotate(tau/6)
      c.beginPath()
      c.moveTo(-6,z.r+6);c.lineTo(0,z.r-3);c.lineTo(6,z.r+6)
      G.Danger.outline(c,col,3)
    }
    if(active) {
      const t=G.Settings.get('reduceMotion')?0:z.age
      glow(c,0,-4,z.r,col+'88')
      c.beginPath();c.ellipse(0,10,z.r*.56,10,0,0,tau)
      c.fillStyle='#170d23';c.fill();G.Danger.outline(c,lime,2)
      for(let i=-2;i<=2;i++) {
        const x=10*i,top=8*i*i-33+Math.round(5*Math.sin(t*7+i*2))
        c.fillStyle=i%2?lime:col
        c.beginPath()
        c.moveTo(x-7,11);c.lineTo(x-4,top+14);c.lineTo(x-10,top+7)
        c.lineTo(x+4,top);c.lineTo(x,top+8);c.lineTo(x+7,top+16);c.lineTo(x+4,12)
        c.closePath();c.fill()
        c.fillStyle=bone;c.fillRect(x-2,top-6,4,4);c.fillRect(x-2,1,4,9)
      }
    } else {
      c.beginPath();c.moveTo(0,-21);c.lineTo(18,14);c.lineTo(-18,14);c.closePath()
      c.fillStyle='#2c1228';c.fill();G.Danger.outline(c,hot,2)
      c.fillStyle=bone;c.fillRect(-2,-10,4,12);c.fillRect(-2,5,4,4)
    }
    c.restore()
  }
  function ground(c,st) {
    const s=st.fen,p=G.Game.player
    c.save()
    for(const z of s.corpses) if(z.age>.55) bones(c,z,'#aa94ba')
    for(const z of s.fields) {
      const k=z.age/z.life
      if(z.node?.dead) continue
      if(z.to) {line(c,z,z.to,z.poison?lime:lilac,z.r);continue}
      if(z.kind==='drain') {
        line(c,z,p,lilac)
        c.save();c.setLineDash([8,12]);ring(c,z,z.r,'#efbcff',1,1.5);c.restore()
        continue
      }
      if(z.kind==='graves') {
        if(z.linked) {
          line(c,z.owner,z,lilac);line(c,z,p,lime)
          seal(c,z,k>.72?hot:lilac,k)
        }
        if(!z.sentry) marker(c,z)
        continue
      }
      if(z.kind==='cairn') {seal(c,z,lime,k);marker(c,z);continue}
      if(z.poison) {
        seal(c,z,lime,0,'#58871885')
        for(let j=0;j<5;j++) {
          const a=j*2.4,r=z.r*(.26+j*.11)
          ring(c,{x:z.x+r*Math.cos(a),y:z.y+r*Math.sin(a)},3+j%3,'#d8ff74',1,1)
        }
        continue
      }
      if(z.kind==='web') {
        seal(c,z,lilac,0)
        for(let i=0;i<8;i++) {
          const a=tau*i/8
          c.beginPath();c.moveTo(z.x,z.y);c.lineTo(z.x+z.r*Math.cos(a),z.y+z.r*Math.sin(a))
          c.lineWidth=1.5;c.strokeStyle=bone;c.stroke()
        }
        ring(c,z,z.r*.72,lilac);ring(c,z,z.core,lime)
        if(Math.hypot(z.x-p.x,z.y-p.y)<=z.core) line(c,z,z.owner,lime)
        continue
      }
      if(z.travel) {
        if(!z.ignited) line(c,z.body,z,bone)
        bones(c,z.body,z.ignited?hot:bone)
      }
      const explosive=z.kind==='blast' || z.travel || z.order || z.kind==='hex' && !z.bit
      seal(c,z,explosive?hot:lilac,z.bite&&!z.bit?z.age/z.bite:k)
      if(explosive) ring(c,z,Math.max(3,z.r*(1-(z.bite?z.age/z.bite:k))),hot)
      if(z.order) {
        c.fillStyle=bone
        for(let j=0;j<z.order;j++) c.fillRect(z.x+(j-(z.order-1)/2)*8-2,z.y-7,4,14)
      }
    }
    for(const z of s.returns) {
      seal(c,{...z,r:z.spec.r},z.spec.hex?lilac:lime,z.age/z.spec.life)
      bones(c,z)
      for(const e of G.EnemyMgr.list)
        if(!e.dead && e.horn && Math.hypot(e.x-z.x,e.y-z.y)<=e.horn.r) line(c,e,z,bone)
    }
    for(const e of G.EnemyMgr.list) if(!e.dead && e.horn) {
      c.save();c.setLineDash([4,14]);ring(c,e,e.horn.r,'#ffd485');c.restore()
    }
    for(const z of s.vents) vent(c,z)
    c.restore()
  }
  return {tick,light,ground,warning}
})()
