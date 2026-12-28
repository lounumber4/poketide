// Weapons, payloads and fragments are painted at their simulation
// coordinates. Never stroke the path from a launch point to a target.
G.StrikeArt=(()=>{
  const {at,angle,dist}=G.Encounters
  const {edge}=G.PlainsArt
  const pi=Math.PI,tau=2*pi,ink='#20152e',gold='#ffc448',white='#fffadc',ice='#90dfff',lilac='#dab4ff'
  const origin={x:0,y:0}
  function poly(c,points,col,rim=ink,w=2) {
    c.beginPath()
    for(const [x,y] of points) c.lineTo(x,y)
    c.closePath();c.fillStyle=col;c.fill()
    c.strokeStyle=rim;c.lineWidth=w;c.stroke()
  }
  function dot(c,x,y,r,col,rim=ink) {
    c.beginPath();c.arc(x,y,r,0,tau)
    c.fillStyle=col;c.fill();c.lineWidth=2;c.strokeStyle=rim;c.stroke()
  }
  function stroke(c,x,y,u,v,col,w) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);edge(c,col,w)
  }
  function hammer(c,r) {
    stroke(c,0,2,0,-r*1.6,'#a56645',r*.26)
    c.save();c.scale(r/20,r/20)
    poly(c,[[-21,-8],[-16,-13],[16,-13],[21,-8],[21,10],[-21,10]],'#6a5c87',gold)
    c.fillStyle='#352f52';c.fillRect(-19,2,38,6)
    c.fillStyle=white;c.fillRect(-17,-10,34,3)
    for(const x of [-14,9]) {c.fillStyle=gold;c.fillRect(x,-13,5,24)}
    poly(c,[[0,-9],[6,0],[0,7],[-6,0]],gold,white)
    c.restore()
  }
  function rock(c,r) {
    poly(c,[[-r,-.3*r],[-.45*r,-r],[.57*r,-.88*r],[r,-.12*r],[.69*r,.77*r],[-.38*r,r],[-r,.42*r]],'#70647b')
    poly(c,[[-r,-.3*r],[-.45*r,-r],[.57*r,-.88*r],[.15*r,-.36*r],[-.6*r,.17*r]],'#dfc6a1','#ad8d84')
    poly(c,[[.15*r,-.36*r],[.57*r,-.88*r],[r,-.12*r],[.69*r,.77*r]],'#463858','#59435f')
  }
  function spark(c,r,col) {
    const rays=Array.from({length:8},(_,i)=>{
      const q=at(origin,i*pi/4,i%2?r*.32:r)
      return [q.x,q.y]
    })
    poly(c,rays,col,white,1.5)
  }
  function bolt(c,x,y,len,t,col) {
    c.beginPath();c.moveTo(x,y)
    const steps=Math.max(4,Math.ceil(len/14))
    for(let i=1;i<steps;i++) c.lineTo(x+Math.sin(i*2.35+t*13)*9,y+len*i/steps)
    c.lineTo(x,y+len)
    edge(c,col,7)
    c.strokeStyle=white;c.lineWidth=2;c.stroke()
  }
  function shot(c,q,a,r,kind,t,travel=1) {
    c.save();c.translate(q.x,q.y);c.rotate(a)
    const col=['splitSky','volley','surge','crash','siphon','wick'].includes(kind)?ice:
      ['mass','rail','shockwave','echo','lances'].includes(kind)?lilac:gold
    if(travel && !G.Settings.get('reduceMotion')) {
      for(const i of [-1,1]) {
        c.beginPath();c.moveTo(-r*.5,i*r*.43);c.lineTo(-r*(2.5+i*.44),i*r*.68)
        c.strokeStyle=col+'b3';c.lineWidth=3;c.stroke()
      }
    }
    switch(kind) {
      case 'roll': case 'stone':
        c.rotate(t*6);rock(c,r)
        break
      case 'gales':case 'gavel':case 'hammer':
        c.rotate(kind==='gales'?t*8:0);hammer(c,r)
        break
      case 'outer':
        c.shadowColor=gold;c.shadowBlur=10
        c.beginPath();c.ellipse(0,0,r*.68,r,0,0,tau);edge(c,gold,6)
        c.strokeStyle=white;c.lineWidth=2;c.stroke()
        c.translate(0,-r);spark(c,6,white)
        break
      case 'inner':
        c.shadowColor=gold;c.shadowBlur=11
        poly(c,[[r,0],[0,-r*.83],[-r*1.6,0],[0,r*.83]],gold,white)
        stroke(c,-r,0,r,0,white,3)
        break
      case 'pall':
        c.rotate(-a)
        G.SwampArt.bearer(c,{x:0,y:r})
        break
      case 'sickle':case 'blades':case 'crescent':
        c.rotate(t*8)
        c.beginPath();c.moveTo(-r,-r);c.bezierCurveTo(r*1.75,-r,r*1.75,r,-r,r)
        c.quadraticCurveTo(r*.5,0,-r,-r)
        c.fillStyle=kind==='sickle'?gold:ice;c.fill();edge(c,white,2)
        dot(c,0,0,r*.29,ink,gold)
        break
      case 'bracket':
        poly(c,[[-r*1.5,-r],[-r*.18,-r*.6],[r,0],[-r*.18,r*.64],[-r*1.6,r],[-r*.6,0]],'#c14429',gold)
        for(const i of [-1,1]) stroke(c,-r*.42,i*r*.45,r*.24,i*r*.25,white,3)
        break
      case 'cross':case 'ring':case 'anvil':
        dot(c,0,0,r,'#a46229',gold)
        dot(c,0,0,r*.74,gold,'#ffe99a')
        c.rotate(t*6);spark(c,r*.65,white)
        break
      case 'rail':case 'mass':
        c.rotate(t*5);dot(c,0,0,r,ink,lilac);spark(c,r,white)
        break
      case 'wick':case 'siphon':case 'echo':case 'shockwave':
        c.rotate(-a)
        G.SwampArt.flame(c,origin,r,lilac)
        break
      case 'blast':case 'rivet':
        poly(c,[[-r,-r*.78],[r*.08,-r*.78],[r,0],[r*.08,r*.78],[-r,r*.78]],'#82625b',gold)
        c.fillStyle=white;c.fillRect(-r*.6,-r*.48,r,.32*r)
        stroke(c,-r,-r,-r,r,gold,4)
        break
      case 'bolt':
        c.rotate(pi/2);bolt(c,0,-r,r*2,t,ice);spark(c,r*.75,white)
        break
      default:
        poly(c,[[-r,.74*r],[-.36*r,0],[-r,-.74*r],[.12*r,-.94*r],[r,0],[.12*r,.94*r]],col,ink,3)
        poly(c,[[-.75*r,0],[.12*r,-.94*r],[r,0]],white,col,1)
    }
    c.restore()
  }
  function drop(c,q,k,kind,t) {
    // Neutral cast shadow under a falling object. It is smaller than
    // the object and has no border, countdown or impact-radius graphic.
    const height=168*(1-k*k),r=Math.min(38,q.r*.51)
    c.save();c.translate(q.x,q.y)
    c.beginPath();c.ellipse(0,0,r*(.35+.6*k),r*(.14+.23*k),0,0,tau)
    c.fillStyle='#170f2266';c.fill()
    c.translate(0,-height)
    if(kind==='thunder') {
      bolt(c,0,-118,118,t,ice);spark(c,17,white)
    } else if(kind==='bloom'||kind==='seed') {
      c.rotate(t*2)
      for(let i=0;i<6;i++) {
        c.rotate(pi/3)
        c.beginPath();c.ellipse(0,-r*.62,r*.33,r*.59,0,0,tau)
        c.fillStyle=kind==='bloom'?'#fda1ce':'#72c367';c.fill();edge(c,white,1)
      }
      dot(c,0,0,r*.4,gold)
    } else if(kind==='toll') G.SwampArt.bell(c,0,0,r,gold)
    else if(kind==='nova') {
      dot(c,0,0,r,'#463860',lilac)
      G.SwampArt.skull(c,origin)
    } else if(kind==='mass'||kind==='eclipse') {
      dot(c,0,0,r,ink,lilac)
      c.rotate(t*2)
      for(let i=0;i<3;i++) {
        c.rotate(tau/3);c.beginPath();c.arc(0,0,r+6,.2,1.44);edge(c,white,2)
        c.save();c.translate(r+7,0);spark(c,7,lilac);c.restore()
      }
    } else shot(c,origin,0,r,kind,t,0)
    c.restore()
  }
  function blade(c,b,kind) {
    const r=dist(b.from,b.to)
    c.save();c.translate(b.from.x,b.from.y);c.rotate(angle(b.from,b.to))
    stroke(c,-12,0,r,0,'#955743',9)
    for(let i=0;i<3;i++) stroke(c,i*8,-6,i*8,6,gold,3)
    const col=kind==='rake'?'#aea59b':kind==='scythe'?gold:'#9acb77'
    poly(c,[[22,-7],[r-20,-9],[r+7,0],[r-28,9],[22,7]],col,white)
    if(kind==='rake') for(let i=0;i<3;i++) stroke(c,r-38+i*16,-11,r-38+i*16,9,col,6)
    else stroke(c,22,-15,22,15,gold,6)
    c.restore()
  }
  function draw(c,d) {
    const w=d.stage.weapons,t=G.Settings.get('reduceMotion')?0:d.clock
    if(w) {
      for(const l of w.shots) if(!l.body&&!l.spent) {
        const kind=d.dex===230&&w.kind==='rail'?'rivet':w.kind
        shot(c,l.head??l.from,angle(l.from,l.to),l.width/2,kind,t,w.travel)
      }
      for(const b of w.blades) blade(c,b,w.kind)
      for(const q of w.drops) drop(c,q,d.k,w.kind,t)
    }
    for(const q of d.debris||[]) {
      const k=(d.clock-q.at)/.29
      c.save();c.translate(q.x,q.y);c.globalAlpha*=1-k*k
      if(q.kind==='thunder') bolt(c,0,-198,198,t,ice)
      const fire=q.kind==='fire'
      const col=['toll','nova','mass','eclipse'].includes(q.kind)?lilac:white
      if(fire) {
        // The hot core breaks into irregular, upright plumes and chunks.
        // Never outline the landing radius, even on the impact frame.
        for(let i=0;i<17;i++) {
          const v=at(origin,i*2.4,q.r*(.28+(i*7%11)*.06))
          const a={x:v.x,y:v.y-k*q.r*(.6+i%3*.32)}
          if(i%4===0) {
            c.save();c.translate(a.x,a.y);c.rotate(i+k*4);rock(c,q.r*.17);c.restore()
          }
          G.LiveArt.flame(c,a,q.r*(.23+i%3*.075)*(1-k*.6),i+t*13)
        }
        c.restore()
        continue
      }
      // A short, jagged shatter at the actual contact radius.
      for(let i=0;i<13;i++) {
        c.rotate(tau/13)
        const r=q.r*(.87+(i%3)*.06)
        const start=r*(.16+k*.62)
        poly(c,[[start,-6],[r,0],[start,6]],i%2?col:gold,col,1)
      }
      c.restore()
    }
  }
  return {shot,drop,draw,poly,stroke,spark,rock}
})()
