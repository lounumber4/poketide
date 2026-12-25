// Ground art samples the same positions and timers as the hit tests. No
// persistent particles, independent animations or draws per unit of distance.
G.TrialArt=(()=>{
  const pi=Math.PI,tau=2*pi,ink='#17132b',white='#fff9dd',lime='#ceff56',green='#62ffd1',
    lilac='#e2afff',foam='#bbffff',gold='#ffcf56',red='#ff6b47'
  function stroke(c,color,w) {c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function ring(c,x,y,r,col,w=3,fill,from=0,to=tau) {
    c.beginPath();c.arc(x,y,r,from,to)
    if(fill) {c.fillStyle=fill;c.fill()}
    stroke(c,col,w)
  }
  function line(c,x,y,u,v,col,w=3) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);stroke(c,col,w)
  }
  function arrow(c,x,y,a,col,r=10) {
    c.save();c.translate(x,y);c.rotate(a)
    c.beginPath();c.moveTo(r,0);c.lineTo(-r,r*.73);c.lineTo(-r*.42,0);c.lineTo(-r,-r*.73)
    c.closePath();stroke(c,ink,4);c.fillStyle=col;c.fill()
    c.restore()
  }
  function dial(c,f,k,col) {
    ring(c,f.x,f.y,f.r,ink,6)
    ring(c,f.x,f.y,f.r,col,3,col+'29')
    ring(c,f.x,f.y,f.r-7,white,4,null,-pi/2,tau*(k-.25))
  }
  function pool(c,z,t,wash=false) {
    const {x,y,r}=z,a=Math.atan2(z.dy,z.dx)
    ring(c,x,y,r,ink,7,'#214d25ce')
    ring(c,x,y,r,lime,3,'#a8ff1844')
    ring(c,x,y,r-7,'#83dc42',2)
    for(let i=0;i<12;i++) {
      const b=i*2.4,d=19+i%5*9,u=(t*.84+i*.382)%1
      ring(c,x+d*Math.cos(b),y+d*Math.sin(b)-12*u,2+u*5,lime,2,'#6eae2a')
    }
    const dir=wash?a+pi:a
    for(let i=0;i<3;i++) {
      const d=18+i*22
      arrow(c,x+Math.cos(dir)*d,y+Math.sin(dir)*d,dir,wash?red:white,9)
    }
  }
  function brew(c,e,t) {
    const wash=e.marks.some(f=>f.rite==='wash')
    for(const z of e.pools||[]) pool(c,z,t,wash)
    for(const s of e.springs||[]) {
      ring(c,s.x,s.y,s.r,green,4,'#136f64b5')
      line(c,s.x,s.y-12,s.x,s.y+12,green,6)
      line(c,s.x-12,s.y,s.x+12,s.y,green,6)
    }
    for(const q of e.brews||[]) {
      const {a,b}=q
      if(!b || q.fused || a.dead || b.dead) continue
      c.setLineDash([3,9]);c.lineCap='round'
      line(c,a.x,a.y,b.x,b.y,ink,8)
      line(c,a.x,a.y,b.x,b.y,lime,4)
      c.setLineDash([])
      if(q.touch) ring(c,(a.x+b.x)/2,(a.y+b.y)/2,45,white,4,null,-pi/2,tau*(q.touch/.75-.25))
    }
  }
  // Chunky stepped silhouette so the tiny halves still have distinct eyes.
  function ooze(c,o) {
    const t=G.Settings.get('reduceMotion')?0:G.Game.st.time
    c.save();c.translate(Math.round(o.x),Math.round(o.y))
    const s=o.scale*3
    c.scale(s,s)
    c.fillStyle='#1613299c';c.fillRect(-8,-1,16,3)
    const rise=Math.round(Math.sin(t*5+o.x*.01))
    c.translate(0,rise)
    for(const [col,x,y,w,h] of [
      [ink,-9,-6,18,6],[ink,-7,-10,14,11],[ink,-4,-12,9,5],
      ['#346624',-8,-5,16,4],['#62ba22',-6,-9,12,8],['#91e921',-3,-11,7,9],
      [lime,-4,-9,7,6],[white,-3,-10,3,2],[lime,-7,-5,2,2],
      [ink,-2,-6,2,3],[ink,3,-6,2,3],[ink,0,-3,3,1]
    ]) {c.fillStyle=o.flash>0 && !G.Settings.get('reduceMotion')?white:col;c.fillRect(x,y,w,h)}
    c.restore()
    if(o.hp<o.maxHp) o.drawHealth(c,0)
  }
  function chains(c,e,t) {
    const roll=e.marks.find(f=>f.rite==='roll')
    for(const q of e.beads||[]) {
      const dx=e.x-q.x,dy=e.y-q.y,d=Math.hypot(dx,dy),n=Math.min(24,Math.ceil(d/18))
      c.save();c.translate(q.x,q.y);c.rotate(Math.atan2(dy,dx))
      line(c,0,0,d,0,ink,6);line(c,0,0,d,0,lilac,2)
      for(let i=0;i<n;i++) {
        c.beginPath();c.ellipse((i+.5)*d/n,0,9,i%2?2:5,0,0,tau)
        stroke(c,ink,5);stroke(c,roll?white:lilac,2)
      }
      ring(c,0,0,11,lilac,3,ink)
      ring(c,0,0,5,white,2,'#9651db')
      const x=d*q.age/2
      ring(c,x,0,15,'#d599ff77',6,'#6b35bd')
      ring(c,x,0,9,white,3,'#ffc1ff')
      c.restore()
    }
    const y=e.y-e.bodyH-13
    for(let i=0;i<4;i++) {
      const x=e.x+(i-1.5)*23
      ring(c,x,y,8,ink,5,i<e.charges?lilac:ink)
      ring(c,x,y,8,lilac,2)
    }
  }
  function cleave(c,f,k) {
    c.save();c.translate(f.x,f.y);c.rotate(f.aim)
    const r=f.r,h=f.span/2,col=f.returning?red:lilac
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-h,h);c.closePath()
    c.fillStyle='#9d185966';c.fill();G.Danger.outline(c,col,4)
    ring(c,0,0,r-9,white,4,null,-h,-h+k*f.span)
    ring(c,0,0,r-23,'#c693f7',2,null,-h,h)
    c.rotate((k-.5)*f.span*(f.returning?-1:1))
    c.beginPath();c.moveTo(r-52,-52);c.quadraticCurveTo(r+14,-12,r-27,65)
    c.quadraticCurveTo(r-14,-6,r-68,-26);c.closePath()
    stroke(c,ink,5);c.fillStyle=white;c.fill()
    c.restore()
  }
  function spiral(c,f,k,t) {
    c.save();c.translate(f.x,f.y)
    const r=f.r
    ring(c,0,0,r,'#94faff',3,'#044b9385')
    ring(c,0,0,r-7,white,3,null,-pi/2,tau*(k-.25))
    c.rotate(-f.sign*t*.63)
    for(let i=0;i<5;i++) {
      c.rotate(tau/5)
      c.beginPath()
      for(let j=0;j<=40;j++) {
        const a=j*.085*f.sign,d=r-16-(r-f.eye-18)*j/40
        c.lineTo(Math.cos(a)*d,Math.sin(a)*d)
      }
      stroke(c,'#06317a96',15);stroke(c,'#47ccffbc',8);stroke(c,'#d4ffffcc',2)
      const a=1.7*f.sign,d=(r+f.eye-14)/2
      arrow(c,Math.cos(a)*d,Math.sin(a)*d,a+f.sign*1.93,foam,12)
    }
    ring(c,0,0,f.eye,ink,7,'#06365da8')
    ring(c,0,0,f.eye,green,4)
    ring(c,0,0,f.eye-10,foam,2)
    c.restore()
  }
  function gate(c,f,t) {
    c.save();c.translate(f.x,f.y);c.rotate(f.aim)
    const x=G.BossTrials.front(f)
    for(const s of [-1,1]) {
      c.beginPath()
      for(let i=0;i<=24;i++) {
        const y=36+(f.r-36)*i/24
        c.lineTo(x+G.BossTrials.curl(y),s*y)
      }
      stroke(c,ink,34);stroke(c,'#1888db',28);stroke(c,'#92f8ff',16);stroke(c,'#fff9ec',5)
      for(let i=0;i<7;i++) {
        const y=43+i*35,edge=x+G.BossTrials.curl(y)
        ring(c,edge-10,s*y,6+Math.sin(i+t*5)*2,foam,3,'#2fa9de')
        if(i%2) arrow(c,edge+27,s*y,0,white)
      }
      ring(c,x+1,s*36,9,green,3,'#0a5268')
    }
    c.restore()
  }
  function rune(c,x,y,i,on) {
    c.save();c.translate(x,y);c.rotate(i*pi/2)
    c.beginPath();c.rect(-17,-17,34,34)
    c.fillStyle=on?'#9e3022':ink;c.fill()
    stroke(c,on?white:gold,3)
    arrow(c,0,0,0,on?white:gold,11)
    c.restore()
  }
  function court(c,e) {
    const f=e.marks.find(m=>m.rite==='writ'||m.rite==='witness')
    const h=G.Game.st.writ
    if(!f && !h) return
    if(!f && G.EnemyMgr.list.find(b=>b.signature && b.dex===227 && !b.dead)!==e) return
    if(!f && G.EnemyMgr.list.some(b=>b.signature && b.dex===227 && !b.dead && b.marks.some(m=>m.rite))) return
    const {x,y}=f||G.Game.player,r=f?.r||77
    c.save();c.translate(x,y)
    if(f) {
      ring(c,0,0,r,ink,6,'#47274040')
      ring(c,0,0,r,gold,3)
      for(let i=0;i<4;i++) {
        const a=(i+.5)*pi/2
        line(c,0,0,r*Math.cos(a),r*Math.sin(a),'#ffefb5',2)
      }
      if(f.q!=null) {
        const a=f.q*pi/2-pi/4
        c.beginPath();c.arc(0,0,r,a,a+pi/2);c.arc(0,0,f.inner,a+pi/2,a,true);c.closePath()
        c.fillStyle='#d93c22ac';c.fill();G.Danger.outline(c,red,4)
        ring(c,0,0,r-9,white,5,null,a,a+pi/2*(1+f.t/f.wind))
        for(let j=0;j<3;j++) {
          const d=f.inner+12+(r-f.inner-40)*j/3
          ring(c,0,0,d,'#ffbd6e',2,null,a+.035,a+pi/2-.035)
        }
      }
      ring(c,0,0,f.inner,ink,7,'#2b866abd')
      ring(c,0,0,f.inner,green,4)
      ring(c,0,0,f.inner-7,white,2)
    }
    for(let i=0;i<4;i++) {
      const a=i*pi/2,d=f?r-32:r,u=d*Math.cos(a),v=d*Math.sin(a)
      const on=f?i===f.q:i===h.q && h.pips===2
      rune(c,u,v,i,on)
      if(!f && h.q===i) for(let j=0;j<h.pips;j++) ring(c,u+12*j-6,v+24,4,ink,2,white)
    }
    c.restore()
  }
  function ground(c,e,t) {
    c.save()
    if(e.dex===224) brew(c,e,t)
    if(e.dex===225) chains(c,e,t)
    if(e.dex===227) court(c,e)
    for(const f of e.marks) {
      if(!f.rite || f.t < -f.wind) continue
      const k=G.U.clamp(1+(f.returning?f.t-f.duration:f.t)/f.wind,0,1)
      switch(f.rite) {
        case 'vat':
          dial(c,f,k,lime)
          arrow(c,f.x,f.y,Math.atan2(f.dy,f.dx),lime,20)
          break
        case 'wash':dial(c,f,k,lime);break
        case 'split':
          for(const p of f.ends) {
            line(c,f.x,f.y,p.x,p.y,lime)
            dial(c,{...p,r:25},k,lime)
          }
          break
        case 'roll':dial(c,f,k,lilac);break
        case 'cleave':cleave(c,f,k);break
        case 'eye':spiral(c,f,k,t);break
        case 'gate':gate(c,f,t);break
        case 'breach': {
          const {from}=f
          line(c,from.x,from.y,f.x,f.y,foam,6)
          for(let j=0;j<6;j++) {
            const u=(k+j/6)%1
            ring(c,G.U.lerp(from.x,f.x,u),G.U.lerp(from.y,f.y,u),6+5*u,white,2)
          }
          dial(c,f,k,red)
        }
      }
    }
    c.restore()
  }
  function collapse(c,e,k,y) {
    c.save()
    if(e.dex===224) {
      for(let j=-2;j<=2;j++) {
        const v=(k*2+Math.abs(j)*.2)%1
        line(c,j*12,y*(1-v),j*12,y*(1-v)+17,lime,7)
      }
      c.scale(1,.25)
      ring(c,0,0,15+124*k,lime,3,'#85d715ab')
    } else if(e.dex===225) {
      for(let i=-2;i<=1;i++) {
        const x=(i+.5)*56
        c.beginPath();c.moveTo(x,y-k*126)
        c.quadraticCurveTo(x+44,y-k*150,x-11,y+47-k*137)
        stroke(c,white,4)
      }
      c.translate(90,-143*(1-k));c.rotate(k*pi/2)
      ring(c,-50,0,50,lilac,13,null,-1.6,1.57)
      line(c,-50,-50,-160,-50,gold,8)
    } else if(e.dex===226) {
      c.scale(1,.38)
      for(let i=0;i<3;i++) ring(c,0,0,(144-i*33)*(1-k),foam,5)
    } else {
      const tilt=(1-Math.min(1,k*3))*.54
      line(c,-76,y-tilt*76,76,y+tilt*76,gold,6)
      for(const s of [-1,1]) {
        line(c,76*s,y+tilt*76*s,76*s,y+tilt*76*s+36,white,3)
        line(c,76*s-21,y+tilt*76*s+36,76*s+21,y+tilt*76*s+36,gold,9)
      }
      for(let i=0;i<4;i++) rune(c,(i-1.5)*(35+k*76),y-85+240*k*k,i,true)
    }
    c.restore()
  }
  return {ground,collapse,ooze}
})()
