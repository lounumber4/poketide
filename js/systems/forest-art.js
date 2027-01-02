G.ForestArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge}=G.PlainsArt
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
  function hex(c,q,r,col,rim) {
    path(c,Array.from({length:6},(_,i)=>at(q,up+i*pi/3,r)))
    c.closePath();fill(c,col,rim,3)
  }
  function dust(c,q,t) {
    for(let j=0;j<5;j++) {
      const b=at(q,t*2+tau*j/5,24)
      dot(c,b,12+j,'#bc7548',gold,1.5)
    }
    dot(c,q,20,'#f7b151',white)
  }
  function block(c,x,y,w,h,col,rim) {
    c.beginPath();c.roundRect(x,y,w,h,4);fill(c,col,rim)
  }
  function spirit(c,w) {
    const f=w.dart,coil=f?.age<0?1+f.age/f.wind:0
    const running=f?.age>=0
    const pose=!f?null:running?G.Tactics.charge(f.aim,f.age*f.speed):G.Tactics.coil(f.aim,coil,true,true)
    if(f && !running) G.Tactics.dust(c,w.x,w.y,18,pose)
    c.save()
    c.filter='grayscale(1) brightness(1.75) sepia(1) hue-rotate(150deg) saturate(2.5) drop-shadow(0px 0px 3px #8cecff)'
    if(running&&!still()) for(const t of [.08,.04]) {
      const q=at(w,f.aim,-f.speed*Math.min(t,f.age))
      w.anim.draw(c,q.x,q.y,{pose,alpha:t===.08?.16:.34})
    }
    w.anim.draw(c,w.x,w.y,{pose,alpha:f?.97:.79})
    c.restore()
  }
  // A passing spirit can cross the alpha's face. Depth-sort idle
  // flankers by their feet, but always keep an attacking spirit visible.
  const behindAlpha=(d,w)=>!w.dart && w.y<d.owner.y
  function behind(c,d) {
    for(const w of d.wolves||[]) if(behindAlpha(d,w)) spirit(c,w)
  }
  function front(c,d,s) {
    if(d.dex===69) {
      for(const w of d.wolves||[]) if(!behindAlpha(d,w)) spirit(c,w)
      if(s==='snap') {
        const q=at(d.owner,d.aim,52*Math.sin(d.k*pi))
        G.VFX.draw(c,'jaws','hostile',q.x,q.y-24,{scale:1.7,frame:d.k>.45?1:0})
      }
    }
    if(d.cage) fence(c,d.anchor,d.cage,d.dex===222)
    if(d.dex!==63) return
    if(s==='columns') for(const l of d.columns)
      G.StrikeArt.shot(c,mix(l.from,l.to,d.k),0,42,'stone',time(d))
    if(s==='fork'&&d.dust) dust(c,d.dust,time(d))
    if(s==='afterstep') for(const q of d.prints) {
      const k=1-(q.at-d.elapsed)/d.wind
      if(!q.spent&&k>=0) G.StrikeArt.drop(c,{...q,r:52},k,'stone',time(d))
    }
  }
  function attachment(c,d,b,p,rise) {
    const open=b.exposed,t=time(d),h=b.bodyH,k=still()?1:d.k
    const wind=p.state==='windup',s=d.stage.name
    const col=open?mint:d.second?'#ff9858':gold
    c.save();c.lineJoin=c.lineCap='round'
    c.globalAlpha*=G.Settings.get('dangerOpacity')
    c.translate(b.x,b.y-rise-h*(open?.3:.6))
    c.scale(b.anim.lastFlip?-1:1,1)
    if(open) c.rotate(.48)
    switch(d.dex) {
      case 69:
        // Follow the alpha's head through compression, rear and release.
        c.translate((p.recoil+Math.sin(p.lean)*h*p.sy)*(b.anim.lastFlip?-1:1)+h*.18,h*(.6-p.sy)+7)
        c.rotate(p.lean*(b.anim.lastFlip?-1:1))
        path(c,[{x:-14,y:3},{x:-20,y:-15},{x:-7,y:-8},{x:0,y:-21},{x:7,y:-8},{x:20,y:-15},{x:14,y:3}])
        c.closePath();fill(c,col,white,2)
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
  return {behind,front,attachment}
})()
