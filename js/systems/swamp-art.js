// Dreadmire floor language. Hatched vermilion hits, mint double rims and
// inward arrows for shelter, brass obstacles, bright cuttable links.
G.SwampArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,glow,disk,lane,chevron}=G.PlainsArt
  const ink='#130d25',white='#fff8d6',mint='#67ffdb',red='#ff455a'
  const gold='#ffce61',brass='#be6a32',violet='#c08aff'
  const pi=Math.PI,tau=pi*2,up=-pi/2,sides=[-1,1]
  const still=()=>G.Settings.get('reduceMotion')
  const time=d=>still()?0:d.clock
  function wash(c,q,r,col) {
    const g=c.createRadialGradient(q.x,q.y,0,q.x,q.y,r)
    g.addColorStop(0,col+'cc');g.addColorStop(1,col+'00')
    c.fillStyle=g;c.fillRect(q.x-r,q.y-r,2*r,2*r)
  }
  function paint(c,col,rim,width=3) {
    c.fillStyle=col;c.fill()
    edge(c,rim,width)
  }
  function dot(c,q,r,col,rim=white) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);paint(c,col,rim,2)
  }
  function stroke(c,a,b,col,w=3) {
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);edge(c,col,w)
  }
  function hatch(c,q,r,col=red) {
    c.save()
    c.fillStyle=col+'52';c.fill('evenodd');edge(c,col,4);c.clip('evenodd')
    c.beginPath()
    for(let i=-2*r;i<2*r;i+=22) {
      c.moveTo(q.x+i-r,q.y+r);c.lineTo(q.x+i+r,q.y-r)
    }
    c.strokeStyle=col+'69';c.lineWidth=5;c.stroke()
    c.restore()
  }
  function danger(c,q,r,k) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau)
    hatch(c,q,r)
    disk(c,q,r+6,white,k)
  }
  function shelter(c,q,r) {
    glow(c,q,r)
    for(let j=0;j<4;j++) chevron(c,at(q,j*pi/2,r+13),j*pi/2+pi,mint,8)
  }
  function chain(c,l,col) {
    const a=angle(l.from,l.to),n=Math.ceil(dist(l.from,l.to)/14)
    stroke(c,l.from,l.to,col,2)
    for(let j=1;j<n;j++) {
      const q=mix(l.from,l.to,j/n)
      c.beginPath();c.ellipse(q.x,q.y,9,j%2?5:2,a,0,tau);edge(c,col,2.6)
    }
  }
  function knot(c,q) {
    shelter(c,q,30)
    c.save();c.translate(q.x,q.y);c.rotate(pi/4)
    c.beginPath();c.rect(-10,-10,20,20);paint(c,mint,white)
    c.restore()
  }
  function flame(c,q,r,col) {
    wash(c,q,r*2,col)
    c.save();c.translate(q.x,q.y);c.scale(r/12,r/12)
    c.beginPath();c.moveTo(0,-17);c.bezierCurveTo(0,-8,-13,-6,-11,4)
    c.bezierCurveTo(-8,20,14,14,10,0);c.lineTo(7,-8);c.lineTo(5,-4);c.closePath()
    paint(c,col,white,2)
    c.fillStyle=white;c.fillRect(-3,0,6,9);c.restore()
  }
  function lamp(c,x,y,col) {
    c.save();c.translate(x,y)
    c.beginPath();c.arc(0,-17,7,pi,2*pi);edge(c,gold,3)
    c.beginPath();c.moveTo(-8,-16);c.lineTo(-13,-8);c.lineTo(-9,14)
    c.lineTo(0,20);c.lineTo(9,14);c.lineTo(13,-8);c.lineTo(8,-16);c.closePath()
    paint(c,ink,gold)
    flame(c,{x:0,y:1},8,col)
    c.restore()
  }
  function lantern(c,d,s) {
    const early=['enter','split','ready'].includes(s)
    if(early) {
      const [a,b]=d.points
      stroke(c,a,b,violet,6)
      for(const q of d.points) {
        c.beginPath();c.moveTo(q.x,q.y-72);c.lineTo(q.x-45,q.y+47);c.lineTo(q.x+45,q.y+47)
        c.fillStyle='#ffdc8040';c.fill()
        flame(c,at(q,up,s==='enter'?140*(1-d.k):14),16,gold)
      }
    }
    if(s==='siphon'||s==='procession') {
      const l=d.ray,a=angle(l.from,l.to)
      const col=d.lamp?mint:red
      lane(c,l,col)
      for(let j=1;j<=4;j++) chevron(c,mix(l.from,l.to,j/5),a+(d.lamp?pi:0),white,8)
      if(s==='siphon') disk(c,l.to,26,col,d.k)
    }
    if((early&&!d.lamp)||(d.second&&d.lamp&&['siphon','procession'].includes(s))) knot(c,d.knot)
  }
  function hoop(c,q,r,k) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);paint(c,'#170d26a8',brass,10)
    disk(c,q,r-6,gold)
    for(let j=0;j<16;j++) dot(c,at(q,tau*j/16+k,r),4,brass,gold)
    c.beginPath();c.arc(q.x,q.y,r-6,0,tau);c.clip()
  }
  function surge(c,d) {
    const q=d.wave
    c.beginPath();c.arc(q.x,q.y,q.outer,0,tau)
    c.moveTo(q.x+q.inner,q.y);c.arc(q.x,q.y,q.inner,0,tau)
    hatch(c,q,q.outer)
    disk(c,q,q.inner+(q.outer-q.inner)*d.k,white)
  }
  function lanes(c,d,bone) {
    for(const l of d.lanes) {
      lane(c,l)
      const a=angle(l.from,l.to)
      for(let i=1;i<=5;i++) {
        const q=mix(l.from,l.to,i/6)
        chevron(c,q,a,white,9)
        if(bone) for(const side of sides) dot(c,at(q,a+side*pi/2,11),3,white)
      }
      if(!bone) {
        c.beginPath()
        for(let i=0;i<=44;i++) {
          const q=at(mix(l.from,l.to,i/44),a+pi/2,10*Math.sin(i*.68-time(d)*6))
          c.lineTo(q.x,q.y)
        }
        edge(c,red,5)
      }
    }
  }
  function brew(c,d,s) {
    hoop(c,d.anchor,218,s==='phase2_burst'&&!still()?d.k*pi/2:0)
    if(s==='slam') danger(c,d.slam,d.slam.r,d.k)
    if(s==='shockwave') surge(c,d)
    if(s==='tendrils') lanes(c,d,false)
    if(s==='pulse') for(const q of d.pulses) {
      danger(c,q,q.r,d.k)
      disk(c,q,q.r*d.k,red)
    }
  }
  function skull(c,q) {
    dot(c,q,16,white,gold)
    c.fillStyle=ink
    for(const i of sides) c.fillRect(q.x+i*7-4,q.y-5,8,8)
    c.fillRect(q.x-2,q.y+8,4,9)
  }
  function court(c,d,s) {
    if(s==='enter') {
      for(let j=0;j<6;j++) {
        const o=d.points[0],q=d.meal[j]?.from??at(o,j*tau/6,184)
        const tip=mix(q,o,still()?.5:d.k)
        stroke(c,q,tip,violet);skull(c,tip)
      }
    }
    if(s==='lances') lanes(c,d,true)
    if(s==='shockwave') surge(c,d)
    if(s==='raise'||s==='rush') for(const l of d.rushes) if(!l.body.dead) {
      lane(c,{...l,from:l.body})
      chevron(c,l.to,angle(l.from,l.to),white)
    }
    if(s==='nova') {
      const q=d.nova
      danger(c,q,q.r,d.k)
      for(let i=0;i<8;i++) {
        const a=tau*i/8
        flame(c,at(q,a,q.r*d.k),9,red)
      }
    }
  }
  function bell(c,x,y,r,col) {
    c.save();c.translate(x,y);c.scale(r/20,r/20)
    dot(c,{x:0,y:-21},5,ink,gold);dot(c,{x:0,y:14},7,gold,white)
    c.beginPath();c.moveTo(-20,12);c.lineTo(-14,4);c.lineTo(-13,-8)
    c.bezierCurveTo(-13,-24,13,-24,13,-8);c.lineTo(14,4);c.lineTo(20,12);c.closePath()
    paint(c,brass,col);c.beginPath();c.moveTo(-14,5);c.lineTo(14,5);edge(c,gold,3)
    c.beginPath();c.moveTo(3,-17);c.lineTo(-2,-9);c.lineTo(3,-7);c.lineTo(-1,-1)
    c.strokeStyle=ink;c.lineWidth=3;c.stroke();c.restore()
  }
  function bearer(c,q) {
    c.save();c.translate(q.x,q.y)
    c.beginPath();c.moveTo(-18,0);c.lineTo(-12,-32);c.quadraticCurveTo(0,-58,12,-32)
    c.lineTo(18,0);c.lineTo(6,-7);c.lineTo(0,0);c.lineTo(-6,-7);c.closePath()
    paint(c,ink,violet,3)
    c.fillStyle=white;c.fillRect(-6,-28,4,6);c.fillRect(2,-28,4,6)
    c.restore()
  }
  function ash(c,d,s) {
    if(s==='enter') {
      c.save()
      c.globalAlpha*=.6*(1-d.k)
      for(const q of d.ashes) bearer(c,q)
      c.restore()
    }
    if(s==='toll') {
      const q=d.bell
      c.beginPath();c.arc(q.x,q.y,260,0,tau)
      c.fillStyle='#f6234c59';c.fill();edge(c,red,5)
      for(const f of [0,.16,.32]) if(d.k>f) disk(c,q,260*(d.k-f),f?red:white)
    }
    if(s==='pall'||s==='march') {
      for(const q of d.graves) if(!q.sealed) {
        const col=d.reversed?mint:gold
        const a=angle(q,d.bell)+(d.reversed?pi:0)
        c.setLineDash([5,9]);stroke(c,q,d.bell,col,2);c.setLineDash([])
        chevron(c,mix(q,d.bell,.46),a,col)
      }
      if(d.thread&&!d.reversed) chain(c,d.thread,mint)
    }
    if(s==='echo') for(const l of d.echoes) lane(c,l)
    if(['pall','march','enter','ready','toll','blink'].includes(s)||s==='gap'&&d.cue==='a') {
      for(const q of d.graves) {
        if(q===d.shelter) shelter(c,q,48)
        else if(q===d.first) {
          disk(c,q,34,red)
          bell(c,q.x,q.y,16,red)
        } else if(!d.shelter&&['enter','ready','pall'].includes(s)) {
          glow(c,q,38)
          c.beginPath();c.moveTo(q.x-10,q.y+10);c.lineTo(q.x-10,q.y-6)
          c.arc(q.x,q.y-6,10,pi,tau);c.lineTo(q.x+10,q.y+10);c.closePath()
          paint(c,ink,white)
          c.fillStyle=mint;c.fillRect(q.x-5,q.y-5,10,5)
        } else {disk(c,q,24,violet);skull(c,q)}
      }
      if(!d.first&&s!=='toll') bell(c,d.bell.x,d.bell.y,20,gold)
    }
  }
  function scales(c,d,s) {
    hoop(c,d.anchor,210,0)
    if(s==='lunge'||s==='dash') {
      const l=d.strike,a=angle(l.from,l.to)
      lane(c,{...l,from:d.owner})
      for(let i=1;i<=3;i++) chevron(c,mix(d.owner,l.to,i/4),a,white,9)
    }
    if(s==='cleave') {
      const o=d.owner,a=d.arc,h=d.half
      c.beginPath();c.moveTo(o.x,o.y);c.arc(o.x,o.y,d.reach,a-h,a+h);c.closePath()
      hatch(c,o,d.reach)
      c.beginPath();c.arc(o.x,o.y,d.reach*d.k,a-h,a+h);edge(c,white,4)
    }
    if(s==='shockwave') surge(c,d)
  }
  const painters={43:lantern,224:brew,37:court,215:ash,225:scales}
  function ground(c,d,s,{x,y,w,h}) {
    c.lineCap='round'
    const o=d.anchor
    // Dim terrain only. All mechanics and silhouettes keep full contrast.
    const shade=c.createRadialGradient(o.x,o.y,104,o.x,o.y,465)
    shade.addColorStop(0,'#10082337');shade.addColorStop(1,'#0f091bac')
    c.fillStyle=shade;c.fillRect(x,y,w,h)
    if(s==='relocate') return
    if(d.st.arena&&(s==='toll'||d.dex===37)) {
      const b=d.st.arena.bounds
      c.beginPath();c.rect(-b.x,-b.y,2*b.x,2*b.y);c.clip()
    }
    if(d.blink&&d.clock-d.blink.at<.2) {
      disk(c,d.blink.from,33,violet);disk(c,d.blink.to,38,gold)
    }
    painters[d.dex](c,d,s)
  }
  function front(c,d) {
    const s=d.stage.name
    c.save()
    c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin='round'
    if(s==='wick') {
      for(const l of d.flanks) {
        lane(c,l)
        flame(c,l.to,11,red)
      }
      stroke(c,d.flanks[0].from,d.flanks[1].from,mint,8)
      if(!d.lamp) knot(c,d.knot)
    }
    if(s==='slam') disk(c,d.slam,d.slam.r,red)
    if(s==='march') for(const l of d.routes) if(!l.body.dead) bearer(c,l.body)
    if(d.dex===37) for(const {body} of d.rushes||[]) if(!body.dead) {
      bearer(c,body)
      if(s==='nova'&&dist(body,d.nova)<=d.nova.r+body.r) {
        disk(c,body,21,red)
        skull(c,at(body,up,41))
      }
    }
    c.restore()
  }
  function draw(c,d,s) {
    if(d.lamp) {
      glow(c,d.p,29)
      lamp(c,d.p.x+28,d.p.y-44,mint)
    }
    if(s==='procession') flame(c,d.bead,16,d.lamp?mint:red)
    if(s==='toll') for(const [j] of d.echoes.entries())
      bell(c,d.bell.x+30*(j-(d.echoes.length-1)/2),d.bell.y+29,11,red)
  }
  function attachment(c,d,b,p,rise) {
    const h=b.bodyH,side=b.anim.lastFlip?-1:1,t=time(d)
    const k=still()?1:d.k,open=b.exposed,wind=p.state==='windup'
    const col=open?mint:d.second?gold:violet
    c.save()
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.lineJoin='round'
    c.translate(b.x,b.y-rise-h*(open?.27:.55))
    c.scale(side,1)
    if(open) c.rotate(.55)
    switch(d.dex) {
      case 43: {
        const held=d.bodies[d.lead]===b
        c.translate(h*.39,0)
        c.rotate(.27*Math.sin(t*4)+(open?.6:0))
        const y=open?26:wind?-14*k:8
        stroke(c,{x:0,y:-30},{x:0,y:y-12},gold)
        lamp(c,0,y,open?mint:held?gold:violet)
        break
      }
      case 224: {
        c.translate(0,h*.31)
        c.rotate(open?.28:.08*Math.sin(t*5))
        c.beginPath();c.arc(0,0,32,0,pi);paint(c,'#612744',gold,4)
        c.beginPath();c.ellipse(0,0,33,9,0,0,tau);paint(c,wind?red:'#8af189',gold)
        c.translate(0,-10-(wind?k*12:0))
        if(d.stage.name==='slam'||open) {
          c.rotate(Math.sin(t*32)*.15)
          c.beginPath();c.arc(0,0,26,pi,2*pi);paint(c,brass,gold)
          dot(c,{x:0,y:-25},6,ink,gold)
        } else {
          stroke(c,{x:12,y:8},{x:36,y:-36},gold,5)
          dot(c,{x:34,y:-33},9,brass,gold)
        }
        break
      }
      case 37:
        c.translate(0,-h*.38-(wind?k*17:0))
        c.beginPath();c.moveTo(-27,9);c.lineTo(-29,-15);c.lineTo(-12,-3)
        c.lineTo(0,-21);c.lineTo(12,-3);c.lineTo(29,-15);c.lineTo(27,9);c.closePath()
        paint(c,ink,gold)
        dot(c,{x:0,y:0},6,col)
        break
      case 215:
        c.translate(h*.36,open?20:0)
        c.rotate(open?1.2:wind?-pi*k:.36*Math.sin(t*4))
        bell(c,0,0,22,col)
        break
      case 225: {
        c.translate(0,-h*.32)
        const a=wind?-k*.5:.14*Math.sin(t*3)
        const left=at({x:0,y:0},a,-46),right=at({x:0,y:0},a,46)
        stroke(c,left,right,gold,5)
        for(const q of [left,right]) {
          const v=at(q,pi/2,28)
          stroke(c,q,v,white,2)
          c.beginPath();c.arc(v.x,v.y,16,0,pi);paint(c,brass,gold)
        }
        break
      }
    }
    c.restore()
  }
  return {ground,front,draw,attachment}
})()
