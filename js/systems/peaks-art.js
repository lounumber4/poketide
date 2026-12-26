// Copper silhouettes above an obsidian floor. Red hatching means damage,
// double turquoise rims mark safe pockets.
G.PeaksArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,disk,glow,lane,chevron}=G.PlainsArt
  const pi=Math.PI,tau=2*pi,up=-pi/2,sides=[-1,1]
  const ink='#160e22',white='#fff9dc',mint='#67ffdb',ice='#80eaff',red='#ff455a'
  const gold='#ffcf54',hot='#ff8438',brass='#c56931',iron='#4b3957'
  const still=()=>G.Settings.get('reduceMotion')
  const time=d=>still()?0:d.clock
  const origin={x:0,y:0}
  function fill(c,col,rim=gold,w=3) {
    c.fillStyle=col;c.fill();edge(c,rim,w)
  }
  function coin(c,q,r,col,rim=gold,w=3) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);fill(c,col,rim,w)
  }
  function path(c,points) {
    c.beginPath()
    for(const q of points) c.lineTo(q.x,q.y)
  }
  function stroke(c,a,b,col,w=3) {
    path(c,[a,b]);edge(c,col,w)
  }
  function plate(c,x,y,w,h,col,rim=gold) {
    c.beginPath();c.roundRect(x,y,w,h,4);fill(c,col,rim)
  }
  function hatch(c,q,r) {
    c.save()
    c.fillStyle='#fc263d56';c.fill('evenodd');edge(c,red,4);c.clip('evenodd')
    c.beginPath()
    for(let x=-2*r;x<=2*r;x+=21) {
      c.moveTo(q.x+x-r,q.y+r);c.lineTo(q.x+x+r,q.y-r)
    }
    c.strokeStyle='#ff946a80';c.lineWidth=5;c.stroke()
    c.restore()
  }
  function blast(c,q,r,k) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);hatch(c,q,r)
    disk(c,q,r+6,white,k)
  }
  function sun(c,d,s) {
    const o=d.anchor
    if(s==='enter'||d.clock<d.rimUntil) {
      const half=Math.acos(35/126)
      for(const a of [0,pi]) {
        c.beginPath()
        const outer=Math.acos(35/142),inner=Math.acos(35/114)
        c.arc(o.x,o.y,142,a-outer,a+outer)
        c.arc(o.x,o.y,114,a+inner,a-inner,true)
        c.closePath();hatch(c,o,143)
        for(let j=-4;j<=4;j++) {
          const b=a+j*.282
          path(c,[at(o,b-.064,146),at(o,b,j%2?159:172),at(o,b+.064,146)])
          c.closePath();fill(c,hot,gold,2)
        }
        c.beginPath();c.arc(o.x,o.y,126,a-half,a-half+2*half*(s==='enter'?d.k:1))
        edge(c,gold,5)
      }
    }
    if(s==='enter') disk(c,o,62,gold,d.k)
    G.EncounterActions.draw(c,d)
    if(s==='flare') for(const [i,q] of d.stage.marks.entries()) {
      const b=d.bodies[i%2]
      const v=mix(b,q,d.k)
      v.y-=76*Math.sin(pi*d.k)
      coin(c,v,10,hot,white)
    }
  }
  function hunt(c,d,s) {
    if(s==='enter') lane(c,d.stride)
    if(s==='dash'&&!d.stage.marks) lane(c,{...d.stride,from:d.owner})
    G.EncounterActions.draw(c,d,(c,q,a)=>{
      c.save();c.translate(q.x,q.y);c.rotate(a+pi/2)
      path(c,[{x:-15,y:-17},{x:-5,y:-10},{x:5,y:-10},{x:15,y:-17},
        {x:12,y:4},{x:0,y:16},{x:-12,y:4}])
      c.closePath();fill(c,iron,hot,2)
      for(const i of sides) stroke(c,{x:i*8,y:-3},{x:i*4,y:0},white,2)
      c.restore()
    })
  }
  function faults(c,d,s) {
    const o=d.anchor
    for(let j=0;j<4;j++) {
      const a=j*pi/2
      c.save();c.translate(o.x,o.y);c.rotate(a)
      c.beginPath();c.rect(36,-32,264,64);hatch(c,{x:170,y:0},160)
      const points=Array.from({length:12},(_,i)=>({x:48+22*i,y:Math.sin(i*2.67)*11}))
      path(c,points);edge(c,hot,9);c.lineWidth=3;c.strokeStyle=gold;c.stroke()
      chevron(c,{x:s==='shock'?48+252*d.k:218,y:0},0,white,13)
      c.restore()
    }
    coin(c,o,48,'#104448',mint)
    glow(c,o,48)
  }
  function fire(c,o,a,h,r,t) {
    c.save()
    c.translate(o.x,o.y);c.rotate(a)
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-h,h);c.closePath()
    const g=c.createRadialGradient(0,0,0,0,0,r)
    g.addColorStop(0,'#fff9bc');g.addColorStop(.28,'#ff9523')
    g.addColorStop(.68,'#ff3019');g.addColorStop(1,'#f50628be')
    fill(c,g,red,4)
    c.clip()
    for(let j=-5;j<=5;j++) {
      const v=h*j/5
      c.beginPath()
      for(let i=0;i<=14;i++) {
        const q=at(origin,v+.032*Math.sin(i*1.6+j+t*13),r*i/14)
        c.lineTo(q.x,q.y)
      }
      c.strokeStyle=j%2?'#ffba428c':'#e409264f';c.lineWidth=7;c.stroke()
      const q=at(origin,v,r*((t*1.6+j*.36+3)%1))
      c.fillStyle=white;c.fillRect(q.x,q.y,10,3)
    }
    c.restore()
  }
  function furnace(c,d,s) {
    const o=d.owner,t=time(d)
    if(s==='enter'||s==='shock') return faults(c,d,s)
    if(s==='inhale'||s==='breath'||s==='blaze') {
      const a=d.aim,h=d.half,r=d.range
      c.beginPath();c.moveTo(o.x,o.y);c.arc(o.x,o.y,r,a-h,a+h);c.closePath()
      c.shadowColor='#ff1809'
      c.shadowBlur=14
      hatch(c,o,r)
      c.shadowBlur=0
      if(s==='blaze') fire(c,o,d.stream,d.jet,r,t)
      else {
        c.beginPath();c.arc(o.x,o.y,r*(s==='breath'?d.k:.12),a-h,a+h);edge(c,gold,4)
        for(const i of sides) {
          const q=at(o,a+(h+.3)*i,154)
          if(d.heat.every(v=>dist(v,q)>v.r+18)) chevron(c,q,a+i*pi/2,mint)
        }
      }
      for(let i=-1;i<=1;i++) {
        const v=a+i*.35
        chevron(c,at(o,v,r-16),v+d.turn*pi/2,white,8)
      }
    }
    // Active pools stay solid red underneath fresh hatching. Falling
    // embers only land inside already burning ground.
    for(const q of d.heat) {
      c.save()
      c.shadowColor='#ff1700';c.shadowBlur=14
      coin(c,q,q.r,'#e41129d9',red,4)
      c.shadowBlur=0
      for(let j=-2;j<=2;j++) {
        const x=q.x+j*q.r*.31,y=q.y+q.r*.38
        const h=q.r*(.88+.46*Math.sin(t*11+j*4))
        c.beginPath();c.moveTo(x-8,y);c.quadraticCurveTo(x-12,y-h*.6,x+5,y-h)
        c.lineTo(x+8,y);c.closePath()
        c.fillStyle=j%2?gold:hot;c.fill()
        const v=(t*1.8+3+j*.37)%1
        c.fillStyle=gold;c.fillRect(x,q.y-92*(1-v),4,8)
      }
      c.restore()
    }
    if(d.rain) {
      const q=d.rain,k=1-(q.at-d.clock)/q.wind
      blast(c,q,q.r,k)
      for(let i=-1;i<=1;i++) {
        const v=mix(o,at(q,0,i*18),k)
        v.y-=114*Math.sin(pi*k)
        coin(c,v,8,hot,gold)
      }
    }
    if(!d.trail) return
    const l=d.trail
    lane(c,l)
    if(s!=='embers') {
      c.save()
      if(s==='afterburn') c.globalAlpha*=1-.38*d.k
      stroke(c,l.from,o,'#ff1d16',l.width-5)
      const n=Math.ceil(dist(o,l.from)/12)
      for(let i=0;i<=n;i++) {
        const q=mix(l.from,o,i/Math.max(1,n))
        const h=15+7*Math.sin(i*3+t*14)
        c.beginPath();c.moveTo(q.x-10,q.y+10);c.lineTo(q.x+4,q.y-h);c.lineTo(q.x+10,q.y+10)
        c.fillStyle=i%2?gold:hot;c.fill()
      }
      c.restore()
    }
    for(const q of d.embers) {
      blast(c,q,q.r,s==='embers'?d.k*.55:.55+d.k*.45)
      if(s==='strafe') {
        const v=mix(l.from,q,d.k)
        v.y-=90*Math.sin(pi*d.k)
        coin(c,v,12,red,gold)
      }
    }
  }
  function toll(c,d,s) {
    if(s==='enter') for(const q of d.bombs) {
      blast(c,q,52,d.k)
      coin(c,q,20,brass);coin(c,q,11,ink,hot)
    }
    G.EncounterActions.draw(c,d)
  }
  function forge(c,d,s) {
    if(s==='enter') for(const l of d.belts) {
      lane(c,l,gold)
      for(let j=0;j<5;j++) chevron(c,mix(l.from,l.to,(j+time(d)*2%1)/5),angle(l.from,l.to),hot)
    }
    G.EncounterActions.draw(c,d,(c,q,a)=>{
      stroke(c,q,at(q,a,-22),hot,9)
      coin(c,q,13,brass,white)
      coin(c,q,6,hot)
    })
    if(s==='rail') for(const l of d.stage.marks) coin(c,l.from,15,iron,hot)
  }
  const painters={56:sun,229:hunt,50:furnace,217:toll,230:forge}
  function ground(c,d,s,{x,y,w,h}) {
    const o=d.anchor
    c.lineJoin=c.lineCap='round'
    const shade=c.createRadialGradient(o.x,o.y,65,o.x,o.y,445)
    shade.addColorStop(0,'#1a0f2359');shade.addColorStop(1,'#130919c4')
    c.fillStyle=shade;c.fillRect(x,y,w,h)
    if(s==='relocate') return
    c.save();c.globalAlpha*=.32
    c.beginPath();c.arc(o.x,o.y,289,0,tau);c.strokeStyle=brass;c.lineWidth=2;c.stroke()
    c.setLineDash([4,15]);c.beginPath();c.arc(o.x,o.y,295,0,tau);c.lineWidth=6;c.stroke()
    c.restore()
    if(d.st.arena) {
      const b=d.st.arena.bounds
      c.beginPath();c.rect(-b.x,-b.y,b.x*2,b.y*2);c.clip()
    }
    if(d.blink&&d.clock-d.blink.at<.2) {
      disk(c,d.blink.from,32,hot);disk(c,d.blink.to,38,gold)
    }
    painters[d.dex](c,d,s)
  }
  function front(c,d) {
    const s=d.stage.name
    if(d.dex===50&&s==='blaze') {
      // Connect the hovering jaw to the ground cone, below the hero.
      const b=d.owner,side=b.anim.lastFlip?-1:1
      const mouth={x:b.x+side*b.bodyH*.32,y:b.y-G.BossEffects.lift(d)-b.bodyH*.76}
      const tip=at(b,d.stream,42)
      c.save()
      c.globalAlpha=G.Settings.get('dangerOpacity')
      c.lineCap='round'
      c.shadowColor='#ff2911';c.shadowBlur=12
      for(const [w,col] of [[20,red],[13,hot],[6,white]]) {
        c.beginPath();c.moveTo(mouth.x,mouth.y)
        c.quadraticCurveTo(b.x,b.y,tip.x,tip.y)
        c.lineWidth=w;c.strokeStyle=col;c.stroke()
      }
      c.restore()
      return
    }
  }
  function draw(c,d,s) {
    if(s==='exposed') for(const b of d.bodies) disk(c,b,b.r+8,mint)
  }
  function attachment(c,d,b,p,rise) {
    const s=d.stage.name,t=time(d),wind=p.state==='windup'
    const k=still()?1:d.k,h=b.bodyH,open=b.exposed
    const col=open?mint:d.second?ice:gold
    c.save();c.lineCap=c.lineJoin='round'
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(b.x,b.y-rise-h*(open?.28:.54))
    c.scale(b.anim.lastFlip?-1:1,1)
    if(open) c.rotate(.55)
    switch(d.dex) {
      case 56:
        c.translate(-h*.32,open?12:0);c.rotate(wind?k*.84:.16*Math.sin(t*6))
        for(const i of sides) {
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-29,2,-36,i*25)
          c.quadraticCurveTo(-22,i*10,0,0);fill(c,hot,b===d.owner?gold:col,2)
        }
        break
      case 229:
        c.translate(h*.22,wind?10*k:0)
        c.beginPath();c.arc(0,0,19,.1,2.6);edge(c,col,6)
        coin(c,{x:4,y:18},5,hot,white,2)
        break
      case 50:
        c.translate(h*.19,4)
        coin(c,origin,(s==='inhale'||s==='breath'?15+9*k:11),s==='breath'?white:hot,col)
        if(s==='embers'||s==='strafe'||s==='blaze') {
          c.translate(h*.21,wind?-36*k:20)
          for(let i=-1;i<=1;i++) {
            c.beginPath();c.moveTo(i*13-4,0);c.lineTo(i*13+7,3);c.lineTo(i*13,20);c.closePath()
            fill(c,white,col,2)
          }
        }
        break
      case 217:
        for(const i of sides) {
          const a=t*3+i*pi/2
          coin(c,{x:Math.cos(a)*42,y:Math.sin(a*2)*12+i*11},10,brass,col)
        }
        break
      case 230:
        c.translate(h*.36,h*.16)
        c.rotate(open?1.1:wind?-.65*k:.32*Math.sin(t*6))
        stroke(c,origin,{x:0,y:-41},brass,8)
        plate(c,-22,-54,44,23,iron,col)
        break
    }
    c.restore()
  }
  return {ground,front,draw,attachment}
})()
