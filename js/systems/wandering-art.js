G.WanderingArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge}=G.PlainsArt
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
  function front(c,d,s) {
    const o=d.anchor,t=time(d)
    if(d.dex===228&&d.cage) G.PlainsArt.rail(c,o,d.half,150,false)
    if(d.dex===113&&d.wells) for(const q of d.wells) star(c,q,17,gold)
    if(d.dex!==231||!d.cage) return
    for(let i=0;i<36;i++) star(c,at(o,i*tau/36,d.cage),7,gold)
    if(!d.belt) return
    // Two articulated chains of interlocking moons, open at both ends.
    const {r,gaps,half}=d.belt
    for(const base of gaps) {
      const count=Math.ceil((pi-2*half)*r/21)
      for(let i=0;i<count;i++) {
        const a=base+half+(pi-2*half)*(i+.5)/count
        const q=at(o,a,r)
        c.save();c.translate(q.x,q.y);c.rotate(a)
        c.beginPath();c.ellipse(0,0,14,10,0,0,tau)
        c.fillStyle=indigo;c.fill();edge(c,lilac,3)
        if(i%2===0) star(c,zero,8,gold)
        else stroke(c,{x:0,y:-10},{x:0,y:10},white,3)
        c.restore()
      }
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
  return {front,attachment}
})()
