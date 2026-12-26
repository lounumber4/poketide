// Forest floor. Hatched crimson is a damaging footprint, gold counts down,
// and a double mint rim marks clear ground.
G.ForestArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,disk,lane,chevron}=G.PlainsArt
  const pi=Math.PI,tau=2*pi,up=-pi/2,sides=[-1,1],zero={x:0,y:0}
  const ink='#0b1b29',pine='#104b42',leaf='#88d63d',mint='#67ffdb',gold='#ffcf54'
  const white='#fffbe1',red='#ff455a',clay='#ae5936',slate='#53657b',stone='#b6c5be'
  const still=()=>G.Settings.get('reduceMotion')
  const time=d=>still()?0:d.clock
  function fill(c,col,rim,w=2) {
    c.fillStyle=col;c.fill();edge(c,rim,w)
  }
  function path(c,points) {
    c.beginPath()
    for(const q of points) c.lineTo(q.x,q.y)
  }
  function stroke(c,a,b,col,w=3) {
    path(c,[a,b]);edge(c,col,w)
  }
  function dot(c,q,r,col,rim=white,w=2) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);fill(c,col,rim,w)
  }
  function hatch(c,q,r) {
    c.save()
    c.fillStyle='#f8294e60';c.fill();edge(c,red,4);c.clip()
    c.beginPath()
    for(let x=-2*r;x<=2*r;x+=20) {
      c.moveTo(q.x+x-r,q.y+r);c.lineTo(q.x+x+r,q.y-r)
    }
    c.strokeStyle='#ff976e91';c.lineWidth=5;c.stroke()
    c.restore()
  }
  function blast(c,q,r,k) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);hatch(c,q,r)
    disk(c,q,r+6,white,k)
  }
  function warn(c,l,k,size=10) {
    lane(c,l)
    const a=angle(l.from,l.to)
    const n=Math.max(2,Math.floor(dist(l.from,l.to)/46))
    for(let i=1;i<=n;i++) chevron(c,mix(l.from,l.to,i/(n+1)),a,white,size)
    if(k!=null) disk(c,l.to,l.width/2+4,gold,k)
  }
  function frond(c,q,a,r,col=leaf) {
    c.save();c.translate(q.x,q.y);c.rotate(a)
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(.46*r,-.53*r,r,0)
    c.quadraticCurveTo(.46*r,.53*r,0,0)
    fill(c,col,pine,1.5)
    c.beginPath();c.moveTo(0,0);c.lineTo(r*.75,0)
    c.lineWidth=1.5;c.strokeStyle=white;c.stroke()
    c.restore()
  }
  function fence(c,o,r,slabs=false) {
    disk(c,o,r,slabs?stone:leaf)
    c.save();c.translate(o.x,o.y)
    for(let i=0;i<36;i++) {
      c.rotate(tau/36)
      c.beginPath()
      if(slabs) c.roundRect(r-3,-15,11,30,3)
      else {
        c.moveTo(r,-12);c.lineTo(r+(i%3?12:20),5);c.lineTo(r,12);c.closePath()
      }
      fill(c,slabs?slate:pine,slabs?stone:leaf,1.5)
    }
    c.restore()
  }
  function pack(c,d,s) {
    if(s==='enter') for(const q of d.points) blast(c,q,46,d.k)
    if(s==='flush') {
      const {from:o,a,r,half:h}=d.howl
      c.beginPath();c.moveTo(o.x,o.y);c.arc(o.x,o.y,r,a-h,a+h);c.closePath()
      hatch(c,o,r)
      c.beginPath();c.arc(o.x,o.y,r*d.k,a-h,a+h);edge(c,gold,4)
      for(const i of sides) {
        chevron(c,at(o,a+(h+.21)*i,112),a+i*pi/2,mint,12)
        for(let j=0;j<4;j++) frond(c,at(o,a+i*h,74+37*j),a+i*.32,18)
      }
    }
    if(s==='claim'||s==='pursuit') {
      for(const l of d.lanes) warn(c,l)
      const q=d.bait
      disk(c,q,29,gold,s==='claim'?d.k:1)
      dot(c,q,8,red)
      for(const i of sides) chevron(c,at(q,pi/2,i*47),i*pi/2,mint)
    }
    if(s==='alpha'||s==='plunge') blast(c,d.bait,54,s==='alpha'?d.k:1)
  }
  function hex(c,q,r,col,rim) {
    path(c,Array.from({length:6},(_,i)=>at(q,up+i*pi/3,r)))
    c.closePath();fill(c,col,rim,3)
  }
  function orchard(c,d,s) {
    G.EncounterActions.draw(c,d,(c,q,a)=>{
      frond(c,q,a+pi/2,20,gold)
      frond(c,q,a-pi/2,20,gold)
      dot(c,q,8,red)
    })
    if(s==='bloom') for(const q of d.stage.marks) {
      for(let j=0;j<6;j++) dot(c,at(q,j*pi/3+time(d)*2,13),5,gold,white,1)
      dot(c,q,7,red)
    }
  }
  function briar(c,d,s) {
    fence(c,d.anchor,d.fence)
    G.EncounterActions.draw(c,d)
    if(s==='seed') for(const [i,q] of d.stage.marks.entries()) {
      const v=mix(d.bodies[i],q,d.k)
      v.y-=60*Math.sin(pi*d.k)
      dot(c,v,10,clay,leaf)
      for(const j of sides) frond(c,v,up+j*.8,14)
    }
  }
  function stump(c,q) {
    dot(c,q,22,clay,gold)
    dot(c,q,13,'#703920',gold,1.5)
    dot(c,q,4,gold,gold,1)
    frond(c,at(q,up,15),-.67,18)
  }
  function dust(c,q,t) {
    for(let j=0;j<5;j++) {
      const b=at(q,t*2+tau*j/5,24)
      dot(c,b,12+j,'#bc7548',gold,1.5)
    }
    dot(c,q,20,'#f7b151',white)
  }
  function print(c,q,col) {
    c.save();c.translate(q.x,q.y)
    dot(c,{x:0,y:6},10,col,white)
    for(let i=-1;i<=1;i++) {
      c.beginPath()
      c.ellipse(11*i,Math.abs(i)*6-12,4,8,.35*i,0,tau);fill(c,col,white,1.5)
    }
    c.restore()
  }
  function monarch(c,d,s) {
    if(s==='enter'||s==='columns') {
      for(const l of d.columns) {
        warn(c,l,s==='enter'?d.k:1)
        if(s==='columns') dust(c,mix(l.from,l.to,d.k),time(d))
      }
      lane(c,{from:at(d.anchor,0,-160),to:at(d.anchor,0,160),width:78},mint)
      return
    }
    if(['trample','rush','fork'].includes(s)) {
      for(const [i,l] of d.course.entries()) {
        if(s==='fork'&&!i) continue
        const head=s==='rush'&&!i||s==='fork'?(l.echo?d.dust:d.owner):l.from
        warn(c,{...l,from:head},s==='trample'?d.k:1,l.echo?7:14)
        if(l.echo) {
          c.setLineDash([4,10]);stroke(c,head,l.to,gold,3);c.setLineDash([])
        }
      }
      if(d.dust) dust(c,d.dust,time(d))
    }
    if(s!=='afterstep'&&s!=='exposed') for(const q of d.stumps) stump(c,q)
    if(s==='afterstep') for(const q of d.prints) {
      if(q.spent) continue
      const k=G.U.clamp(1-(q.at-d.elapsed)/d.wind,0,1)
      if(k) {
        blast(c,q,52,k)
        print(c,q,red)
      }
    }
  }
  function block(c,x,y,w,h,col,rim) {
    c.beginPath();c.roundRect(x,y,w,h,4);fill(c,col,rim)
  }
  function cairn(c,d) {
    fence(c,d.anchor,d.fence,true)
    G.EncounterActions.draw(c,d,(c,q)=>{
      dot(c,q,29,slate,red,4)
      c.save();c.translate(q.x,q.y);c.rotate(time(d)*9)
      path(c,[{x:-17,y:-24},{x:4,y:-14},{x:18,y:-17},{x:8,y:4},{x:-12,y:8}])
      c.closePath();c.fillStyle=stone;c.fill()
      stroke(c,{x:-9,y:15},{x:12,y:10},ink,3)
      c.restore()
    })
  }
  const painters={69:pack,218:orchard,10:briar,63:monarch,222:cairn}
  function ground(c,d,s,{x,y,w,h}) {
    const o=d.anchor
    c.lineJoin=c.lineCap='round'
    const shade=c.createRadialGradient(o.x,o.y,42,o.x,o.y,457)
    shade.addColorStop(0,'#08212442');shade.addColorStop(.62,'#081b2885');shade.addColorStop(1,'#061127be')
    c.fillStyle=shade;c.fillRect(x,y,w,h)
    if(s==='relocate') return
    if(d.st.arena) {
      const b=d.st.arena.bounds
      c.beginPath();c.rect(-b.x,-b.y,b.x*2,b.y*2);c.clip()
    }
    if(!d.profile.tags.includes('arena-cage')) {
      c.save();c.globalAlpha*=.45
      c.beginPath();c.arc(o.x,o.y,264,0,tau);c.strokeStyle=leaf;c.lineWidth=2;c.stroke()
      c.setLineDash([3,14]);c.beginPath();c.arc(o.x,o.y,270,0,tau);c.lineWidth=5;c.stroke()
      c.setLineDash([])
      for(let j=0;j<16;j++) for(const i of sides) {
        const a=j*pi/8
        frond(c,at(o,a,264),a+i*1.1,23)
      }
      c.restore()
    }
    painters[d.dex](c,d,s)
  }
  function front() {}
  function draw(c,d,s) {
    if(s==='exposed') {
      const q=d.owner
      for(const i of sides) frond(c,at(q,0,i*12),i<0?pi-.33:.33,28,mint)
    }
  }
  function attachment(c,d,b,p,rise) {
    const open=b.exposed,t=time(d),h=b.bodyH,k=still()?1:d.k
    const wind=p.state==='windup',s=d.stage.name
    const col=open?mint:d.second?'#ff9858':gold
    c.save();c.lineJoin=c.lineCap='round'
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(b.x,b.y-rise-h*(open?.3:.6))
    c.scale(b.anim.lastFlip?-1:1,1)
    if(open) c.rotate(.48)
    switch(d.dex) {
      case 69:
        for(let j=-1;j<=1;j++)
          frond(c,{x:-h*.21,y:0},pi+j*.54-(wind?k*.4:0),h*.4,open?mint:leaf)
        if(b===d.bodies[d.leader]) {
          c.translate(0,-h*.5-10+(s==='flush'?-8*k:0))
          path(c,[{x:-14,y:3},{x:-20,y:-15},{x:-7,y:-8},{x:0,y:-21},{x:7,y:-8},{x:20,y:-15},{x:14,y:3}])
          c.closePath();fill(c,col,white,2)
        }
        break
      case 218:
        for(const i of sides) {
          const a=up+i*(open?2.1:wind?1.3*k:.73+.18*Math.sin(t*18))
          frond(c,{x:-h*.16,y:0},a,h*.48,'#f4cf75')
        }
        if(d.second) hex(c,{x:0,y:-h*.48},12,col,white)
        break
      case 10:
        c.translate(h*.24,h*.19)
        const spitting=s==='seed'&&d.stage.marks[d.bodies.indexOf(b)]
        dot(c,zero,spitting?7+9*k:6,s==='bite'?red:leaf,col)
        break
      case 63:
        for(const i of sides) {
          const q={x:i*h*.27,y:h*.25-(s==='afterstep'?14*(1+Math.sin(t*12)*i):0)}
          frond(c,q,wind?-.65*k:.24,h*.26,col)
        }
        break
      case 222:
        c.translate(h*.38,wind?-h*.27*k:open?h*.29:0)
        c.rotate(wind?k*.77:0)
        block(c,-16,-12,32,24,slate,col)
        for(let i=-1;i<=1;i++) block(c,i*11-5,6,10,16,stone,col)
        break
    }
    c.restore()
  }
  return {ground,front,draw,attachment}
})()
