// The simulation supplies all positions and angles. Flame, blades and ash
// trail the moving actor.
G.LiveArt=(()=>{
  const {at,angle,mix}=G.Encounters,{edge}=G.PlainsArt
  const pi=Math.PI,tau=pi*2,ink='#23132b',white='#fff9d4',gold='#ffce54',mint='#80fff0'
  const still=()=>G.Settings.get('reduceMotion')
  function path(c,points) {
    c.beginPath()
    for(const q of points) c.lineTo(q.x,q.y)
  }
  function arc(c,q,r,a,b,col,w) {
    c.beginPath()
    c.arc(q.x,q.y,r,a,b)
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function bar(c,b,y,w,color) {
    c.fillStyle=ink;c.fillRect(b.x-w/2-2,y-2,w+4,9)
    c.fillStyle=color;c.fillRect(b.x-w/2,y,w*b.hp/b.maxHp,5)
  }
  function flame(c,q,r,t) {
    c.save()
    c.translate(q.x,q.y)
    c.scale(r/12,r/12)
    const drift=Math.sin(t)*5
    for(const col of ['#df3324','#ff9d1d',white]) {
      c.beginPath()
      c.moveTo(drift,-23)
      c.quadraticCurveTo(-3,-11,-10,-8)
      c.bezierCurveTo(-15,10,8,13,11,0)
      c.lineTo(10,-12);c.lineTo(5,-7)
      c.closePath()
      c.fillStyle=col;c.fill()
      c.translate(0,2);c.scale(.65,.71)
    }
    c.restore()
  }
  function blaze(c,f,t) {
    if(f.gap==null) {
      const q=at(f,-pi/2,155*(1-f.age/.43))
      flame(c,q,17,t*13)
      return
    }
    for(const [i,q] of f.flames.entries()) {
      flame(c,q,12+2*Math.sin(t*11+7*i),13*t+i)
    }
  }
  function ash(c,q) {
    c.save()
    const k=q.age/1.24
    c.globalAlpha*=1-k*k
    c.translate(q.x,q.y)
    for(let i=0;i<85;i++) {
      const a=i*2.4,r=(i*17%55)*(1+k)
      const x=Math.cos(a)*r
      const y=-(i*47%91)*q.h/100*Math.max(0,1-k*1.7)+Math.sin(a)*r*.22
      c.fillStyle=i%5?['#3d2f39','#857785','#c4b9b0'][i%3]:gold
      c.fillRect(x,y-(i%5?0:65*k),5+i%4,4+i%3)
    }
    c.restore()
  }
  function cauldron(c,d,t) {
    const q=d.anchor,r=d.cage
    const wave=q.y+r-2*r*d.fill
    c.save()
    c.beginPath();c.arc(q.x,q.y,r,0,tau);c.clip()
    c.beginPath()
    for(let x=-r;x<=r;x+=4) c.lineTo(q.x+x,wave+4*Math.sin(x*.076+t*5))
    c.lineTo(q.x+r,q.y+r);c.lineTo(q.x-r,q.y+r)
    const water=c.createLinearGradient(0,wave,0,q.y+r+1)
    water.addColorStop(0,'#6ffbe7b0');water.addColorStop(.24,'#199aaf99');water.addColorStop(1,'#143973bd')
    c.fillStyle=water;c.fill()
    c.lineWidth=3;c.strokeStyle='#b8fff6';c.stroke()
    for(let i=0;i<31;i++) {
      const y=q.y+r-((t*33+i*53)%(r*2))
      if(y>wave+9) arc(c,{x:q.x-r+i*71%(2*r),y},2+i%5,0,tau,'#a2fff3af',2)
    }
    c.restore()
    arc(c,q,r,0,tau,ink,29)
    for(const b of d.wall) {
      const a=b.a-pi/12+.018,z=b.a+pi/12-.018
      const light=b.flashUntil>d.clock
      arc(c,q,r,a,z,b.weak?'#ff7517':'#805474',24)
      arc(c,q,r+7,a,z,light?white:b.weak?gold:'#daa06a',6)
      arc(c,q,r-8,a,z,b.weak?white:'#d4904c',3)
      if(b.weak) {
        path(c,[at(q,b.a-.12,r-13),at(q,b.a+.03,r-4),at(q,b.a-.055,r+3),at(q,b.a+.1,r+15)])
        edge(c,white,4)
        // Incandescent fractures spread through the vulnerable stone.
        const fissure=at(q,b.a,r)
        for(const side of [-1,1]) {
          const tip=at(fissure,b.a+side*1.3,14+5*Math.sin(t*8))
          path(c,[fissure,tip]);edge(c,gold,2)
        }
      } else {
        arc(c,b,4,0,tau,ink,4);arc(c,b,3,0,tau,gold,3)
      }
      if(b.hp<b.maxHp || b.weak) bar(c,b,b.y+16,44,b.weak?gold:mint)
    }
  }

  function scythe(c,d) {
    const q=d.owner,r=d.reach,a=d.blade
    c.save()
    c.translate(q.x,q.y)
    c.rotate(a)
    c.lineCap='butt'
    const o={x:0,y:0}
    if(!still()) {
      for(let i=0;i<9;i++) {
        c.globalAlpha=(9-i)*.072
        arc(c,o,r-7,-.17*(i+1),-.17*i,'#bb64ff',34-i*3)
        arc(c,o,r,-.17*(i+1),-.17*i,'#ffe1ff',4)
      }
      c.globalAlpha=1
    }
    const hand=at(o,-pi/2-a,q.bodyH*.34),tip={x:r,y:0}
    path(c,[mix(hand,tip,-.14),tip]);edge(c,'#a66356',9)
    c.fillStyle=gold
    for(const k of [-.13,.15,.19,.80,.84]) {
      const p=mix(hand,tip,k)
      arc(c,p,4,0,tau,gold,4)
    }
    c.beginPath()
    c.moveTo(r+9,-19);c.lineTo(r+12,5)
    c.bezierCurveTo(r-16,22,d.grip+9,16,d.grip-11,-8)
    c.quadraticCurveTo(d.grip+31,2,r-19,-16)
    c.closePath()
    c.fillStyle='#c296ff';c.fill();edge(c,white,3)
    // Specular edge follows the blade, including its backswing.
    path(c,[{x:r-11,y:-8},{x:r-5,y:3},{x:r-29,y:6}])
    c.strokeStyle=white;c.lineWidth=3;c.stroke()
    c.restore()
  }
  function hail(c,d,t) {
    for(const q of d.pulls) {
      const b=q.foe,to=at(d.owner,-pi/2,d.owner.bodyH*.55)
      for(const side of [-1,1]) {
        const mid=mix(q.from,to,.52)
        c.beginPath();c.moveTo(q.from.x,q.from.y)
        c.quadraticCurveTo(mid.x+side*36,mid.y+side*35,to.x,to.y)
        c.lineWidth=3;c.strokeStyle='#8be9ff95';c.stroke()
      }
      b.anim.draw(c,b.x,b.y)
    }
    for(const f of d.meteors) {
      const k=f.age/f.fall
      const q={x:f.x+40*(1-k),y:f.y-210*(1-k*k)}
      c.beginPath();c.ellipse(f.x,f.y,6+k*21,3+k*8,0,0,tau)
      c.fillStyle='#140d204d';c.fill()
      c.save();c.translate(q.x,q.y);c.rotate(.31)
      const trail=c.createLinearGradient(0,-106,0,0)
      trail.addColorStop(0,'#ff323200');trail.addColorStop(1,'#ff8931eb')
      c.fillStyle=trail
      c.beginPath()
      c.moveTo(-31,0);c.lineTo(-12,-93);c.lineTo(-4,-66)
      c.lineTo(4,-120);c.lineTo(32,0);c.fill()
      G.StrikeArt.rock(c,26)
      if(f.foe) f.foe.anim.draw(c,0,f.foe.bodyH*.5)
      else {
        for(let i=0;i<5;i++) flame(c,{x:Math.cos(i*2.4)*13,y:Math.sin(i*2.4)*15},11,t*12+i)
      }
      c.restore()
    }
  }
  function streak(c,b,l,fire) {
    const a=angle(l.from,l.to),n=Math.min(114,G.Encounters.dist(l.from,b))
    c.save();c.translate(b.x,b.y-(fire?b.bodyH*.33:32));c.rotate(a)
    for(const i of [-1,0,1]) {
      const w=i*l.width*.34
      c.beginPath();c.moveTo(-n,w*1.42)
      c.quadraticCurveTo(-n*.37,w*.65,8,w-7)
      c.lineTo(20,w+3);c.lineTo(-n*.4,w+5)
      c.fillStyle=fire?'#ff7722':'#b0cbff';c.fill()
      c.beginPath();c.moveTo(-n*.75,w);c.lineTo(10,w)
      c.lineWidth=3;c.strokeStyle=white;c.stroke()
      if(fire) for(let j=1;j<6;j++) flame(c,{x:-n*j/6,y:w},16-j*1.5,3*i+j+n)
    }
    c.restore()
  }
  function front(c,d) {
    if(!d.owner || d.stage.name==='relocate') return
    c.save()
    c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin='round'
    const t=still()?0:d.clock
    if(d.lunge) streak(c,d.owner,d.lunge,true)
    if(d.pass?.age>=0) streak(c,d.owner,d.pass,false)
    if(d.wall) cauldron(c,d,t)
    if(d.struck) scythe(c,d)
    if(d.meteors) hail(c,d,t)
    for(const f of d.storms||[]) blaze(c,f,t)
    for(const q of d.cinders||[]) ash(c,q)
    c.restore()
  }
  function attachment(c,d,b) {
    if(d.dex!==56) return
    if(d.phase===2) bar(c,b,b.y+10,76,b===d.owner?gold:'#ff7853')
    if(b!==d.owner) flame(c,at(b,-pi/2,b.bodyH+20),14,d.clock*9)
    if(b===d.owner && d.lunge) {
      const a=angle(d.lunge.from,d.lunge.to)
      for(const side of [-1,1]) {
        const q=at(b,a+pi/2,side*b.r*.76)
        flame(c,{x:q.x,y:q.y-b.bodyH*.38},12,still()?0:d.clock*19+side)
      }
    }
  }
  return {front,attachment,flame}
})()
