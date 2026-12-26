// The overlay reads the committed shapes. No simulation or audio in draw.
G.PlainsArt=(()=>{
  const {dist,at,angle,mix}=G.Encounters
  const tau=2*Math.PI,ink='#100c24',mint='#67ffdb',red='#ff455a',gold='#ffcf54',white='#fffce1'
  function edge(c,col,width=3) {
    c.lineWidth=width+4;c.strokeStyle=ink;c.stroke()
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  function disk(c,p,r,col,k=1,fill=false) {
    c.beginPath()
    c.arc(p.x,p.y,r,-tau/4,tau*(k-.25))
    if(fill) {c.fillStyle=col+'43';c.fill()}
    edge(c,col,4)
  }
  function badge(c,text,x,y,col=white) {
    c.save()
    c.font='900 17px Nunito, sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    const width=c.measureText(text).width+20
    c.beginPath();c.roundRect(x-width/2,y-13,width,26,7)
    c.fillStyle=ink;c.fill()
    c.strokeStyle=col;c.lineWidth=2;c.stroke()
    c.fillStyle=col;c.fillText(text,x,y+1)
    c.restore()
  }
  function arrow(c,from,to,col=mint) {
    const w=dist(from,to)
    if(w<4) return
    c.save();c.translate(from.x,from.y);c.rotate(angle(from,to))
    c.beginPath();c.moveTo(0,0);c.lineTo(w-3,0)
    c.moveTo(w-14,-10);c.lineTo(w,0);c.lineTo(w-14,10)
    edge(c,col,4);c.restore()
  }
  function lane(c,{from,to,width},col=red) {
    const w=dist(from,to),r=width/2
    c.save();c.translate(from.x,from.y);c.rotate(angle(from,to))
    c.beginPath();c.roundRect(-r,-r,w+width,width,r)
    c.fillStyle=col+(col===red?'42':'25');c.fill()
    edge(c,col)
    if(col===red) {
      c.clip();c.beginPath()
      for(let i=-width;i<w+width;i+=19) {c.moveTo(i,-r);c.lineTo(i+width,r)}
      c.strokeStyle='#ff7f8866';c.lineWidth=4;c.stroke()
    }
    c.restore()
  }
  function flag(c,f,black) {
    c.save();c.translate(f.x,f.y)
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-77);edge(c,gold,5)
    c.beginPath();c.moveTo(0,-76);c.lineTo(45,-68);c.lineTo(32,-53);c.lineTo(44,-38);c.lineTo(0,-44)
    c.fillStyle=black?ink:'#a92e27';c.fill();edge(c,gold,3)
    c.restore()
  }
  function glow(c,p,r,col=mint) {
    const g=c.createRadialGradient(p.x,p.y,r*.45,p.x,p.y,r+18)
    g.addColorStop(0,col+'3b');g.addColorStop(.67,col+'8a');g.addColorStop(1,col+'00')
    c.fillStyle=g;c.fillRect(p.x-r-18,p.y-r-18,2*r+36,2*r+36)
    disk(c,p,r,col)
    c.beginPath();c.arc(p.x,p.y,r-6,0,tau)
    c.lineWidth=2;c.strokeStyle=white;c.stroke()
  }
  function chevron(c,p,a,col,size=10) {
    c.save();c.translate(p.x,p.y);c.rotate(a)
    c.beginPath();c.moveTo(-size,-size);c.lineTo(0,0);c.lineTo(-size,size)
    edge(c,col,4);c.restore()
  }
  function lance(c,d,s,{x,y,w,h}) {
    const {from,to,sign}=d.lance
    c.save();c.translate(to.x,to.y);c.scale(sign,1)
    const top=y-to.y,left=sign===1?x-to.x:to.x-x-w
    const extent=Math.abs(from.x-to.x)
    const front=s==='charge'?extent*(d.k-1):-extent
    c.fillStyle='#ef174e55';c.fillRect(left,top,-left,h)
    c.fillStyle='#1cefbe33';c.fillRect(0,top,left+w,h)
    c.save();c.beginPath();c.rect(left,top,-left,h);c.clip()
    c.beginPath()
    for(let i=left-h;i<0;i+=36) {c.moveTo(i,top);c.lineTo(i+h,top+h)}
    c.strokeStyle='#ff826642';c.lineWidth=9;c.stroke()
    // Parallel gold-tipped lances sweep the whole unsafe side in unison.
    const k=G.Settings.get('reduceMotion')?1:d.k
    for(let i=-4;i<=4;i++) {
      const tip=s==='charge'?front:Math.min(-12,front*.4+85*k)
      c.save();c.translate(tip,i*79)
      c.beginPath();c.moveTo(-235,0);c.lineTo(-22,0);edge(c,red,7)
      c.beginPath();c.moveTo(-66,-12);c.lineTo(0,0);c.lineTo(-66,12);c.lineTo(-54,0);c.closePath()
      c.fillStyle=gold;c.fill();edge(c,ink,2)
      c.beginPath();c.moveTo(-56,0);c.lineTo(-5,0)
      c.strokeStyle=white;c.lineWidth=3;c.stroke();c.restore()
    }
    c.restore()
    c.beginPath();c.moveTo(0,top);c.lineTo(0,top+h);edge(c,mint,6)
    for(let i=-2;i<=2;i++) for(const dx of [36,58])
      chevron(c,{x:dx,y:i*100},0,mint,14)
    c.restore()
  }
  function riders(c,d,s,view) {
    if(s==='enter'||s==='relocate') {
      for(const f of d.points) flag(c,f,false)
      return
    }
    if(s==='ranks'||s==='ribbons') {
      lane(c,d.center,mint)
      for(const l of d.lanes) {lane(c,l);arrow(c,l.from,l.to,gold)}
      for(const f of d.flags) flag(c,f,d.second)
    }
    if(s==='lance'||s==='charge') lance(c,d,s,view)
  }
  function wind(c,l,k) {
    const w=dist(l.from,l.to),r=l.width/2
    c.save();c.translate(l.from.x,l.from.y);c.rotate(angle(l.from,l.to))
    c.beginPath();c.roundRect(-r,-r,w+2*r,2*r,r)
    c.fillStyle='#c5103c99';c.fill();edge(c,red,4)
    c.clip()
    for(let i=0;i<7;i++) {
      const x=(i*93+k*190)%(w+100)-80,y=(i-3)*6
      c.beginPath();c.moveTo(x,y);c.lineTo(x+64,y)
      c.strokeStyle='#ffebc6bb';c.lineWidth=2;c.stroke()
    }
    for(let i=0;i<5;i++) chevron(c,{x:(i+.5)*w/5,y:0},0,white,12)
    c.restore()
  }
  function birds(c,d,s,view) {
    if(s==='enter'||s==='relocate') for(const q of d.points) {
      for(let i=0;i<3;i++) {
        const a=i*tau/3+(G.Settings.get('reduceMotion')?0:d.k*tau)
        c.beginPath();c.arc(q.x,q.y,54,a,a+1.4);edge(c,white,2)
      }
    }
    if(s==='swoop'||s==='dive') {
      for(const l of d.lanes) wind(c,l,G.Settings.get('reduceMotion')?0:d.k)
      for(const sign of [-1,1]) {
        const pocket=at(d.cross,0,116*sign)
        glow(c,pocket,34)
        chevron(c,at(pocket,0,5*sign),sign>0?0:tau/2,white)
      }
    }
    if(s!=='eye'&&s!=='gust') return
    const {x,y,r}=d.eye
    c.save()
    c.beginPath();c.rect(view.x,view.y,view.w,view.h);c.moveTo(x+r,y);c.arc(x,y,r,0,tau)
    c.fillStyle='#e522504f';c.fill('evenodd')
    c.translate(x,y)
    for(let i=0;i<5;i++) {
      c.save()
      c.rotate(i*tau/5+(G.Settings.get('reduceMotion')?0:d.clock*1.8))
      for(let j=0;j<3;j++) {
        c.beginPath()
        c.moveTo(r+12+j*9,0)
        c.bezierCurveTo(r+50+j*14,112,46,192+j*14,-94,230+j*16)
        c.strokeStyle=[red,'#fff5dcab','#ff9785ad'][j];c.lineWidth=j?3:8;c.stroke()
      }
      c.restore()
    }
    c.restore()
    glow(c,d.eye,r)
    for(let i=0;i<6;i++) chevron(c,at(d.eye,i*tau/6,r+18),i*tau/6+tau/2,white,11)
  }
  function vault(c,d,s) {
    const a=d.anchor
    disk(c,a,d.plan.radius,gold)
    for(let i=0;i<9;i++) {
      const k=i*tau/9,q=at(a,k,d.plan.radius)
      c.save();c.translate(q.x,q.y);c.rotate(k)
      c.fillStyle=ink;c.fillRect(-13,-11,26,22)
      c.fillStyle=gold;c.fillRect(-8,-3,16,6)
      c.beginPath();c.arc(5,0,6,0,tau);c.fill();c.restore()
    }
    if(s==='blast') {
      disk(c,a,d.cage,red,1,true)
      disk(c,a,d.cage*(1-d.k),red)
      if(d.shelter) glow(c,d.shelter,d.shelter.r)
    }
  }
  function plates(c,d) {
    const target=d.plates[d.order[d.progress]-1]
    const dir=angle(target,d.p)
    const start=at(target,dir,Math.min(dist(target,d.p)-20,110))
    if(dist(start,target)>64) arrow(c,start,at(target,dir,43))
    for(const f of d.plates) {
      const bad=f.errorUntil>d.clock
      const col=bad?red:f===target?mint:f.pressed?'#81b5a4':gold
      c.fillStyle=bad?'#c3113b':ink;c.beginPath();c.arc(f.x,f.y,f.r,0,tau);c.fill()
      if(f===target||bad) glow(c,f,f.r,col)
      else disk(c,f,f.r,col)
    }
  }
  function judge(c,d,s) {
    const p=d.p
    disk(c,d.anchor,d.plan.radius,gold)
    if(!d.target) return
    const stop=s==='stop',q=d.target
    glow(c,q,q.r)
    disk(c,q,13,white,1,true)
    for(let i=0;i<4;i++) chevron(c,at(q,i*tau/4,50),i*tau/4+tau/2,mint)
    if(!stop&&dist(p,q)>143) {
      const a=angle(p,q)
      arrow(c,at(p,a,70),at(q,a+tau/2,68))
    }
  }
  const signals=new WeakMap()
  function signalOpacity(d,clearance) {
    // Switch early, with a little hysteresis so the cue stays put at the edge.
    const last=signals.get(d)
    const high=clearance>(last?.high?30:48)
    const step=last?Math.max(0,d.clock-last.time)*9:1
    const alpha=clearance<=0?0:!last||G.Settings.get('reduceMotion')?Number(high):
      G.U.clamp(last.alpha+(high?step:-step),0,1)
    signals.set(d,{time:d.clock,alpha,high})
    return alpha
  }
  function signal(c,d,s) {
    const p=at(d.p,-tau/4,30),stop=s==='stop',col=stop?red:mint
    disk(c,p,62,col)
    disk(c,p,54,!stop&&d.remaining<.3?gold:white,1-d.k)
  }
  function stopHand(c,x) {
    c.save();c.translate(x,0)
    c.beginPath()
    for(let i=0;i<8;i++) {
      const a=(i+.5)*tau/8
      c.lineTo(31*Math.cos(a),31*Math.sin(a))
    }
    c.closePath();c.fillStyle='#cf1337';c.fill();edge(c,white,3)
    c.fillStyle=white
    for(let i=0;i<4;i++) {
      c.beginPath();c.roundRect(i*6-10,-15-(i%3)*2,5,21,2);c.fill()
    }
    c.beginPath();c.roundRect(-10,-3,23,19,6);c.fill()
    c.rotate(-.7);c.beginPath();c.roundRect(-11,-17,7,21,3);c.fill()
    c.restore()
  }
  function halo(c,d,s) {
    if(s==='enter'||s==='relocate') {
      disk(c,d.anchor,d.limit,gold)
      if(s==='enter') for(const q of d.refuges) glow(c,q,54)
      return
    }
    const a=d.owner
    if(d.clock-d.curtain<.46&&!G.Settings.get('reduceMotion')) {
      c.fillStyle='#fff6bb88'
      c.fillRect(a.x-510+2200*(d.clock-d.curtain),a.y-700,62,1400)
    }
    const inner=s==='inner'||s==='gap'&&d.cue==='a'
    const outer=s==='outer'||s==='gap'&&d.cue==='b'
    const r=inner?d.inner:d.outer
    if(inner||outer) {
      c.beginPath();c.arc(a.x,a.y,d.limit,0,tau);c.moveTo(a.x+r,a.y);c.arc(a.x,a.y,r,0,tau,true)
      c.fillStyle=inner?'#ff244656':'#24ffd069';c.fill()
      if(inner) glow(c,a,r)
      else {
        disk(c,a,r,red,1,true)
        disk(c,a,r+6,mint)
        disk(c,a,d.limit-7,mint)
      }
      for(let i=0;i<10;i++) {
        const t=i*tau/10
        chevron(c,at(a,t,r+(inner?-18:32)),t+(inner?tau/2:0),white,11)
      }
      disk(c,a,d.limit-15,gold,1-d.k)
    }
    disk(c,a,d.limit,red)
    for(let i=0;i<32;i++) {
      const t=i*tau/32,q=at(a,t,d.limit+5)
      c.save();c.translate(q.x,q.y);c.rotate(t)
      c.fillStyle=gold;c.fillRect(0,-2,i%4?6:13,4);c.restore()
    }
  }
  const drawPlan={goldwind:riders,'high-gale':birds,'nine-locks':vault,'four-winds':judge,halo}
  function ground(c,d,x,y,w,h) {
    c.save()
    c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin='round'
    const paint=d.plan.art?.ground??drawPlan[d.profile.plan]
    paint(c,d,d.stage.name,{x,y,w,h})
    c.restore()
  }
  function draw(c,d,x,y,w,h) {
    const s=d.stage
    c.save()
    c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin='round'
    if(!d.owner || s.name==='relocate') {
      for(const [i,q] of d.points.entries()) {
        const b=d.site.preview[i]
        G.Sprites.drawShadow(c,d.dex,q.x,q.y,b.anim.scale)
        b.anim.draw(c,q.x,q.y-14,{alpha:.7,silhouette:true,pose:G.BossEffects.pose(d,b)})
        disk(c,q,39,gold,d.k)
      }
    }
    if(s.name==='phase2_burst') {
      const k=G.Settings.get('reduceMotion')?1:d.k
      const r=46+94*k
      for(let i=0;i<6;i++) {
        const a=i*tau/6
        c.beginPath();c.arc(d.anchor.x,d.anchor.y,r,a,a+.79);edge(c,gold)
      }
    }
    if(s.name==='keys') {
      plates(c,d)
      c.font='900 36px Nunito, sans-serif';c.textAlign='center';c.textBaseline='middle'
      for(const f of d.plates) {
        const current=f.n===d.order[d.progress]
        c.lineWidth=7;c.strokeStyle=ink;c.strokeText(f.n,f.x,f.y)
        c.fillStyle=f.errorUntil>d.clock?red:current?white:f.pressed?'#81b5a4':gold
        c.fillText(f.n,f.x,f.y)
        if(f.pressed) {
          c.beginPath();c.moveTo(f.x+9,f.y+20);c.lineTo(f.x+16,f.y+27);c.lineTo(f.x+32,f.y+10)
          edge(c,mint,4)
        }
      }
    }
    if(s.name==='green'||s.name==='stop') signal(c,d,s.name)
    d.plan.art?.draw(c,d,s.name)
    const p=d.p
    if(dist(p,d.anchor)>Math.min(w,h)*.44 && !d.lock && !s.zones) {
      const a=angle(p,d.anchor)
      arrow(c,at(p,a,90),at(p,a,145),white)
    }
    c.restore()
    if(!s.call && s.name!=='keys') return
    const scale=Math.min(w/490,h/560,h>w?1.4:1.16)
    const top=h*(d.st.arena ? .23 : h>w ? .293 : .234)
    // Crossfade between clear bands instead of sliding through the runner.
    // The signal ring extends 92 units above the feet, the card 35 below.
    const light=s.name==='green'||s.name==='stop'
    const clearance=p.y-y-top-35*scale-100
    const high=light?signalOpacity(d,clearance):1
    if(high>0) cue(c,d,w/2,top,scale,high)
    if(high<1) cue(c,d,w/2,h*(d.st.arena&&innerHeight>520?.785:.75),scale,1-high)
  }
  function cue(c,d,x,y,scale,opacity) {
    const s=d.stage
    c.save();c.resetTransform()
    c.globalAlpha=opacity
    c.translate(x,y)
    c.scale(scale,scale)
    c.font='900 25px Nunito, sans-serif'
    c.textBaseline='middle';c.textAlign='center'
    const size=s.call?Math.max(158,c.measureText(s.call).width+100):88
    const col=s.name==='stop'?red:s.name==='green'?mint:gold
    if(s.name==='stop') stopHand(c,-size/2-39)
    c.beginPath();c.roundRect(-size/2,-24,size,48,11)
    c.fillStyle='#100b20f5';c.fill();edge(c,col,2)
    if(s.call) {c.fillStyle=col;c.fillText(s.call,-30,-2)}
    c.font='900 21px Nunito, sans-serif'
    c.fillStyle=white;c.fillText(d.remaining.toFixed(1),s.call?size/2-36:0,-2)
    c.fillStyle=col;c.fillRect(-size/2+12,15,(size-24)*(1-d.k),4)
    if(d.target) for(let i=0;i<(d.second?4:3);i++) {
      c.fillStyle=i<d.greens?mint:ink
      c.fillRect(-size/2+10+i*26,29,21,6)
    }
    c.restore()
  }
  function attachment(c,d,b,p,rise) {
    if(!['windup','channel','cast','phase2_burst','exposed'].includes(p.state)) return
    const h=b.bodyH,k=p.state==='windup'?d.k:1
    const col=b.exposed?mint:d.second?'#ff9665':gold
    c.save()
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(b.x,b.y-rise-h*(b.exposed?.32:.71))
    c.scale(b.anim.lastFlip?-1:1,1)
    const swing=G.Settings.get('reduceMotion')?1:k
    switch(d.profile.plan) {
      case 'goldwind':
        if(b===d.bodies[d.leader]) {
          c.rotate((swing-1)*.95)
          arrow(c,{x:h*.18,y:0},{x:h*.74,y:h*.17},col)
        }
        break
      case 'high-gale':
        for(const side of [-1,1]) for(let i=0;i<3;i++) {
          c.beginPath();c.moveTo(side*h*.38,0)
          c.lineTo(side*h*(.66-i*.07),h*(i*.105-swing*.18))
          edge(c,col,2)
        }
        break
      case 'nine-locks':
        c.translate(h*.4,-4)
        c.rotate(swing*1.4-.75)
        disk(c,{x:0,y:-16},10,col)
        c.beginPath();c.moveTo(0,-6);c.lineTo(0,24);c.lineTo(10,24)
        c.moveTo(0,15);c.lineTo(7,15);edge(c,col,4)
        break
      case 'four-winds':
        c.translate(h*.34,0);c.rotate(swing*.9-.3)
        c.beginPath();c.moveTo(0,12);c.lineTo(0,-20);edge(c,col,4)
        c.beginPath();c.rect(-13,-33,26,14);c.fillStyle=ink;c.fill();edge(c,col,3)
        break
      case 'halo':
        c.translate(0,-h*.29)
        c.beginPath();c.ellipse(0,0,h*.32,h*.08,0,.28,tau-.28);edge(c,col,3)
        if(d.second) {
          c.beginPath();c.moveTo(0,-14);c.lineTo(-5,-1);c.lineTo(4,2);c.lineTo(-2,16);edge(c,white,2)
        }
        break
    }
    c.restore()
  }
  return {ground,draw,badge,attachment,edge,disk,arrow,lane,glow,chevron}
})()
