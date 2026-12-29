// Elderwood Forest. The damage budget, phase handoff and
// shared bodies belong to Encounters. Props never enter the enemy list.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const move=(o,q)=>Object.assign(o,pos(q))
  const line=(from,to,width)=>({from:pos(from),to:pos(to),width})
  const on=(q,l)=>G.Combat.segment(l.from,l.to,q,l.width)
  const impact=d=>d.sound(d.cue||'enter',true)
  function register(name,plan) {
    E.register(name,{art:G.ForestArt,wordless:true,
      pad:186,noRush:()=>true,restore:plan.enter,...plan})
  }
  function push(p,a,n) {
    G.World.move(p,Math.cos(a)*n,Math.sin(a)*n)
  }
  const A=G.EncounterActions
  // The landscape practice floor can be shallower than a full-size cage.
  const radius=(d,r)=>Math.min(r,(d.st.arena?.bounds.y??Infinity)-12)

  // The alpha is the only pack enemy. The spirits have animation and movement
  // state, but no HP, hurtbox, linked owner or entry in either target list.
  function summonPack(d) {
    const rear=angle(d.owner,d.p)
    d.wolves=[-1,0,1].map(side=>({
      ...fit(at(d.p,rear+side*1.16,132),26),side,
      anim:new G.Sprites.Animator(67,d.st.arena?.92:1.18)
    }))
    d.sweep=-.56
    d.nextDart=.45
    impact(d)
  }
  function approach(b,q,step) {
    move(b,mix(b,q,Math.min(1,step/(dist(b,q)||1))))
  }
  function flank(d,w,rear,dt) {
    const bearing=angle(d.p,w)
    const goal=rear+w.side*1.16+1.02*Math.sin(d.sweep)
    // Turn around the runner instead of cutting through on a reversal.
    const turn=Math.atan2(Math.sin(goal-bearing),Math.cos(goal-bearing))
    const a=bearing+G.U.clamp(turn,-.65,.65)
    // Keep the high flank clear of the boss meter on landscape screens.
    const r=(143+13*Math.sin(2*d.sweep+2*w.side))*(1+.22*Math.min(0,Math.sin(a)))
    const q=fit(at(d.p,a,r),26)
    w.anim.dir=G.Sprites.dirFromAngle(angle(w,d.p))
    w.anim.loop('Walk',d.second?1.6:1.22)
    approach(w,q,dt*(d.second?340:265))
  }
  function dart(d,w,dt) {
    const flight=w.dart
    flight.age+=dt
    if(flight.age<0) return
    const last=pos(w),p=d.p
    approach(w,flight.to,dt*flight.speed)
    if(!flight.spent && G.Combat.segment(last,w,p,22)) {
      flight.spent=true
      // Only a rear intercept counts. A crossed-up wolf cannot pull the
      // runner backwards, and a dash passes straight through it.
      const a=angle(p,d.owner)
      if(!p.rush && Math.cos(a-flight.aim)>.65) {
        const motion=p.motion
        const away=-(motion.x*Math.cos(a)+motion.y*Math.sin(a))
        const strength=1-G.U.clamp(away/210,0,.75)
        d.shove={left:.16,speed:(d.second?44:32)*strength/.16}
        G.FX.sparks(p.x,p.y-12,'#a2edff',8,118)
      }
    }
    if(dist(w,flight.to)<1) w.dart=null
  }
  function herd(d,dt) {
    const p=d.p,rear=angle(d.owner,p)
    const interval=d.second?1.52:2.12
    // Five opportunities per orbit give the middle wolf a turn even
    // when a dodge or a phase change shifts the pack's timing.
    d.sweep+=dt*2*pi/(5*interval)
    d.nextDart-=dt
    let best,alignment=.78
    for(const w of d.wolves) {
      w.anim.update(dt)
      if(w.dart) {dart(d,w,dt);continue}
      flank(d,w,rear,dt)
      const r=dist(w,p),score=Math.cos(angle(p,w)-rear)
      if(r>78 && r<172 && score>alignment) {best=w;alignment=score}
    }
    if(d.nextDart<=0 && best && dist(p,d.owner)>66) {
      const aim=angle(best,p),wind=d.second?.36:.44
      best.dart={aim,wind,age:-wind,to:fit(at(p,aim,18),20),speed:d.second?660:560}
      best.anim.loop('Idle')
      d.nextDart=interval
    }
    if(d.shove) {
      const q=d.shove,t=Math.min(q.left,dt)
      if(!p.rush) push(p,angle(p,d.owner),Math.min(t*q.speed,Math.max(0,dist(p,d.owner)-36)))
      q.left-=t
      if(q.left<=0 || p.rush) d.shove=null
    }
  }

  function hunt(d,dt) {
    const o=d.owner,p=d.p
    const closing=d.cue==='a'||d.stage.name==='stalk'
    const a=angle(p,o)+dt*.58*Math.sin(d.clock*2.2)
    const q=fit(at(p,a,closing?82:162),o.r)
    o.anim.loop('Walk',1.25)
    approach(o,q,dt*(dist(o,p)>320?355:d.second?210:175))
  }
  function strike(d,bite) {
    const o=d.owner,p=d.p
    const aim=d.aim=angle(o,p)
    const reach=bite?Math.min(32,Math.max(0,dist(o,p)-52)):G.U.clamp(dist(o,p)-34,18,290)
    const to=fit(at(o,aim,reach),o.r)
    const wind=bite?(d.second?.4:.48):(d.second?.56:.66)
    o.anim.loop('Idle')
    d.go(bite?'bite':'pounce',wind,'windup','',()=>{
      const from=pos(o)
      const travel=bite?.18:Math.max(.2,dist(from,to)/(d.second?640:560))
      let spent=false
      impact(d)
      d.go(bite?'snap':'leap',travel,'charge','',()=>{
        d.aim=null
        d.gap()
      },k=>{
        if(spent) return
        const last=pos(o)
        move(o,mix(from,to,k))
        const jaw=bite?at(o,aim,52*Math.sin(k*pi)):o
        if(G.Combat.segment(last,jaw,p,bite?42:62)) {
          spent=true
          d.hit(bite)
        }
      })
    })
  }
  register('first-hunt',{
    roaming:true,noRush:()=>false,
    layout:d=>[at(d.anchor,-.32,154)],
    preview(d) {d.site.preview[0].anim.scale*=.78},
    enter(d) {
      d.owner.resize(d.owner.scale*.78)
      summonPack(d)
    },
    restore:summonPack,
    transform(d) {
      d.aim=null
      d.nextDart=Math.max(.35,d.nextDart-.6)
    },
    dispose(d) {
      for(const w of d.wolves||[]) {
        if(d.owner.dead) G.FX.sparks(w.x,w.y-22,'#a2edff',12,135)
        w.anim.dispose()
      }
      d.wolves=[]
      d.shove=null
    },
    tick(d,dt) {
      if(!d.owner) return
      herd(d,dt)
      if(['ready','gap'].includes(d.stage.name)) hunt(d,dt)
    },
    a:d=>strike(d,false),
    b(d) {
      if(dist(d.owner,d.p)>112) {
        d.go('stalk',.65,'idle','',()=>strike(d,dist(d.owner,d.p)<=112),(_,dt)=>hunt(d,dt))
      } else strike(d,true)
    }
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
        })
      },k=>{
        const last=pos(o)
        move(o,mix(main.from,main.to,k))
        sweep(main,last,o)
      })
    })
  }
  function prints(d) {
    // Erupt back along the locked tracks, at most three live prints.
    const stride=.34,wind=d.second?.86:.98
    d.prints.forEach((q,i)=>q.at=wind+i*stride)
    let caught=false
    // Follow the quake back toward the runner while the prints erupt.
    // Each boulder breaks on contact with the ground.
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
        A.burst(d,q,52,'stone')
        if(dist(q,d.p)<=52+d.p.r) {caught=true;d.hit()}
      }
    })
    d.wind=wind
  }
  register('earthquake',{
    clearNearby:{radius:106,color:'#ffd682'},layout:d=>[at(d.anchor,0,-160)],
    preview:stampede,
    enter(d) {
      impact(d)
      let caught=false
      d.go('columns',.9,'channel','',()=>d.ready(),k=>{
        if(!caught&&d.columns.some(l=>dist(d.p,mix(l.from,l.to,k))<=42+d.p.r)) {
          caught=true
          if(d.hit(false,true)) push(d.p,0,48)
        }
      })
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
