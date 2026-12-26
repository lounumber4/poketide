// Shoals floor language: hatched coral strikes, double mint rims on safe
// water and ivory chevrons showing the direction of travel. No captions.
G.ShoalsArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,disk,arrow,lane,glow,chevron}=G.PlainsArt
  const ink='#0b102b',ice='#85edff',white='#ffffe6',mint='#67ffdb',red='#ff455a',gold='#ffd056'
  const pi=Math.PI,tau=pi*2,up=-pi/2
  const time=d=>G.Settings.get('reduceMotion')?0:d.clock
  function crystal(c,q,r,col) {
    c.save();c.translate(q.x,q.y)
    c.beginPath();c.moveTo(0,-r);c.lineTo(r*.68,0);c.lineTo(0,r);c.lineTo(-r*.68,0);c.closePath()
    c.fillStyle=col;c.fill();edge(c,white,2)
    c.beginPath();c.moveTo(0,-r+2);c.lineTo(0,r-2);c.lineTo(-r*.56,0)
    c.fillStyle=ink+'91';c.fill();c.restore()
  }
  function pearl(c,q,r,col) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau)
    c.fillStyle=col;c.fill();edge(c,col,2)
    c.beginPath();c.arc(q.x-3,q.y-3,r*.46,pi,1.5*pi)
    c.strokeStyle=white;c.lineWidth=3;c.stroke()
  }
  function trail(c,l,col,n=4) {
    const a=angle(l.from,l.to)
    for(let j=0;j<n;j++) chevron(c,mix(l.from,l.to,(j+.5)/n),a,col,9)
  }
  function target(c,q,r,k) {
    disk(c,q,r,red,1,true)
    disk(c,q,r+7,white,k)
    for(let i=0;i<4;i++) chevron(c,at(q,i*pi/2,r+5),i*pi/2+pi,red,8)
  }
  function haven(c,q) {
    glow(c,q,q.r)
    for(let i=0;i<4;i++) chevron(c,at(q,i*pi/2,q.r+12),i*pi/2+pi,mint,9)
  }
  function swirl(c,q,r,k,col) {
    for(let i=0;i<3;i++) {
      const a=k+i*tau/3
      c.beginPath();c.arc(q.x,q.y,r,a,a+1.45);edge(c,col,3)
      chevron(c,at(q,a+1.45,r),a+1.45+pi/2,col,6)
    }
  }
  function squall(c,d,s,{x,y,w,h}) {
    if(s==='enter'||d.clock<d.streamUntil) {
      const sign=d.st.crosswind
      for(const i of [-1,0,1]) {
        const q=at(d.anchor,0,i*130)
        c.save();c.translate(q.x,q.y+100);c.scale(sign,1)
        c.beginPath();c.moveTo(0,9);c.lineTo(0,-25);edge(c,white)
        c.beginPath();c.moveTo(0,-33);c.lineTo(40,-27);c.lineTo(40,-19);c.lineTo(0,-13);c.closePath()
        c.fillStyle='#fa6436';c.fill();edge(c,white,2)
        c.fillStyle=white;c.fillRect(12,-29,7,12)
        chevron(c,{x:56,y:-23},0,ice,7);c.restore()
      }
      if(s==='enter'&&d.push) {disk(c,d.push,18,gold);arrow(c,d.p,d.push,gold)}
    }
    if(s==='squall'||s==='gust') {
      const live=s==='gust',l=d.gust
      if(live&&dist(l.from,d.head)>64) {
        lane(c,d.tail,mint)
        swirl(c,mix(d.tail.from,d.tail.to,.5),14,-time(d)*4,mint)
      }
      const rest={...l,from:d.head}
      lane(c,rest)
      if(dist(rest.from,rest.to)>64) trail(c,rest,white,live?2:5)
      if(live) {
        disk(c,d.head,37,red,1,true)
        swirl(c,d.head,27,time(d)*7,white)
      } else disk(c,d.head,44,gold,d.k)
    }
    if(s==='gap'&&d.cue==='a') lane(c,d.tail,mint)
    if(s==='bolt') {
      const l=d.bolt,a=angle(l.from,l.to)
      lane(c,l,d.bent?mint:red)
      c.beginPath()
      for(let i=0;i<=18;i++) {
        const q=at(mix(l.from,l.to,i/18),a+pi/2,i%2?10:-7)
        c.lineTo(q.x,q.y)
      }
      edge(c,d.bent?mint:gold,4)
      if(d.bent) arrow(c,mix(l.from,l.to,.68),mix(l.from,l.to,.22))
    }
    if(s==='return') {
      const q=d.eye
      c.beginPath();c.rect(x,y,w,h);c.moveTo(q.x+q.r,q.y);c.arc(q.x,q.y,q.r,0,tau)
      c.fillStyle='#eb184f61';c.fill('evenodd')
      swirl(c,q,68+106*(1-d.k),-time(d)*4,white)
      haven(c,q)
    }
  }
  function dial(c,q,r,k,col) {
    disk(c,q,r,col)
    for(let i=0;i<12;i++) {
      const a=tau*i/12,p=at(q,a,r-3),v=at(q,a,r-(i%3?7:11))
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(v.x,v.y)
      c.strokeStyle=col;c.lineWidth=3;c.stroke()
    }
    const hand=at(q,up+tau*k,r-6)
    c.beginPath();c.moveTo(q.x-r*.48,q.y);c.lineTo(q.x,q.y);c.lineTo(hand.x,hand.y)
    edge(c,white,3)
  }
  function hours(c,d,s) {
    if(s==='enter') dial(c,d.anchor,76,d.k,ice)
    if(s==='ready'&&d.shadow) d.p.anim.draw(c,d.shadow.x,d.shadow.y,{silhouette:true,alpha:.4})
    if(['record','rewind','vanish','replay','enter'].includes(s)) {
      const points=s==='enter'?d.history:d.path
      const col=s==='enter'||s==='record'?ice:red
      c.beginPath()
      for(const q of points) c.lineTo(q.x,q.y)
      c.strokeStyle=ink;c.lineWidth=9;c.stroke()
      c.strokeStyle=col;c.lineWidth=4;c.setLineDash([4,8]);c.stroke();c.setLineDash([])
      if(!points.length) return
      const first=points[0],last=points.at(-1)
      if(s!=='enter') crystal(c,first,14,gold)
      if(s==='rewind'||s==='vanish') {
        target(c,last,32,d.k)
        if(d.second) target(c,first,32,d.k)
        disk(c,d.destination,30,ice)
      }
      if(s==='replay') for(const q of d.echoes) {
        disk(c,q,32,red,1,true)
        d.p.anim.draw(c,q.x,q.y,{alpha:.72,silhouette:true})
        dial(c,q,24,-d.k,red)
      }
      if(d.second&&s!=='record'&&s!=='enter') haven(c,{...d.fold,r:64})
    }
  }
  function twins(c,d,s) {
    if(s==='enter'||s==='split') {
      for(const q of d.points) {
        const p=at(d.anchor,pi/2,46)
        c.beginPath();c.moveTo(q.x,q.y);c.lineTo(p.x,p.y);edge(c,ice,3)
        pearl(c,mix(p,q,s==='enter'?d.k:1),11,ice)
      }
    }
    if(s==='lunge'||s==='thrust') for(const l of d.lanes) {
      if(l.done) continue
      lane(c,l);trail(c,l,white)
      disk(c,l.to,26,gold,s==='lunge'?d.k:1)
    }
    if(s==='exchange'||s==='swap'||s==='gap'&&d.cue==='a') {
      if(s!=='gap'&&!d.pearl.gold) for(const l of d.blades) {
        lane(c,l);chevron(c,l.to,angle(l.from,l.to),white)
      }
      lane(c,d.rail,d.pearl.gold?gold:mint)
      if(!d.pearl.gold) {
        const a=angle(d.rail.from,d.rail.to)+pi/2,q=mix(d.rail.from,d.rail.to,.5)
        for(const side of [-1,1]) chevron(c,at(q,a,side*18),a+(side===1?pi:0),mint)
      }
    }
    if(s==='blades') for(const l of d.blades) {
      const tip=l.tip??l.from,a=angle(l.from,l.to)
      arrow(c,at(tip,a,-40),tip,d.pearl.gold?gold:red)
      crystal(c,tip,8,white)
    }
  }
  function glass(c,d,s) {
    if(s==='enter') for(const i of [-1,0,1]) crystal(c,{x:d.anchor.x+i*100,y:d.anchor.y+62},22,ice)
    for(const q of d.shards||[]) {
      if(s==='ready') disk(c,q,22,mint)
      crystal(c,q,s==='ready'?14:8,ice)
    }
    if((s==='ready'&&d.patch)||s==='mirror') {
      if(d.nextPatch) {
        disk(c,d.patch,d.patch.r,ice)
        haven(c,d.nextPatch)
        arrow(c,d.patch,d.nextPatch,white)
      } else {
        haven(c,d.patch)
        if(s==='mirror') disk(c,d.patch,d.patch.r-12,white,1-d.k)
        for(const i of [-1,1]) {
          const q=at(d.patch,0,i*7)
          c.beginPath();c.moveTo(q.x,q.y-12);c.lineTo(q.x,q.y+12);edge(c,white,6)
        }
      }
    }
    if(s==='answer') {
      if(!d.rays.length) {
        for(let i=0;i<6;i++) arrow(c,at(d.owner,i*tau/6,124),at(d.owner,i*tau/6,72))
      } else for(const l of d.rays) {
        lane(c,l)
        trail(c,l,white,4)
        crystal(c,mix(l.from,l.to,d.k),9,gold)
      }
    }
  }
  function king(c,d,s) {
    const q=d.anchor,left=q.x-174,top=q.y-180
    const active=['breaker','undertow','wave'].includes(s)
    c.fillStyle='#061a3e99';c.fillRect(left,top,348,360)
    for(let i=0;i<3;i++) {
      const x=left+i*116,wet=d.flood?d.flood[i]>d.clock:i===2
      if(wet) {
        c.fillStyle='#108eda9a';c.fillRect(x,top,116,360)
        for(let j=0;j<10;j++) {
          const y=top+j*35+16
          c.beginPath();c.moveTo(x+6,y)
          for(let n=0;n<3;n++) c.quadraticCurveTo(x+24+n*34,y-13,x+40+n*34,y)
          c.lineWidth=3;c.strokeStyle='#a9f2ff8c';c.stroke()
        }
      }
      if(i>0) {
        c.beginPath();c.moveTo(x,top);c.lineTo(x,top+360)
        c.setLineDash([12,9]);edge(c,ice,2);c.setLineDash([])
      }
      if(d.next===i) for(let j=0;j<2;j++)
        chevron(c,{x:x+54+j*14*d.flow,y:top+378},d.flow>0?0:pi,gold,7)
    }
    c.beginPath();c.roundRect(left,top,348,360,8);edge(c,ice,5)
    if(active) {
      const x=d.gapX
      c.fillStyle='#4fffca40';c.fillRect(x-42,top,84,360)
      for(const side of [-1,1]) {
        c.beginPath();c.moveTo(x+side*42,top);c.lineTo(x+side*42,top+360);edge(c,mint,3)
      }
    }
    if(s==='breach'||s==='submerge') {
      target(c,d.breach,62,s==='breach'?d.k:1)
      swirl(c,d.breach,52,time(d)*5,d.drain?mint:white)
    }
  }
  function front(c,d) {
    const s=d.stage.name
    c.save()
    c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin='round'
    // A reverse echo starts directly beneath its caster. Keep the route,
    // both clocks and the safe fold together above the robe.
    if(s==='replay') hours(c,d,s)
    if(s==='thread') {
      lane(c,d.thread,mint)
      trail(c,d.thread,gold,3)
      dial(c,d.pin,31,1-d.k,gold)
    }
    if(s==='breaker'||s==='undertow'||s==='wave') {
      const x=d.gapX,sign=d.wallSign,y=d.wallY,left=d.anchor.x-174
      for(let j=-2;j<=2;j++) for(const side of [-1,1])
        chevron(c,{x:x+side*26,y:d.anchor.y+j*66},side<0?0:pi,mint,8)
      for(const [a,b] of [[left,x-42],[x+42,left+348]]) {
        c.fillStyle='#ff365e8c';c.fillRect(a,y-12,b-a,24)
        c.beginPath();c.moveTo(a,y)
        const n=Math.ceil((b-a)/35),step=(b-a)/n
        for(let j=0;j<n;j++) c.quadraticCurveTo(a+step*(j+.5),y-sign*17,a+step*(j+1),y)
        edge(c,red,9)
        c.strokeStyle=white;c.lineWidth=3;c.stroke()
        if(b-a>55) for(let j=a+28;j<b-14;j+=40)
          chevron(c,{x:j,y:y+sign*24},sign*pi/2,red)
      }
    }
    c.restore()
  }
  const painters={squall,'borrowed-hours':hours,'second-shore':twins,'glass-sea':glass,whitecaps:king}
  function ground(c,d,s,view) {
    c.lineCap='round'
    if(d.blink&&d.clock-d.blink.at<.24) {
      disk(c,d.blink.from,32,ice);disk(c,d.blink.to,38,gold)
    }
    if(d.ghosts?.length && d.clock<(d.dex===24?1.6:3)) {
      for(const q of d.ghosts) crystal(c,q,8,ice)
    }
    if(s!=='replay') painters[d.profile.plan](c,d,s,view)
  }
  function draw(c,d,s) {
    if(d.gustUntil>d.clock) swirl(c,d.p,35,time(d)*5,mint)
    if(d.dex===219&&d.pearl&&(s==='exchange'||s==='swap'||s==='gap'&&d.cue==='a'))
      pearl(c,d.pearl,14,d.pearl.gold?gold:white)
    if(d.dex===24&&(s==='mirror'||s==='answer')) {
      for(let i=0;i<3;i++) {
        const q={x:d.owner.x+(i-1)*30,y:d.owner.y+18}
        crystal(c,q,13,i<d.glints?red:ink)
      }
    }
  }
  function attachment(c,d,b,p,rise) {
    const h=b.bodyH,t=time(d),side=b.anim.lastFlip?-1:1
    const open=b.exposed,k=G.Settings.get('reduceMotion')?1:d.k
    const col=open?mint:d.second?gold:ice
    c.save();c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(b.x,b.y-rise-h*(open?.26:.57));c.scale(side,1)
    if(open) c.rotate(.64)
    switch(d.dex) {
      case 30:
        for(const i of [-1,1]) {
          c.save();c.translate(i*h*.34,8)
          c.rotate(i*(t*3+k))
          for(let j=0;j<(d.second?3:2);j++) {
            c.beginPath();c.arc(0,0,12+j*7,j,3.4+j);edge(c,col,3)
          }
          c.restore()
        }
        break
      case 216:
        dial(c,{x:h*.39,y:-h*.12},25,open?.6:-t*.6,col)
        if(d.second) dial(c,{x:-h*.39,y:8},17,t*.6,col)
        break
      case 219: {
        const lead=b===d.bodies[d.lead]
        if(!lead) c.setLineDash([9,8])
        c.beginPath();c.moveTo(-h*.27,-h*.13);c.lineTo(h*.18,h*.17)
        edge(c,lead?gold:ice,6);c.setLineDash([])
        c.translate(h*.21,h*.17);c.rotate(open?1.48:p.state==='charge'?0:.55-k)
        c.beginPath();c.moveTo(0,-5);c.lineTo(h*.56,0);c.lineTo(0,5);c.closePath()
        c.fillStyle=white;c.fill();edge(c,col,2)
        break
      }
      case 24:
        c.translate(0,-h*.39)
        c.beginPath();c.ellipse(0,0,26,open?3:12+4*Math.sin(t*4),0,0,tau)
        c.fillStyle=ink;c.fill();edge(c,col,3)
        if(!open) crystal(c,{x:0,y:0},10,col)
        break
      case 226:
        c.translate(0,-h*.36)
        c.beginPath();c.moveTo(-21,8);c.lineTo(-25,-13);c.lineTo(-10,-4)
        c.lineTo(0,-22);c.lineTo(10,-4);c.lineTo(25,-13);c.lineTo(21,8);c.closePath()
        c.fillStyle=ink;c.fill();edge(c,gold,4)
        crystal(c,{x:0,y:-2},7,col)
        break
    }
    c.restore()
  }
  return {ground,front,draw,attachment}
})()
