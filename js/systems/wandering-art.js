// Wandering courts. A dark astronomical dial sits underneath the rules:
// coral hatching hurts, mint double rims invite movement, gold counts down.
G.WanderingArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,disk,glow,lane,chevron,arrow,badge}=G.PlainsArt
  const pi=Math.PI,tau=2*pi,up=-pi/2,sides=[-1,1],zero={x:0,y:0}
  const ink='#100d2c',indigo='#33255e',lilac='#c2aeff',gold='#ffce66',ice='#8bddff'
  const mint='#67ffdb',white='#fffbe5',red='#ff455a',green='#0c514f'
  const still=()=>G.Settings.get('reduceMotion')
  const time=d=>still()?0:d.clock
  function path(c,list) {
    c.beginPath()
    for(const p of list) c.lineTo(p.x,p.y)
  }
  function fill(c,color,rim,w=2) {
    c.fillStyle=color;c.fill()
    if(rim) edge(c,rim,w)
  }
  function stroke(c,a,b,col,w=3) {
    path(c,[a,b]);edge(c,col,w)
  }
  function dot(c,q,r,col,rim,w) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);fill(c,col,rim,w)
  }
  function star(c,q,r,col=white) {
    path(c,Array.from({length:8},(_,j)=>at(q,j*pi/4,j%2?r*.29:r)))
    c.closePath();fill(c,col)
  }
  function hatch(c,q,r) {
    c.save()
    fill(c,'#fc254650',red,3)
    c.clip()
    c.beginPath()
    for(let x=-2*r;x<=2*r;x+=17) {
      c.moveTo(q.x+x-r,q.y+r);c.lineTo(q.x+x+r,q.y-r)
    }
    c.strokeStyle='#ff95758a';c.lineWidth=5;c.stroke()
    c.restore()
  }
  function beacon(c,q,r,k) {
    glow(c,q,r)
    if(k!=null) disk(c,q,r+6,gold,k)
    for(let j=0;j<4;j++) chevron(c,at(q,j*pi/2,r+10),j*pi/2+pi,mint,7)
  }
  function dial(c,o,r,t) {
    const bg=c.createRadialGradient(o.x,o.y,0,o.x,o.y,r)
    bg.addColorStop(0,'#251c50cf');bg.addColorStop(.7,'#17143be0');bg.addColorStop(1,'#100e2bee')
    dot(c,o,r,bg,lilac,2)
    c.save()
    c.translate(o.x,o.y)
    for(let i=0;i<76;i++) {
      const q=at(zero,2.4*i,Math.sqrt((i*43%83)/83)*r)
      star(c,q,i%9?1.8:4+.8*Math.cos(t*3+i),i%3?'#9692db8a':'#ffffffb3')
    }
    c.rotate(t*.036)
    for(const k of [.52,.78,.97]) {
      c.beginPath();c.arc(0,0,r*k,0,tau)
      c.strokeStyle='#aa9af048';c.lineWidth=1.5;c.stroke()
    }
    for(let i=0;i<48;i++) {
      c.rotate(tau/48)
      c.fillStyle=i%3?'#9586c3':gold
      c.fillRect(r-(i%3?7:13),-1,i%3?4:10,2)
      if(i%6) continue
      path(c,[{x:r-16,y:0},{x:r,y:-8},{x:r+17,y:0},{x:r,y:8}])
      c.closePath();fill(c,indigo,lilac,1.5)
      star(c,{x:r,y:0},6,gold)
    }
    c.restore()
  }

  function feast(c,d,s) {
    const {anchor:o,half:w}=d
    c.beginPath();c.roundRect(o.x-w,o.y-150,w*2,300,12);fill(c,'#402043ed',gold,4)
    c.save();c.translate(o.x,o.y)
    c.setLineDash([6,7]);c.strokeStyle='#ffe4b9a6';c.lineWidth=2
    c.strokeRect(-w+12,-138,w*2-24,276);c.setLineDash([])
    for(const i of sides) for(let j=-2;j<=2;j++) {
      c.beginPath();c.roundRect(i*(w+8)-9,j*57-18,18,36,5);fill(c,'#a64e5b',gold)
      star(c,{x:i*(w+8),y:57*j},6)
    }
    c.beginPath();c.rect(-w,-150,2*w,300);c.clip()
    if(d.cut) {
      const {q,a,half:h,inner,r,aisle}=d.cut
      const x=q.x-o.x
      c.beginPath()
      c.arc(x,0,r,a-h,a+h)
      c.arc(x,0,inner,a+h,a-h,true);c.closePath()
      hatch(c,{x,y:0},r)
      c.beginPath();c.arc(x,0,inner+(r-inner)*d.k,a-h,a+h);edge(c,gold)
      if(aisle) {
        c.beginPath();c.rect(-w,-aisle,w*2,aisle*2);fill(c,green,mint,4)
        for(let i=-2;i<=2;i++) chevron(c,{x:i*36,y:0},a,mint,9)
      }
    } else if(s==='bow'&&!d.course.eaten) {
      const a=angle(o,d.course)
      for(let j=-1;j<=1;j++) chevron(c,{x:j*24,y:0},a,mint)
    }
    c.restore()
    for(const q of d.plates) {
      const active=d.course===q&&!q.eaten
      dot(c,q,28,ink,q.eaten?mint:gold)
      if(active) beacon(c,q,34,d.k)
      if(q.eaten) star(c,q,17,mint)
      else for(let i=0;i<q.petals;i++) {
        const a=i*tau/3+up,p=at(q,a,10)
        c.beginPath();c.ellipse(p.x,p.y,11,6,a,0,tau);fill(c,'#ff97a6',white,1.5)
      }
    }
  }

  function weather(c,d,s) {
    const {anchor:o,wind:a}=d,t=time(d)
    if(s==='enter'||d.clock<d.windEnd) {
      for(const i of sides) {
        const q=at(o,a+pi/2,i*132)
        c.setLineDash([3,10])
        stroke(c,at(q,a,-178),at(q,a,178),ice,2)
        c.setLineDash([])
        for(let j=-1;j<=1;j++) {
          const v=at(q,a,j*103+t*36%70-35)
          chevron(c,v,a,ice,11)
          star(c,at(v,a,-16),5)
        }
      }
    }
    if(s==='knot') {
      const p=d.p,turn=d.stroke>=36
      const a=turn?d.direction+pi:d.heading
      const q=at(p,a,74)
      if(turn) {
        glow(c,q,20)
        arrow(c,at(p,a,28),q)
      } else for(let i=1;i<=2;i++) chevron(c,at(p,a,28+i*21),a,mint,10)
      disk(c,p,39,gold,d.k)
      for(let i=0;i<d.knots;i++) {
        const v={x:p.x+(i-(d.knots-1)/2)*30,y:p.y+62}
        dot(c,v,13,ink,red,3)
        for(const side of sides) {
          c.beginPath();c.ellipse(v.x,v.y+side*4,4,5,0,0,tau)
          c.strokeStyle=gold;c.lineWidth=2;c.stroke()
        }
      }
    }
    if(s!=='script'&&s!=='blink') return
    for(const [i,q] of d.queue.entries()) {
      if(!i) {
        if(q.line) lane(c,q.line)
        else {
          c.beginPath();c.arc(q.x,q.y,q.r,0,tau);hatch(c,q,q.r)
        }
        disk(c,q,q.line?25:q.r+6,gold,d.k)
      } else {
        dot(c,q,15,indigo,lilac)
        star(c,q,9,q.line?ice:gold)
      }
    }
    if(d.thread) lane(c,d.thread,mint)
  }

  function axis(c,d,s) {
    const {anchor:o,axis:a,wells}=d
    const transfer=s==='mass'||s==='tilt'
    const r=258
    c.save()
    c.translate(o.x,o.y);c.rotate(a)
    if(transfer&&(!d.charged||d.second)) {
      c.fillStyle='#95a4ff39';c.fillRect(-36,-r,72,r*2)
    } else {
      c.beginPath();c.roundRect(-36,-r,72,2*r,11)
      fill(c,'#39ffcb30',mint,3)
    }
    for(const i of sides) {
      const push=transfer&&sides[d.push]===i
      const v=push?1:-1
      if(transfer||d.clock<d.pullEnd||s==='enter') {
        for(const j of sides) for(let n=0;n<3;n++)
          chevron(c,{x:i*96,y:j*(62+n*32)},v*j*pi/2,push?gold:ice,7)
      }
    }
    c.restore()
    for(const [i,l] of d.rails.entries()) {
      lane(c,l)
      if(s==='rail') {
        const b=angle(l.from,l.to),end=b+sides[i]*100*pi/180
        c.beginPath();c.arc(l.from.x,l.from.y,96,b,end,i===0);edge(c,gold)
        chevron(c,at(l.from,end,96),end+sides[i]*pi/2,gold,10)
        disk(c,l.from,45,gold,d.k)
      }
    }
    if(transfer) {
      disk(c,o,258,s==='mass'?red:gold,d.k)
      if(s==='mass'&&d.remaining<1) disk(c,o,252,red,1,true)
    }
  }
  function eyes(c,d,s) {
    const transfer=s==='tilt'||s==='mass'
    const t=time(d)
    for(const [i,q] of d.wells.entries()) {
      const active=transfer&&i===(d.charged?1-d.push:d.push)
      const col=active?mint:i?gold:ice
      dot(c,q,38,ink,col,3)
      for(let j=0;j<3;j++) {
        const a=t*sides[i]*1.8+j*tau/3
        c.beginPath();c.arc(q.x,q.y,28,a,a+1.45);edge(c,col,3)
      }
      if(active&&(!d.charged||d.second)) beacon(c,q,38)
      star(c,q,active?20:9,col)
    }
    if(transfer) {
      const target=d.charged?(d.second?d.wells[1-d.push]:d.anchor):d.wells[d.push]
      const n=dist(d.p,target)
      if(n>67) arrow(c,at(d.p,angle(d.p,target),23),at(target,angle(target,d.p),39))
    }
  }

  const colors=['#ffda65','#67caff','#c587ff','#ff8060','#88eb6b']
  function glyph(c,q,i,hollow=false) {
    const col=colors[i]
    c.save();c.translate(q.x,q.y)
    dot(c,zero,19,ink,col,2)
    c.beginPath()
    if(i===0) {
      for(let j=0;j<16;j++) {
        const p=at(zero,j*pi/8,j%2?8:15)
        c.lineTo(p.x,p.y)
      }
    } else if(i===1) {
      c.moveTo(-14,6);c.bezierCurveTo(-2,4,-8,-14,12,-10)
      c.quadraticCurveTo(1,-6,13,6);c.quadraticCurveTo(1,12,-14,6)
    } else if(i===2) {
      c.moveTo(-15,0);c.quadraticCurveTo(0,-17,15,0);c.quadraticCurveTo(0,17,-15,0)
    } else if(i===3) {
      path(c,[{x:7,y:-14},{x:-11,y:2},{x:-2,y:2},{x:-7,y:14},{x:11,y:-3},{x:2,y:-3}])
    } else {
      c.moveTo(11,-11);c.quadraticCurveTo(-14,-10,-9,10);c.quadraticCurveTo(12,11,11,-11)
    }
    c.closePath();fill(c,hollow?ink:col,hollow?col:white,1.5)
    if(i===2) dot(c,zero,5,hollow?col:ink)
    if(i===4) stroke(c,{x:-9,y:10},{x:4,y:-4},hollow?col:ink,1)
    c.restore()
  }
  function sky(c,d,s) {
    const {anchor:o,fence:r}=d
    const opening=s==='rain',cast=s==='starfall'
    const full=cast&&d.row.length===d.progress
    for(const [i,q] of d.pads.entries()) {
      const named=d.row.includes(i),safe=opening?d.borrowed===i:cast&&(full?named:!named)
      const danger=opening?!safe:cast&&named&&!full
      c.beginPath();c.moveTo(o.x,o.y)
      c.arc(o.x,o.y,r,q.a-pi/5,q.a+pi/5);c.closePath()
      if(danger) hatch(c,o,r)
      else if(safe) fill(c,'#24f6ba43',mint,3)
      else fill(c,colors[i]+'25',colors[i],1.6)
    }
    if(opening||cast||s==='prism') disk(c,o,r+6,gold,d.k)
    if(opening||cast&&!full) dot(c,o,12,red,ink)
    if(s==='prism'&&!d.center) {
      glow(c,o,26)
      star(c,o,14,white)
    }
    for(const [i,q] of d.pads.entries()) {
      if(s==='enter'||opening&&d.borrowed<0||s==='prism'&&d.choices.includes(i)) beacon(c,q,31)
      glyph(c,q,i)
    }
    if(s==='prism'||cast) {
      const row=d.row
      for(const [j,i] of row.entries()) {
        const q=at(at(o,pi/2,Math.min(r-24,156)),0,(j-(row.length-1)/2)*56)
        if(j===d.progress&&!cast) glow(c,q,24)
        if(j<d.progress) {
          dot(c,q,19,green,mint)
          path(c,[at(q,0,-10),{x:q.x-2,y:q.y+8},{x:q.x+11,y:q.y-7}]);edge(c,white)
        } else glyph(c,q,i,d.second&&j===1)
      }
    }
  }

  function hunger(c,d,s) {
    const {anchor:o,belt:b,fence:r}=d
    if(d.void&&d.clock<d.void.until) {
      dot(c,d.void,50,'#050416',lilac)
      disk(c,d.void,42,indigo,(d.void.until-d.clock)/4)
    }
    if(s==='eclipse') {
      c.beginPath();c.arc(o.x,o.y,r,0,tau);hatch(c,o,r)
      disk(c,o,r+5,gold,d.k)
      c.save()
      c.beginPath();c.arc(o.x,o.y,r,0,tau);c.clip()
      const l=d.shadow
      c.lineCap='round'
      path(c,[l.from,l.to]);edge(c,mint,l.width)
      c.strokeStyle=green;c.lineWidth=l.width-6;c.stroke()
      if(d.saved) dot(c,d.saved,62,green,mint,4)
      c.restore()
    }
    if(!b) return
    const live=['belt','return','outward','inward'].includes(s)
    if(!live) {
      if(d.second) disk(c,o,82,lilac)
      return
    }
    const {gaps,half}=b
    for(const [i,a] of gaps.entries()) {
      const start=a+half,end=(gaps[i+1]??gaps[0]+tau)-half
      c.beginPath();c.arc(o.x,o.y,b.r+16,start,end)
      c.arc(o.x,o.y,b.r-16,end,start,true);c.closePath()
      hatch(c,o,b.r+16)
      c.beginPath();c.arc(o.x,o.y,b.r,a-half,a+half);edge(c,mint,4)
      for(const side of sides) {
        const v=a+half*side
        stroke(c,at(o,v,b.r-19),at(o,v,b.r+19),white,4)
      }
      const dir=dist(d.p,o)>b.r?-1:1
      for(const j of [1,2]) chevron(c,at(o,a,b.r-dir*j*22),dir===1?a:a+pi,mint,10)
    }
    if(s==='belt'||s==='return') disk(c,o,b.r+23,gold,d.k)
  }
  function moons(c,d,s) {
    for(const [i,q] of d.moons.entries()) {
      const lit=s==='enter'?i<2:s==='deposit'||q===d.saved||s==='eclipse'&&q===d.lost
      const col=lit?mint:s==='enter'?lilac:gold
      if(lit&&s!=='eclipse') beacon(c,q,44)
      dot(c,q,23,ink,col)
      dot(c,q,16,col)
      dot(c,at(q,-.8,7),14,ink)
      star(c,at(q,-.5,5),6,white)
      const doomed=s==='enter'?i===d.plan.sacrifice(d):s==='eclipse'&&q===d.lost
      if(doomed) {
        for(let n=-1;n<=1;n++) stroke(c,at(q,.7,n*9-1),at(at(q,.7,n*9),.7+pi/2,18),red,3)
      }
    }
    if(s==='enter') {
      const [left,right]=d.moons
      badge(c,'−1 moon (right)',left.x-10,left.y+78,white)
      badge(c,'−1 moon (left)',right.x+10,right.y+78,white)
    } else if(d.void && d.void.until-d.clock>2.5) {
      const kept=d.moons[0]
      badge(c,'Saved',kept.x,kept.y+68,mint)
      badge(c,'−25% speed',d.void.x,d.void.y+68,white)
    } else if(s==='deposit' || (s==='eclipse' && d.saved)) {
      for(const q of d.moons) {
        // Stay tangent to the radial shadow and away from the other label.
        const other=q===d.moons[0]?d.moons[1]:d.moons[0]
        const label=Math.abs(q.x-d.anchor.x)<1?at(q,0,q.x<other.x?-90:90):
          at(q,angle(d.anchor,q)+(q.x<d.anchor.x?-1:1)*pi/2,90)
        badge(c,q===d.lost?'Lost':d.saved?'Saved':'Save',label.x,label.y,q===d.lost?white:mint)
      }
    }
    if(s==='return'||s==='outward') star(c,d.lost,19,mint)
  }
  const painters={228:feast,221:weather,113:axis,114:sky,231:hunger}
  function ground(c,d,s,{x,y,w,h}) {
    const o=d.anchor
    c.lineJoin=c.lineCap='round'
    const shade=c.createRadialGradient(o.x,o.y,50,o.x,o.y,490)
    shade.addColorStop(0,'#21183435');shade.addColorStop(.62,'#0e072474');shade.addColorStop(1,'#070720c5')
    c.fillStyle=shade;c.fillRect(x,y,w,h)
    if(s==='relocate') return
    if(d.st.arena) {
      const b=d.st.arena.bounds
      c.beginPath();c.rect(-b.x,-b.y,b.x*2,b.y*2);c.clip()
    }
    dial(c,o,d.fence??258,time(d))
    painters[d.dex](c,d,s)
  }
  function front(c,d) {
    const s=d.stage.name
    if(s==='relocate') return
    c.save();c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin=c.lineCap='round'
    if(d.dex===113) eyes(c,d,s)
    if(d.dex===231) moons(c,d,s)
    if(d.dex===221&&s==='script') {
      const q=d.queue[0]
      if(d.thread) stroke(c,d.thread.from,d.thread.to,mint,4)
      if(q.line) chevron(c,q,angle(q.line.from,q.line.to),white)
      else star(c,q,16,gold)
    }
    c.restore()
  }
  function draw(c,d,s) {
    if(d.charged||d.spark) {
      const q=at(d.p,up,d.p.bodyH+20)
      dot(c,q,12,green,mint)
      star(c,q,9)
    }
    if(s==='exposed') for(const b of d.bodies) {
      const q=at(b,up,b.bodyH+12)
      for(let i=-1;i<=1;i++) star(c,at(q,0,i*17),i?6:10,mint)
    }
  }
  function attachment(c,d,b,p,rise) {
    const open=b.exposed,t=time(d),h=b.bodyH,k=still()?1:d.k
    const wind=p.state==='windup',s=d.stage.name
    const col=open?mint:d.second?'#ff965c':gold
    c.save()
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.lineCap=c.lineJoin='round'
    c.translate(b.x,b.y-rise-h*(open?.53:.88))
    c.scale(b.anim.lastFlip?-1:1,1)
    switch(d.dex) {
      case 228:
        c.translate(0,s==='bow'?k*18:0)
        for(const i of sides) {
          const a=up+i*(open?1.8:s==='banquet'?.7+k*.55:.74)
          const q=at(zero,a,h*.34)
          stroke(c,at(zero,a,10),q,col,3)
          stroke(c,mix(zero,q,.7),at(q,a-i*1.5,11),col)
          star(c,q,7)
        }
        break
      case 221:
        for(const i of sides) {
          const q=at(zero,up+i*(open?2.5:1.05),h*.45)
          c.beginPath();c.moveTo(q.x,q.y)
          c.bezierCurveTo(q.x-i*18,q.y-28,q.x+i*33,q.y-12,q.x+i*12,q.y+12+Math.sin(t*6)*6)
          edge(c,col,3)
          star(c,q,wind?12:7,ice)
        }
        break
      case 113:
        c.rotate(d.axis+(open?.6:0))
        for(const i of sides) {
          const q=at(zero,0,i*h*.44)
          stroke(c,mix(zero,q,.44),q,col)
          const a=(wind?k*1.25:0)*i
          for(const j of sides) stroke(c,q,at(q,a+j*.69,i*17),lilac)
          star(c,q,9,white)
        }
        break
      case 114:
        for(let i=-2;i<=2;i++) {
          const q=at(zero,up+i*(open?.33:.55),(open?.26:.46)*h+(wind?9*k:0))
          dot(c,q,7,colors[i+2],white,1.5)
          star(c,q,6)
        }
        break
      case 231:
        c.translate(0,-h*.23)
        dot(c,zero,open?12:16,open?white:ink,col)
        for(let j=0;j<10;j++) {
          const a=j*tau/10+t*.44,r=open?39:32-(wind?k*9:0)
          path(c,[at(zero,a-.14,r),at(zero,a,r-9),at(zero,a+.14,r)])
          c.closePath();fill(c,white,col,1)
        }
        break
    }
    c.restore()
  }
  return {ground,front,draw,attachment}
})()
