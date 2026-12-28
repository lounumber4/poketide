G.SwampArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge}=G.PlainsArt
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
  function skull(c,q) {
    dot(c,q,16,white,gold)
    c.fillStyle=ink
    for(const i of sides) c.fillRect(q.x+i*7-4,q.y-5,8,8)
    c.fillRect(q.x-2,q.y+8,4,9)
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
  function front(c,d,s) {
    if(d.dex===43) {
      if(d.lamp) lamp(c,d.p.x+27,d.p.y-42,gold)
      else if(['enter','split','ready','wick'].includes(s)) lamp(c,d.knot.x,d.knot.y,gold)
      if(s==='procession') flame(c,d.bead,d.ray.width/2,violet)
      if(s==='wick') for(const l of d.flanks) flame(c,l.head??l.to,l.width/2,violet)
    }
    if(s==='nova') G.StrikeArt.drop(c,d.nova,d.k,'nova',time(d))
    if(s==='raise'||s==='rush') for(const l of d.rushes)
      if(!l.body.dead) skull(c,l.body)
    if(s==='enter') for(const q of d.meal??[]) skull(c,mix(q.from,d.points[0],d.k))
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
    }
    c.restore()
  }
  return {front,attachment,bell,skull,flame,bearer}
})()
