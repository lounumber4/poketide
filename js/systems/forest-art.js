// Forest floor. Hatched crimson is a damaging footprint, gold counts down,
// and a double mint rim marks a safe approach or a physical interaction.
G.ForestArt=(()=>{
  const {at,angle,dist,mix}=G.Encounters
  const {edge,disk,lane,chevron,glow}=G.PlainsArt
  const pi=Math.PI,tau=2*pi,up=-pi/2,sides=[-1,1],zero={x:0,y:0}
  const ink='#0b1b29',pine='#104b42',leaf='#88d63d',mint='#67ffdb',gold='#ffcf54'
  const white='#fffbe1',red='#ff455a',clay='#ae5936',slate='#53657b',stone='#b6c5be'
  const still=()=>G.Settings.get('reduceMotion')
  const time=d=>still()?0:d.clock
  function fill(c,col,rim,w=2) {
    c.fillStyle=col;c.fill();edge(c,rim,w)
  }
  function path(c,points) {
    c.beginPath()
    for(const q of points) c.lineTo(q.x,q.y)
  }
  function stroke(c,a,b,col,w=3) {
    path(c,[a,b]);edge(c,col,w)
  }
  function dot(c,q,r,col,rim=white,w=2) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);fill(c,col,rim,w)
  }
  function hatch(c,q,r) {
    c.save()
    c.fillStyle='#f8294e60';c.fill();edge(c,red,4);c.clip()
    c.beginPath()
    for(let x=-2*r;x<=2*r;x+=20) {
      c.moveTo(q.x+x-r,q.y+r);c.lineTo(q.x+x+r,q.y-r)
    }
    c.strokeStyle='#ff976e91';c.lineWidth=5;c.stroke()
    c.restore()
  }
  function blast(c,q,r,k) {
    c.beginPath();c.arc(q.x,q.y,r,0,tau);hatch(c,q,r)
    disk(c,q,r+6,white,k)
  }
  function warn(c,l,k,size=10) {
    lane(c,l)
    const a=angle(l.from,l.to)
    const n=Math.max(2,Math.floor(dist(l.from,l.to)/46))
    for(let i=1;i<=n;i++) chevron(c,mix(l.from,l.to,i/(n+1)),a,white,size)
    if(k!=null) disk(c,l.to,l.width/2+4,gold,k)
  }
  function beacon(c,q,r) {
    glow(c,q,r)
    for(let i=0;i<4;i++) chevron(c,at(q,i*pi/2,r+10),i*pi/2+pi,mint,7)
  }
  function frond(c,q,a,r,col=leaf) {
    c.save();c.translate(q.x,q.y);c.rotate(a)
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(.46*r,-.53*r,r,0)
    c.quadraticCurveTo(.46*r,.53*r,0,0)
    fill(c,col,pine,1.5)
    c.beginPath();c.moveTo(0,0);c.lineTo(r*.75,0)
    c.lineWidth=1.5;c.strokeStyle=white;c.stroke()
    c.restore()
  }
  function sprout(c,q,col=leaf) {
    for(const i of sides) frond(c,q,up+i*.81,19,col)
  }
  function fence(c,o,r,slabs=false) {
    disk(c,o,r,slabs?stone:leaf)
    c.save();c.translate(o.x,o.y)
    for(let i=0;i<36;i++) {
      c.rotate(tau/36)
      c.beginPath()
      if(slabs) c.roundRect(r-3,-15,11,30,3)
      else {
        c.moveTo(r,-12);c.lineTo(r+(i%3?12:20),5);c.lineTo(r,12);c.closePath()
      }
      fill(c,slabs?slate:pine,slabs?stone:leaf,1.5)
    }
    c.restore()
  }
  function pack(c,d,s) {
    if(s==='enter') for(const q of d.points) blast(c,q,46,d.k)
    if(s==='flush') {
      const {from:o,a,r,half:h}=d.howl
      c.beginPath();c.moveTo(o.x,o.y);c.arc(o.x,o.y,r,a-h,a+h);c.closePath()
      hatch(c,o,r)
      c.beginPath();c.arc(o.x,o.y,r*d.k,a-h,a+h);edge(c,gold,4)
      for(const i of sides) {
        chevron(c,at(o,a+(h+.21)*i,112),a+i*pi/2,mint,12)
        for(let j=0;j<4;j++) frond(c,at(o,a+i*h,74+37*j),a+i*.32,18)
      }
    }
    if(s==='claim'||s==='pursuit') {
      for(const l of d.lanes) warn(c,l)
      const q=d.bait
      disk(c,q,29,gold,s==='claim'?d.k:1)
      dot(c,q,8,red)
      for(const i of sides) chevron(c,at(q,pi/2,i*47),i*pi/2,mint)
    }
    if(s==='alpha'||s==='plunge') blast(c,d.bait,54,s==='alpha'?d.k:1)
  }
  function hex(c,q,r,col,rim) {
    path(c,Array.from({length:6},(_,i)=>at(q,up+i*pi/3,r)))
    c.closePath();fill(c,col,rim,3)
  }
  function comb(c,q,i,off,t) {
    const col=off?mint:gold
    hex(c,q,24,off?pine:'#935226',col)
    if(!off) {
      c.save();c.translate(q.x,q.y)
      if(i) {
        path(c,[{x:-10,y:-7},{x:0,y:-11},{x:10,y:-7},{x:8,y:4},{x:0,y:12},{x:-8,y:4}])
        c.closePath();fill(c,'#5bacc2',white)
      } else for(const x of [-3,6]) chevron(c,{x,y:0},0,white,7)
      c.restore()
      // A tiny striped drone hovers clear of the pollen track.
      const b=at(q,up,36+3*Math.sin(t*7))
      for(const side of sides) dot(c,at(b,up+side*.8,9),5,'#a4eaf3')
      dot(c,b,7,gold,ink)
      stroke(c,at(b,0,-5),at(b,0,5),ink,2)
    } else sprout(c,at(q,pi/2,6),mint)
  }
  function orchard(c,d,s) {
    const cut=s==='sickle'||s==='harvest'
    if(cut) {
      for(const l of d.stems) {
        if(l.safe) lane(c,l,mint)
        else warn(c,l,null,7)
      }
      if(s==='sickle') {
        for(const l of d.stems) if(!l.safe) {
          const end=at(d.anchor,pi/2,106)
          c.setLineDash([5,9]);stroke(c,l.from,end,red,2);c.setLineDash([])
          chevron(c,mix(l.from,end,.47),angle(l.from,end),gold,9)
        }
        disk(c,d.hub,42,gold,d.k)
      }
    } else for(const q of d.combs) {
      c.setLineDash([8,8])
      stroke(c,q,d.hub,q.off>d.clock?mint:gold,3)
      c.setLineDash([])
    }
    if(s==='pollen'||s==='enter'||s==='ready') {
      const [l,r]=d.combs
      stroke(c,l,r,gold,4)
      for(const k of [.25,.5,.75]) chevron(c,mix(l,r,k),d.destination===0?pi:0,white,7)
    }
    const active=d.catches>0
    if(active) beacon(c,d.hub,36)
    hex(c,d.hub,22,active?pine:clay,active?mint:gold)
    if(active) sprout(c,at(d.hub,pi/2,6),mint)
    else hex(c,d.hub,9,gold,white)
    for(const [i,q] of d.combs.entries()) comb(c,q,i,q.off>d.clock,time(d))
  }
  function briar(c,d,s) {
    const o=d.anchor,r=d.fence
    fence(c,o,r)
    if(!d.open) {
      const a=d.hedge,h=35*pi/180
      c.beginPath();c.arc(o.x,o.y,r,a-h,a+h)
      c.arc(o.x,o.y,r-48,a+h,a-h,true);c.closePath()
      fill(c,pine,leaf,3)
      for(let i=-4;i<=4;i++) {
        const v=a+i*h/5
        frond(c,at(o,v,r-10),v+pi+.2,35,i%2?leaf:mint)
      }
    }
    for(const [i,l] of d.links.entries()) {
      const current=i===d.links.length-1
      if(!l.cut&&(!current||!['graft','bite'].includes(s))) continue
      if(l.cut) {
        if(s!=='exposed') {
          disk(c,l.q,25,mint)
          sprout(c,at(l.q,pi/2,6),mint)
        }
      } else {
        for(const arm of l.arms) {
          if(s==='bite') warn(c,arm,null,8)
          else {
            stroke(c,arm.from,arm.to,pine,15)
            c.setLineDash([6,9]);stroke(c,arm.from,arm.to,leaf,4);c.setLineDash([])
          }
        }
        if(s==='graft') {
          beacon(c,l.q,32)
          disk(c,l.q,39,gold,d.k)
          for(const i of sides) chevron(c,at(l.q,0,i*4),i>0?0:pi,white,10)
        } else disk(c,l.q,31,white,d.k)
      }
    }
    if(s==='seed') {
      blast(c,d.seed,54,d.k)
      for(const i of sides) chevron(c,at(d.seed,0,i*76),i>0?0:pi,mint)
    }
    if(s==='exposed') {
      glow(c,o,46)
      for(const b of d.bodies) stroke(c,o,b,mint,4)
    }
  }
  function stump(c,q) {
    dot(c,q,22,clay,gold)
    dot(c,q,13,'#703920',gold,1.5)
    dot(c,q,4,gold,gold,1)
    frond(c,at(q,up,15),-.67,18)
  }
  function dust(c,q,t) {
    for(let j=0;j<5;j++) {
      const b=at(q,t*2+tau*j/5,24)
      dot(c,b,12+j,'#bc7548',gold,1.5)
    }
    dot(c,q,20,'#f7b151',white)
  }
  function print(c,q,col) {
    c.save();c.translate(q.x,q.y)
    dot(c,{x:0,y:6},10,col,white)
    for(let i=-1;i<=1;i++) {
      c.beginPath()
      c.ellipse(11*i,Math.abs(i)*6-12,4,8,.35*i,0,tau);fill(c,col,white,1.5)
    }
    c.restore()
  }
  function monarch(c,d,s) {
    if(s==='enter'||s==='columns') {
      for(const l of d.columns) {
        warn(c,l,s==='enter'?d.k:1)
        if(s==='columns') dust(c,mix(l.from,l.to,d.k),time(d))
      }
      lane(c,{from:at(d.anchor,0,-160),to:at(d.anchor,0,160),width:78},mint)
      return
    }
    if(['trample','rush','fork'].includes(s)) {
      for(const [i,l] of d.course.entries()) {
        if(s==='fork'&&!i) continue
        warn(c,l,s==='trample'?d.k:1,l.echo?7:14)
        if(l.echo) {
          c.setLineDash([4,10]);stroke(c,l.from,l.to,gold,3);c.setLineDash([])
        }
      }
      if(d.dust) dust(c,d.dust,time(d))
    }
    if(s!=='afterstep'&&s!=='exposed') for(const q of d.stumps) stump(c,q)
    if(s==='afterstep') for(const q of d.prints) {
      if(q.spent&&!q.safe) continue
      const k=G.U.clamp(1-(q.at-d.elapsed)/1.05,0,1)
      if(q.safe) glow(c,q,34)
      else if(k) blast(c,q,52,k)
      print(c,q,q.safe?mint:k?red:clay)
    }
  }
  function block(c,x,y,w,h,col,rim) {
    c.beginPath();c.roundRect(x,y,w,h,4);fill(c,col,rim)
  }
  function slab(c,w,lit,awake,t) {
    c.save();c.translate(w.x,w.y)
    if(awake) for(const i of sides) {
      const q={x:i*11,y:52+i*5*Math.sin(t*13)}
      stroke(c,{x:q.x,y:36},q,stone,7)
      block(c,q.x-8,q.y,16,7,slate,stone)
    }
    block(c,-16,-48,32,96,slate,stone)
    for(let j=-1;j<=1;j++) {
      block(c,-14,31*j-14,28,28,j===0&&lit?pine:slate,j===0&&lit?mint:stone)
      c.fillStyle='#dce9d88c';c.fillRect(-11,31*j-10,20,4)
    }
    if(lit) {
      glow(c,zero,20)
      path(c,[{x:-3,y:-21},{x:4,y:-8},{x:-4,y:4},{x:3,y:19}]);edge(c,mint,4)
    }
    sprout(c,{x:1,y:-45})
    c.restore()
  }
  function cairn(c,d,s) {
    fence(c,d.anchor,d.fence,true)
    if(s==='rake') {
      const l=d.rake
      if(l.far) lane(c,{from:l.to,to:l.far,width:l.width},mint)
      warn(c,l,d.k)
    }
    if(d.walk) {
      c.save();c.globalAlpha*=.85
      const q=d.walk.to,w=d.seam
      c.beginPath();c.rect(Math.min(w.x,q.x)-16,w.y-48,Math.abs(q.x-w.x)+32,96)
      hatch(c,mix(w,q,.5),112)
      chevron(c,mix(w,q,.72),angle(w,q),white,15)
      c.restore()
    }
    if(s==='ram') stroke(c,d.seam,d.owner,mint,7)
    for(const w of d.walls) slab(c,w,w===d.seam&&d.pushable,w===d.seam&&!!d.walk,time(d))
    if(s==='kneel') disk(c,d.seam,34,gold,d.k)
  }
  function boulder(c,d) {
    const q=d.rock
    if(d.pushable) {
      const a=d.roll?.a??angle(q,d.seam)
      if(!d.roll) {
        const behind=at(q,a,-38)
        chevron(c,behind,a,mint,12)
        beacon(c,q,25)
      }
      const to=at(q,a,Math.min(110,dist(q,d.seam)))
      stroke(c,q,to,mint,5)
      chevron(c,to,a,white,9)
    }
    dot(c,q,19,slate,d.pushable?mint:gold,3)
    c.save();c.translate(q.x,q.y);c.rotate(d.roll?time(d)*9:0)
    path(c,[{x:-12,y:-3},{x:-6,y:-11},{x:4,y:-13},{x:11,y:-5},{x:0,y:1}])
    c.closePath();c.fillStyle=stone;c.fill()
    stroke(c,{x:-6,y:9},{x:6,y:6},ink,2);c.restore()
  }
  const painters={69:pack,218:orchard,10:briar,63:monarch,222:cairn}
  function ground(c,d,s,{x,y,w,h}) {
    const o=d.anchor
    c.lineJoin=c.lineCap='round'
    const shade=c.createRadialGradient(o.x,o.y,42,o.x,o.y,457)
    shade.addColorStop(0,'#08212442');shade.addColorStop(.62,'#081b2885');shade.addColorStop(1,'#061127be')
    c.fillStyle=shade;c.fillRect(x,y,w,h)
    if(s==='relocate') return
    if(d.st.arena) {
      const b=d.st.arena.bounds
      c.beginPath();c.rect(-b.x,-b.y,b.x*2,b.y*2);c.clip()
    }
    if(!d.profile.tags.includes('arena-cage')) {
      c.save();c.globalAlpha*=.45
      c.beginPath();c.arc(o.x,o.y,264,0,tau);c.strokeStyle=leaf;c.lineWidth=2;c.stroke()
      c.setLineDash([3,14]);c.beginPath();c.arc(o.x,o.y,270,0,tau);c.lineWidth=5;c.stroke()
      c.setLineDash([])
      for(let j=0;j<16;j++) for(const i of sides) {
        const a=j*pi/8
        frond(c,at(o,a,264),a+i*1.1,23)
      }
      c.restore()
    }
    const q=d.patch
    if(q&&d.clock<q.until) {
      disk(c,q,q.r,'#ed9141',1,true)
      for(let i=0;i<8;i++) sprout(c,at(q,i*pi/4,q.r*.69),gold)
    }
    painters[d.dex](c,d,s)
  }
  function front(c,d) {
    const s=d.stage.name
    if(s==='relocate') return
    c.save();c.globalAlpha=G.Settings.get('dangerOpacity')
    c.lineJoin=c.lineCap='round'
    if(d.pad&&(['trample','rush','fork','afterstep'].includes(s)||s==='gap'&&d.cue==='a')) {
      beacon(c,d.pad,34)
      sprout(c,at(d.pad,pi/2,6),mint)
    }
    if(d.rock) boulder(c,d)
    if(d.pollen) {
      const q=d.pollen
      glow(c,q,30,gold)
      for(let j=0;j<6;j++) dot(c,at(q,j*pi/3+time(d)*3,14),6,gold,white,1)
      dot(c,q,9,white,gold)
    }
    c.restore()
  }
  function draw(c,d,s) {
    if(s==='exposed') {
      const q=d.owner
      for(const i of sides) frond(c,at(q,0,i*12),i<0?pi-.33:.33,28,mint)
    }
  }
  function attachment(c,d,b,p,rise) {
    const open=b.exposed,t=time(d),h=b.bodyH,k=still()?1:d.k
    const wind=p.state==='windup',s=d.stage.name
    const col=open?mint:d.second?'#ff9858':gold
    c.save();c.lineJoin=c.lineCap='round'
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(b.x,b.y-rise-h*(open?.3:.6))
    c.scale(b.anim.lastFlip?-1:1,1)
    if(open) c.rotate(.48)
    switch(d.dex) {
      case 69:
        for(let j=-1;j<=1;j++)
          frond(c,{x:-h*.21,y:0},pi+j*.54-(wind?k*.4:0),h*.4,open?mint:leaf)
        if(b===d.bodies[d.leader]) {
          c.translate(0,-h*.5-10+(s==='flush'?-8*k:0))
          path(c,[{x:-14,y:3},{x:-20,y:-15},{x:-7,y:-8},{x:0,y:-21},{x:7,y:-8},{x:20,y:-15},{x:14,y:3}])
          c.closePath();fill(c,col,white,2)
        }
        break
      case 218:
        for(const i of sides) {
          const a=up+i*(open?2.1:wind?1.3*k:.73+.18*Math.sin(t*18))
          frond(c,{x:-h*.16,y:0},a,h*.48,'#f4cf75')
        }
        if(d.second) hex(c,{x:0,y:-h*.48},12,col,white)
        if(b.shield) disk(c,zero,h*.59,'#96deff')
        break
      case 10:
        c.translate(h*.24,h*.19)
        const spitting=s==='seed'&&b===d.bodies[d.links.length-1]
        dot(c,zero,spitting?7+9*k:6,s==='bite'?red:leaf,col)
        break
      case 63:
        for(const i of sides) {
          const q={x:i*h*.27,y:h*.25-(s==='afterstep'?14*(1+Math.sin(t*12)*i):0)}
          frond(c,q,wind?-.65*k:.24,h*.26,col)
        }
        break
      case 222:
        c.translate(h*.38,wind?-h*.27*k:open?h*.29:0)
        c.rotate(wind?k*.77:0)
        block(c,-16,-12,32,24,slate,col)
        for(let i=-1;i<=1;i++) block(c,i*11-5,6,10,16,stone,col)
        break
    }
    c.restore()
  }
  return {ground,front,draw,attachment}
})()
