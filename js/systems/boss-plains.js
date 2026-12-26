// Sunlit Plains. Shared geometry drives both the warning and the hit test.
;(()=>{
  const {register,pos,angle,at,dist,mix,fit,ordinary,wipe}=G.Encounters
  const pi=Math.PI,half=pi/2
  const line=(from,to,width)=>({from,to,width})
  const move=(b,q)=>Object.assign(b,pos(q))
  const ring=(p,r,col='#ffe68c')=>G.FX.impact.ring(p.x,p.y,8,r,col,.32,4)
  // Each discrete penalty uses the normal player defenses and hit grace.
  function penalty(d,fraction) {
    const loss=d.p.maxHp*fraction
    d.p.hurt(loss,null,d.owner,loss)
    ring(d.p,75,'#ff455a')
  }
  function sweep(d,b,l,k) {
    const old=pos(b)
    move(b,mix(l.from,l.to,k))
    if(G.Combat.segment(old,b,d.p,l.width)) d.hit()
  }
  function release(d) {d.sound(d.cue,true);d.pose('cast')}
  function strip(d) {
    for(const e of G.EnemyMgr.list) if(e.pennant===d) e.pennant=null
  }
  function form(d) {
    d.place()
    d.flags=d.points.map((q,i)=>({...q,i})).filter(f=>f.i!==d.leader)
    for(const [i,b] of d.bodies.entries()) b.roleBadge=i===d.leader?'CROWN':'WING '+(i+1)
  }
  register('goldwind',{
    layout:d=>[0,-1,1].map(i=>at(d.anchor,-half+i*2*pi/3,152)),
    enter(d) {
      d.leader=0
      form(d)
      d.wardUntil=d.clock+4
      for(const f of d.flags) {
        const allies=G.EnemyMgr.list.filter(e=>ordinary(e)&&!e.pennant)
        for(const e of allies.sort((a,b)=>dist(f,a)-dist(f,b)).slice(0,2)) e.pennant=d
      }
    },
    restore:form,dispose:strip,
    transform(d) {d.aim=null;form(d)},
    noRush:d=>['lance','charge'].includes(d.stage.name),
    a(d) {
      form(d)
      const p=fit(d.p,90),leader=d.points[d.leader]
      const drift=d.second?32:0,a=angle(leader,d.anchor)
      const to=fit(at(at(p,a,220),a+half,drift))
      const from=fit(at(at(p,a,-220),a+half,-drift))
      const across=angle(from,to)+half
      d.lanes=[-1,1].map(sign=>{
        const side=sign*(45+19+d.p.r)
        return line(fit(at(from,across,side)),fit(at(to,across,side)),38)
      })
      d.center=line(from,to,90)
      // Keep each rider on its own side during the approach.
      if(dist(d.flags[0],d.lanes[1].from)<dist(d.flags[0],d.lanes[0].from)) d.flags.reverse()
      const wings=d.flags.map(f=>d.bodies[f.i])
      d.aim=angle(from,to)
      d.go('ranks',1.3,'windup','',()=>{
        release(d)
        d.go('ribbons',1,'charge','',()=>{
          d.aim=null
          d.gap()
        },k=>wings.forEach((b,i)=>sweep(d,b,d.lanes[i],k)),2)
      },k=>wings.forEach((b,i)=>move(b,mix(d.flags[i],d.lanes[i].from,k))),2)
    },
    b(d) {
      // Commit the entire half-plane, including the player's current feet.
      // Sweeping inward guarantees room on the chosen side even at an edge.
      const sign=d.p.x>d.anchor.x?-1:1
      const lead=d.bodies[d.leader],start=pos(lead)
      const to={x:d.p.x+sign*60,y:d.p.y}
      const from=fit(at(to,0,-sign*300),16)
      d.lance={from,to,sign}
      d.aim=sign>0?0:pi
      d.go('lance',d.second?.95:1.15,'windup','',()=>{
        release(d)
        d.go('charge',.36,'charge','',()=>{
          d.aim=null
          const safe=(d.p.x-to.x)*sign>=0
          if(!safe) penalty(d,.46)
          if(d.second) {
            d.leader=(d.leader+1)%3
            d.bodies.forEach((b,i)=>b.roleBadge=i===d.leader?'CROWN':'WING '+(i+1))
          }
          if(safe) {strip(d);d.solve()}
          else d.gap()
        },k=>move(lead,mix(from,to,k)),1)
      },k=>move(lead,mix(start,from,k)),1)
    }
  })

  // Both birds fly continuously, moving to the heads of their own lanes
  // during the tell. The eye is a protected disk for the entire gust.
  function flyIn(d,starts) {
    const from=d.bodies.map(pos)
    return k=>d.bodies.forEach((b,i)=>move(b,mix(from[i],starts[i],Math.min(1,k*1.6))))
  }
  register('high-gale',{
    layout:d=>[-1,1].map(i=>at(d.anchor,0,i*145)),
    enter(d) {d.descending=true},
    facing(d,b) {
      if(!['swoop','dive'].includes(d.stage.name)) return
      const l=d.lanes[d.bodies.indexOf(b)]
      return angle(l.from,l.to)
    },
    a(d) {
      const q=d.cross=fit(d.p,154),v=d.descending?1:-1
      d.descending=!d.descending
      d.lanes=[-1,1].map(i=>line({x:q.x+i*148,y:q.y-v*140},{x:q.x-i*148,y:q.y+v*140},50))
      d.go('swoop',d.second?.9:1.25,'windup','',()=>{
        release(d)
        d.go('dive',d.second?.4:.56,'charge','',()=>d.gap(),
          k=>d.bodies.forEach((b,i)=>sweep(d,b,d.lanes[i],k)),2)
      },flyIn(d,d.lanes.map(l=>l.from)),2)
    },
    b(d) {
      d.eye={...fit(at(d.p,angle(d.p,d.anchor),100),90),r:d.second?60:82}
      const orbit=(i,k)=>at(d.eye,pi*(i+k),d.eye.r+40+44*(1-k))
      d.go('eye',d.second?1.05:1.35,'windup','',()=>{
        release(d)
        let missed=false
        d.go('gust',.6,'charge','',()=>{
          if(missed) d.gap()
          else d.solve()
        },k=>{
          d.bodies.forEach((b,i)=>move(b,fit(orbit(i,k),12)))
          if(dist(d.p,d.eye)>d.eye.r) {missed=true;d.hit()}
        },1)
      },flyIn(d,d.bodies.map((_,i)=>fit(orbit(i,0),12))),1)
    }
  })

  function cage(d) {
    d.cage=d.plan.radius
    G.Encounters.contain(d.p)
  }
  function vaultBlast(d) {
    release(d)
    ring(d.anchor,d.cage,'#ff455a')
    if(d.shelter && dist(d.p,d.shelter)<=d.shelter.r) d.solve()
    else {penalty(d,.5);d.gap()}
  }
  register('nine-locks',{
    pad:184,radius:204,layout:d=>[at(d.anchor,-half,30)],
    enter(d) {cage(d);d.round=0;d.errors=0},
    noRush:()=>true,restore:cage,
    transform(d) {d.round=0},
    a(d) {
      const reverse=d.second && d.round%2===0
      d.order=reverse?[3,2,1]:[1,2,3]
      d.progress=0
      d.shelter=null
      // Two upper plates flank the sprite. A 152-unit circumradius keeps
      // all three chords above 263, including on the smallest practice floor.
      const turn=2*pi/3
      let a=-pi/6+(d.round%2?1:-1)*.08+(d.round++%3)*turn
      if(dist(d.p,at(d.anchor,a+(d.order[0]-1)*turn,152))<90) a+=turn
      d.plates=[1,2,3].map(n=>{
        const q=at(d.anchor,a+(n-1)*turn,152)
        return {...q,n,r:32,over:dist(q,d.p)<=32+d.p.r}
      })
      d.go('keys',d.second?5.8:6.4,'channel',reverse?'REVERSE':'',()=>d.begin('b'),()=>{
        for(const f of d.plates) {
          const over=dist(f,d.p)<=f.r+d.p.r
          if(over&&!f.over) {
            if(f.n!==d.order[d.progress]) {
              f.errorUntil=d.clock+.4
              penalty(d,.2)
              d.sound('wrong',false,++d.errors)
            } else {
              f.pressed=true
              ring(f,f.r)
              if(++d.progress===3) {
                d.shelter={...pos(f),r:62}
                return d.begin('b')
              }
            }
          }
          f.over=over
        }
      },1)
    },
    b(d) {
      d.go('blast',d.shelter?1.15:.35,'windup','',()=>vaultBlast(d),null,1)
    }
  })

  function endRace(d) {d.target=null}
  register('four-winds',{
    radius:282,layout:d=>[fit(at(d.anchor,0,144),48)],
    enter:cage,restore:cage,noRush:()=>true,
    transform:endRace,dispose:endRace,
    a(d) {
      const go=d.second?1.25:1.5
      if(!d.target) {
        // Leave at least a third of a second to react before walking.
        const speed=d.p.creature.spd*d.p.S.spd*1.68*G.DevMode.values.playerSpeed
        const run=Math.min(d.second?192:224,40+speed*(go-.34)*(d.p.chill>0?.68:1))
        // Race back across the clear court. Pick a bearing with enough
        // runway on either practice aspect ratio and away from the boss.
        const a=dist(d.p,d.anchor)>1?angle(d.p,d.anchor):pi
        const options=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6].map(i=>fit(at(d.p,a+i*pi/6,run),46))
        const target=options.find(q=>dist(q,d.anchor)<=240 && dist(q,d.p)>=run-12 &&
          (Math.abs(q.x-d.owner.x)>140 || q.y>d.owner.y+72))
          ??options.sort((x,y)=>dist(x,d.anchor)-dist(y,d.anchor))[0]
        d.target={...target,r:40}
        d.greens=d.second?4:3
      }
      d.go('green',go,'channel','GO',()=>{
        if(--d.greens) return d.begin('b')
        release(d)
        ring(d.target,d.cage,'#ff455a')
        penalty(d,.5)
        endRace(d)
        d.go('toll',.65,'cast','',()=>d.begin('a'))
      },()=>{
        if(dist(d.p,d.target)>d.target.r) return
        ring(d.target,72,'#67ffdb')
        endRace(d)
        d.solve()
      },1)
    },
    b(d) {
      let fined=false
      d.go('stop',d.second?.9:1.05,'windup','STOP',()=>d.begin('a'),()=>{
        if(fined||!d.p.walked) return
        fined=true
        penalty(d,.4)
      },1)
    }
  })

  // The center is the angel's live foot position. Limit its drift so that
  // even the outside edge stays on the cleared floor in a run.
  function choir(d,inner) {
    const duration=(inner?1.12:1.18)-(d.second?.16:0)
    d.go(inner?'inner':'outer',duration,'windup','',()=>{
      release(d)
      const r=dist(d.p,d.owner)
      if(inner?r>d.inner:r<d.outer) d.hit()
      ring(d.owner,inner?d.inner:d.outer)
      d.gap()
    },null,1)
  }
  register('halo',{
    wipe:true,pad:132,noRush:()=>true,
    layout(d) {
      d.inner=82;d.outer=138;d.limit=228
      d.refuges=[-1,1].map(i=>at(d.anchor,0,i*76))
      return [pos(d.anchor)]
    },
    enter(d) {
      d.sound('enter',true)
      d.wiped=wipe()
      if(!d.refuges.some(q=>dist(q,d.p)<=54)) d.hit(false,true)
      d.curtain=d.clock
    },
    a:d=>choir(d,true),
    b:d=>choir(d,false),
    tick(d,dt) {
      if(!d.owner || d.stage.name==='relocate') return
      if(dist(d.p,d.owner)>d.limit) {
        penalty(d,.62)
        return d.relocate()
      }
      const q=at(d.p,d.clock*1.4,44)
      const goal=dist(q,d.anchor)<=136?q:at(d.anchor,angle(d.anchor,q),136)
      const speed=d.second?46:36
      move(d.owner,fit(mix(d.owner,goal,Math.min(1,speed*dt/Math.max(46,dist(d.owner,goal)))),40))
    }
  })
})()
