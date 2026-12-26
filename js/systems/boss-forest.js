// Elderwood Forest. The arena lease, damage budget, phase handoff and
// shared bodies belong to Encounters. Props never enter the enemy list.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const move=(o,q)=>Object.assign(o,pos(q))
  const line=(from,to,width)=>({from:pos(from),to:pos(to),width})
  const on=(q,l)=>G.Combat.segment(l.from,l.to,q,l.width)
  const ring=(p,r,col='#67ffdb')=>G.FX.impact.ring(p.x,p.y,5,r,col,.32,4)
  const strike=l=>G.FX.impact.line(l.from.x,l.from.y,l.to.x,l.to.y,'#fff6da',l.width)
  const impact=d=>d.sound(d.cue||'enter',true)
  function register(name,plan) {
    E.register(name,{art:G.ForestArt,framing:{height:936,offset:72},wordless:true,
      pad:186,holdOnWarning:true,noRush:()=>true,restore:plan.enter,...plan})
  }
  // Preserve warning-time footprints before the crowd is moved aside.
  function mark(d,test) {
    d.marked=new Set(G.EnemyMgr.list.filter(e=>E.ordinary(e)&&test(e)))
  }
  function crush(d) {
    E.wipe(e=>d.marked.has(e)&&e.yielding===d.id)
    d.marked.clear()
    impact(d)
  }
  function push(p,a,n) {
    G.World.move(p,Math.cos(a)*n,Math.sin(a)*n)
  }
  function slow(d) {
    const q=d.patch
    return q&&d.clock<q.until&&dist(d.p,q)<=q.r+d.p.r ? .7 : 1
  }
  // The landscape practice floor can be shallower than a full-size cage.
  const radius=(d,r)=>Math.min(r,(d.st.arena?.bounds.y??Infinity)-12)

  // Call of Three. The crown identifies the howler. Only the other two
  // lock sights, so a sidestep after the snapshot tangles both hunters.
  function pack(d) {
    d.lanes=[]
    d.leader=0
    d.bait=pos(d.anchor)
    d.howl=null
  }
  function alpha(d) {
    d.leader=d.bodies.reduce((i,b,j)=>dist(b,d.bait)<dist(d.bodies[i],d.bait)?j:i,0)
    d.lanes=[]
    d.howl=null
  }
  function claim(d) {
    const target=dist(d.p,d.bait)<=55?pos(d.p):pos(d.bait)
    d.bait=target
    const lead=d.bodies[d.leader]
    d.lanes=d.bodies.filter(b=>b!==lead).map(body=>({...line(body,target,40),body}))
    let caught=false
    const finish=()=>{
      d.lanes=[]
      if(caught) d.gap()
      else {ring(target,68);d.solve()}
    }
    function dive() {
      const from=pos(lead)
      d.go('plunge',.26,'charge','',()=>{
        impact(d)
        if(dist(d.p,target)<=54+d.p.r) {caught=true;d.hit()}
        else d.leader=(d.leader+1)%3
        finish()
      },k=>move(lead,mix(from,target,k)),1)
    }
    d.go('claim',1.12,'windup','',()=>{
      impact(d)
      d.go('pursuit',.44,'charge','',()=>{
        if(d.second) d.go('alpha',.92,'windup','',dive,null,1)
        else finish()
      },k=>{
        for(const l of d.lanes) {
          const last=pos(l.body)
          move(l.body,mix(l.from,target,k))
          E.wipe(e=>G.Combat.segment(last,l.body,e,l.width))
          if(!caught&&G.Combat.segment(last,l.body,d.p,l.width)) {
            caught=true
            d.hit()
          }
        }
      },2)
    },null,2)
  }
  register('first-hunt',{
    wipe:true,
    layout:d=>[at(d.anchor,up,138),...sides.map(i=>({x:d.anchor.x+143*i,y:d.anchor.y+76}))],
    preview(d) {pack(d);mark(d,e=>d.points.some(q=>dist(e,q)<=46+e.r))},
    enter(d) {
      crush(d)
      for(const q of d.points) ring(q,46,'#ff5269')
      if(d.points.some(q=>dist(d.p,q)<=46+d.p.r)) d.hit(true,true)
    },
    restore:pack,dispose:pack,transform:alpha,
    tick(d,dt) {
      const s=d.stage.name
      // Recoil out of the shared impact so all three silhouettes survive
      // the collision and the third landing disk is easy to read.
      if(s==='alpha'||s==='exposed') {
        for(const [i,b] of d.bodies.entries()) {
          if(s==='alpha'&&i===d.leader) continue
          const q=at(d.bait,angle(d.bait,d.points[i]),s==='alpha'?92:66)
          move(b,mix(b,q,Math.min(1,dt*14)))
        }
      } else if(['phase2_burst','recover','gap'].includes(s))
        for(const [i,b] of d.bodies.entries()) move(b,mix(b,d.points[i],Math.min(1,dt*9)))
    },
    facing:(d,b)=>angle(b,d.bait),
    a(d) {
      d.bait=pos(d.anchor)
      const origin=d.bodies[d.leader]
      const a=angle(origin,d.bait)
      d.howl={from:pos(origin),a,r:210,half:pi/3}
      d.go('flush',1.08,'windup','',()=>{
        const inside=q=>dist(q,origin)<=210+q.r&&Math.cos(angle(origin,q)-a)>=.5
        impact(d)
        if(inside(d.p)) {
          d.hit()
          push(d.p,angle(d.p,d.anchor),Math.min(38,dist(d.p,d.anchor)))
        }
        for(const e of G.EnemyMgr.list) if(E.ordinary(e)&&inside(e))
          move(e,at(e,angle(e,d.bait),Math.min(95,dist(e,d.bait))))
        d.howl=null
        d.gap()
      },null,1)
    },
    b:claim
  })

  // Orchard drones carry the traits instead of adding targets to the
  // board. Their linked stems scissor shut about the moving queen cell.
  function orchard(d) {
    d.combs=sides.map(i=>({x:d.anchor.x+i*112,y:d.anchor.y+68,off:0}))
    d.hub=at(d.anchor,up,52)
    d.dir=1
    d.destination=1
    d.hubDir=1
    d.stems=[]
    d.catches=0
    d.pollen=d.patch=null
    if(d.owner) d.owner.shield=0
  }
  function pollen(d,pass) {
    const i=d.dir>0?1:0
    const from=d.combs[1-i],to=d.combs[i]
    d.dir*=-1
    d.pollen=pos(from)
    d.destination=i
    d.go('pollen',d.second?1.32:1.88,'channel','',()=>{
      if(d.pollen) {
        d.patch={...pos(to),r:68,until:d.clock+2}
        d.owner.hp=Math.min(d.owner.maxHp,d.owner.hp+d.owner.maxHp*.01)
      }
      d.pollen=null
      if(d.second&&!pass) pollen(d,1)
      else d.gap()
    },k=>{
      if(!d.pollen) return
      move(d.pollen,mix(from,to,k))
      if(dist(d.p,d.pollen)>30) return
      ring(d.pollen,43)
      d.pollen=null
      d.catches++
      to.off=d.clock+5
      if(i===1) d.owner.shield=0
      impact(d)
    })
  }
  function stems(d,k) {
    d.stems=d.combs.map(q=>{
      const end=mix(q,at(d.anchor,up,-106),k)
      return {...line(end,d.hub,38),safe:d.catches===2||q.off>d.clock}
    })
  }
  function harvest(d) {
    stems(d,0)
    let hit=false
    function check(k) {
      stems(d,k)
      if(d.catches&&dist(d.p,d.hub)<=36) {
        d.owner.shield=0
        d.patch=null
        ring(d.hub,64)
        d.solve()
      }
    }
    d.go('sickle',1.12,'windup','',()=>{
      impact(d)
      d.go('harvest',d.combs[0].off>d.clock ? .88 : .72,'charge','',()=>d.gap(),k=>{
        check(k)
        if(hit||d.owner.exposed) return
        // A clipped stem wins overlaps, including the very tip of the fork.
        if(d.stems.some(l=>l.safe&&on(d.p,l))) return
        if(d.stems.some(l=>on(d.p,l))) {hit=true;d.hit()}
      },2)
    },()=>check(0),2)
  }
  register('orchard',{
    layout:d=>[at(d.anchor,up,108)],preview:orchard,enter:orchard,
    dispose:orchard,transform:orchard,speed:slow,
    tick(d,dt) {
      if(['relocate','exposed'].includes(d.stage.name)) return
      if(d.second) {
        d.hub.x+=45*dt*d.hubDir
        if(Math.abs(d.hub.x-d.anchor.x)>=54) d.hubDir=d.hub.x>d.anchor.x?-1:1
      }
      d.owner.x=d.hub.x
      if(d.stage.name==='pollen'&&d.combs[1].off<=d.clock) d.owner.shield=.08
    },
    a(d) {d.catches=0;d.stems=[];pollen(d,0)},
    b:harvest
  })

  // A single root with three linked hurtboxes. Only the bright junction
  // is cuttable. Severing it draws the sprout onto the clipped stem.
  function triangle(d) {
    return [0,1,2].map(i=>at(d.anchor,up+(d.second?pi/3:0)+i*2*pi/3,130))
  }
  function prune(d) {
    d.links=[]
    d.seed=d.patch=d.blink=null
    d.reforming=false
    d.open=false
    d.hedge=up
    d.fence=radius(d,226)
  }
  function root(d) {
    prune(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  function fence(d) {
    const {p,anchor:o}=d
    const hedge=!d.open&&Math.cos(angle(o,p)-d.hedge)>Math.cos(35*pi/180)
    const r=d.cage-p.r-(hedge?48:0)
    if(dist(o,p)<=r) return false
    move(p,at(o,angle(o,p),r))
    return true
  }
  function graft(d,i) {
    const q=at(d.anchor,0,d.second?sides[i]*36:0)
    const heads=[d.bodies[(i+1)%3],d.bodies[(i+2)%3]]
    const l={q,arms:heads.map(b=>line(b,q,36)),cut:false}
    d.links.push(l)
    d.hedge=angle(d.anchor,d.bodies[i])
    d.go('graft',d.second?1.28:1.52,'channel','',()=>{
      const done=()=>{
        if(d.second&&!i) graft(d,1)
        else d.gap()
      }
      if(l.cut) return done()
      const b=d.owner
      b.hp=Math.min(b.maxHp,b.hp+b.maxHp*.01)
      d.go('bite',.84,'windup','',()=>{
        impact(d)
        l.arms.forEach(strike)
        if(l.arms.some(a=>on(d.p,a))) d.hit()
        done()
      },null,2)
    },()=>{
      if(l.cut||!d.p.walked||dist(d.p,q)>32) return
      l.cut=true
      ring(q,53)
      impact(d)
    })
  }
  function seed(d) {
    const cut=d.links.findLast(l=>l.cut)
    const q=d.seed=pos(cut?.q??d.p)
    d.go('seed',1.1,'windup','',()=>{
      impact(d)
      const hit=dist(d.p,q)<=54+d.p.r
      if(hit) d.hit()
      if(cut) {
        ring(cut.q,74)
        d.open=true
        if(!hit) return d.solve()
      } else d.patch={...q,r:54,until:d.clock+2}
      d.gap()
    },null,1)
  }
  register('briar-pass',{
    layout:triangle,preview:prune,dispose:prune,contain:fence,speed:slow,
    enter(d) {
      root(d)
      for(const b of d.bodies) move(b,d.anchor)
    },
    transform(d) {
      root(d)
      d.oldPoints=d.bodies.map(pos)
      d.points=triangle(d)
      d.reforming=true
    },
    tick(d) {
      const s=d.stage.name
      if(s==='phase2_burst')
        for(const [i,b] of d.bodies.entries()) move(b,mix(d.oldPoints[i],d.anchor,d.k))
      if(s==='split'||s==='uncoil')
        for(const [i,b] of d.bodies.entries()) move(b,mix(d.anchor,d.points[i],d.k))
    },
    a(d) {
      d.links=[]
      d.open=false
      if(!d.reforming) return graft(d,0)
      d.reforming=false
      d.blink={body:d.owner,at:d.clock+.16}
      d.go('uncoil',.54,'split','',()=>{d.place();d.blink=null;graft(d,0)})
    },
    b:seed
  })

  // The Walking Earthquake. Lock every branch before launch. A new
  // obstruction may cancel a leg, never reroute it through the refuge.
  function stampede(d) {
    d.columns=sides.map(i=>{
      const q=at(d.anchor,pi/2,86*i)
      return line(at(q,0,-160),at(q,0,160),84)
    })
    d.stumps=d.columns.map(l=>l.to)
    d.course=[]
    d.prints=[]
    d.pad=d.dust=null
  }
  function clear(l) {
    const steps=Math.ceil(dist(l.from,l.to)/8)
    for(let j=1;j<=steps;j++) {
      const q=mix(l.from,l.to,j/steps)
      if(!G.World.floor(q.x,q.y)) return false
    }
    return true
  }
  function trample(d) {
    const o=d.owner,a=angle(o,d.p)
    const within=(q,pad)=>fit(dist(q,d.anchor)>320?at(d.anchor,angle(d.anchor,q),320):q,pad)
    const fork=within(at(o,a,Math.min(212,Math.max(145,dist(o,d.p)+26))),58)
    const sign=Math.sin(angle(fork,d.anchor)-a)<0?-1:1
    const length=380-dist(o,fork)
    d.stumps=[fork]
    d.course=[line(o,fork,90)]
    for(const side of d.second?[sign,-sign]:[sign]) {
      const l=line(fork,within(at(fork,a+side*pi/4,length),48),90)
      l.echo=side!==sign
      if(clear(l)) d.course.push(l)
    }
    // Use the actual clipped approach in practice. Prefer the inside
    // shoulder, with enough room for both the pad and the runner.
    const heading=angle(o,fork)
    const choices=[.55,.25,0].flatMap(k=>sides.map(i=>
      fit(at(mix(o,fork,k),heading+i*pi/2,104),38)))
    const safe=q=>G.World.floor(q.x,q.y)&&!d.course.some(l=>on({...q,r:35},l))
    const score=q=>dist(q,d.anchor)+(dist(q,at(o,up,o.bodyH*.5))<105?140:0)
    d.pad=choices.filter(safe).sort((a,b)=>score(a)-score(b))[0]
    if(!d.pad) {
      for(let i=0;i<12;i++) {
        const q=at(d.anchor,i*pi/6,148)
        if(safe(q)) {d.pad=q;break}
      }
      if(!d.pad) return d.relocate()
    }
    d.prints=[]
    d.go('trample',1.26,'windup','',()=>{
      const [main]=d.course
      if(!clear(main)) {
        d.course=[]
        d.prints=[pos(o)]
        return d.gap()
      }
      d.course=d.course.filter(l=>l===main||clear(l))
      const legs=d.course.slice(1)
      const tracks=d.course.map(l=>[.4,.92].map(k=>mix(l.from,l.to,k)))
      let hit=false
      function sweep(l,from,to) {
        const r=line(from,to,l.width)
        const prey=E.wipe(e=>on(e,r))
        if(prey) {
          const trail=tracks[d.course.indexOf(l)]
          trail[dist(to,trail[0])<dist(to,trail[1])?0:1].safe=true
        }
        if(!hit&&on(d.p,r)) {hit=true;d.hit()}
      }
      function finish() {
        d.dust=null
        d.prints=tracks.flat().reverse()
        if(d.second) {
          d.prints.sort((a,b)=>dist(b,fork)-dist(a,fork))
          d.prints.push({...fork,safe:true})
        }
        d.gap()
      }
      impact(d)
      d.go('rush',.42,'charge','',()=>{
        if(!legs.length) return finish()
        if(legs.some(l=>l.echo)) d.dust=pos(fork)
        d.go('fork',.4,'charge','',finish,k=>{
          for(const l of legs) {
            const b=l.echo?d.dust:o,last=pos(b)
            move(b,mix(l.from,l.to,k))
            sweep(l,last,b)
          }
        },legs.length)
      },k=>{
        const last=pos(o)
        move(o,mix(main.from,main.to,k))
        sweep(main,last,o)
      },1)
    },null,d.course.length)
  }
  function prints(d) {
    const stride=.36
    d.prints.forEach((q,i)=>q.at=1.05+i*stride)
    const pads=[d.pad,...d.prints.filter(q=>q.safe)]
    d.go('afterstep',d.prints.at(-1).at+.4,'channel','',()=>d.gap(),()=>{
      const pad=pads.find(q=>dist(d.p,q)<=34)
      if(pad) {
        ring(pad,56)
        const from=pos(d.owner),to=fit(at(pad,angle(pad,from),52),48)
        return d.go('bogged',.34,'charge','',()=>d.solve(),k=>move(d.owner,mix(from,to,k)))
      }
      for(const q of d.prints) if(!q.spent&&d.elapsed>=q.at) {
        q.spent=true
        if(q.safe) continue
        impact(d)
        ring(q,52,'#ff5269')
        if(dist(q,d.p)<=52+d.p.r) d.hit()
      }
    },3)
  }
  register('earthquake',{
    wipe:true,layout:d=>[at(d.anchor,0,-160)],
    preview(d) {stampede(d);mark(d,e=>d.columns.some(l=>on(e,l)))},
    enter(d) {
      crush(d)
      let caught=false
      d.go('columns',.9,'channel','',()=>d.ready(),k=>{
        if(!caught&&d.columns.some(l=>dist(d.p,mix(l.from,l.to,k))<=42+d.p.r)) {
          caught=true
          if(d.hit(false,true)) push(d.p,0,48)
        }
      },2)
    },
    restore:stampede,transform:stampede,dispose:stampede,
    a:trample,b:prints
  })

  // Stone Shepherd. The two slabs are encounter geometry, not map tiles.
  // The same rectangles clip the rake, stop feet and catch the roller.
  function slab(q,w,r) {
    return Math.abs(q.x-w.x)<16+r&&Math.abs(q.y-w.y)<48+r
  }
  function court(d) {
    const {p,anchor:o}=d
    let blocked=false
    const r=d.cage-p.r
    if(dist(p,o)>r) {
      move(p,at(o,angle(o,p),r))
      blocked=true
    }
    for(const w of d.walls) if(slab(p,w,p.r)) {
      const x=p.x-w.x,y=p.y-w.y
      if(16-Math.abs(x)<48-Math.abs(y)) p.x=w.x+(x<0?-1:1)*(16+p.r)
      else p.y=w.y+(y<0?-1:1)*(48+p.r)
      blocked=true
    }
    return blocked
  }
  function roller(d) {
    const {p,anchor:o,seam}=d
    const free=q=>dist(o,q)<d.fence-22&&G.World.floor(q.x,q.y)&&!d.walls.some(w=>slab(q,w,22))
    const toward=angle(p,seam)
    for(const center of [p,o]) for(let i=0;i<16;i++) {
      const a=toward+Math.ceil(i/2)*(i%2?-1:1)*pi/8
      const q=at(center,a,60)
      if(free(q)&&free(at(q,angle(q,seam),-35))&&clear(line(q,seam,40))) {
        d.rock=q
        d.roll=null
        return
      }
    }
    d.rock=pos(o)
    d.roll=null
  }
  function ridge(d) {
    d.fence=radius(d,228)
    d.pushable=false
    d.walls=sides.map(i=>({x:d.anchor.x+i*134,y:d.anchor.y+i*22}))
    d.seam=d.walls[d.second?0:1]
    d.rake=d.walk=null
    roller(d)
  }
  function raise(d) {
    ridge(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  function rake(d) {
    const from=d.owner,a=angle(from,d.p)
    d.pushable=true
    d.rake=line(from,at(from,a,334),36)
    for(let n=0;n<=334;n+=2) {
      const q=at(from,a,n)
      if(d.walls.some(w=>slab(q,w,0))) {
        d.rake.far=d.rake.to
        d.rake.to=q
        break
      }
    }
    d.go('rake',1.18,'windup','',()=>{
      impact(d)
      strike(d.rake)
      const beyond=d.rake.far&&dist(d.p,from)>dist(d.rake.to,from)
      if(on(d.p,d.rake)&&!beyond) d.hit()
      d.gap('',(k,dt)=>shepherd(d,dt))
    },(k,dt)=>shepherd(d,dt),1)
  }
  function breakWall(d) {
    const w=d.seam
    ring(w,68)
    d.pushable=false
    d.roll=d.rock=d.walk=null
    if(!d.second) return d.solve()
    const from=pos(w)
    d.go('ram',.46,'charge','',()=>{
      ring(d.owner,89)
      impact(d)
      d.solve()
    },k=>move(w,mix(from,d.owner,k)))
  }
  function shepherd(d,dt) {
    const {rock:q,p,seam:w}=d
    if(!d.roll) {
      if(!G.World.floor(q.x,q.y)||d.walls.some(b=>slab(q,b,18))) return roller(d)
      if(!p.walked||p.steering==null||dist(p,q)>p.r+22||Math.cos(p.steering-angle(p,q))<.3) return
      // Snap to the lit seam when shouldered from the arrow side.
      const a=angle(q,w)
      d.roll={a:Math.cos(p.steering-a)>.48?a:p.steering,left:260}
      impact(d)
    }
    const r=d.roll
    move(q,at(q,r.a,240*dt))
    if(slab(q,w,20)) return breakWall(d)
    if((r.left-=240*dt)<=0||dist(q,d.anchor)>d.cage-19||!G.World.floor(q.x,q.y)||
      d.walls.some(b=>slab(q,b,20))) roller(d)
  }
  function awaken(d) {
    const w=d.seam
    d.walk=line(w,at(w,d.second?0:pi,154),32)
    d.go('kneel',1.52,'channel','',()=>{
      impact(d)
      let hit=false
      d.go('sentinel',2.8,'charge','',()=>{
        raise(d)
        d.gap()
      },(k,dt)=>{
        move(w,mix(d.walk.from,d.walk.to,k))
        if(!hit&&slab(d.p,w,d.p.r+2)) {hit=true;d.hit()}
        E.contain(d.p)
        shepherd(d,dt)
      },1)
    },(k,dt)=>shepherd(d,dt),1)
  }
  register('walking-cairn',{
    layout:d=>[at(d.anchor,up,122)],preview:ridge,enter:raise,transform:raise,contain:court,
    dispose(d) {
      d.walls=[]
      d.pushable=false
      d.rock=d.roll=d.rake=d.walk=d.cage=null
    },
    tick(d) {
      if(d.stage.name==='recover'&&d.stage.elapsed===0) raise(d)
      if(d.rock&&!d.roll&&!G.World.floor(d.rock.x,d.rock.y)) roller(d)
    },
    a:rake,b:awaken
  })
})()
