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
    if(f.broken) return
    c.save();c.translate(f.x,f.y)
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-77);edge(c,gold,5)
    c.beginPath();c.moveTo(0,-76);c.lineTo(45,-68);c.lineTo(32,-53);c.lineTo(44,-38);c.lineTo(0,-44)
    c.fillStyle=black?ink:'#a92e27';c.fill();edge(c,gold,3)
    c.restore()
  }
  function riders(c,d,s) {
    if(s==='enter'||s==='relocate') {
      for(const f of d.points) flag(c,f,false)
      for(const q of d.points.slice(1)) arrow(c,mix(d.anchor,q,.23),mix(d.anchor,q,.76))
      return
    }
    if(['ranks','ribbons'].includes(s)) {
      lane(c,d.center,mint)
      for(const l of d.lanes) {lane(c,l);arrow(c,l.from,l.to,gold)}
    }
    if(s==='lance'||s==='charge') {
      lane(c,d.lance);arrow(c,d.lance.from,d.lance.to,white)
      if(d.intercept) disk(c,d.intercept,28,gold)
      const q=mix(d.lance.from,d.lance.to,.6)
      for(const v of [-1,1]) arrow(c,q,at(q,d.aim+tau/4,76*v))
    }
    for(const f of d.flags) {
      flag(c,f,d.second)
      if(!f.broken && (s==='ribbons'||s==='gap'&&d.cue==='a')) {
        const b=d.bodies[d.leader],q=mix(b,f,.73)
        disk(c,q,24,mint,1,true);arrow(c,mix(b,f,.34),q)
      }
    }
    if(d.second&&s==='ranks') disk(c,d.center.to,28,mint,1,true)
    if(d.passAt!=null && d.clock-d.passAt<.6) {
      const k=G.Settings.get('reduceMotion')?1:(d.clock-d.passAt)/.6
      const q=mix(d.bodies[d.previous],d.bodies[d.leader],k)
      badge(c,'CROWN',q.x,q.y-65-70*Math.sin(Math.PI*k),gold)
    }
  }
  function birds(c,d,s) {
    if(s==='enter') {
      const [from,to]=d.points
      lane(c,{from,to,width:64})
      for(let i=0;i<5;i++) arrow(c,mix(from,to,i/5),mix(from,to,i/5+.12),white)
      return
    }
    if(s==='phase2_burst') {
      for(const q of d.bodies) arrow(c,q,mix(q,d.anchor,.65),gold)
    }
    if(d.patch) {
      disk(c,d.patch,42,red,1,true)
      arrow(c,at(d.patch,-1.1,53),d.patch,white)
    }
    if(s==='pin') {
      disk(c,d.pin,42,red,1,true)
      for(const v of [-1,1]) arrow(c,at(d.pin,0,47*v),at(d.pin,0,88*v))
    }
    if(['blink','flight','reverse','return'].includes(s)) {
      const back=s==='reverse'||s==='return',l=back?d.back:d.flight
      if(d.second&&!back) arrow(c,d.back.from,d.back.to,gold)
      lane(c,l);arrow(c,l.from,l.to,white)
      if(!back) {
        disk(c,d.perch,32,mint,1,true)
        badge(c,'SAFE',d.perch.x,d.perch.y,mint)
        disk(c,l.from,d.owner.r,white)
      }
      if(d.second) badge(c,back?'2':'1',l.to.x,l.to.y)
    }
  }
  function vault(c,d,s) {
    const a=d.anchor
    disk(c,a,204,gold)
    for(let i=0;i<9;i++) {
      const k=i*tau/9+(G.Settings.get('reduceMotion')?0:d.clock*.19)
      const q=at(a,k,204)
      c.save();c.translate(q.x,q.y);c.rotate(k)
      c.fillStyle=ink;c.fillRect(-13,-11,26,22)
      c.fillStyle=gold;c.fillRect(-8,-3,16,6)
      c.beginPath();c.arc(5,0,6,0,tau);c.fill();c.restore()
    }
    if(s==='enter'||s==='clasp'||s==='relocate') {
      for(const q of d.mats) {disk(c,q,32,gold,1,true);disk(c,q,24,white)}
      return
    }
    if(s==='phase2_burst') {
      for(let i=0;i<9;i++) arrow(c,at(a,i*tau/9,180),at(a,i*tau/9,124),gold)
    }
    if(!d.plates||s==='exposed') return
    const bolts=['bolt','sweep','lastBolt'].includes(s)
    if(bolts) {
      const color=d.second&&d.progress<2?red:mint
      disk(c,a,46,color,1,true)
      for(const l of d.rays) lane(c,l)
      if(s==='bolt') for(const f of d.plates) if(!f.pressed) {
        c.beginPath();c.arc(a.x,a.y,178,f.a,f.a+tau*80/360);edge(c,red)
        arrow(c,at(a,f.a+1.25,178),at(a,f.a+1.39,178),red)
      }
    }
    disk(c,d.pocket,43,mint,1,true)
    badge(c,'SAFE',d.pocket.x,d.pocket.y,mint)
    const target=d.plates[d.order[d.progress]-1]
    if(target&&s==='keys') {
      const from=at(target,angle(target,d.p),Math.min(dist(target,d.p),100))
      if(dist(from,target)>46) arrow(c,from,at(target,angle(target,d.p),36))
      if(!d.progress) arrow(c,target,d.plates[d.order[1]-1],white)
    }
    for(const f of d.plates) {
      const col=f.gray>d.clock?'#9a94a0':f.pressed?mint:f===target?gold:f.n===3?'#aea5bd':white
      disk(c,f,32,col,1,true)
      if(f===target) disk(c,f,38,mint)
      c.font='900 40px Nunito, sans-serif';c.textAlign='center';c.textBaseline='middle'
      c.lineWidth=8;c.strokeStyle=ink;c.strokeText(f.n,f.x,f.y)
      c.fillStyle=col;c.fillText(f.n,f.x,f.y)
    }
  }
  function judge(c,d,s) {
    const p=d.p
    if(s==='phase2_burst') {
      const a=d.heading
      for(let i=0;i<4;i++) arrow(c,at(p,a+i*tau/4,36),at(p,a+i*tau/4,86),gold)
      badge(c,'X',p.x-68*Math.cos(a),p.y-68*Math.sin(a),red)
    }
    if(s==='enter') {
      for(let i=0;i<4;i++) arrow(c,at(d.anchor,i*tau/4,45),at(d.anchor,i*tau/4,126),gold)
      arrow(c,p,at(p,p.heading??-tau/4,120))
    }
    if(s==='runway'||s==='boot') {
      const l=s==='boot'?d.boot:d.runway
      lane(c,l,mint)
      arrow(c,l.from,l.to)
      if(s==='boot') for(let i=1;i<=3;i++) {
        const q=mix(l.from,l.to,i/3)
        disk(c,q,7,d.distance>=i*64/3?mint:white,1,true)
      }
    }
    if(s==='hand') {
      disk(c,p,74,ink)
      disk(c,p,74,'#725366')
      disk(c,p,74,d.remaining<=.35?gold:white,1-d.k)
      c.save();c.translate(p.x,p.y-96)
      c.beginPath();c.roundRect(-25,-35,50,52,10)
      c.fillStyle=ink;c.fill()
      c.fillStyle=d.paidTax?white:red
      for(let i=0;i<4;i++) c.fillRect(i*7-12,-22-(i%3)*3,5,22)
      c.fillRect(-12,-5,26,15);c.rotate(-.7);c.fillRect(-16,-21,6,19)
      c.restore()
    }
    if(s==='tax') lane(c,d.tax)
    if(s==='stamp') {
      disk(c,d.stamp,d.stamp.r,red,1,true)
      if(d.second) {
        arrow(c,at(d.stamp,d.heading,68),d.stamp,red)
        badge(c,'X',d.stamp.x,d.stamp.y,red)
      }
    }
  }
  function halo(c,d,s) {
    if(s==='enter'||s==='relocate') {
      for(const q of d.refuges) {
        disk(c,q,54,white,1,true)
        disk(c,q,46,mint,.86)
        arrow(c,at(q,-tau/4,98),at(q,-tau/4,58))
      }
      return
    }
    const a=d.anchor
    if(d.clock-d.curtain<.46&&!G.Settings.get('reduceMotion')) {
      c.fillStyle='#fff6bb88'
      c.fillRect(a.x-510+2200*(d.clock-d.curtain),a.y-700,62,1400)
    }
    if(s==='inner'||s==='burn') {
      c.beginPath();c.arc(a.x,a.y,290,0,tau);c.moveTo(a.x+92,a.y);c.arc(a.x,a.y,92,0,tau,true)
      c.fillStyle='#fb3f5850';c.fill();edge(c,red)
      if(s==='inner') disk(c,a,290-198*d.k,gold)
    }
    if(s==='outer') disk(c,a,132,red,1,true)
    if(['wave','echoWave','echoTell'].includes(s)) disk(c,a,d.wave,red)
    for(const f of d.shards) {
      const l={from:f,to:at(a,f.a,276),width:76}
      lane(c,l,mint)
      arrow(c,at(a,f.a,124),at(a,f.a,206))
      c.save();c.translate(f.x,f.y);c.rotate(f.a)
      c.beginPath();c.moveTo(-16,0);c.lineTo(0,-26);c.lineTo(16,0);c.lineTo(0,26);c.closePath()
      c.fillStyle=ink;c.fill();edge(c,white,4);c.restore()
      if(d.second&&!d.locked) disk(c,f,32,gold)
    }
  }
  const drawPlan={goldwind:riders,'high-gale':birds,'nine-locks':vault,'four-winds':judge,halo}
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
    drawPlan[d.profile.plan](c,d,s.name)
    const p=d.p
    if(dist(p,d.anchor)>Math.min(w,h)*.44) {
      const a=angle(p,d.anchor)
      arrow(c,at(p,a,90),at(p,a,145),white)
    }
    c.restore()
    if(!s.call) return
    c.save();c.resetTransform()
    const scale=Math.min(w/490,h/560,h>w?1.4:1.16)
    const top=d.st.arena ? .23 : h>w ? .293 : .234
    c.translate(w/2,h*top)
    c.scale(scale,scale)
    c.font='900 25px Nunito, sans-serif'
    c.textBaseline='middle';c.textAlign='center'
    const size=Math.max(236,c.measureText(s.call).width+104)
    const col=s.name==='exposed'?mint:d.second?'#ffb678':gold
    c.beginPath();c.roundRect(-size/2,-24,size,48,11)
    c.fillStyle='#100b20f5';c.fill();edge(c,col,2)
    c.fillStyle=white;c.fillText(s.call,-30,-2)
    c.font='900 21px Nunito, sans-serif'
    c.fillStyle=col;c.fillText(d.remaining.toFixed(1),size/2-36,-2)
    c.fillRect(-size/2+12,15,(size-24)*(1-d.k),4)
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
  return {draw,badge,attachment}
})()
