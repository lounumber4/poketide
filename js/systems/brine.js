// Shoals cast patterns. Store reflection points, pools and breach sites on
// the cast so warnings, shot paths and follow-up attacks share one aim.
G.Brine=(()=>{
  const tau=Math.PI*2
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const aim=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
  const point=(o,a,d)=>({x:o.x+d*Math.cos(a),y:o.y+d*Math.sin(a)})
  const copy=o=>({x:o.x,y:o.y})
  const covers=(f,p)=>G.EnemyMechanics.covers(f,p)
  const pool=(o,r,force,life)=>({...copy(o),kind:'pull',r,force,life,types:['u'],tint:'#73f6ff'})
  function plan(e,p,f) {
    const side=(o,d)=>point(o,f.a+tau/4,d)
    const last=e.combo
    if(f.kind==='surface') {
      if(last?.site) Object.assign(f,last.site)
      else if(f.offset) Object.assign(f,point(p,f.a,f.offset))
      if(f.wake) {
        f.origin=copy(e)
        f.bank=point(p,f.a,74)
      }
    }
    if(f.kind==='pull') Object.assign(f,point(p,f.a,-f.lead))
    if(f.kind==='breaker') f.pool=pool(point(p,f.a,60),81,510,2.5)
    if(f.kind==='eddies') f.pools=[-1,1].map(i=>pool(side(p,i*f.space),f.r,f.force,f.life))
    if(f.kind==='surge' && last?.axis!=null) {
      f.a=last.axis
      f.to=point(f,f.a,f.length)
    }
    if(f.kind==='leap') f.from=copy(e)
    if(f.kind==='trench') {
      const mid=point(p,f.a,65)
      f.trench={...side(mid,-60),to:side(mid,60),r:20}
    }
    if(f.kind==='wall') {
      // Start behind the mark and travel through it. The ends stay open.
      Object.assign(f,point(p,f.a,-132))
      f.to=point(f,f.a,f.length)
    }
    if(f.kind==='mirrors') {
      f.banks=[-1,0,1].map(i=>side(point(p,f.a,i?24:98),i*118))
    }
    if(f.kind==='brine') {
      f.target=last?.target||copy(p)
      f.banks=last?.banks || (f.fragments?[-1,1].map(i=>side(point(p,f.a,-35),i*96)):
        [point(e,f.a,Math.max(96,dist(e,p)+66))])
    }
    if(f.kind==='bell') f.banks=Array.from({length:4},(_,i)=>point(e,f.a+i*tau/4,f.r-12))
  }
  function launch(e,f,bank,back,flight) {
    const d=dist(e,bank),a=aim(e,bank),speed=flight?d/flight:f.speed
    const b=aim(bank,back),nx=Math.cos(a)-Math.cos(b),ny=Math.sin(a)-Math.sin(b)
    const len=Math.hypot(nx,ny)||1
    G.Projectiles.spawn({...copy(e),brine:true,friendly:false,types:e.types,sourceName:e.c.name,bank,nx:nx/len,ny:ny/len,
      vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,bounceAt:d/(speed||1),lob:f.lob,
      strip:f.strip,life:d/(speed||1)+(f.kind==='bell'?d/speed:1.42),r:9,dmg:e.damage*(f.orbPower??f.power)})
  }
  function leap(e,f) {
    const k=G.U.clamp((f.age/f.wind-.55)/.45,0,1)
    e.x=G.U.lerp(f.from.x,f.x,k)
    e.y=G.U.lerp(f.from.y,f.y,k)
    f.lift=42*Math.sin(k*Math.PI)
  }
  function begin(e,f,baseWind) {
    if(f.dive) {
      e.submerged=true
      G.FX.impact.ring(e.x,e.y,6,38,f.tint,.32)
    }
    // The Reef Pike's projectile keeps its original flight speed.
    if(f.wake) launch(e,f,f.bank,e,baseWind*1.12)
  }
  function advance(s,dt) {
    if(!s.bounced && s.t>=s.bounceAt) {
      Object.assign(s,s.bank,G.EnemyMechanics.hooks.bounce(s,s.nx,s.ny))
      s.bounced=true
      dt=s.t-s.bounceAt
      G.FX.impact.ring(s.x,s.y,3,22,'#b9ffff',.23)
    }
    s.x+=s.vx*dt;s.y+=s.vy*dt
  }
  function hit(s,p) {
    if(!G.Shoals.safe(G.Game.st) && p.hurt(s.dmg,null,s) && s.strip && s.bounced) p.stripArmor(s.strip)
  }
  function push(p,a,force) {
    p.vx+=force*Math.cos(a);p.vy+=force*Math.sin(a)
  }
  function release(e,p,f,st,zone) {
    const damage=()=>!G.Shoals.safe(st) && p.hurt(e.damage*f.power,null,e)
    e.submerged=false
    e.combo=null
    switch(f.kind) {
      case 'brine':
        for(const bank of f.banks) launch(e,f,bank,f.target)
        return
      case 'bell':
        if(covers(f,p) && damage()) p.chill=Math.max(p.chill,f.life)
        for(const bank of f.banks) launch(e,f,bank,e)
        break
      case 'mirrors':
        e.combo={banks:f.banks,target:copy(f)}
        zone(st,pool(f,f.r,f.force,f.life),0)
        return
      case 'pull':
        zone(st,f,0)
        if(f.lure) e.combo={site:point(f,f.a,70)}
        return
      case 'eddies':
        for(const pool of f.pools) zone(st,pool,0)
        e.combo={axis:f.a}
        return
      case 'breaker':
        zone(st,f.pool,0)
        e.combo={site:point(f.pool,f.a,-f.pool.r)}
        if(covers(f,p) && damage() && !G.BossItems.is(p,'keel')) push(p,aim(p,f.pool),f.force)
        break
      case 'salt':
        if(covers(f,p) && damage()) p.stripArmor(f.life)
        break
      case 'surface':
      case 'leap':
        Object.assign(e,copy(f))
        if(covers(f,p) && damage() && f.force) push(p,f.a,f.force)
        break
      case 'trench':
      case 'surge':
        G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,f.tint,2*f.r)
        if(f.trench) zone(st,{...f.trench,kind:'trench',types:e.types,sourceName:e.c.name,tint:f.tint,life:1.55,power:.38,interval:2},e.damage)
        if(covers(f,p) && damage() && !G.BossItems.is(p,'keel')) push(p,f.a,f.force)
        if(f.dive) Object.assign(e,point(f,f.a,f.length*.42))
        return
      case 'wall':
        f.progress=0
        return
    }
    G.FX.impact.ring(f.x,f.y,8,f.r,f.tint,.34)
  }
  function front(f) {
    const mid=point(f,f.a,f.length*(f.progress||0))
    return {...point(mid,f.a+tau/4,-f.width),to:point(mid,f.a+tau/4,f.width),r:f.r}
  }
  function sweep(e,p,f,dt) {
    f.progress=Math.min(1,f.progress+dt*f.speed/f.length)
    if(!f.hit && covers(front(f),p) && !G.Shoals.safe(G.Game.st)) {
      f.hit=true
      if(p.hurt(e.damage*f.power,null,e) && !G.BossItems.is(p,'keel')) push(p,f.a,f.force)
    }
    return f.progress===1
  }
  function mirror(c,b) {
    c.save();c.translate(b.x,b.y)
    c.beginPath();c.moveTo(0,-14);c.lineTo(9,0);c.lineTo(0,14);c.lineTo(-9,0);c.closePath()
    c.fillStyle='#415ddb';c.fill();G.Danger.outline(c,'#bbfbff',2)
    c.fillStyle='#fff';c.fillRect(-3,-6,3,8);c.restore()
  }
  function shot(c,s) {
    if(s.lob && !s.bounced) {
      const h=Math.sin(Math.PI*s.t/s.bounceAt)*23
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-h)
      c.strokeStyle='#afeaff';c.lineWidth=2;c.stroke()
      c.beginPath();c.arc(0,-h,6,0,tau);c.fillStyle='#f2fffe';c.fill()
    }
    c.beginPath();c.arc(0,0,s.r+3,0,tau)
    c.strokeStyle=s.bounced?'#eac4ff':'#8ef9ff';c.lineWidth=2;c.stroke()
  }
  // Wind-torn streaks converge into the current. The moving wall only
  // paints its foam lip at the current collision sample.
  function current(c,z,k,time,trench=false) {
    const n=dist(z,z.to),r=z.r
    const t=G.Settings.get('reduceMotion')?0:time*(z.pull?-1:1)
    c.save();c.translate(z.x,z.y);c.rotate(aim(z,z.to))
    for(let i=0;i<n/4;i++) {
      const x=((i*59+t*(k===1?140:37))%n+n)%n
      const y=r*.85*Math.sin(i*73.1+t*.8)
      const h=(trench?10:6)*(.6+k*.6)
      c.fillStyle=trench?'#151a51':z.pull?'#432891bb':'#147ac3ad'
      c.fillRect(x-12,y-h,27,h*2)
      c.fillStyle=i%4?(z.pull?'#b9a4ff':'#69ebff'):'#f4ffff'
      c.fillRect(x-8,y,10+i%12,2)
      c.fillRect(x+6,y-3,4,3)
    }
    c.restore()
  }
  function cast(c,e,f,k) {
    const still=G.Settings.get('reduceMotion')
    for(const q of f.pools||[f.pool]) if(q)
      G.HazardArt.paint(c,{...q,age:f.age,wind:f.wind,key:'u'},still)
    if(f.banks) for(const b of f.banks) mirror(c,b)
    if(f.kind==='surface'||e.submerged) {
      const q=f.kind==='surface'?f:e
      for(let i=0;i<17;i++) {
        const p=point(q,i*2.4,(8+i)*(.45+k))
        c.fillStyle=i%3?'#49c4ff':'#ddffff'
        c.fillRect(p.x,p.y-13*k*Math.abs(Math.sin(i)),5,4+i%4)
      }
    }
    if(f.kind!=='wall') return
    c.save();c.translate(f.x,f.y);c.rotate(f.a)
    c.translate(f.length*(f.progress||0),0)
    const phase=still?0:(f.progress??k)*tau
    for(let y=-f.width-f.r;y<=f.width+f.r;y+=3) {
      const x=Math.round(7*Math.sin(y*.13+phase)+3*Math.sin(y*.51))
      const size=f.r*(.42+.58*k)
      c.fillStyle='#1747a1';c.fillRect(x-size,y,1.7*size,3)
      c.fillStyle='#29e1eb';c.fillRect(x-8,y,15,3)
      c.fillStyle='#e8ffff';c.fillRect(x+2,y,4+4*k,3)
      if(y%5===0) c.fillRect(x+12,y,3,3)
    }
    c.restore()
  }
  function draw(c,st) {
    if(!st.shoals) return
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.combo?.banks && !e.intent) for(const b of e.combo.banks) mirror(c,b)
    }
    for(const s of G.Projectiles.all()) if(s.brine && !s.bounced) mirror(c,s.bank)
  }
  return {plan,begin,leap,coversWall:(f,p)=>covers(front(f),p),release,advance,sweep,hit,shot,draw,cast,current}
})()
