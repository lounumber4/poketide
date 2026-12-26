// Wandering courts. A dark astronomical dial sits underneath the rules:
// coral hatching hurts, mint double rims invite movement, gold counts down.
G.WanderingArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,disk,chevron}=G.PlainsArt
  const pi=Math.PI,tau=2*pi,up=-pi/2,sides=[-1,1],zero={x:0,y:0}
  const ink='#100d2c',indigo='#33255e',lilac='#c2aeff',gold='#ffce66',ice='#8bddff'
  const mint='#67ffdb',white='#fffbe5',red='#ff455a'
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
    c.translate(-o.x,-o.y)
    G.EncounterActions.draw(c,d)
    c.restore()
  }

  function weather(c,d,s) {
    if(s==='ready') for(const i of sides) {
      const q=at(d.anchor,0,i*114)
      for(let j=-1;j<=1;j++) chevron(c,at(q,d.wind,j*64+time(d)*36%42),d.wind,ice,10)
    }
    G.EncounterActions.draw(c,d)
    if(s==='thunder') {
      const q=d.stage.marks[0]
      const v=at(q,up,146*(1-d.k))
      path(c,[at(v,up,48),at(v,2,25),at(v,3,6),v])
      edge(c,white,4)
      star(c,v,12,gold)
    }
  }
  function axis(c,d,s) {
    for(const [i,q] of d.wells.entries()) {
      const col=i?gold:ice
      dot(c,q,24,ink,col,3)
      star(c,q,15,col)
    }
    G.EncounterActions.draw(c,d,(c,q)=>{
      dot(c,q,23,indigo,red,4)
      star(c,q,18,white)
    })
    if(s==='mass') {
      const q=d.stage.marks[0]
      for(let j=0;j<6;j++) {
        const a=d.axis+j*pi/3
        chevron(c,at(q,a,62-29*d.k),a+pi,white,9)
      }
    }
  }

  const colors=['#ffda65','#67caff','#c587ff','#ff8060','#88eb6b']
  function sky(c,d,s) {
    G.EncounterActions.draw(c,d)
    if(s==='rain'||s==='comet') for(const q of d.stage.marks) {
      const v=at(q,up,164*(1-d.k))
      stroke(c,v,at(v,up,44),red,9)
      star(c,v,22,gold);star(c,v,12)
    }
  }
  function hunger(c,d,s) {
    const {anchor:o,belt:b}=d
    G.EncounterActions.draw(c,d)
    if(s==='eclipse') {
      const q=d.stage.marks[0]
      dot(c,q,26,ink,gold)
      dot(c,q,19,gold)
      dot(c,at(q,-.8,8),17,ink)
    }
    if(!b) return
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
      const dir=b.returning?1:-1
      for(const j of [1,2]) chevron(c,at(o,a,b.r-dir*j*22),dir===1?a:a+pi,mint,10)
    }
    if(s==='belt'||s==='return') disk(c,o,b.r+23,gold,d.k)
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
  function front() {}
  function draw(c,d,s) {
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
        c.translate(0,s==='skewer'?k*18:0)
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
