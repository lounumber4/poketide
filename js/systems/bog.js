// Depth changes only the terrain wash. Threats, creatures and UI are
// composited afterwards. Every ring uses world-space collision radii.
G.Bog=(()=>{
  const tau=2*Math.PI,period=[0,13,9,6.5]
  const bone='#fff5cc',lime='#b5ff67',lilac='#e7acff',hot='#ff875b'
  function tick(st,p,dt) {
    const s=st.fen,depth=G.Chests.depthLevel(Math.hypot(p.x,p.y))
    const ring=s.ring=G.Enemies.RINGS.findLastIndex(r=>depth>=r.from)
    for(let i=0;i<4;i++) s.weights[i]+=(Number(i===ring)-s.weights[i])*Math.min(1,dt*2.5)
    if(!ring) {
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
  function fumes(c,z,k,col) {
    const t=G.Settings.get('reduceMotion')?0:z.age
    const r=z.r||30
    for(let i=0;i<24;i++) {
      const a=i*2.4,d=r*Math.sqrt((i+1)/25)
      const x=z.x+Math.cos(a)*d,y=z.y+Math.sin(a)*d
      const lift=(i*.23+t*.84)%1
      c.fillStyle='#250b35ac';c.fillRect(x-r*.16,y-4,r*.32,9)
      c.fillStyle=col
      c.fillRect(x-2,y-lift*(5+18*k),4,3+i%4)
    }
  }
  function line(c,a,b,col,r=0) {
    if(r) {
      const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/9)
      for(let i=0;i<n;i++) {
        const x=G.U.lerp(a.x,b.x,i/n),y=G.U.lerp(a.y,b.y,i/n)
        c.fillStyle='#331354b0';c.fillRect(x-7,y-r*.7,16,r*1.4)
        c.fillStyle=col;c.fillRect(x,y+Math.sin(i*6.97)*r*.83,5,5)
      }
    }
    c.beginPath();c.moveTo(a.x,a.y)
    c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-9,b.x,b.y)
    G.Danger.outline(c,col,3)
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
  function headstone(c,z) {
    const {x,y,node}=z
    c.fillStyle='#251c39'
    c.beginPath();c.roundRect(x-13,y-32,26,35,[11,11,1,1]);c.fill()
    G.Danger.outline(c,node.flash?'#ffffff':'#bfa6d5',3)
    c.fillStyle=z.linked?lime:'#85798c'
    c.fillRect(x-6,y-20,12,3);c.fillRect(x-2,y-25,4,18)
    c.fillStyle='#12091b';c.fillRect(x-17,y-43,34,7)
    c.fillStyle=hot;c.fillRect(x-15,y-41,30*node.hp/node.maxHp,3)
  }
  function cast(c,f,k) {
    if(f.pools) for(const z of f.pools) fumes(c,{...z,age:f.age},k,lilac)
    if(f.sites) for(const site of f.sites) bones(c,site)
    if(['venom','hex','web'].includes(f.kind)) fumes(c,f,k,lime)
    if(f.kind==='consume' && f.food && !f.food.dead) wisp(c,f.food.x,f.food.y-22*k)
  }
  function vent(c,z) {
    const k=Math.min(1,z.age/z.wind)
    const t=G.Settings.get('reduceMotion')?0:z.age
    const col=k<1?hot:z.ring===3?lilac:lime
    fumes(c,z,k,col)
    c.save();c.translate(z.x,z.y)
    glow(c,0,-4,z.r,col+'88')
    c.beginPath();c.ellipse(0,10,z.r*.56,10,0,0,tau)
    c.fillStyle='#170d23';c.fill()
    for(let i=-2;i<=2;i++) {
      const x=10*i,top=(4*i*i-12+5*Math.sin(t*7+i))*k-(k===1?22:0)
      c.fillStyle=i%2?lime:col
      c.beginPath()
      c.moveTo(x-7,11);c.lineTo(x-4,top+14);c.lineTo(x-10,top+7)
      c.lineTo(x+4,top);c.lineTo(x,top+8);c.lineTo(x+7,top+16);c.lineTo(x+4,12)
      c.closePath();c.fill()
      c.fillStyle=bone;c.fillRect(x-2,top-6,4,4);c.fillRect(x-2,1,4,9)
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
        fumes(c,z,k,lilac)
        continue
      }
      if(z.kind==='graves') {
        if(z.linked) {
          line(c,z.owner,z,lilac);line(c,z,p,lime)
          fumes(c,z,k,k>.72?hot:lilac)
        }
        if(!z.sentry) headstone(c,z)
        continue
      }
      if(z.kind==='cairn') {fumes(c,z,k,lime);headstone(c,z);continue}
      if(z.poison) {fumes(c,z,k,lime);continue}
      if(z.kind==='web') {
        for(let i=0;i<8;i++) {
          const a=tau*i/8
          c.beginPath();c.moveTo(z.x,z.y);c.lineTo(z.x+z.r*Math.cos(a),z.y+z.r*Math.sin(a))
          c.lineWidth=1.5;c.strokeStyle=bone;c.stroke()
        }
        for(const r of [z.r*.72,z.core]) {
          c.beginPath()
          for(let i=0;i<=8;i++) c.lineTo(z.x+r*Math.cos(tau*i/8),z.y+r*Math.sin(tau*i/8))
          c.stroke()
        }
        if(Math.hypot(z.x-p.x,z.y-p.y)<=z.core) line(c,z,z.owner,lime)
        continue
      }
      if(z.travel) {
        bones(c,z.body,z.ignited?hot:bone)
      }
      const explosive=z.kind==='blast' || z.travel || z.order || z.kind==='hex' && !z.bit
      const heat=z.bite&&!z.bit?z.age/z.bite:k
      fumes(c,z,heat,explosive?hot:lilac)
      if(explosive) {
        const q=z.travel?z.body:z
        G.LiveArt.flame(c,q,7+14*heat,G.Settings.get('reduceMotion')?0:z.age*11)
      }
    }
    for(const z of s.returns) {
      fumes(c,{...z,r:z.spec.r},z.age/z.spec.life,z.spec.hex?lilac:lime)
      bones(c,z)
      for(const e of G.EnemyMgr.list)
        if(!e.dead && e.horn && Math.hypot(e.x-z.x,e.y-z.y)<=e.horn.r) line(c,e,z,bone)
    }
    for(const e of G.EnemyMgr.list) if(!e.dead && e.horn) wisp(c,e.x,e.y-e.bodyH*.7)
    for(const z of s.vents) vent(c,z)
    c.restore()
  }
  return {tick,light,ground,cast}
})()
