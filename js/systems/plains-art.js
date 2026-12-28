// Actor ornaments, solid props and the shared attack pass.
G.PlainsArt=(()=>{
  const {at,angle}=G.Encounters
  const tau=2*Math.PI,ink='#100c24',mint='#67ffdb',gold='#ffcf54',white='#fffce1'
  function edge(c,col,width=3) {
    c.lineWidth=width+4;c.strokeStyle=ink;c.stroke()
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  function badge(c,text,x,y,col=white,size=17) {
    c.save()
    c.font='900 '+size+'px Nunito, sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    const width=c.measureText(text).width+20
    c.beginPath();c.roundRect(x-width/2,y-(size+9)/2,width,size+9,7)
    c.fillStyle=ink;c.fill()
    c.strokeStyle=col;c.lineWidth=2;c.stroke()
    c.fillStyle=col;c.fillText(text,x,y+1)
    c.restore()
  }
  function chevron(c,p,a,col,size=10) {
    c.save();c.translate(p.x,p.y);c.rotate(a)
    c.beginPath();c.moveTo(-size,-size);c.lineTo(0,0);c.lineTo(-size,size)
    edge(c,col,4);c.restore()
  }
  // Physical limits of the dock and the banquet table. Anchor the
  // stanchions at the actual hard stop, including in practice.
  function rail(c,o,rx,ry,rope) {
    const wood=rope?'#53536a':'#764525',trim=rope?'#c5b9a3':'#ecc878'
    for(const side of [-1,1]) for(const vertical of [false,true]) {
      const along=vertical?ry:rx
      const post=i=>{
        const u=along*(i/2-1)
        return vertical?{x:o.x+side*rx,y:o.y+u}:{x:o.x+u,y:o.y+side*ry}
      }
      for(let i=0;i<4;i++) {
        const a=post(i),b=post(i+1)
        c.beginPath();c.moveTo(a.x,a.y-7)
        if(rope) c.quadraticCurveTo((a.x+b.x)/2+(vertical?side*9:0),(a.y+b.y)/2+6,b.x,b.y-7)
        else c.lineTo(b.x,b.y-7)
        edge(c,rope?'#baa785':wood,rope?3:9)
        if(!rope) {c.strokeStyle=trim;c.lineWidth=2;c.stroke()}
      }
      for(let i=vertical?1:0;i<=(vertical?3:4);i++) {
        const q=post(i)
        c.fillStyle=ink;c.fillRect(q.x-9,q.y-20,18,26)
        c.fillStyle=wood;c.fillRect(q.x-7,q.y-16,14,20)
        c.fillStyle=trim;c.fillRect(q.x-8,q.y-19,16,6)
        c.fillRect(q.x-8,q.y-8,16,3)
        c.fillStyle=white;c.fillRect(q.x-6,q.y-18,7,2)
      }
    }
  }
  function plate(c,d,f) {
    const current=d.order[d.progress]===f.n
    const rim=f.pressed?white:current?gold:'#a99a89'
    const h=f.pressed?32:5
    c.save();c.translate(f.x,f.y)
    if(f.errorUntil>d.clock) c.translate(Math.sin(d.clock*44)*3,0)
    for(const y of [14,-h]) {
      c.beginPath();c.roundRect(-30,y-19,60,39,7)
      c.fillStyle=y===14?'#453346':current?'#925424':'#685871'
      c.fill();edge(c,rim,3)
    }
    if(f.pressed) {
      c.fillStyle='#524660';c.fillRect(-29,-14,58,33)
      for(const x of [-19,0,19]) {
        c.fillStyle=gold;c.fillRect(x-2,-12,4,32)
      }
    }
    c.font='900 26px Nunito, sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=white;c.fillText(f.n,0,-h+1)
    c.restore()
  }
  function front(c,d) {
    c.save()
    c.lineJoin=c.lineCap='round'
    const s=d.stage.name
    if(d.dex===220&&['keys','blast','deadbolts'].includes(s))
      for(const f of d.plates) plate(c,d,f)
    if(d.plan.radius) {
      for(let i=0;i<32;i++) {
        const a=i*tau/32,q=at(d.anchor,a,d.plan.radius)
        c.save();c.translate(q.x,q.y)
        c.fillStyle='#342639';c.fillRect(-7,-8,14,14)
        c.fillStyle='#ae8558';c.fillRect(-4,-7,5,12)
        c.fillStyle='#764943';c.fillRect(1,-7,5,12)
        c.fillStyle=gold;c.fillRect(-8,-11,16,6)
        c.fillStyle=white;c.fillRect(-6,-11,9,2)
        c.restore()
      }
    }
    d.plan.art?.front?.(c,d,s)
    G.StrikeArt.draw(c,d)
    c.restore()
  }
  function draw(c,d,x,y,w,h) {
    const s=d.stage
    if(!d.owner || s.name==='relocate') {
      for(const [i,q] of d.points.entries()) {
        const b=d.site.preview[i]
        G.Sprites.drawShadow(c,d.dex,q.x,q.y,b.anim.scale)
        b.anim.draw(c,q.x,q.y-92*(1-d.k),{alpha:.82,silhouette:true,pose:G.BossEffects.pose(d,b)})
      }
    }
    if(!s.call && s.name!=='keys') return
    const scale=Math.min(w/490,h/560,h>w?1.4:1.16)
    const top=h*(d.st.arena?.23:h>w?.293:.234)
    c.save();c.resetTransform();c.translate(w/2,top);c.scale(scale,scale)
    badge(c,[s.call,d.remaining.toFixed(1)].filter(Boolean).join('  '),0,0,gold,25)
    c.restore()
  }
  function attachment(c,d,b,p,rise) {
    if(d.dex===17&&['dive','gust'].includes(d.stage.name)) {
      const a=angle(b.trailPoints[0]??b,b)
      c.save();c.translate(b.x,b.y);c.rotate(a)
      for(let i=-1;i<=1;i++) {
        c.beginPath();c.moveTo(-50,19*i-9)
        c.quadraticCurveTo(14,15*i-5,20,15*i+10)
        c.quadraticCurveTo(18,15*i-12,-50,19*i-9)
        c.fillStyle=white;c.fill();c.lineWidth=2;c.strokeStyle=gold;c.stroke()
      }
      c.restore()
    }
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
          G.StrikeArt.stroke(c,h*.18,0,h*.74,h*.17,col,6)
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
        c.beginPath();c.arc(0,-16,10,0,tau);edge(c,col,3)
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
  return {front,draw,badge,attachment,edge,chevron,rail}
})()
