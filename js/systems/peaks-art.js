G.PeaksArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge}=G.PlainsArt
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
  function front(c,d,s) {
    if(d.dex!==50) return
    const t=time(d),fire=G.LiveArt.flame,o=d.owner
    if(s==='shock') for(const q of d.rocks) G.StrikeArt.shot(c,q,q.a,q.r,'stone',t)
    if(s==='blaze') {
      // Overlapping tongues of fire fill only the current jet.
      for(let j=0;j<17;j++) {
        for(let i=-2;i<=2;i++) {
          const flicker=17*t+3*j+i*7.4
          const r=14+15.6*j+6*Math.sin(flicker)
          const v=d.stream+d.jet*(i*.39+.075*Math.cos(flicker*1.7))
          const q=at(o,v,r)
          c.save();c.translate(q.x,q.y);c.rotate(v+pi/2)
          fire(c,origin,9+j*.59+2*Math.cos(flicker),flicker)
          c.restore()
        }
      }
    }
    for(const q of d.heat) {
      for(let i=0;i<11;i++) fire(c,at(q,i*2.4,q.r*(i%2?.7:.42)),q.r*.32,t*10+i)
      fire(c,q,q.r*.47,t*9)
    }
    if(s==='strafe'||s==='afterburn') {
      const a=d.trail.from,n=Math.ceil(dist(a,o)/13)
      for(let i=0;i<=n;i++) {
        const q=mix(a,o,i/(n||1))
        fire(c,q,21,11*t+i)
        fire(c,at(q,pi/2,11),14,t*13+i)
      }
    }
    if(s==='embers'||s==='strafe') for(const q of d.embers) {
      const k=s==='embers'?d.k*.45:.45+d.k*.55
      fire(c,at(q,up,(1-k)*188),22,t*11)
    }
    if(d.rain) fire(c,at(d.rain,up,178*(d.rain.at-d.clock)/d.rain.wind),20,t*12)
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
  return {front,attachment}
})()
