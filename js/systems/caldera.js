// The caldera's vents, flying rocks and molten seams share their simulation clocks.
G.Caldera=(()=>{
  const tau=Math.PI*2,period=[0,13,9,6.5]
  const gold='#ffcc53',ivory='#fff8ce',hot='#ff652c',ice='#8eeaff'
  const offset=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d})
  function open(s,p) {
    // Pick a normal with a walkable exit into the 72-unit clear strip.
    // Wait a beat in a pocket with no walkable exit.
    const ring=s.ring,base=s.turn%2?1.19:-1.19
    let normal
    for(let i=0;i<12;i++) {
      const a=base+i*tau/12
      if([14,28,42,56,68].every(d=>{
        const q=offset(p,a,d)
        return G.World.floor(q.x,q.y)
      })) {normal=a;break}
    }
    if(normal==null) {s.next=.75;return}
    const a=normal-tau/4
    const mark=(kind,o,r,delay,life,to)=>s.vents.push({...o,kind,ring,r,to,age:0,wind:1.4+delay,
      life,planeHazard:true,key:'r',sourceName:kind==='vent'?'Lava vent':'Lava fissure'})
    if(ring===1) mark('vent',{x:p.x,y:p.y},48,0,.84)
    else if(ring===2) {
      const left=offset(p,a,-108),right=offset(p,a,108)
      mark('vent',left,42,0,1.45)
      mark('vent',right,42,.24,1.45)
      mark('fissure',left,19,.5,1.32,right)
    } else {
      // Center fires first. Both flanks follow only after the center cools.
      // At 116 spacing and 22 radius neither phase touches the exit strip.
      for(const d of [0,-116,116]) {
        const q=offset(p,normal,d)
        mark('fissure',offset(q,a,-236),22,d?1.06:0,.85,offset(q,a,236))
      }
    }
    s.turn++
    s.next=period[ring]
    G.Audio.warning()
  }
  function tick(s,st,p,dt) {
    const depth=G.Chests.depthLevel(Math.hypot(p.x,p.y))
    const ring=G.Enemies.RINGS.findLastIndex(r=>depth>=r.from)
    for(let i=0;i<4;i++) s.weights[i]+=(Number(i===ring)-s.weights[i])*Math.min(1,dt*2.5)
    if(ring!==s.ring || !ring) {
      s.ring=ring
      s.vents.length=0
      s.next=4
      return
    }
    if((s.next-=dt)<=0 && !s.vents.length) open(s,p)
    s.vents=s.vents.filter(z=>{
      z.age+=dt
      if(z.age>=z.wind+z.life) return false
      if(z.age>=z.wind && !z.hit && G.EnemyMechanics.covers(z,p) && !G.Wilderness.guards(z)) {
        z.hit=p.hurt(Math.max(6,p.maxHp*.055),null,z)
      }
      return true
    })
  }
  function light(c,st,x,y,w,h) {
    const [sun,mid,outer,deep]=st.peaks.weights,t=G.Settings.get('reduceMotion')?0:st.time
    c.save()
    c.translate(x,y)
    for(const [weight,col] of [[sun,'#ffcb7933'],[mid,'#a046323e'],[outer,'#4f243943'],[deep,'#290e2680']]) {
      if(weight<.002) continue
      c.globalAlpha=weight
      c.fillStyle=col;c.fillRect(0,0,w,h)
    }
    // Low wind-blown heat ribbons across the sunlit terraces.
    c.globalAlpha=.24*sun+.34*mid+.18*outer
    c.fillStyle='#ffdfa0'
    for(let i=0;i<30;i++) {
      const u=Math.floor((i*347+12*t)%(w+110))-110,v=(i*149)%h
      for(let j=0;j<5;j++) c.fillRect(u+j*15,v+Math.round(2*Math.sin(t*3+i+j)),14,1)
    }
    if(outer+deep>.01) {
      c.globalAlpha=outer*.68+deep
      const g=c.createRadialGradient(w/2,h/2,52,w/2,h/2,Math.hypot(w,h)*.55)
      g.addColorStop(0,'#da200000');g.addColorStop(.63,'#df300024');g.addColorStop(1,'#ff540391')
      c.fillStyle=g;c.fillRect(0,0,w,h)
      // Rippling strata on the two incandescent rims of the caldera.
      c.globalAlpha=.18*outer+.46*deep
      for(let side=0;side<2;side++) for(let u=0;u<w;u+=12) {
        const r=Math.round(5+4*Math.cos(u*.016+t*.38+side)+3*Math.sin(u*.037+side))
        for(const [i,col] of [[3,'#7e251d'],[2,'#ef491b'],[1,'#ffbb42']]) {
          c.fillStyle=col
          const d=4*i*r
          c.fillRect(u,side?h-d:0,12,d)
        }
      }
    }
    c.globalAlpha=.18*sun+.52*mid+.76*outer+.67*deep
    for(let i=0;i<135;i++) {
      const coal=i%3===0
      const u=Math.round((i*263+t*(outer*83+14))%w)
      const v=Math.round(((i*i*107+(coal?-1:1)*t*(23+i%25))%h+h)%h)
      c.fillStyle=coal?gold:i%2?'#dcb9a7':'#281a30'
      c.fillRect(u,v,2+Math.round(outer*4),i%5?2:3)
      if(coal && sun<.5) {c.fillStyle=hot;c.fillRect(u,v+2,3,3)}
    }
    c.restore()
  }
  function pool(c,q,k,lit=false) {
    const r=q.r,t=G.Settings.get('reduceMotion')?0:q.age
    // Basalt chunks split apart to reveal the molten core.
    for(let i=0;i<16;i++) {
      const v=offset(q,i*2.4,r*Math.sqrt(i/19))
      const h=3+r*.16*(.6+k*.5)
      c.fillStyle=i%3?'#482332':'#241828'
      c.fillRect(v.x-h,v.y-h*.7,2*h,1.4*h)
      c.fillStyle=lit?hot:'#cb4522'
      c.fillRect(v.x-h*.7,v.y-h*.4,h*(.6+k),h*.8)
      const lift=(lit?1:k*.52)*(6+4*Math.sin(i*5+t*9))
      c.fillStyle=i%3?gold:ivory
      c.fillRect(v.x,v.y-lift,3,lit?lift:3)
    }
  }
  function seam(c,z,k,lit) {
    const d=Math.hypot(z.to.x-z.x,z.to.y-z.y),r=z.r
    c.save();c.translate(z.x,z.y);c.rotate(Math.atan2(z.to.y-z.y,z.to.x-z.x))
    c.lineJoin='round';c.beginPath();c.moveTo(0,0)
    for(let x=9;x<d;x+=9) c.lineTo(x,r*.45*Math.sin(x*1.65))
    c.lineTo(d,0)
    c.strokeStyle='#381632';c.lineWidth=4+r*(lit?.92:.52);c.stroke()
    c.strokeStyle=lit?hot:'#cf5128';c.lineWidth=2+r*.63*k;c.stroke()
    c.strokeStyle=lit?ivory:gold;c.lineWidth=1+3*k;c.stroke()
    for(let x=0;x<=d;x+=17) {
      const y=Math.sin(x+1)*r*.86
      c.fillStyle=x%2?hot:gold;c.fillRect(x,y,4,3+k*4)
    }
    c.restore()
  }
  function stone(c,f,q,k) {
    const {x:u,y:v}=q.stone||f.origin
    c.save();c.translate(u,v)
    if(!G.Settings.get('reduceMotion')) c.rotate(k*4.2)
    const slab=f.kind==='slab',bomb=f.kind==='mortar'
    if(f.kind==='fragment') c.scale(.64,.64)
    if(slab) c.scale(1,.55)
    c.beginPath()
    if(bomb) c.arc(0,0,13,0,tau)
    else if(slab || f.kind==='blocks') c.roundRect(-13,-13,26,26,2)
    else {
      c.moveTo(-14,-5)
      for(const [x,y] of [[-5,-14],[8,-11],[14,-2],[9,12],[-6,14],[-12,7]]) c.lineTo(x,y)
      c.closePath()
    }
    c.fillStyle='#302439';c.fill();G.Danger.outline(c,hot,3)
    c.fillStyle='#816175';c.fillRect(-8,-6,7,9);c.fillRect(-5,-9,9,5)
    c.fillStyle=ivory;c.fillRect(-6,-6,4,4)
    if(bomb) {
      c.fillStyle=gold;c.fillRect(-4,-16,8,4);c.fillRect(-1,-21,3,6)
      c.fillStyle=hot;c.fillRect(-4,-25,9,8)
      c.fillStyle=ivory;c.fillRect(-2,-24,5,5)
    } else {
      c.fillStyle=hot;c.fillRect(3,-7,4,9);c.fillRect(-2,1,8,4);c.fillRect(-3,5,4,7)
      c.fillStyle=gold;c.fillRect(4,-5,2,8);c.fillRect(-1,3,6,2);c.fillRect(-2,4,2,7)
    }
    c.restore()
  }
  function shield(c,o,f,k,active) {
    c.save()
    if(!active) c.setLineDash([6,5])
    const r=f.shellRadius,center={x:o.x,y:o.y-r*.52}
    c.beginPath();c.arc(center.x,center.y,r,f.a-f.arc/2,f.a+f.arc/2)
    G.Danger.outline(c,active?ice:ivory,active?7:4)
    c.strokeStyle=active?'#efffff':ice;c.lineWidth=2;c.stroke()
    const q=offset(center,f.a,r)
    c.setLineDash([])
    c.translate(q.x,q.y)
    if(!active && f.glint) {
      c.fillStyle=ice;c.fillRect(-19,-2,38,4);c.fillRect(-2,-19,4,38)
    }
    c.rotate(tau/8)
    const n=active?6:3+9*k
    c.fillStyle=!active && f.glint?'#fff':ivory;c.fillRect(-n,-n,2*n,2*n)
    c.strokeStyle='#316480';c.strokeRect(-n,-n,2*n,2*n)
    c.restore()
  }
  function cast(c,f,k) {
    if(f.pools) for(const q of f.pools) {
      c.beginPath();c.ellipse(q.x,q.y,5+10*k,2+5*k,0,0,tau)
      c.fillStyle='#160d2480';c.fill()
      stone(c,f,q,k)
    }
    if(f.arc) shield(c,f,f,k,false)
  }
  function ground(c,st) {
    const s=st.peaks
    for(const z of [...s.fields,...s.vents]) {
      const lit=z.age>=z.wind,k=lit?1:z.age/z.wind
      if(z.to) seam(c,z,k,lit)
      else {
        if(z.origin && !lit) stone(c,z,z,k)
        else pool(c,z,k,lit)
      }
    }
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.plates) {
        const x=Math.round(e.x-5*e.plates),y=Math.round(e.y+e.r+4)
        for(let i=0;i<e.plates;i++) {
          c.fillStyle='#1c1526';c.fillRect(x+i*10,y,10,8)
          c.fillStyle=ice;c.fillRect(x+i*10+1,y+1,7,5)
        }
      }
    }
    for(const e of G.EnemyMgr.list) if(!e.dead && e.shell) shield(c,e,e.shell,1,true)
  }
  return {tick,light,ground,cast,pool,seam}
})()
