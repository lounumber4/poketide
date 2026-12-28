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
    } else if(o.recruit==='banners') {
      banner(c,o,o.sun,still()?0:e.age)
      c.fillStyle=ink;c.fillRect(o.x-28,o.y+12,56,9)
      c.fillStyle=o.sun?gold:aqua;c.fillRect(o.x-26,o.y+14,52*o.hp/o.maxHp,5)
    } else {
      const lit=e.wheel?.next===o.number
      c.translate(o.x,o.y)
      if(e.age<o.darkUntil) c.globalAlpha*=.4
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
  return {prop,badge,banner,collapse}
})()
