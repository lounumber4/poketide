// Copper silhouettes above an obsidian floor. Red hatching means damage,
// double turquoise rims mark safe passages and interactable objects.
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
  function beacon(c,q,r) {
    glow(c,q,r)
    for(let i=0;i<4;i++) chevron(c,at(q,i*pi/2,r+12),i*pi/2+pi,mint,7)
  }
  function arrowLane(c,l,k,col=red) {
    lane(c,l,col)
    const a=angle(l.from,l.to)
    for(let j=1;j<=3;j++) chevron(c,mix(l.from,l.to,j/4),a,white,8)
    if(k!=null) disk(c,l.to,l.width/2+6,gold,k)
  }
  function star(c,q) {
    beacon(c,q,32)
    coin(c,q,20,brass)
    path(c,Array.from({length:10},(_,i)=>at(q,up+pi*i/5,i%2?7:16)))
    c.closePath();fill(c,white,gold,1.5)
  }
  function seam(c,d,hotCount) {
    const o=d.anchor,col=d.cold?mint:ice
    c.save();c.translate(o.x,o.y)
    const g=c.createLinearGradient(-35,0,35,0)
    g.addColorStop(0,'#246db387');g.addColorStop(.5,'#63dfeb39');g.addColorStop(1,'#246db387')
    c.fillStyle=g;c.fillRect(-35,-166,70,332)
    for(const i of sides) {
      c.setLineDash([12,9])
      stroke(c,{x:i*35,y:-166},{x:i*35,y:166},col,3)
      c.setLineDash([])
      if(!d.cold) for(const y of [-108,100]) chevron(c,{x:i*20,y},i<0?0:pi,col,9)
    }
    // Cut the guide at every threatened capsule, including the runner's
    // radius used by Combat.segment. Cooling never grants immunity here.
    if(hotCount) {
      c.beginPath();c.rect(-39,-166,78,332);c.clip()
      c.translate(-o.x,-o.y)
      c.strokeStyle=ink
      for(let i=0;i<hotCount;i++) {
        const l=d.fuses[i]
        path(c,[l.from,l.to])
        c.lineWidth=l.width+2*d.p.r
        c.stroke()
      }
    }
    c.restore()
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
    const hotCount=d.plan.hotCount(d)
    if(['enter','split','ready','fuse','burn','eggs'].includes(s)) seam(c,d,hotCount)
    if(s==='enter') disk(c,o,62,gold,d.k)
    if(s==='eggs'&&!d.cold) for(const b of d.bodies) blast(c,b,76,d.k)
    if(['fuse','burn','eggs'].includes(s)) {
      const f=d.fuses
      // Draw live segments last where the path doubles back on itself.
      for(let i=f.length-1;i>=0;i--) {
        const l=f[i],cold=i>=hotCount
        const lit=d.ignited&&i<Math.ceil(d.k*3*f.length)
        stroke(c,l.from,l.to,cold?iron:lit?'#ff5630':'#a42a45',l.width)
        c.setLineDash([6,10])
        stroke(c,l.from,l.to,cold?'#b1a5bf':lit?white:gold,5)
        c.setLineDash([])
        if(s==='eggs'&&!cold) coin(c,mix(l.from,l.to,d.k),6,white,hot)
      }
      if(s!=='eggs') disk(c,d.end,26,d.cold?gold:red,s==='burn'?1:d.k)
    }
    if(s==='relay'||s==='dash') {
      arrowLane(c,d.dive,s==='dash'?1:d.k)
      coin(c,d.end,21,'#8f1832',red,4)
      for(const i of sides) stroke(c,at(d.end,i*pi/4,-13),at(d.end,i*pi/4,13),white,5)
    }
  }
  function paw(c,q,a,col) {
    c.save();c.translate(q.x,q.y);c.rotate(a+pi/2)
    coin(c,{x:0,y:3},6,col,white,1.5)
    for(let j=-1;j<=1;j++) coin(c,{x:7*j,y:Math.abs(j)*3-8},3,col,white,1)
    c.restore()
  }
  function hunt(c,d,s) {
    if(s==='enter'||s==='dash') arrowLane(c,d.cue==='b'?d.leap:d.stride,s==='enter'?d.k:1)
    if(s==='read'||s==='enter') {
      for(const q of d.prints) paw(c,q,d.heading,gold)
      if(s==='read') disk(c,d.p,36,gold,d.k)
    }
    if(s==='bracket'||s==='hounds') {
      for(const l of d.lanes) {
        if(s==='hounds'&&d.elapsed>.45) continue
        arrowLane(c,l,s==='bracket'?d.k:1)
        if(s==='hounds') paw(c,mix(l.from,l.to,d.elapsed/.45),angle(l.from,l.to),hot)
      }
      if(d.ghost) {
        path(c,d.ghost);c.lineWidth=36;c.strokeStyle='#e6d2ff88';c.stroke()
        c.setLineDash([9,8]);edge(c,white,4);c.setLineDash([])
        const q=d.ghostHead
        disk(c,q,18,red)
        c.save();c.translate(q.x,q.y);c.rotate(d.heading+pi/2)
        path(c,[{x:-15,y:-17},{x:-5,y:-10},{x:5,y:-10},{x:15,y:-17},
          {x:12,y:4},{x:0,y:16},{x:-12,y:4}])
        c.closePath();fill(c,iron,white,2)
        for(const i of sides) stroke(c,{x:i*8,y:-3},{x:i*4,y:0},ice,2)
        c.restore()
      }
    }
    if(s==='pounce') arrowLane(c,d.leap,d.k)
    if(s==='collar') {
      beacon(c,d.collar,32)
      disk(c,d.collar,17,gold)
      coin(c,at(d.collar,pi/2,16),6,white)
    }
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
        for(const i of sides) chevron(c,at(o,a+(h+.3)*i,154),a+i*pi/2,mint)
      }
      for(let i=-1;i<=1;i++) {
        const v=a+i*.35
        chevron(c,at(o,v,r-16),v+d.turn*pi/2,white,8)
      }
    }
    if(!d.trail) return
    const l=d.trail
    lane(c,l)
    if(s!=='embers') {
      c.save()
      if(s==='afterburn') c.globalAlpha*=1-.7*d.k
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
  function face(c,q,kind,active) {
    coin(c,q,20,ink,active?gold:brass)
    if(kind==='cross') {
      path(c,[at(q,0,-11),at(q,0,11)])
      c.moveTo(q.x,q.y-11);c.lineTo(q.x,q.y+11);edge(c,white,6)
    } else disk(c,q,11,white)
  }
  function toll(c,d,s) {
    if(s==='enter') {
      for(const q of d.bombs) {
        blast(c,q,52,d.k)
        coin(c,q,20,brass);coin(c,q,11,ink,hot)
      }
    }
    if(['cross','ring','choice'].includes(s)) {
      const {o,arms}=d.order[d.current]
      c.save()
      if(s==='choice') c.globalAlpha*=.66
      if(arms) for(const l of arms) lane(c,l)
      else {
        c.beginPath();c.arc(o.x,o.y,184,0,tau)
        c.moveTo(o.x+98,o.y);c.arc(o.x,o.y,98,0,tau)
        hatch(c,o,184)
      }
      c.restore()
      if(s!=='choice') disk(c,o,arms?43:91,white,d.k)
    }
    if(s==='bid'||s==='sweep') {
      const o=d.owner,a=d.start,b=a+d.sweep
      c.beginPath();c.moveTo(o.x,o.y);c.arc(o.x,o.y,280,a,b);c.closePath()
      c.fillStyle='#ffa62d23';c.fill()
      c.setLineDash([8,8]);edge(c,hot,2);c.setLineDash([])
      for(let j=1;j<=4;j++) {
        const v=a+j*d.sweep/5
        chevron(c,at(o,v,191),v+pi/2,gold,9)
      }
      arrowLane(c,d.beam,s==='bid'?d.k:1)
      if(s==='sweep') stroke(c,o,d.beam.to,hot,9)
    }
  }
  function gun(c,d,s) {
    const o=d.gun,a=d.rails[0]?angle(o,d.rails[0].to):angle(o,d.p)
    c.save();c.translate(o.x,o.y)
    if(d.second) for(const i of sides) {
      const y=26+(s==='race'?Math.sin(time(d)*13)*6*i:0)
      stroke(c,{x:8*i,y:5},{x:18*i,y},brass,8)
      plate(c,18*i-8,y-4,16,8,iron)
    }
    c.rotate(a)
    coin(c,origin,22,iron,brass)
    c.translate(s==='rivet'?-10:0,0)
    plate(c,0,-11,39,22,iron)
    plate(c,29,-14,11,28,brass,s==='rail'?white:gold)
    for(let j=0;j<2;j++) coin(c,{x:8+j*13,y:0},4,d.loaded>j?hot:ink,gold,1)
    c.restore()
  }
  function worker(c,d,s) {
    const q=d.worker
    c.save();c.translate(q.x,q.y-22)
    for(const i of sides) {
      const x=i*10
      stroke(c,{x,y:8},{x:x+3*i,y:19+i*3*Math.sin(time(d)*16)},brass,6)
    }
    coin(c,origin,17,iron,hot)
    plate(c,-14,-17,28,14,brass)
    stroke(c,at(origin,0,-6),at(origin,0,6),white)
    if(s==='race') disk(c,origin,24,gold,d.k)
    c.restore()
  }
  function forge(c,d,s) {
    if(s==='enter') for(const l of d.belts) {
      lane(c,l,gold)
      for(let j=0;j<5;j++) chevron(c,mix(l.from,l.to,(j+time(d)*2%1)/5),angle(l.from,l.to),hot)
    }
    if(s==='rail') for(const l of d.rails) {
      if(l.cover) {
        lane(c,{from:l.cover,to:l.far,width:44},mint)
        chevron(c,mix(l.cover,l.far,.22),angle(l.far,l.cover),mint)
      }
      arrowLane(c,l,d.k)
    }
    if(s==='rivet') {
      const q=d.returned
      stroke(c,q,d.owner,mint,5)
      coin(c,mix(q,d.owner,d.k),9,white,mint)
    }
    if(s==='enter') return
    if(s==='race') {
      const q=d.worker
      const target=d.plates.filter(p=>!p.taken&&!p.cold).sort((a,b)=>dist(a,q)-dist(b,q))[0]
      if(target) {
        c.setLineDash([4,8]);stroke(c,q,target,hot,3);c.setLineDash([])
      }
    }
    if(['race','ready','rail','gap','rivet'].includes(s)) for(const q of d.plates) if(!q.taken) {
      if(!q.cold&&s!=='rail') glow(c,q,31)
      c.save();c.translate(q.x,q.y)
      plate(c,-17,-17,34,34,q.cold?'#126477':brass,q.cold?mint:gold)
      if(q.cold) {
        path(c,[{x:-11,y:-9},{x:0,y:-13},{x:11,y:-9},{x:8,y:5},{x:0,y:12},{x:-8,y:5}])
        c.closePath();fill(c,ice,white,2)
      } else coin(c,origin,7,hot,white,2)
      c.restore()
    }
    if(s==='ready'||s==='race') worker(c,d,s)
    gun(c,d,s)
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
    if(d.dex!==217||s==='relocate') return
    c.save();c.globalAlpha=G.Settings.get('dangerOpacity')
    if(['enter','ready','choice','exposed'].includes(s)&&!d.spent) star(c,d.star)
    if(s==='bid'||s==='sweep') {
      const q=d.dummy
      beacon(c,q,24)
      stroke(c,at(q,pi/2,16),at(q,up,26),brass,7)
      coin(c,q,14,brass);coin(c,q,6,white,hot,2)
    }
    c.restore()
  }
  function draw(c,d,s) {
    if(d.dex===217&&['choice','ring','cross'].includes(s)) {
      const o=at(d.owner,up,d.owner.bodyH+30)
      for(const [j,l] of d.order.entries()) {
        const q=at(o,0,d.second?sides[j]*28:0)
        face(c,q,l.kind,j===d.current)
        if(j===d.current) disk(c,q,26,mint,d.k)
      }
    }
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
        if(s==='eggs') {
          const r=Math.max(27,h*.4)
          const shell=c.createRadialGradient(-r*.28,-r*.38,r*.18,0,0,r*1.3)
          shell.addColorStop(0,d.cold?white:gold);shell.addColorStop(.55,d.cold?'#168baa':'#d5411c')
          shell.addColorStop(1,ink)
          c.beginPath();c.ellipse(0,0,r,r*1.32,0,0,tau);fill(c,shell,d.cold?mint:gold,4)
          path(c,[{x:4,y:-r},{x:-6,y:-8},{x:8,y:0},{x:-5,y:12},{x:0,y:r}]);edge(c,white,4)
          for(const i of sides) stroke(c,{x:0,y:0},{x:i*r*.68,y:i*12},white,2)
        } else {
          c.translate(-h*.32,open?12:0);c.rotate(wind?k*.84:.16*Math.sin(t*6))
          for(const i of sides) {
            c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-29,2,-36,i*25)
            c.quadraticCurveTo(-22,i*10,0,0);fill(c,hot,b===d.owner?gold:col,2)
          }
        }
        break
      case 229:
        if(s!=='collar') {
          c.translate(h*.22,wind?10*k:0)
          c.beginPath();c.arc(0,0,19,.1,2.6);edge(c,col,6)
          coin(c,{x:4,y:18},5,hot,white,2)
        }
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
        if(!['choice','ring','cross'].includes(s)) for(const i of sides) {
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
