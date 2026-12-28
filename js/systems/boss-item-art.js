// The same etched silhouettes identify the held item and its field effect.
// Draw only from simulation state. Reduced motion holds the orbit in place.
G.BossItemArt=(()=>{
  const tau=2*Math.PI
  const outlines={
    mask:'M0 9 L-8 4 -10 -5 -5 -3 -6 -9 0 -4 6 -9 5 -3 10 -5 8 4 Z M0 -4 V8 M-7 -1 L-3 2 M7 -1 L3 2',
    spur:'M-2 9 L-8 6 -10 -6 -5 -1 0 -11 4 -1 10 -6 7 5 3 9 Z M-4 4 L0 1 4 4',
    rivet:'M-9 -5 L4 -10 6 -6 -7 -1 Z M-4 -2 L6 10 2 -5 M-10 2 L-6 3 M7 -2 L10 -1',
    kernel:'M0 -8 A8 8 0 1 0 .01 -8 M0 -2 A2 2 0 1 0 .01 -2 M-11 0 H-8 M11 0 H8 M0 -11 V-8 M0 11 V8',
    cork:'M-9 -8 L4 -10 5 -5 -8 -3 Z M-7 -3 L-4 4 3 3 4 -5 M6 0 Q13 9 6 10 Q-1 9 6 0 Z',
    notch:'M-9 10 L-3 4 M-6 0 L0 6 M-4 3 Q-2 -9 10 -9 L8 0 5 -4 1 -1 2 1 -1 1 0 3 -2 5 Z',
    keel:'M-10 1 Q0 5 10 -2 L6 6 -3 9 Z M-6 1 Q-5 -7 4 -10 Q2 -5 6 0 M-7 -1 L-9 -4',
    seal:'M0 -11 L3 -3 11 0 3 3 0 11 -3 3 -11 0 -3 -3 Z M-2 0 L0 -2 2 0 0 2 Z M-8 -4 L-4 -8 M8 4 L4 8',
    foil:'M-9 10 L-4 4 M-9 0 L1 9 M-5 3 L4 -9 3 -3 10 -7 -2 6 Z M-8 3 Q-10 9 -4 8',
    keywheel:'M-9 -5 L-6 -9 -3 -8 0 -10 4 -6 2 -3 4 0 0 3 -4 1 -7 3 -10 -1 -8 -3 Z M-6 -4 A3 3 0 1 0 0 -4 A3 3 0 1 0 -6 -4 M0 0 L9 9 M5 5 L8 2 M8 8 L10 6',
    cuff:'M-10 -6 Q0 -10 10 -6 L8 6 Q0 10 -8 6 Z M-9 -2 L-5 2 0 -3 5 2 9 -2 M-9 1 L-5 -3 0 3 5 -3 9 1 M-3 0 L0 -3 3 0 0 3 Z',
    heel:'M-7 -4 H2 L3 2 9 5 10 9 H-8 L-6 2 Z M-3 -4 L-8 -9 -2 -7 2 -11 1 -6 6 -8 2 -4 M-8 6 H8 M-4 -1 L0 2 -2 4',
    vane:'M-7 10 V-10 M-7 -8 Q1 -4 10 -8 L6 -2 10 3 Q1 7 -7 3 Z M-1 -3 L2 -1 -1 2 -4 -1 Z M-9 -9 H-5',
    clapper:'M-2 -7 L0 -11 2 -7 1 0 6 5 3 9 -3 9 -6 5 -1 0 Z M-8 -5 Q-12 0 -8 5 M8 -5 Q12 0 8 5 M-2 5 H2',
    minute:'M-8 10 L5 -7 M-5 6 Q-10 -4 9 -10 L7 -4 3 -3 6 -2 3 2 Z M-8 -8 A4 4 0 1 0 0 -8 A4 4 0 1 0 -8 -8 M-4 -10 V-8 H-2',
    toll:'M-6 -7 H6 L10 -1 0 10 -10 -1 Z M-10 -1 H10 M0 10 L-4 -1 0 -7 4 -1 Z M0 -11 V-8',
    orchard:'M-10 -5 L-8 6 0 9 8 6 10 -5 5 0 0 -7 -5 0 Z M-3 2 L0 -1 3 2 0 5 Z M0 -7 Q-9 -5 -7 -10 Q0 -10 0 -7',

    briar:'M0 9 Q-15 -1 -8 -6 Q-4 -9 0 -4 Q4 -9 8 -6 Q15 -1 0 9Z M-7 6 L-10 4 -8 9 M7 6 L10 4 8 9 M0 -4 V-10',
    halo:'M-8 1 A9 9 0 0 1 5 -8 L3 -4 A5 5 0 0 0 -4 0 Z M9 -4 A10 10 0 0 1 -7 7 L-4 4 A6 6 0 0 0 5 -2 Z M-1 -2 L1 0 -1 2 -3 0 Z',
    gale:'M-8 9 L6 -6 M-5 5 Q-9 -8 9 -10 L8 -4 3 -2 7 -2 3 3 -4 5 Z',
    prism:'M0 -10 L9 4 0 10 -9 4 Z M0 -10 V4 L-9 4 M0 4 H9 M0 4 V10',
    storm:'M-9 4 Q-5 2 -6 -3 A6 6 0 0 1 6 -3 Q5 2 9 4 Z M-2 7 Q0 11 2 7 M1 -6 L-2 -2 2 -2 -1 2',
    tide:'M-9 1 L-5 -7 5 -7 9 1 4 9 -4 9 Z M-9 1 Q-5 -3 0 1 T9 1 M0 -4 V6 M-4 3 L0 6 4 3',
    wick:'M-6 -5 H6 L8 6 0 10 -8 6 Z M-9 -5 H9 M-4 -5 L0 -10 4 -5 M0 6 Q-6 2 1 -3 Q0 1 3 1 Q4 4 0 6 Z',
    cinder:'M-9 -1 H9 L5 8 -5 8 Z M-5 -2 L-6 -7 -2 -5 1 -10 4 -5 6 -6 5 -1 M-5 2 H5',
    solar:'M0 -11 L3 -5 9 -7 6 0 10 5 4 5 0 11 -4 5 -10 5 -6 0 -9 -7 -3 -5 Z M0 -4 L4 0 0 4 -4 0 Z',
    quake:'M-8 -8 H8 L6 8 H-6 Z M-5 -3 L-2 -1 -5 0 M5 -3 L2 -1 5 0 M-3 5 L0 2 3 5 M-10 3 V-3 M10 3 V-3',
    fang:'M-7 -9 L8 -6 Q7 4 -5 10 Q0 3 -7 -9 Z M-4 -4 L6 -2 M-9 -4 L-6 2',
    axis:'M-8 0 A8 8 0 1 0 8 0 A8 8 0 1 0 -8 0 M-5 9 L-2 -2 5 -9 2 2 Z M-2 -2 L2 2 M-11 0 H-7 M7 0 H11',
    crown:'M-9 -5 L-4 0 0 -7 4 0 9 -5 6 6 H-6 Z M-6 9 H6 M0 -11 V-8 M-2 -10 H2 M0 1 V4'
  }
  const paths={}
  function sigil(c,item,x,y,size) {
    c.save()
    c.translate(x,y)
    c.scale(size,size)
    const path=paths[item.key]??=new Path2D(outlines[item.key])
    c.lineCap=c.lineJoin='round'
    c.strokeStyle='#110e20';c.lineWidth=3.4;c.stroke(path)
    c.fillStyle='#191426';c.fill(path)
    c.strokeStyle=item.color;c.lineWidth=1.55;c.stroke(path)
    c.restore()
  }
  function icon(c,item) {sigil(c,item,24,24,2)}
  function arc(c,x,y,r,from=0,to=tau) {
    c.beginPath();c.arc(x,y,r,from,to);c.stroke()
  }
  function impact(c,f,col,still,duel) {
    if(f.kind==='ice') col='#e2fbff'
    if(f.kind==='ember') col='#ff8148'
    const k=f.age/.4,t=still?1:k
    c.save()
    c.globalAlpha*=Math.min(1,(1-k)*1.6)
    c.strokeStyle=col;c.lineWidth=still?2:4
    if(f.r) {
      const reach=Math.max(1,f.r*(.12+.88*t))
      if(!duel) arc(c,f.u,f.v,reach)
      else for(let i=0;i<9;i++) {
        const a=i*tau/9
        c.fillStyle=col;c.fillRect(f.u+Math.cos(a)*reach-2,f.v+Math.sin(a)*reach-2,5,5)
      }
    }
    if(f.kind==='mask') {
      for(let i=0;i<7;i++) {
        const a=i*tau/7
        c.beginPath();c.ellipse(f.x+Math.cos(a)*t*58,f.y+Math.sin(a)*t*58,10,4,a,0,tau)
        c.fillStyle=col;c.fill()
      }
    } else if(['cork','notch','keel','seal'].includes(f.kind)) {
      c.translate(f.x,f.y)
      c.rotate(Math.atan2(f.v-f.y,f.u-f.x))
      if(f.kind==='cork') {
        for(let i=-2;i<=2;i++) arc(c,i*14,-12-(26+i*i*7)*t,4+(i+2)%3*3)
      } else if(f.kind==='seal') {
        for(let i=0;i<4;i++) {
          c.rotate(tau/4)
          if(!duel) arc(c,0,0,45+t*32,.08,1.45)
          c.beginPath();c.moveTo(26,23);c.lineTo(37,29);c.lineTo(34,37);c.lineTo(55,47);c.stroke()
        }
      } else if(f.kind==='notch') {
        if(duel) {
          c.rotate(-1.04+2.08*t)
          c.beginPath();c.moveTo(14,0);c.lineTo(193,0)
          c.lineWidth=6;c.strokeStyle='#fff6dc';c.stroke()
        } else {
          for(const r of [164,177]) arc(c,0,0,r,-1.04,-1.04+2.08*t)
          c.setLineDash([8,6]);c.lineWidth=3;arc(c,0,0,195,-1.04,1.04)
        }
      } else {
        c.strokeStyle='#f6ffff'
        for(const side of [-1,1]) {
          c.beginPath();c.moveTo(8,0);c.quadraticCurveTo(-22,side*49,-44-t*62,side*(38+t*57));c.stroke()
        }
      }
    } else if(f.kind!=='wave') {
      const x=f.x,y=f.y-24,dx=f.u-x,dy=f.v-20-y
      c.beginPath()
      c.moveTo(x,y)
      if(f.kind==='storm') {
        for(let i=1;i<7;i++) {
          const d=i%2?1:-1
          c.lineTo(x+dx*i/7+dy*.057*d,y+dy*i/7-dx*.057*d)
        }
      } else if(f.kind==='fang') {
        c.quadraticCurveTo(x+dx*.5+dy*.2,y+dy*.5-40,x+dx,y+dy)
      }
      c.lineTo(x+dx,y+dy)
      c.lineWidth=still?2:f.kind==='cinder'?13:6;c.stroke()
      c.strokeStyle='#fffad9';c.lineWidth=1.6;c.stroke()
      if(f.kind==='foil') {
        const q=G.Game.player
        c.globalAlpha*=.62
        q.anim.draw(c,x+dx*t,y+dy*t,{flash:true,color:col})
        c.strokeStyle=col;c.lineWidth=4
        c.beginPath();c.moveTo(x+dx*t-10,y+dy*t);c.lineTo(x+dx*t+26,y+dy*t-32);c.stroke()
      }
      if(['prism','crown','cinder'].includes(f.kind)) {
        c.translate(x+dx*t,y+dy*t)
        c.rotate(.35)
        c.fillStyle=col
        c.strokeStyle='#fff9da'
        c.lineWidth=1.4
        const length=f.kind==='prism'?11:18
        c.beginPath()
        for(let i=0;i<4;i++) {
          const a=i*tau/4
          c.lineTo(Math.sin(a)*length,-Math.cos(a)*length)
          c.lineTo(Math.sin(a+tau/8)*5,-Math.cos(a+tau/8)*5)
        }
        c.closePath();c.fill();c.stroke()
        c.fillStyle='#fffbdc';c.fillRect(-2,-2,4,4)
      }
    }
    c.restore()
  }
  function draw(c,p) {
    const {item,art,left,blocks}=p.burst,{key,color:col}=item
    const still=G.Settings.get('reduceMotion'),t=still?0:item.seconds-left
    const r=item.radius||60
    c.save()
    c.globalAlpha*=G.Settings.get('effectOpacity')*(still?.64:.92)
    c.lineJoin='round'
    // A carried reward can still be active when the next boss arrives.
    // Keep the item and its effects visible without a second floor display.
    const duel=!!G.Game.st.encounter
    for(const f of art) impact(c,f,col,still,duel)
    if(key==='wick') for(const e of G.BossItems.visible(p)) {
      const y=e.y-e.bodyH-12
      sigil(c,item,e.x,y,.65)
    }
    const {decoy,bolt,prints}=p.burst
    if(decoy) {
      p.anim.draw(c,decoy.x,decoy.y,{alpha:.54,flash:true,color:col})
      sigil(c,item,decoy.x,decoy.y-p.bodyH,1.4)
    }
    for(const q of prints||[]) {
      c.save();c.globalAlpha*=Math.min(1,q.left*3)
      c.translate(q.x,q.y);c.rotate(q.a+tau/4)
      if(!duel) {
        c.fillStyle='#e6442a66';c.beginPath();c.arc(0,0,41,0,tau);c.fill()
      }
      sigil(c,item,0,0,2)
      c.restore()
    }
    if(bolt) {
      c.beginPath();c.moveTo(bolt.x-80*bolt.dx,bolt.y-80*bolt.dy);c.lineTo(bolt.x,bolt.y)
      c.strokeStyle=col;c.lineWidth=10;c.stroke()
      c.strokeStyle='#fff9d8';c.lineWidth=4;c.stroke()
    }
    for(const s of p.burst.slabs||[]) {
      c.save()
      c.translate(s.x,s.y)
      c.globalAlpha*=Math.min(1,s.left*3)
      c.fillStyle='#38404b';c.fillRect(-38,-18,76,41)
      c.fillStyle=s.spent?'#738477':'#a0ba85';c.fillRect(-35,-19,70,34)
      c.strokeStyle=col;c.lineWidth=4
      c.stroke(new Path2D('M-34 -13 L-4 -5 -14 1 22 15 M-9 0 L17 -4 21 -15'))
      c.restore()
    }
    if(p.burst.flag) {
      const f=p.burst.flag
      if(!duel) {
        c.strokeStyle=col;c.lineWidth=3;arc(c,f.x,f.y,110)
        c.setLineDash([6,7]);arc(c,f.x,f.y,102);c.setLineDash([])
      } else if(G.BossItems.haste(p)>1) sigil(c,item,p.x,p.y-p.bodyH-22,1.1)
      G.DuelArt.banner(c,f,true,t)
    }
    c.translate(p.x,p.y)
    if(!duel) {
      const glow=c.createRadialGradient(0,0,0,0,0,r)
      glow.addColorStop(0,col+'11');glow.addColorStop(.86,col+'09');glow.addColorStop(1,col+'49')
      c.fillStyle=glow;c.beginPath();c.arc(0,0,r,0,tau);c.fill()
    }
    c.strokeStyle=col;c.lineWidth=2
    if(key==='gale' || key==='fang') {
      c.save()
      c.rotate(Math.atan2(p.motion?.y||0,p.motion?.x||1))
      for(const d of [-1,1]) for(let i=0;i<3;i++) {
        const offset=(i*14+t*105)%42
        c.beginPath();c.moveTo(42-offset,d*(14+i*7))
        c.quadraticCurveTo(-22,d*(60+i*4),-118-offset,d*(6+i*6));c.stroke()
      }
      c.restore()
    }
    if(!duel&&key==='toll') {
      c.fillStyle='#ff9e3022'
      c.beginPath();c.arc(0,0,r,0,tau);c.arc(0,0,r-42,0,tau,true);c.fill()
      arc(c,0,0,r-42)
    }
    const n=key==='briar'?32:key==='quake'?16:key==='axis'?12:8
    for(let i=0;i<n;i++) {
      const a=i*tau/n+t*(key==='quake'?0:.55)
      c.save();c.rotate(a)
      if(key==='briar' || key==='cinder') {
        if(key==='briar') {
          c.strokeStyle='#68c987'
          c.beginPath();c.moveTo(r,-16);c.bezierCurveTo(r+18,-10,r-18,10,r,16);c.stroke()
        }
        c.fillStyle=col
        c.beginPath();c.moveTo(r-6,-8);c.lineTo(r+11,6);c.lineTo(r-3,2);c.fill()
      }
      if(key==='axis' || key==='quake') {
        c.lineWidth=4;c.beginPath();c.moveTo(r-10,0);c.lineTo(r+5,0);c.stroke()
      }
      if(duel) {c.restore();continue}
      c.lineWidth=key==='cinder'?6:2
      arc(c,0,0,r,0,tau/n*.86)
      if(i%2===0) {
        c.strokeStyle='#fff5cd';c.lineWidth=1.5;arc(c,0,0,r-6,.05,tau/n)
      }
      c.restore()
    }
    for(const i of p.burst.teeth||[]) {
      const q=G.BossItems.tooth(p,i)
      sigil(c,item,q.x-p.x,q.y-p.y,1.36)
    }
    const count=p.burst.teeth?0:key==='rivet'?p.burst.plates:key==='seal'?blocks:key==='notch'?p.burst.notches:key==='halo'?blocks:key==='prism'?4:key==='foil'?1:3
    for(let i=0;i<count;i++) {
      const a=i*tau/count-t*.86
      sigil(c,item,Math.cos(a)*r,Math.sin(a)*r,1.12)
    }
    c.restore()
  }
  return {icon,draw}
})()
