// Sunlit Plains. Only moving bodies, weapons and projectiles hit.
;(()=>{
  const {register,pos,angle,at,dist,mix,fit,ordinary,wipe}=G.Encounters
  const pi=Math.PI,half=pi/2
  const line=(from,to,width)=>({from,to,width})
  const move=(b,q)=>Object.assign(b,pos(q))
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
        },k=>wings.forEach((b,i)=>sweep(d,b,d.lanes[i],k)))
      },k=>wings.forEach((b,i)=>move(b,mix(d.flags[i],d.lanes[i].from,k))))
    },
    b(d) {
      const sign=d.p.x>d.anchor.x?-1:1
      const lead=d.bodies[d.leader],start=pos(lead)
      const to={x:d.p.x+sign*60,y:d.p.y}
      const from=fit(at(to,0,-sign*300),16)
      d.lance={from,to,sign,width:46}
      d.aim=sign>0?0:pi
      d.go('lance',d.second?.95:1.15,'windup','',()=>{
        release(d)
        let caught=false
        d.go('charge',.59,'charge','',()=>{
          d.aim=null
          if(d.second) {
            d.leader=(d.leader+1)%3
            d.bodies.forEach((b,i)=>b.roleBadge=i===d.leader?'CROWN':'WING '+(i+1))
          }
          if(!caught) {strip(d);d.solve()}
          else d.gap()
        },k=>{
          const old=pos(lead)
          move(lead,mix(from,to,k))
          if(!caught&&G.Combat.segment(old,lead,d.p,d.lance.width)) {caught=true;d.hit()}
        })
      },k=>move(lead,mix(start,from,k)))
    }
  })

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
          k=>d.bodies.forEach((b,i)=>sweep(d,b,d.lanes[i],k)))
      },flyIn(d,d.lanes.map(l=>l.from)))
    },
    b(d) {
      // The flock banks around a fixed point. Either side of the
      // moving talons remains passable, including outside the orbit.
      d.eye=fit(at(d.p,angle(d.p,d.anchor),92),100)
      const orbit=(i,k)=>fit(at(d.eye,pi*(i+k),120-38*k),18)
      d.go('eye',d.second?.82:1,'windup','',()=>{
        release(d)
        let caught=false
        d.go('gust',d.second?.89:1.12,'charge','',()=>{
          G.EncounterActions.punish(d,caught)
        },k=>d.bodies.forEach((b,i)=>{
          const old=pos(b)
          move(b,orbit(i,k))
          if(!caught&&G.Combat.segment(old,b,d.p,50)) {caught=true;d.hit()}
        }))
      },flyIn(d,d.bodies.map((_,i)=>orbit(i,0))))
    }
  })

  function cage(d) {
    d.cage=d.plan.radius
    G.Encounters.contain(d.p)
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
              G.FX.sparks(f.x,f.y,'#ffc659',7,70)
              d.sound('wrong',false,++d.errors)
            } else {
              f.pressed=true
              G.FX.sparks(f.x,f.y,'#fff5ad',9,90)
              if(++d.progress===3) return d.begin('b')
            }
          }
          f.over=over
        }
      })
    },
    b(d) {
      // Engaged locks become actual barriers. Each bolt stops at
      // the first slab it meets, leaving cover behind it.
      const A=G.EncounterActions,o=d.owner,n=d.second?14:11
      const bolts=A.fan(o,angle(o,d.p)+(n-1)*pi/n,n,2*pi/n,250,24,26)
      for(const l of bolts) {
        let reach=dist(l.from,l.to)
        const a=angle(l.from,l.to)
        for(const f of d.plates) {
          if(!f.pressed) continue
          const u=angle(l.from,f)-a,r=dist(f,l.from)
          const x=r*Math.cos(u),y=r*Math.sin(u),w=f.r+l.width/2
          if(x>0&&Math.abs(y)<w) reach=Math.min(reach,x-Math.sqrt(w*w-y*y))
        }
        if(reach<dist(l.from,l.to)) l.stop=reach
      }
      A.attack(d,'blast',.74,bolts,{flight:'deadbolts',duration:1.1})
    }
  })

  register('four-winds',{
    radius:282,layout:d=>[fit(at(d.anchor,0,144),48)],
    enter:cage,restore:cage,noRush:()=>true,
    a(d) {
      const A=G.EncounterActions,o=d.owner
      A.attack(d,'gales',.72,A.fan(o,angle(o,d.p),d.second?5:3,.61,440,28,42),{
        flight:'crosswind',duration:1.47
      })
    },
    b(d) {
      const A=G.EncounterActions,p=pos(d.p)
      const hammers=[A.blast(p,54)]
      if(d.second) hammers.push(A.blast(at(p,angle(d.owner,p)+half,130),48))
      A.attack(d,'gavel',1.06,hammers)
    }
  })

  function choir(d,outer) {
    const A=G.EncounterActions,o=d.owner,a=angle(o,d.p)
    const count=outer?(d.second?12:10):(d.second?5:3)
    const rays=outer?A.fan(o,a,count,2*pi/count,342,30,54):A.fan(o,a,count,.66,380,20,40)
    A.attack(d,outer?'outer':'inner',d.second?.61:.8,rays,{
      flight:outer?'halos':'sunrays',duration:d.second?1.06:1.24,end:()=>d.gap()
    })
  }
  register('halo',{
    wipe:true,pad:132,noRush:()=>true,
    layout:d=>[at(d.anchor,-half,105)],
    enter(d) {
      d.sound('enter',true)
      d.wiped=wipe()
    },
    a:d=>choir(d,false),
    b:d=>choir(d,true),
    tick(d,dt) {
      if(!d.owner || d.stage.name==='relocate'||d.stage.weapons) return
      const q=at(d.p,d.clock*1.4,110)
      const goal=dist(q,d.anchor)<=136?q:at(d.anchor,angle(d.anchor,q),136)
      const speed=d.second?46:36
      move(d.owner,fit(mix(d.owner,goal,Math.min(1,speed*dt/Math.max(46,dist(d.owner,goal)))),40))
    }
  })
})()
