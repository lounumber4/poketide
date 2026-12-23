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
    const phase=(s.time-.12)/.18
    if(phase<0) {
      arc(c,'#ffce66',3,30+phase*12,-spread/2,spread/2)
      star(c,32,0,9,'#fff3ca')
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
  function lance(c,s,p) {
    const d=Math.hypot(p.x-s.x,p.y-s.y)
    if(s.time<.1) {
      for(const y of [-1,1]) line(c,'#ffeb91b0',2,18,y*s.m.width/2,s.length,y*s.m.width/2)
      return
    }
    const tip=d+52
    taper(c,0,d,23,'#ffbf3266')
    for(const y of [-1,1]) {
      line(c,'#ffffb8',3,0,16*y,tip-30,5*y)
      star(c,d*.28,y*16,9,'#ffd665')
      star(c,d*.67,y*12,6,'#fffde5')
    }
    line(c,'#ffd25d',8,0,0,tip,0)
    line(c,'#ffffec',4,0,0,tip,0)
    shape(c,'#ed921c',[[tip+29,0],[tip-17,16],[tip-9,0],[tip-17,-16]])
    shape(c,'#fffbe0',[[tip+25,0],[tip-9,10],[tip-4,0],[tip-9,-10]])
    star(c,tip-17,0,19,'#fffbaa')
  }
  function beam(c,s,p) {
    const width=4+s.ticks*1.6
    // Bridge the raised staff orb to the victim's torso, even as they move.
    const hand=Math.cos(s.a)<0?-27:27
    const dx=s.target.x-p.x-hand,dy=s.target.y-p.y+34
    c.translate(hand,-34)
    c.rotate(Math.atan2(dy,dx))
    const span=Math.hypot(dx,dy)
    if(!s.ticks) {line(c,'#bde6ff',2,0,0,span,0);star(c,0,0,12,'#a3fbff');return}
    line(c,'#335aff77',width*2.3,0,0,span,0)
    line(c,'#35caff',width,0,0,span,0)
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
  function draw(c,p,now) {
    c.save()
    const kind=p.creature.signature.kind
    if(kind==='lunge' && !p.guardTime) {
      G.FXMarker(c,p.x,p.y,34,'#fff2ab')
      for(let i=-1;i<=1;i++) star(c,p.x+i*21,p.y+21-i*i*5,7,'#ffdf68')
    }
    if(kind==='scythe') {
      const n=Math.min(6,p.souls)
      for(let i=0;i<n;i++) {
        const a=now*1.7+tau*i/n,x=p.x+45*Math.cos(a),y=p.y-21+21*Math.sin(a)
        shape(c,'#a347fc',[[x-7,y],[x+4,y-14],[x+7,y],[x,y+8]])
        star(c,x,y,6,'#fff0ff')
      }
    }
    const s=p.cast
    if(s) {
      const origin=kind==='lunge'?s:p
      c.translate(origin.x,origin.y-(kind==='breath'?41:29))
      if(kind!=='channel') c.rotate(s.a)
      switch(kind) {
        case 'longbow':
          line(c,'#affd88a0',2,24,0,s.m.range,0)
          star(c,30,0,6+80*s.time,'#e4ffbd')
          break
        case 'breath': flame(c,s); break
        case 'scythe': blade(c,s); break
        case 'lunge': lance(c,s,p); break
        case 'channel': beam(c,s,p); break
      }
    }
    c.restore()
  }
  return {draw,arrow}
})()
