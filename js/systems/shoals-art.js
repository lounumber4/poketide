G.ShoalsArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge}=G.PlainsArt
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
  function dial(c,q,r,k,col) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau)
    c.fillStyle=ink;c.fill();edge(c,col,3)
    for(let i=0;i<12;i++) {
      const a=tau*i/12,p=at(q,a,r-3),v=at(q,a,r-(i%3?7:11))
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(v.x,v.y)
      c.strokeStyle=col;c.lineWidth=3;c.stroke()
    }
    const hand=at(q,up+tau*k,r-6)
    c.beginPath();c.moveTo(q.x-r*.48,q.y);c.lineTo(q.x,q.y);c.lineTo(hand.x,hand.y)
    edge(c,white,3)
  }
  function crest(c,d) {
    // Foam builds up on the bank, then sweeps across the court.
    const y=d.wallY,dir=d.wallSign,t=time(d)
    for(const side of [-1,1]) {
      const x=d.gapX+side*42,end=d.anchor.x+side*d.cage.x
      for(let i=x;side*(end-i)>0;i+=side*17) {
        const w=Math.min(17,Math.abs(end-i))
        c.save();c.translate(i+side*w/2,y);c.scale(side*w/17,dir)
        const h=19+6*Math.sin(i*.085+t*8)
        c.beginPath();c.moveTo(-9,0);c.quadraticCurveTo(-10,-h,-2,-h-6)
        c.quadraticCurveTo(12,-h-11,9,-h+3)
        c.quadraticCurveTo(3,-h-2,9,0)
        c.fillStyle='#4062bf';c.fill();edge(c,ice,2)
        c.beginPath();c.moveTo(-8,0);c.quadraticCurveTo(0,6,8,0)
        c.strokeStyle=white;c.lineWidth=5;c.stroke()
        c.beginPath();c.moveTo(-7,-h+2);c.quadraticCurveTo(-1,-h-12,7,-h+1)
        c.strokeStyle=white;c.lineWidth=4;c.stroke()
        c.fillStyle=white;c.fillRect(-5,-h-8,5,5)
        c.fillRect(2,-h-13+5*Math.sin(i+t*8),3,3)
        c.restore()
      }
    }
  }
  function front(c,d,s) {
    const t=time(d),shot=G.StrikeArt.shot
    if(s==='gust'||s==='squall') {
      const q=d.head
      c.save();c.translate(q.x,q.y)
      for(let i=0;i<4;i++) {
        c.rotate(pi/2)
        c.beginPath();c.arc(0,0,34,t*5,t*5+1.35);c.quadraticCurveTo(0,0,9,0)
        edge(c,i%2?ice:white,4)
      }
      c.restore()
    }
    if(d.feather) crystal(c,d.feather,16,gold)
    if(d.gustUntil>d.clock) crystal(c,at(d.p,up,55),12,gold)
    if(s==='spark') shot(c,d.bolt.head,angle(d.bolt.from,d.bolt.to),17,'bolt',t)
    if(s==='sweep'||s==='arcane'||s==='cleave') {
      if(d.dex===216) dial(c,d.head,d.sweep.width/2,t,ice)
      else crystal(c,d.head,d.sweep.width/2,ice)
    }
    if(s==='blades') for(const l of d.blades) shot(c,l.tip??l.from,angle(l.from,l.to),l.width/2,'blades',t)
    if(d.dex===226&&d.cage) {
      G.PlainsArt.rail(c,d.anchor,d.cage.x,d.cage.y,true)
      if(['breaker','wave','undertow'].includes(s)) crest(c,d)
      if(s==='submerge') for(let i=-2;i<=2;i++) crystal(c,at(d.owner,i*.7+pi/2,36),10,ice)
    }
  }
  function attachment(c,d,b,p,rise) {
    const h=b.bodyH,t=time(d),side=b.anim.lastFlip?-1:1
    const open=b.exposed,k=G.Settings.get('reduceMotion')?1:d.k
    const col=open?mint:d.second?gold:ice
    c.save();c.globalAlpha*=G.Settings.get('dangerOpacity')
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
        c.translate((p.recoil+Math.sin(p.lean)*h*p.sy)*side,h*(.57-.93*p.sy))
        c.rotate(p.lean*side)
        c.beginPath();c.moveTo(-21,8);c.lineTo(-25,-13);c.lineTo(-10,-4)
        c.lineTo(0,-22);c.lineTo(10,-4);c.lineTo(25,-13);c.lineTo(21,8);c.closePath()
        c.fillStyle=ink;c.fill();edge(c,gold,4)
        crystal(c,{x:0,y:-2},7,col)
        break
    }
    c.restore()
  }
  return {front,attachment}
})()
