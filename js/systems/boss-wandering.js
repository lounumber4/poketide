// The five visitors use the same leased floor on every plane. All props,
// displacements and pending strikes live on the foreground encounter.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,tau=2*pi,sides=[-1,1]
  const move=(b,q)=>Object.assign(b,pos(q))
  const line=(from,to,width)=>({from,to,width})
  const on=(p,l)=>G.Combat.segment(l.from,l.to,p,l.width)
  const ring=(q,r,col='#67ffdb')=>G.FX.impact.ring(q.x,q.y,6,r,col,.32,4)
  const impact=d=>d.sound(d.cue||'enter',true)
  const radius=(d,r)=>Math.min(r,(d.st.arena?.bounds.y??Infinity)-12)
  function register(name,plan) {
    E.register(name,{art:G.WanderingArt,framing:{height:936,offset:68},wordless:true,
      holdOnWarning:true,pad:186,noRush:()=>true,restore:plan.enter,...plan})
  }
  function drift(p,a,n) {
    if(!G.BossItems.is(p,'keel')) G.World.move(p,n*Math.cos(a),n*Math.sin(a))
  }
  function blink(d,body,to,done) {
    d.blink={body,to,at:d.clock+.16}
    d.go('blink',.16,'teleport_out','',()=>{
      move(body,to)
      body.trailPoints.length=0
      d.blink.at=d.clock
      done()
    })
  }

  // Pellithorn. Each setting opens its own aisle. Extra hits only add
  // petals, leaving the original shot and its damage intact.
  function seats(d) {
    return sides.map(i=>at(at(d.anchor,up,64),0,i*Math.min(128,(d.half??190)-30)))
  }
  function table(d) {
    d.half=190
    d.plates=sides.map(i=>({...at(d.anchor,0,108*i),petals:0}))
    d.seat=0
    d.course=d.cut=d.blink=null
  }
  function chairs(d) {
    const {p,anchor:o}=d,x=p.x,y=p.y
    p.x=o.x+G.U.clamp(x-o.x,p.r-d.half,d.half-p.r)
    p.y=o.y+G.U.clamp(y-o.y,p.r-150,150-p.r)
    return p.x!==x||p.y!==y
  }
  function setting(d,i) {
    const q=d.plates[i]
    d.course=q
    d.go('bow',d.second?1.52:1.82,'channel','',()=>{
      d.half=G.U.clamp(d.half+(q.eaten?26:-26),122,190)
      chairs(d)
      if(d.second&&i===d.seat) setting(d,1-i)
      else d.gap()
    },()=>{
      if(q.eaten) return
      q.petals=Math.max(q.petals,Math.min(3,Math.floor(d.elapsed/.39)))
      if(dist(d.p,q)<=34) {
        q.eaten=true
        ring(q,48)
        impact(d)
      }
    })
  }
  function banquet(d,i,clean) {
    const q=d.plates[i],body=d.bodies[i]
    const a=i?pi:0
    d.cut={q,a,half:55*pi/180,inner:92,r:260,aisle:q.eaten?45:0}
    blink(d,body,q,()=>{
      d.go('banquet',d.second?1.08:1.2,'windup','',()=>{
        const {inner,r,half,aisle}=d.cut,p=d.p
        const n=dist(p,q),safe=aisle&&Math.abs(p.y-q.y)<=aisle
        impact(d)
        ring(q,inner,'#ff5269')
        if(!safe&&n>=inner-p.r&&n<=r+p.r&&Math.cos(angle(q,p)-a)>=Math.cos(half)) d.hit()
        clean=clean&&safe
        d.cut=null
        if(d.second&&i===d.seat) {
          const other=d.bodies[1-i]
          move(body,other)
          move(other,q)
          return banquet(d,1-i,clean)
        }
        d.seat=1-d.seat
        if(clean) d.solve()
        else d.gap()
      },null,1)
    })
  }
  register('crooked-feast',{
    layout:seats,preview:table,contain:chairs,
    enter(d) {table(d);d.cage=190;E.contain(d.p)},
    dispose(d) {d.plates=[];d.course=d.cut=d.blink=null},
    transform(d) {d.course=d.cut=d.blink=null;d.place()},
    facing:(d,b)=>angle(b,d.anchor),
    onHit(d,m,shot) {
      const q=d.course
      if(d.stage.name!=='bow'||!shot||shot.orb||m.ultHits||q.eaten||q.petals>=3) return
      q.petals++
      G.FX.impact.line(shot.x,shot.y,q.x,q.y,'#fff3b9',3)
    },
    a(d) {
      d.place()
      for(const q of d.plates) {q.eaten=false;q.petals=0}
      setting(d,d.seat)
    },
    b(d) {d.course=null;banquet(d,d.seat,true)}
  })

  // Neruvain. Only voluntary distance counts toward a knot or a rewind.
  // Resolve an empty script before selecting a glyph or starting a blink.
  function weather(d) {
    d.heading=d.p.steering??0
    d.wind=d.heading+pi/2
    d.windEnd=d.clock+3
    d.knots=1
    d.queue=[]
    d.thread=d.blink=null
  }
  function tie(d) {
    d.knots=1
    d.travel=d.back=d.stroke=0
    d.direction=null
    d.go('knot',2.05,'channel','',()=>d.gap(),()=>{
      const p=d.p,a=p.steering
      if(!p.walked||a==null) return
      d.heading=a
      if(d.direction==null) d.direction=a
      const dot=Math.cos(a-d.direction)
      if(dot<-.65&&d.stroke>=36) {
        d.back-=p.walked*dot
        if(d.back>=36) {
          d.knots=Math.max(0,d.knots-2)
          ring(p,49)
          d.direction=a
          d.back=d.stroke=d.travel=0
          if(!d.knots) d.solve()
        }
      } else {
        if(dot<.65) d.stroke=d.travel=0
        d.direction=a
        d.back=0
        d.stroke+=p.walked
        d.travel+=p.walked
        if(d.travel>=72) {
          d.knots=Math.min(3,d.knots+1)
          d.travel-=72
        }
      }
    })
  }
  function discharge(d) {
    const q=d.queue[0]
    if(!q) return d.solve()
    d.go('script',1.04,'windup','',()=>{
      impact(d)
      if(q.line) {
        const {from,to,width}=q.line
        G.FX.impact.line(from.x,from.y,to.x,to.y,'#9deaff',width)
        if(on(d.p,q.line)) d.hit()
      } else {
        ring(q,q.r,'#ff5269')
        if(dist(d.p,q)<=q.r+d.p.r) d.hit()
      }
      d.thread=null
      d.queue.shift()
      if(d.queue.length) discharge(d)
      else d.gap()
    },()=>{
      if(!d.thread||!d.p.walked||!on(d.p,d.thread)) return
      ring(d.queue.pop(),48)
      d.thread=null
      if(!d.queue.length) d.solve()
    },1)
  }
  function script(d) {
    if(!d.knots) return d.solve()
    const p=pos(d.p),a=d.heading
    const frost=line(fit(at(p,a,-170)),fit(at(p,a,170)),36)
    const ember=at(p,a,100)
    // Keep the far glyph and the blinking caster inside the cleared court.
    const far=dist(ember,d.anchor)>230?at(d.anchor,angle(d.anchor,ember),230):ember
    d.queue=[{...p,r:48},{...mix(frost.from,p,.62),line:frost},
      {...fit(far,64),r:64}].slice(0,d.knots)
    if(!d.second||d.queue.length===1) return discharge(d)
    d.queue.reverse()
    d.thread=line(pos(d.queue[0]),pos(d.queue[1]),14)
    const q=fit(d.queue[0],70)
    q.y=Math.max(d.anchor.y-108,q.y)
    blink(d,d.owner,q,()=>discharge(d))
  }
  register('broken-sky',{
    layout:d=>[at(d.anchor,up,92)],preview:weather,
    approach(d) {if(d.p.steering!=null) d.wind=d.p.steering+pi/2},
    enter(d) {d.heading=d.wind-pi/2;d.windEnd=d.clock+3},
    restore:weather,transform:weather,
    dispose(d) {d.queue=[];d.thread=d.blink=null},
    tick(d,dt) {
      if(d.stage.name!=='relocate'&&d.clock<d.windEnd) drift(d.p,d.wind,36*dt)
    },
    a:tie,b:script
  })

  // Sidereal Titan. Work in coordinates along the current axis. Both
  // gravity and the cutting rails leave the strip and the two eyes calm.
  function align(d,a) {
    d.axis=a
    d.wells=sides.map(i=>at(d.anchor,a,96*i))
  }
  function binary(d) {
    align(d,d.second?pi/2:0)
    d.push=0
    d.rails=[]
    d.pivot=d.charged=false
    d.pullEnd=d.clock+3
  }
  function offset(d) {
    const {p,anchor:o,axis:a}=d
    return (p.x-o.x)*Math.cos(a)+(p.y-o.y)*Math.sin(a)
  }
  function calm(d) {
    return Math.abs(offset(d))<=36||d.wells.some(q=>dist(d.p,q)<=38)
  }
  function rays(d,k) {
    d.rails=d.wells.map((q,i)=>{
      const a=d.axis+(i?0:pi)+sides[i]*(k-.5)*100*pi/180
      return line(q,at(q,a,210),34)
    })
  }
  function polar(d) {
    rays(d,0)
    d.go('rail',1.18,'windup','',()=>{
      let hit=false
      impact(d)
      d.go('sweep',1.56,'charge','',()=>{d.rails=[];d.gap()},k=>{
        rays(d,k)
        if(!hit&&!calm(d)&&d.rails.some(l=>on(d.p,l))) {hit=true;d.hit()}
      },2)
    },null,2)
  }
  function transfer(d) {
    d.push=1-d.push
    const start=d.wells[d.push],goal=d.second?d.wells[1-d.push]:d.anchor
    d.charged=false
    function collect() {
      if(!d.charged&&dist(d.p,start)<=38) {
        d.charged=true
        ring(start,52)
      }
      if(d.charged&&(d.second?dist(d.p,goal)<=38:Math.abs(offset(d))<=36)) {
        ring(goal,82)
        d.charged=false
        d.solve()
      }
    }
    d.go('tilt',.9,'windup','',()=>{
      impact(d)
      d.go('mass',d.second?3.25:2.35,'channel','',()=>{
        ring(d.anchor,250,'#ff5269')
        d.hit()
        d.charged=false
        d.gap()
      },collect,1)
    },collect)
  }
  register('wandering-axis',{
    layout:d=>[pos(d.anchor)],preview:binary,enter:binary,dispose:binary,
    transform(d) {binary(d);align(d,0);d.pivot=true;d.pullEnd=0},
    tick(d,dt) {
      const s=d.stage.name
      if((s!=='mass'&&d.clock>=d.pullEnd)||s==='relocate'||s==='exposed'||calm(d)) return
      const i=offset(d)>0?1:0
      drift(d.p,angle(d.p,d.wells[i]),(s==='mass'&&i===d.push?-54:54)*dt)
    },
    a(d) {
      if(!d.pivot) return polar(d)
      d.pivot=false
      d.go('pivot',1.05,'split','',()=>{align(d,pi/2);polar(d)},k=>align(d,k*pi/2))
    },
    b:transfer
  })

  // Firmament Titan. The next legal pads glow, including both substitutes
  // for the hollow middle. A center crossing and a matching cast each buy
  // at most one step, independently of the number of hits in the volley.
  const colors='wubrg'
  function prism(d) {
    d.fence=radius(d,218)
    d.pads=Array.from(colors,(color,i)=>{
      const a=up+pi/5+i*tau/5
      return {...at(d.anchor,a,96),a,color}
    })
    d.borrowed=-1
    d.turn=0
    d.row=[]
    d.choices=[]
    d.progress=0
    d.spark=d.banked=d.center=false
  }
  function court(d) {
    prism(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  function borrow(d) {
    const i=d.pads.findIndex(q=>dist(d.p,q)<=31)
    if(i<0||i===d.borrowed) return
    d.borrowed=i
    ring(d.pads[i],39)
  }
  function sector(d) {
    if(dist(d.anchor,d.p)<12) return -1
    return Math.floor(((angle(d.anchor,d.p)-up+tau)%tau)*5/tau)
  }
  function choices(d) {
    d.choices=d.second&&d.progress===1?[0,1,2,3,4].filter(i=>!d.row.includes(i)):[d.row[d.progress]]
  }
  function read(d) {
    d.row=(d.second?[1,4,2]:[1,3]).map(i=>(i+d.turn)%5)
    d.turn++
    d.progress=0
    d.spark=d.banked=d.center=false
    let inside=dist(d.p,d.anchor)<=26
    choices(d)
    function finish() {
      d.spark=false
      d.choices=[]
      d.gap()
    }
    d.go('prism',d.second?4.6:3.35,'channel','',finish,()=>{
      const center=dist(d.p,d.anchor)<=26
      const step=d.choices.some(i=>dist(d.p,d.pads[i])<=31)
      const wild=center&&!inside&&!d.center
      inside=center
      if(!step&&!wild&&!d.spark) return
      if(!step&&wild) d.center=true
      else if(!step) d.spark=false
      ring(d.p,42)
      impact(d)
      if(++d.progress===d.row.length) return finish()
      choices(d)
    })
  }
  function spend(d) {
    const complete=d.progress===d.row.length
    d.go('starfall',complete?.6:1.17,'windup','',()=>{
      impact(d)
      for(const i of d.row) ring(d.pads[i],56,complete?'#67ffdb':'#ff5269')
      if(complete) return d.solve()
      const i=sector(d)
      if(i<0||d.row.includes(i)) d.hit()
      d.gap()
    },null,complete?0:d.row.length)
  }
  register('last-sky',{
    layout:d=>[at(d.anchor,up,118)],preview:prism,approach:borrow,
    enter(d) {
      d.cage=d.fence
      E.contain(d.p)
      d.go('rain',1.42,'windup','',()=>{
        impact(d)
        if(d.borrowed<0||sector(d)!==d.borrowed) d.hit(true,true)
        d.ready()
      },()=>borrow(d),1)
    },
    restore:court,transform:court,dispose:prism,
    onHit(d,m) {
      if(d.stage.name!=='prism'||d.banked||m.ultHits||m.indirect) return
      if(d.row.some(i=>d.pads[i].color===m.type)) d.spark=d.banked=true
    },
    a:read,b:spend
  })

  // Othruun. The angular opening is recomputed from an 82-unit chord at
  // the moving centerline. Drawing and collision share the same bearings.
  function moons(d) {
    d.fence=radius(d,242)
    d.moons=[...sides.map(i=>at(d.anchor,0,i*84)),at(d.anchor,pi/2,124)]
    d.turn=0
    d.belt=d.void=d.saved=d.lost=d.shadow=null
    d.charged=false
  }
  function pair(d) {
    const a=++d.turn*pi/4
    d.moons=sides.map(i=>at(d.anchor,a,124*i))
    d.belt=d.saved=d.lost=d.shadow=null
    d.charged=false
  }
  function resetSky(d) {
    moons(d)
    pair(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  function opening(d,r) {
    d.belt.r=r
    d.belt.half=Math.asin(41/r)
  }
  function belt(d,returning=false) {
    const {anchor:o,p}=d
    const gaps=(returning?[d.lost]:d.moons).map(q=>angle(o,q)).sort((a,b)=>a-b)
    const b=d.belt={gaps,returning}
    const from=returning?82:212,to=returning?212:82
    opening(d,from)
    function finish() {
      if(returning) {pair(d);d.gap()}
      else d.gap()
    }
    d.go(returning?'return':'belt',returning?1.5:1.18,'windup','',()=>{
      let previous=dist(o,p)-from
      impact(d)
      d.go(returning?'outward':'inward',130/68,'charge','',finish,k=>{
        opening(d,from+(to-from)*k)
        const now=dist(o,p)-b.r,cross=now*previous<=0
        previous=now
        if(b.spent||Math.abs(now)>16&&!cross) return
        if(!gaps.some(a=>Math.cos(angle(o,p)-a)>=Math.cos(b.half))) {
          b.spent=true
          d.hit()
        } else if(cross) {
          b.spent=true
          ring(p,56)
          if(returning) {pair(d);d.solve()}
          else d.charged=true
        }
      },1)
    })
  }
  function eclipse(d) {
    const {p,anchor:o,moons:[a,b]}=d
    d.charged=false
    d.lost=d.saved===a?b:d.saved===b?a:dist(a,p)>dist(b,p)?a:b
    d.shadow=line(d.lost,at(o,angle(o,d.lost),d.fence),84)
    d.go('eclipse',1.32,'windup','',()=>{
      const safe=d.saved&&dist(d.saved,p)<=62||on({...pos(p),r:0},d.shadow)
      impact(d)
      ring(d.lost,80,'#ff5269')
      d.moons=d.moons.filter(q=>q!==d.lost)
      d.shadow=null
      if(!safe) d.hit()
      if(d.second) return belt(d,true)
      pair(d)
      if(safe) d.solve()
      else d.gap()
    },null,1)
  }
  function deposit(d) {
    if(!d.second) d.belt=null
    if(!d.charged) return eclipse(d)
    d.go('deposit',2.25,'channel','',eclipse,()=>{
      const q=d.moons.find(q=>dist(q,d.p)<=44)
      if(q) {
        d.saved=q
        ring(q,62)
        eclipse(d)
      }
    })
  }
  register('between-suns',{
    wipe:true,layout:d=>[at(d.anchor,up,70)],preview:moons,
    // The left pad saves the left moon. Otherwise the right one survives.
    sacrifice:d=>dist(d.p,d.moons[0])<=44?1:0,
    enter(d) {
      d.cage=d.fence
      E.contain(d.p)
      E.wipe()
      impact(d)
      const lost=d.moons.splice(d.plan.sacrifice(d),1)[0]
      d.void={...lost,until:d.clock+4}
      ring(lost,50,'#ff5269')
    },
    restore:resetSky,transform:resetSky,dispose:moons,
    speed:d=>d.void&&d.clock<d.void.until&&dist(d.void,d.p)<=50?.75:1,
    tick(d) {
      if(d.stage.name!=='relocate'&&!d.owner.exposed)
        d.owner.x=d.anchor.x+Math.sin(d.clock*.65)*48
    },
    a:belt,b:deposit
  })
})()
