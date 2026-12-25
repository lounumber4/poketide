// All geometry comes from the locked marks, shared props and simulation clock.
G.DuelArt=(()=>{
  const tau=Math.PI*2,ink='#171329',gold='#ffd362',white='#fff6cf',aqua='#74eaff',green='#bbf975'
  const tones={thunder:'#b6a1ff',ice:aqua,ember:'#ff8654'}
  const still=()=>G.Settings.get('reduceMotion')
  const point=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)})
  function line(c,p,q,col,w=3) {
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y)
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  function ring(c,p,r,col,fill,width=3,end=tau) {
    c.beginPath();c.arc(p.x,p.y,r,-tau/4,end-tau/4)
    if(fill) {c.fillStyle=fill;c.fill()}
    c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
  function shape(c,path,fill,col=ink,w=3) {
    const d=new Path2D(path)
    c.fillStyle=fill;c.fill(d);c.strokeStyle=col;c.lineWidth=w;c.stroke(d)
  }
  function jewel(c,p,col,r=11) {
    c.save();c.translate(p.x,p.y);c.rotate(tau/8)
    c.fillStyle=ink;c.fillRect(-r-3,-r-3,2*r+6,2*r+6)
    c.fillStyle=col;c.fillRect(-r,-r,2*r,2*r)
    c.fillStyle=white;c.fillRect(-r+2,-r+2,r*.75,r*.75)
    c.restore()
  }
  function lane(c,p,q,w,col,k) {
    c.save()
    c.lineCap='round'
    line(c,p,q,ink,w+6)
    line(c,p,q,col,w+2)
    line(c,p,q,'#50263f',w-4)
    line(c,p,{x:G.U.lerp(p.x,q.x,k),y:G.U.lerp(p.y,q.y,k)},col,w-8)
    c.setLineDash([11,9]);line(c,p,q,white,3)
    c.restore()
  }
  function banner(c,b,sun,t) {
    c.save();c.translate(b.x,b.y)
    c.fillStyle=ink;c.fillRect(-5,-114,10,121);c.fillRect(-15,-5,30,12)
    c.fillStyle=gold;c.fillRect(-2,-114,4,115);c.fillRect(-11,-3,22,5)
    jewel(c,{x:0,y:-116},sun?gold:aqua,8)
    c.transform(1,.05*Math.cos(t*5),0,1,0,0)
    shape(c,sun?'M4 -105 L34 -110 66 -102 66 -50 34 -57 4 -52Z':
      'M4 -105 L40 -108 79 -97 55 -79 73 -54 36 -61 4 -54Z',sun?'#b03922':'#144579',ink,6)
    shape(c,'M5 -104 L34 -108 65 -101 62 -95 34 -101 5 -97Z',gold,gold,1)
    c.translate(31,-81)
    if(sun) {
      for(let i=0;i<8;i++) {c.rotate(tau/8);c.fillStyle=gold;c.fillRect(-2,12,4,6)}
      ring(c,{x:0,y:0},9,white,gold)
    } else shape(c,'M-14 -12 L4 -12 17 0 4 12 -14 12 -2 0 Z',aqua,white,2)
    c.restore()
  }
  function prop(c,o) {
    const e=o.leader
    c.save()
    if(o.recruit==='mirrors') {
      // The actor is drawn from the original clock, without the foot shadow.
      c.globalAlpha*=o.stun?.36:.78
      e.anim.draw(c,o.x,o.y)
      c.setLineDash([16,9]);G.FXMarker(c,o.x,o.y,o.r,aqua)
    } else if(o.recruit==='banners') {
      banner(c,o,o.sun,still()?0:e.age)
      c.fillStyle=ink;c.fillRect(o.x-28,o.y+12,56,9)
      c.fillStyle=o.sun?gold:aqua;c.fillRect(o.x-26,o.y+14,52*o.hp/o.maxHp,5)
    } else {
      const lit=e.wheel?.next===o.number
      c.translate(o.x,o.y)
      if(e.age<o.darkUntil) c.globalAlpha*=.4
      if(lit) {
        ring(c,{x:0,y:0},45,white,'#ffcf4760',3)
        shape(c,'M-10 -56 H10 L0 -43 Z',white)
      }
      shape(c,'M-30 -26 L0 -35 30 -26 30 5 20 22 0 36 -20 22 -30 5Z',lit?gold:'#977449',ink,5)
      shape(c,'M-23 -21 L0 -28 23 -21 23 3 14 17 0 27 -14 17 -23 3Z',lit?'#943d1f':'#263247',lit?white:gold,3)
      c.font='bold 34px Pixel';c.textAlign='center';c.fillStyle=lit?white:gold
      c.fillText(o.number,0,9)
      for(const x of [-26,26]) {c.fillStyle=white;c.fillRect(x-2,-11,4,5)}
      if(o.hp<o.maxHp) {c.fillStyle=ink;c.fillRect(-24,38,48,7);c.fillStyle=gold;c.fillRect(-22,40,44*o.hp/o.maxHp,3)}
    }
    c.restore()
  }
  function badge(c,e) {
    c.save()
    if(e.dismounted) {
      c.save();c.translate(e.x+90,e.y+19);c.rotate(1.35)
      banner(c,{x:0,y:0},true,0)
      c.restore()
    }
    if(e.sunWard) {
      ring(c,{x:e.x,y:e.y-e.bodyH*.49},e.bodyH*.59,gold,'#ffcf571e')
      jewel(c,{x:e.x,y:e.y-e.bodyH-17},gold,7)
    }
    if(e.tailwind) for(let i=0;i<3;i++) {
      c.fillStyle=aqua;c.fillRect(e.x-39+i*5,e.y-9-i*8,24-i*4,4)
    }
    if(e.dex===221 && e.signature) {
      const n=G.Game.st.sky?.knots||0
      const f=e.marks.find(f=>tones[f.rite])
      const x=e.x+(e.anim.lastFlip?-1:1)*e.bodyH*.38
      const y=e.y-e.bodyH
      for(let i=0;i<3;i++) jewel(c,{x:x+(i-1)*29,y:y-15},i<n?[tones.thunder,aqua,tones.ember][i]:'#4b4663',9)
      if(f) ring(c,{x,y:y-15},51,tones[f.rite],null,4)
    }
    if(e.dex===219 && e.silver>0) {
      c.fillStyle=ink;c.fillRect(e.x-49,e.y+19,98,10)
      c.fillStyle='#daffff';c.fillRect(e.x-46,e.y+22,92*e.silver/(.023*e.maxHp),4)
    }
    c.restore()
  }
  function rock(c,p,roller=false) {
    c.save();c.translate(Math.round(p.x),Math.round(p.y))
    if(roller) c.rotate(still()?0:p.left*p.speed/96)
    const k=roller?1.38:1
    c.scale(k,k)
    shape(c,'M-17 10 V-10 L-10 -22 H8 L17 -12 V8 L9 15 H-10 Z','#53556a',ink,4)
    shape(c,'M-16 -9 L-9 -21 H7 L16 -12 6 -4 -7 -4Z','#939ab0','#737a86',1)
    shape(c,'M-15 -10 L-9 -21 H4 L-6 -15Z','#d5dbbe','#b4caaf',1)
    shape(c,'M5 -21 L-5 -8 3 -7 -5 11 9 -10 1 -11Z',roller?gold:green,ink,1)
    if(!roller) {c.fillStyle='#7cb451';c.fillRect(-15,-24,18,5);c.fillRect(-12,-20,6,5)}
    c.restore()
  }
  function contour(c,w,rising) {
    c.save()
    if(rising) {c.setLineDash([10,6]);c.strokeStyle=green;c.lineWidth=4}
    else {c.fillStyle=ink;c.fillRect(w.x-w.rx,w.y-w.ry,w.rx*2,w.ry*2)}
    if(rising) c.strokeRect(w.x-w.rx,w.y-w.ry,w.rx*2,w.ry*2)
    for(let i=-1;i<=1;i++) {
      const p={x:w.x+(w.rx===48?i*32:0),y:w.y+(w.ry===48?i*32:0)}
      if(rising) jewel(c,p,green,6)
      else {rock(c,p);rock(c,{x:p.x,y:p.y-18})}
    }
    c.restore()
  }
  function mark(c,e,f,t) {
    const k=Math.max(0,Math.min(1,1+f.t/f.wind)),kind=f.rite
    if(!kind) return
    c.save()
    if(f.t < -f.wind) c.globalAlpha*=.48
    if(f.to && kind!=='join') {
      const col=tones[kind]||({wake:aqua,glass:'#acfaff',lance:gold,scree:'#deb375'})[kind]
      lane(c,f,f.to,2*f.r,col,k)
      if(kind==='scree') for(let i=0;i<15;i++) {
        const x=G.U.lerp(f.x,f.to.x,i/15),y=G.U.lerp(f.y,f.to.y,i/15)
        c.fillStyle=i%2?'#d69759':'#ffe69c'
        c.fillRect(x,y-(still()?29:(t*72+i*17)%54)-7,6+i%3,7)
      }
    } else if(kind==='step' || kind==='colors' || kind==='root' || tones[kind]) {
      const col=tones[kind]||(kind==='step'?aqua:kind==='root'?green:gold)
      ring(c,f,f.r,ink,col+'35',7);ring(c,f,f.r,col)
      ring(c,f,f.r-6,white,null,3,tau*k)
      c.translate(f.x,f.y)
      if(kind==='step') {
        c.rotate(.6)
        for(const i of [-1,1]) {c.fillStyle=white;c.fillRect(i*8-4,-11+i*4,8,13);c.fillRect(i*8-4,5+i*4,8,5)}
      } else if(kind==='colors') {
        c.globalAlpha*=.45
        banner(c,{x:0,y:0},f.sun,t)
      } else if(kind==='thunder') shape(c,'M-4 -29 H18 L4 -6 H16 L-14 31 -4 4 H-18Z',white)
      else for(let i=0;i<10;i++) {c.rotate(tau/10);jewel(c,{x:f.r-14,y:0},col,5)}
    } else if(kind==='wheel') {
      const a=f.ray??f.a
      c.beginPath();c.moveTo(f.x,f.y);c.arc(f.x,f.y,f.r,f.a,f.a+f.dir*tau/4,f.dir<0);c.closePath()
      c.fillStyle='#ff6a3333';c.fill();c.strokeStyle=gold;c.lineWidth=3;c.stroke()
      lane(c,f,point(f,a,f.r),30,'#ffa047',k)
    } else if(kind==='reverse') {
      c.translate(e.x,e.y-29)
      c.scale(1,-(e.wheel?.dir||1))
      c.rotate(k*tau/6)
      for(let i=0;i<6;i++) {
        c.rotate(tau/6)
        shape(c,'M141 -22 H156 V0 H168 L149 25 130 0 H141Z',gold)
      }
    } else if(kind==='mend') {
      for(const o of G.BossDuels.owned(e)) {
        line(c,o,e,ink,8);line(c,o,e,gold,4)
        jewel(c,{x:G.U.lerp(o.x,e.x,k),y:G.U.lerp(o.y,e.y,k)},white,8)
      }
    } else if(kind==='ridge') contour(c,f.w,true)
    else if(kind==='join') {
      line(c,f,f.to,ink,23);line(c,f,f.to,gold,18)
      line(c,f,f.to,white,8)
      jewel(c,{x:G.U.lerp(f.x,f.to.x,k),y:G.U.lerp(f.y,f.to.y,k)},aqua)
    }
    c.restore()
  }
  function ground(c,st) {
    const t=still()?0:st.time
    c.save()
    if(st.cairns) {
      for(const w of st.cairns.walls) contour(c,w,false)
      if(st.cairns.roller) rock(c,st.cairns.roller,true)
    }
    for(const e of G.EnemyMgr.list) if(e.signature && e.dex>=219 && e.dex<=223 && !e.dead) {
      if(e.dex===219) for(let i=0;i<3;i++) {
        c.beginPath();c.ellipse(e.x,e.y,70+i*18+t%1*15,18+i*6+t%1*6,0,0,tau)
        c.lineWidth=3;c.strokeStyle=i===2?'#99eaff80':aqua;c.stroke()
      }
      if(e.wheel) {
        c.beginPath();c.ellipse(e.x,e.y-29,165,141,0,0,tau)
        c.strokeStyle=ink;c.lineWidth=6;c.stroke()
        c.strokeStyle=gold;c.lineWidth=3;c.stroke()
        for(let i=0;i<24;i++) {
          const a=e.wheel.a+tau*i/24
          jewel(c,{x:e.x+165*Math.cos(a),y:e.y-29+141*Math.sin(a)},gold,4)
        }
      }
      if(e.dex===223) for(const b of G.BossDuels.owned(e)) {
        const col=b.sun?gold:aqua
        ring(c,b,132,ink,col+'24',6);ring(c,b,132,col)
        c.setLineDash([8,10]);ring(c,b,123,col,null,2);c.setLineDash([])
      }
      for(const f of e.marks) mark(c,e,f,t)
    }
    c.restore()
  }
  function collapse(c,e,k,y) {
    c.save()
    if(e.dex===219) {
      c.globalAlpha*=1-k
      e.anim.draw(c,104*(1-k),65*k,{alpha:.55})
      for(let i=-4;i<=4;i++) jewel(c,{x:i*(10+16*k),y:y-160*k+34*Math.sin(i)},aqua,9)
    } else if(e.dex===220) {
      for(const d of [-1,1]) {
        c.save();c.translate(d*(28+134*k),y+k*75);c.rotate(d*k*1.7)
        shape(c,'M-18 -46 H18 V46 H-18Z','#975128',gold,5)
        jewel(c,{x:0,y:0},gold,7);c.restore()
      }
      for(let i=0;i<3;i++) {c.fillStyle=gold;c.fillRect(-50,y+i*30+Math.min(1,k*2)*65,100,6)}
    } else if(e.dex===221) {
      for(let i=0;i<3;i++) {
        const r=1+Math.max(0,k*3-i)*52
        ring(c,{x:0,y:y-72+i*54},r,[aqua,'#b6a1ff','#ff8259'][i],null,5,tau*Math.min(1,1.1-k))
      }
    } else if(e.dex===222) {
      for(let i=-4;i<=4;i++) rock(c,{x:46*i*k,y:28*k-50*Math.abs(Math.sin(i))*k})
      c.translate(-15,y-24+145*Math.max(0,k-.48))
      c.fillStyle='#784932';c.fillRect(-8,-28,16,72)
      for(let i=-2;i<=2;i++) ring(c,{x:i*21,y:-48+6*i*i},26,'#26462a',i%2?'#7faf38':'#aac535')
    } else if(e.dex===223) {
      c.rotate(k*.78);c.translate(0,y)
      for(const d of [-1,1]) {
        c.save();c.scale(d*(1-k*.86),1)
        banner(c,{x:0,y:37},d>0,k*5);c.restore()
      }
    }
    c.restore()
  }
  return {ground,prop,badge,banner,collapse}
})()
