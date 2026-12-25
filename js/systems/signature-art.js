// Draw in the primary weapon pass, below solid actors and all danger markers.
G.SignatureArt = (() => {
  const tau=2*Math.PI
  function line(c,color,width,x,y,u,v) {
    c.strokeStyle=color; c.lineWidth=width
    c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke()
  }
  function shape(c,color,points) {
    c.fillStyle=color
    c.beginPath()
    for(const [x,y] of points) c.lineTo(x,y)
    c.closePath(); c.fill()
  }
  function star(c,x,y,r,color) {
    shape(c,color,[[x-r,y],[x-2,y-2],[x,y-r],[x+2,y-2],[x+r,y],[x+2,y+2],[x,y+r],[x-2,y+2]])
  }
  function arc(c,color,width,r,a,b) {
    c.strokeStyle=color; c.lineWidth=width
    c.beginPath(); c.arc(0,0,r,a,b); c.stroke()
  }
  function taper(c,x1,x2,width,color) {
    shape(c,color,[[x1,0],[x2,-width],[x2,width]])
  }
  function arrow(c,p) {
    c.save()
    c.translate(p.x,p.y-29); c.rotate(Math.atan2(p.vy,p.vx))
    c.scale(p.volley?.76:1,p.r/6)
    const length=Math.min(178,p.t*p.m.speed)
    taper(c,-length,0,10,'#61ff7470')
    taper(c,-length,0,4,'#caff7f')
    line(c,'#164929',7,-52,0,7,0)
    line(c,'#fffcac',3,-52,0,7,0)
    for(const side of [-1,1]) {
      shape(c,'#82f56d',[[-51,0],[-62,side*9],[-43,side*8],[-34,0]])
      shape(c,'#c2ff71',[[15,0],[-12,side*11],[-6,0]])
      shape(c,'#ffffff',[[14,0],[-6,side*5],[-4,0]])
      for(let i=0;i<3;i++) {
        const x=-length*(i+1)/3
        star(c,x,side*(5+4*Math.sin(p.t*20+i)),4,'#cdff9c')
      }
    }
    c.restore()
  }
  function flame(c,s) {
    const {range,arc:spread}=s.m
    const phase=s.phase
    if(phase<0) {
      arc(c,'#ffce66',3,30-phase*14,-spread/2,spread/2)
      star(c,32,0,s.m.lvl===3?24+phase*8:9,'#fff3ca')
      return
    }
    const beat=phase%1
    c.beginPath(); c.moveTo(0,0); c.arc(0,0,range,-spread/2,spread/2)
    c.fillStyle='#ff5b1f42'; c.fill()
    arc(c,'#ffb44399',3,range*(.45+.55*beat),-spread/2,spread/2)
    for(const [color,k,w] of [['#d83319',1,16],['#ff8114',.91,13],['#ffdf4c',.74,9],['#fff6ac',.54,6]]) {
      for(let i=-5;i<=5;i++) {
        c.save()
        c.rotate(i*spread/11)
        const f=Math.sin(i*2.4+phase*5+k*4)
        const r=range*(.87+.13*f+.05*Math.sin(beat*Math.PI))
        const x=r*k
        shape(c,color,[[4,0],[x*.68,-w],[x*.81,-w*.36],[x,f*10],[x*.74,w],[x*.4,w*.58]])
        if(k===1) {
          c.fillStyle=i%2?'#ffae24':'#fff478'
          c.fillRect(r+16*beat,f*9,4,4)
        }
        c.restore()
      }
    }
  }
  function blade(c,s) {
    const r=s.m.range,start=-s.m.arc/2
    const end=start+s.m.arc*G.U.clamp((s.time-.24)/.21,0,1)
    const wind=s.time<.24
    arc(c,'#dcafffaa',2,r,start,-start)
    if(wind) {
      line(c,'#e6c4ff',3,0,0,r*Math.cos(start),r*Math.sin(start))
      arc(c,'#fff4d9',4,r-8,start,start+s.m.arc*s.time/.24)
      return
    }
    c.globalAlpha*=Math.min(1,(.62-s.time)/.14)
    // Concentric cuts with staggered starts leave a tapered, hooked blade.
    for(const [inset,width,color,delay] of [[26,46,'#822de55c',0],[12,22,'#a95af6',.09],
      [4,7,'#fff1ff',.14],[26,3,'#ecd3ff',.35],[42,2,'#cb8fff',.55]]) {
      if(end>start+delay) arc(c,color,width,r-inset,start+delay,end)
    }
    c.rotate(end)
    line(c,'#39174b',10,20,0,r-8,0)
    line(c,'#eed3a9',4,20,0,r-8,0)
    shape(c,'#f8eaff',[[r,-27],[r+3,9],[r-16,29],[r-51,44],[r-26,18],[r-20,0]])
    star(c,r-16,0,19,'#ffffff')
  }
  // A tapered ribbon, thickest just behind the cutting tip. Mirroring the
  // local Y axis gives the backhand the opposite leading edge.
  function crescent(c,r,start,end,width,color) {
    const steps=Math.ceil((end-start)*12)
    if(!steps) return
    c.fillStyle=color
    c.beginPath()
    c.arc(0,0,r,start,end)
    for(let i=steps;i>=0;i--) {
      const t=i/steps,a=start+t*(end-start)
      const inner=r-width*Math.sin(Math.PI*t)*(.32+1.6*t)
      c.lineTo(inner*Math.cos(a),inner*Math.sin(a))
    }
    c.closePath()
    c.fill()
  }
  function sword(c,s) {
    const {m,swing:{reverse,spin,progress}}=s,r=m.sweepRange
    const reduced=G.Settings.get('reduceMotion')
    const travel=reduced?1:1-(1-Math.min(1,progress*1.55))**3
    const start=spin?-Math.PI:-m.arc/2,end=start+(spin?tau:m.arc)*travel
    c.globalAlpha*=Math.min(1,(1-progress)*3)
    if(reverse) c.scale(1,-1)
    if(spin) {
      arc(c,'#f58a264d',26,r-10,0,tau)
      arc(c,'#ffb326',8,r-3,0,tau)
      arc(c,'#fffbd2',3,r,0,tau)
      for(let i=0;i<12;i++) {
        const a=i*tau/12
        star(c,r*Math.cos(a),r*Math.sin(a),i%3?6:12,'#ffffe4')
        arc(c,'#ffdc73',2,r-23,a,a+.32)
      }
    }
    crescent(c,r+4,start,end,50,'#ffad293a')
    crescent(c,r+2,start,end,24,'#d76b17')
    crescent(c,r,start,end,20,'#ffca38')
    crescent(c,r-4,start,end,12,'#fffddf')
    crescent(c,r-7,start,end,5,'#ffffff')
    crescent(c,r-31,start,end,4,'#fff1a0')
    if(!reduced) for(let i=1;i<9;i++) {
      const a=end-(end-start)*i/10,d=r+4+((i*17)%23)*progress
      star(c,d*Math.cos(a),d*Math.sin(a),i%3?4:9,i%2?'#ffca44':'#ffffff')
    }
    if(m.thrustWidth && !spin) {
      const w=m.thrustWidth/2
      shape(c,'#ffb720b0',[[24,0],[r,-w],[m.range,0],[r,w]])
      shape(c,'#fffecb',[[35,0],[r,-5],[m.range,0],[r,5]])
      star(c,m.range,0,10,'#ffffff')
    }
    // A faceted blade and a sun-shaped crossguard anchor the sweep.
    c.rotate(end)
    const w=m.branch===m.def.branches[1]?13:8
    line(c,'#743e21',9,14,0,44,0)
    line(c,'#ffcc54',4,14,0,44,0)
    shape(c,'#ffab2638',[[28,-w-9],[r-22,-w-5],[r+12,0],[r-22,w+5],[28,w+9]])
    shape(c,'#ffc140',[[39,-w-2],[r-22,-w],[r+4,0],[r-22,w],[39,w+2]])
    shape(c,'#fffde9',[[42,-w],[r-22,2-w],[r,0],[r-22,w-2],[42,w]])
    shape(c,'#b8daf0',[[42,0],[r,0],[r-22,w-2],[42,w]])
    shape(c,'#f19c26',[[43,-3],[r-14,0],[43,3]])
    line(c,'#fff8a5',2,43,0,r-25,0)
    for(const side of [1,-1]) {
      shape(c,'#ffb32c',[[35,0],[42,side*20],[50,side*23],[45,0]])
      line(c,'#fff2a1',2,40,0,45,side*19)
    }
    star(c,41,0,13,'#ffffff')
    star(c,41,0,6,'#45c4ff')
    star(c,r-4,0,15,'#ffffbb')
  }
  function wave(c,p) {
    c.save()
    c.translate(p.x,p.y-29)
    c.rotate(Math.atan2(p.vy,p.vx))
    const r=p.r
    if(!G.Settings.get('reduceMotion')) {
      const length=Math.min(85,p.t*p.m.def.evolution.waveSpeed)
      taper(c,-length,4,r*.9,'#ffb42055')
      for(const side of [-1,1]) {
        line(c,'#ffe577',2,-length*.8,side*r*.42,4,side*r*.42)
        star(c,-length*.6,side*r*.42,6,'#fffbd5')
      }
    }
    c.translate(-r*.45,0)
    crescent(c,r*1.25,-1.35,1.35,r,'#ffae2480')
    crescent(c,r*1.12,-1.35,1.35,r*.62,'#ffba19')
    crescent(c,r,-1.35,1.35,r*.33,'#ffffe1')
    star(c,r,0,10,'#ffffff')
    c.restore()
  }
  function beam(c,s,p,target) {
    const width=(4+s.ticks*1.6)*(target===s.target?1:.66)
    // Bridge the raised staff orb to the victim's torso, even as they move.
    const fork=!s.m.evolved && target!==s.target
    const x=fork?s.target.x-p.x:Math.cos(s.a)<0?-27:27,y=fork?0:-34
    const dx=target.x-p.x-x,dy=target.y-p.y-y
    c.translate(x,y)
    c.rotate(Math.atan2(dy,dx))
    const span=Math.hypot(dx,dy)
    if(!s.ticks) {line(c,'#bde6ff',2,0,0,span,0);star(c,0,0,12,'#a3fbff');return}
    line(c,'#335aff77',width*2.3,0,0,span,0)
    line(c,s.m.evolved?'#70f5fa':'#35caff',width,0,0,span,0)
    line(c,'#efffff',width*.48,0,0,span,0)
    for(let i=0;i<6;i++) {
      const u=(i/6+s.time*1.6)%1
      star(c,span*u,(i%2?1:-1)*(width+4),4+u*5,'#bcffff')
    }
    for(const x of [0,span]) {
      c.save()
      c.translate(x,0);c.rotate(s.time*2)
      for(let i=0;i<4;i++) {
        c.rotate(Math.PI/2)
        arc(c,'#b8f7ff',3,width+10,.15,1.35)
        star(c,width+11,0,6,'#ffffff')
      }
      c.restore()
    }
  }
  function spectral(c,p) {
    c.save()
    c.translate(p.x,p.y-24)
    c.rotate(p.t*10)
    arc(c,'#b953ff80',16,25,0,5)
    arc(c,'#e2bbff',6,28,0,4)
    shape(c,'#fff1fe',[[23,-3],[32,-2],[28,18],[10,27],[19,15]])
    star(c,0,0,12,'#ffffff')
    for(let i=0;i<Math.min(6,p.harvest);i++) {
      c.rotate(tau/6)
      star(c,0,37,6,'#c990ff')
    }
    c.restore()
  }
  function ground(c,f) {
    c.save()
    c.globalAlpha*=.7*Math.min(1,f.life/.28)
    if(f.kind==='fire') {
      c.translate(f.x,f.y); c.rotate(f.a)
      const r=f.m.range,a=f.m.arc/2
      c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-a,a);c.closePath()
      c.fillStyle='#f471185e';c.fill()
      for(let i=0;i<16;i++) {
        const d=r*(.38+.56*((7*i)%13)/13),t=a*(i/8-1)
        star(c,d*Math.cos(t),d*Math.sin(t),5+3*Math.sin(f.life*10+i),'#ffc459')
      }
    } else {
      const vine=f.kind==='vine'
      const color=vine?'#b8ff68':'#ff8924'
      for(let i=1;i<f.path.length;i++) {
        const {x,y}=f.path[i-1],q=f.path[i]
        line(c,vine?'#135535':'#b03910a6',vine?6:f.width,x,y,q.x,q.y)
        line(c,color,vine?2:6,x,y,q.x,q.y)
        if(vine) {
          const d=i%2===0?1:-1
          shape(c,color,[[x-4,y],[x+7,y-11*d],[x+4,y-2*d]])
        } else {
          for(let j=1;j<=8;j++) {
            const dx=G.U.lerp(x,q.x,j/9),dy=G.U.lerp(y,q.y,j/9)
            star(c,dx,dy+Math.sin(j*4+f.life*5)*9,11,'#ffdf5f')
          }
        }
      }
    }
    c.restore()
  }
  function flare(c,f,kind,tint) {
    c.save()
    c.translate(f.x,f.y-14)
    const t=1-f.life/.7,r=f.radius*(.25+.75*Math.min(1,t*2))
    c.globalAlpha*=Math.min(.9,f.life*3)
    for(let i=0;i<12;i++) {
      c.rotate(tau/12)
      if(kind==='longbow') shape(c,tint,[[r,-15],[r-36,0],[r+2,9],[r-9,0]])
      if(kind==='channel') {
        line(c,'#abf3ff',3,r-36,0,r,0)
        for(const j of [-1,1]) line(c,tint,3,r-26,0,r-8,j*12)
      }
      if(kind==='sword') taper(c,r-58,r,7,'#ffdb68')
      if(kind==='scythe') arc(c,'#d692ff',5,r,0,.37)
      star(c,r,0,kind==='breath'?17:8,'#ffffd5')
    }
    c.restore()
  }
  function draw(c,p,now) {
    c.save()
    const kind=p.creature.signature.kind
    for(const f of p.trails) ground(c,f)
    if(p.ultimate.flare) flare(c,p.ultimate.flare,kind,G.U.TYPE_COLOR[p.creature.types[0]])
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.root) {
        G.FXMarker(c,e.x,e.y,e.r+5,'#bcff75')
        for(const d of [-1,1]) star(c,e.x+d*e.r,e.y-4,9,'#96eb57')
      }
      if(e.freeze) for(const d of [-1,0,1]) {
        const x=e.x+d*(e.r+2),y=e.y+6
        shape(c,'#8dfcffbb',[[x-9,y],[x+d*7,y-36],[x+9,y]])
        star(c,x+d*5,y-29,7,'#e9ffff')
      }
    }
    if(kind==='sword' && (!p.guardTime || p.sunShield)) {
      G.FXMarker(c,p.x,p.y,34,'#fff2ab')
      for(let i=-1;i<=1;i++) star(c,p.x+i*21,p.y+21-i*i*5,7,'#ffdf68')
      if(p.sunShield) {
        c.save()
        c.translate(p.x,p.y-27)
        arc(c,'#ffd668',3,40,0,tau)
        c.restore()
      }
    }
    for(const w of p.wisps) {
      const x=w.x,y=w.y-21+3*Math.sin(now*7)
      shape(c,'#a347fc',[[x-7,y],[x+4,y-14],[x+7,y],[x,y+8]])
      star(c,x,y,6,'#fff0ff')
    }
    const s=p.cast
    if(s) {
      c.translate(p.x,p.y-(kind==='breath'?41:29))
      if(kind!=='channel') c.rotate(s.a)
      switch(kind) {
        case 'longbow':
          line(c,'#affd88a0',2,24,0,s.m.range,0)
          star(c,30,0,6+80*s.time,'#e4ffbd')
          break
        case 'breath': flame(c,s); break
        case 'scythe': blade(c,s); break
        case 'sword': sword(c,s); break
        case 'channel':
          for(const target of s.targets) {
            c.save()
            beam(c,s,p,target)
            c.restore()
          }
          break
      }
    }
    c.restore()
  }
  return {draw,arrow,spectral,wave}
})()
