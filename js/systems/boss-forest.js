// Elderwood Forest. The arena lease, damage budget, phase handoff and
// shared bodies belong to Encounters. Props never enter the enemy list.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const move=(o,q)=>Object.assign(o,pos(q))
  const line=(from,to,width)=>({from:pos(from),to:pos(to),width})
  const on=(q,l)=>G.Combat.segment(l.from,l.to,q,l.width)
  const ring=(p,r,col='#67ffdb')=>G.FX.impact.ring(p.x,p.y,5,r,col,.32,4)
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
  const A=G.EncounterActions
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

  // The queen drops exploding blossoms and scythes through their wake.
  function bloom(d) {
    const petals=d.second?[-1,0,1]:[0,1]
    const a=angle(d.owner,d.p)+pi/2
    A.attack(d,'bloom',d.second?.84:1,petals.map(i=>A.blast(at(d.p,a,i*122),48)))
  }
  register('orchard',{
    layout:d=>[at(d.anchor,up,108)],enter(){},
    tick(d,dt) {
      if(['ready','gap','bloom','recover'].includes(d.stage.name)) {
        const q=at(d.points[0],0,Math.sin(d.clock*2)*(d.second?130:96))
        move(d.owner,mix(d.owner,q,Math.min(1,dt*5)))
      }
    },
    a:bloom,
    b(d) {
      const p=d.p,a=angle(d.owner,p)
      const blades=sides.map(i=>{
        const v=a+i*.62
        return line(at(p,v,-164),at(p,v,164),38)
      })
      A.attack(d,'sickle',d.second?.78:.96,blades,{flight:'harvest',duration:.54})
    }
  })

  // Three linked heads recoil to their perches between the bite and spit.
  function triangle(d) {
    return [0,1,2].map(i=>at(d.anchor,up+(d.second?pi/3:0)+i*2*pi/3,130))
  }
  function prune(d) {
    d.blink=null
    d.reforming=false
    d.fence=radius(d,226)
  }
  function root(d) {
    prune(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  function bite(d) {
    const heads=d.second?d.bodies:d.bodies.slice(1)
    const lanes=heads.map(b=>A.line(b,d.p,42,b))
    A.attack(d,'bite',d.second?.94:1.08,lanes,{flight:'snap',duration:.34})
  }
  register('briar-pass',{
    layout:triangle,preview:prune,dispose:prune,restore:root,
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
    tick(d,dt) {
      const s=d.stage.name
      if(s==='phase2_burst')
        for(const [i,b] of d.bodies.entries()) move(b,mix(d.oldPoints[i],d.anchor,d.k))
      if(s==='split'||s==='uncoil')
        for(const [i,b] of d.bodies.entries()) move(b,mix(d.anchor,d.points[i],d.k))
      if(s==='gap'||s==='seed')
        for(const [i,b] of d.bodies.entries()) move(b,mix(b,d.points[i],Math.min(1,dt*13)))
    },
    a(d) {
      if(!d.reforming) return bite(d)
      d.reforming=false
      d.blink={body:d.owner,at:d.clock+.16}
      d.go('uncoil',.42,'split','',()=>{d.place();d.blink=null;bite(d)})
    },
    b(d) {
      const p=d.p,v=angle(d.anchor,p)+pi/2
      const seeds=[A.blast(p,54)]
      if(d.second) for(const i of sides) seeds.push(A.blast(at(p,v,i*118),42))
      A.attack(d,'seed',d.second?.9:1.04,seeds,{pose:'channel'})
    }
  })

  // The Walking Earthquake. Lock every branch before launch. A new
  // obstruction may cancel a leg, never reroute it through safe floor.
  function stampede(d) {
    d.columns=sides.map(i=>{
      const q=at(d.anchor,pi/2,86*i)
      return line(at(q,0,-160),at(q,0,160),84)
    })
    d.stumps=d.columns.map(l=>l.to)
    d.course=[]
    d.prints=[]
    d.dust=null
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
        E.wipe(e=>on(e,r))
        if(!hit&&on(d.p,r)) {hit=true;d.hit()}
      }
      function finish() {
        d.dust=null
        d.prints=tracks.flat().reverse()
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
    // Erupt back along the locked tracks, at most three live prints.
    const stride=.34,wind=d.second?.86:.98
    d.prints.forEach((q,i)=>q.at=wind+i*stride)
    let caught=false
    // Follow the quake back toward the runner while the prints erupt.
    // Only the red prints can hit on the return.
    const start=pos(d.owner),near=fit(at(d.p,angle(d.p,start),74),60)
    function stumble() {
      if(caught) return d.gap()
      // Stagger back into melee reach on a clean dodge.
      const from=pos(d.owner),to=fit(at(d.p,angle(d.p,from),56),56)
      d.go('bogged',.36,'charge','',()=>d.solve(),k=>move(d.owner,mix(from,to,k)))
    }
    d.go('afterstep',d.prints.at(-1).at+.12,'channel','',stumble,()=>{
      move(d.owner,mix(start,near,Math.min(1,d.elapsed/.76)))
      for(const q of d.prints) if(!q.spent&&d.elapsed>=q.at) {
        q.spent=true
        impact(d)
        ring(q,52,'#ff5269')
        if(dist(q,d.p)<=52+d.p.r) {caught=true;d.hit()}
      }
    },Math.min(3,d.prints.length))
    d.wind=wind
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

  // Stone Shepherd. A stationary thrower in a solid circular court.
  function ridge(d) {d.fence=radius(d,228)}
  function raise(d) {
    ridge(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  register('walking-cairn',{
    layout:d=>[at(d.anchor,up,122)],preview:ridge,enter:raise,transform:raise,
    a(d) {
      const q=d.owner,a=angle(q,d.p)
      A.attack(d,'rake',d.second?1.06:1.2,[A.arc(q,a,.72,194)])
    },
    b(d) {
      const o=d.owner,a=angle(o,d.p)
      const rocks=(d.second?[-1,0,1]:[0,1]).map(i=>{
        const q=at(o,a+pi/2,i*132)
        return line(q,at(q,a,386),60)
      })
      A.attack(d,'roll',d.second?.94:1.1,rocks,{flight:'avalanche',duration:.72})
    }
  })
})()
