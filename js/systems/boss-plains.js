// Sunlit Plains. Geometry committed at windup is also the drawing contract.
;(()=>{
  const {register,pos,angle,at,dist,mix,fit,ordinary,wipe,forecast}=G.Encounters
  const pi=Math.PI,half=pi/2
  const line=(from,to,width)=>({from,to,width})
  const touches=(l,p)=>G.Combat.segment(l.from,l.to,p,l.width)
  const move=(b,q)=>Object.assign(b,pos(q))
  const ring=(p,r)=>G.FX.impact.ring(p.x,p.y,8,r,'#ffe68c',.32,4)
  const strike=(d,l)=>{if(touches(l,d.p)) d.hit()}
  function sweep(d,b,l,k) {
    const old=pos(b)
    move(b,mix(l.from,l.to,k))
    strike(d,line(old,b,l.width))
  }
  function release(d) {d.sound(d.cue,true);d.pose('cast')}
  function strip(d) {
    for(const e of G.EnemyMgr.list) if(e.pennant===d) e.pennant=null
  }
  function form(d) {
    d.place()
    d.flags=d.points.map((q,i)=>({...q,i,broken:false})).filter(f=>f.i!==d.leader)
    for(const [i,b] of d.bodies.entries()) b.roleBadge=i===d.leader?'CROWN':i===d.flags[0].i?'LEFT':'RIGHT'
  }
  function pass(d,flag) {
    if(!d.second) return
    d.previous=d.leader
    d.leader=flag?.i??d.flags[0].i
    d.passAt=d.clock
    for(const [i,b] of d.bodies.entries()) b.roleBadge=i===d.leader?'CROWN':'WING '+(i+1)
  }
  register('goldwind',{
    call:'FIND A BANNER',ready:'FIND A BANNER',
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
    a(d) {
      form(d)
      const p=fit(d.p,90),leader=d.points[d.leader]
      const target=d.second&&d.safeEnd
      const drift=d.second?32:0
      const a=target?angle(p,target)-Math.asin(Math.min(1,drift/Math.max(1,dist(p,target)))):angle(leader,d.anchor)
      // Sweep 64 sideways toward the announced end. Offset both borders
      // perpendicular to travel so the 90-unit foot-clear gap never narrows.
      const to=target||fit(at(at(p,a,220),a+half,drift))
      const from=fit(at(at(p,a,-220),a+half,-drift))
      const across=angle(from,to)+half
      d.lanes=[-1,1].map(sign=>{
        const side=sign*(45+19+d.p.r)
        return line(fit(at(from,across,side)),fit(at(to,across,side)),38)
      })
      d.center=line(from,to,90)
      d.safeEnd=null
      const wings=d.flags.map(f=>d.bodies[f.i])
      d.aim=angle(from,to)
      d.go('ranks',1.3,'windup','DODGE CORRIDOR',()=>{
        release(d)
        d.go('ribbons',1,'charge','DODGE CORRIDOR',()=>{
          d.aim=null
          d.gap('BAIT INTO BANNER')
        },k=>wings.forEach((b,i)=>sweep(d,b,d.lanes[i],k)),2)
      },k=>wings.forEach((b,i)=>move(b,mix(d.flags[i],d.lanes[i].from,k))),2)
    },
    b(d) {
      const leader=d.bodies[d.leader]
      d.aim=angle(leader,d.p)
      d.lance=line(pos(leader),fit(at(leader,d.aim,340)),52)
      const flag=d.flags.find(f=>touches({...d.lance,width:56},{...f,r:0}))
      if(flag) d.lance.to=at(leader,d.aim,Math.min(dist(leader,d.lance.to),dist(leader,flag)))
      d.intercept=flag
      d.go('lance',1.4,'windup',flag?'SIDESTEP NOW':'DODGE LANCE',()=>{
        release(d)
        d.go('charge',.55*dist(d.lance.from,d.lance.to)/340||.01,'charge','DODGE LANCE',()=>{
          d.aim=null
          pass(d,flag)
          if(!flag) {
            const from=d.bodies.map(pos)
            return d.gap('',k=>d.bodies.forEach((b,i)=>move(b,mix(from[i],d.points[i],k))))
          }
          flag.broken=true
          d.safeEnd=pos(flag)
          strip(d)
          ring(flag,60)
          d.solve()
        },k=>sweep(d,leader,d.lance,k),1)
      },null,1)
    }
  })

  function perches(d) {
    d.bodies.forEach((b,i)=>b.roleBadge=i===d.turn?'PIN':'SWAP')
  }
  function flight(d,back=false) {
    const l=back?d.back:d.flight
    release(d)
    move(d.bodies[back?d.turn:1-d.turn],l.from)
    d.go(back?'return':'flight',.45,'charge',back?'DODGE RETURN':'TAKE OLD PERCH',()=>{
      d.pin=null
      if(!back && d.second) {
        d.patch=null
        d.go('reverse',1.2,'windup','DODGE RETURN',()=>flight(d,true),null,1)
      } else {d.turn=1-d.turn;d.gap()}
    },k=>{
      if(!back&&dist(d.p,d.perch)<=32+d.p.r) {
        d.patch=d.pin=null
        d.turn=1-d.turn
        return d.solve()
      }
      sweep(d,d.bodies[back?d.turn:1-d.turn],l,k)
    },1)
  }
  register('high-gale',{
    call:'WATCH THE SWAP',ready:'DODGE PIN',
    layout:d=>[-1,1].map(i=>at(d.anchor,0,i*145)),
    enter(d) {
      d.turn=0
      const [left,right]=d.points
      if(touches(line(left,right,64),d.p)) {
        d.sound('enter',true)
        d.hit(true,true)
        if(!G.BossItems.is(d.p,'keel')&&!G.Wilderness.guards(d.site)) d.push={a:0,left:.24}
        d.protect=.65
      }
      d.points.reverse()
      d.bodies.forEach((b,i)=>move(b,d.points[i]))
      perches(d)
    },
    transform(d) {d.patch=d.pin=null;d.place();perches(d)},
    dispose(d) {d.patch=d.pin=null},
    // The slow lasts into the next forecast unless interrupted or reversed.
    tick(d) {if(d.patch && d.clock+1e-9>=d.patch.until) d.patch=null},
    a(d) {
      perches(d)
      d.pin=forecast(d.p)
      d.go('pin',1.15,'windup','DODGE PIN',()=>{
        release(d)
        d.patch=d.pin
        d.pin.until=d.clock+3.5
        ring(d.pin,42)
        d.gap('WATCH THE SWAP')
      },null,1)
    },
    b(d) {
      const b=d.bodies[1-d.turn]
      d.perch=pos(b)
      const a=angle(d.perch,d.pin)+half
      const ends=[1,-1].map(i=>fit(at(d.pin,a,i*300)))
      // Alternate perches. Prefer the full tangent that lands inside the
      // cleared court so next cycle's safe perch remains reachable.
      const end=ends.sort((x,y)=>dist(y,d.pin)-dist(x,d.pin) || dist(x,d.anchor)-dist(y,d.anchor))[0]
      d.flight=line(pos(d.pin),end,42)
      d.back=line(pos(d.perch),fit(at(d.perch,angle(d.perch,d.pin),300)),42)
      d.go('blink',1.35,'windup','WATCH THE SWAP',()=>flight(d),()=>{
        if(d.stage.elapsed>=1.19) d.pose('teleport_out')
      },1)
    }
  })

  function vault(d) {
    d.cage=204
    d.mats=[-1,1].map(i=>at(d.anchor,0,i*56))
    G.Encounters.contain(d.p)
  }
  function ray(d,f,k) {
    const a=f.a+k*80*pi/180
    return line(at(d.anchor,a,46+d.p.r+8),at(d.anchor,a,204),16)
  }
  function bolts(d,late=false) {
    const active=d.plates.filter(f=>!f.pressed)
    const batch=late?active.slice(2):active.slice(0,2)
    const follow=!late&&active.length===3
    d.rays=batch.map(f=>ray(d,f,0))
    d.go(late?'lastBolt':'sweep',1.4,'channel','RIM POCKET',()=>{
      if(follow) return bolts(d,true)
      if(d.progress===2) d.solve()
      else d.gap()
    },k=>{
      d.rays=batch.map(f=>ray(d,f,k))
      if(dist(d.p,d.pocket)<=43) return
      if(d.second && d.progress<2 && dist(d.p,d.anchor)<=46+d.p.r) d.hit(true)
      for(const l of d.rays) strike(d,l)
    },batch.length+Number(d.second&&d.progress<2))
  }
  register('nine-locks',{
    call:'STAND ON BRASS',ready:'FIND THE PLATES',pad:172,
    layout(d) {
      d.mats=[-1,1].map(i=>at(d.anchor,0,i*56))
      return [pos(d.anchor)]
    },
    enter(d) {
      vault(d)
      if(!d.mats.some(m=>dist(m,d.p)<=32+d.p.r)) {
        d.hold=.45;d.protect=.85
        d.go('clasp',.45,'channel','LOCKED IN',()=>d.ready())
      }
    },
    noRush:()=>true,restore:vault,
    transform(d) {d.plates=null;d.rays=null},
    a(d) {
      const a=angle(d.anchor,d.p)
      d.plates=[-.64,0,.64].map((v,i)=>({...at(d.anchor,a+v,115),a:a+v,n:i+1}))
      d.progress=0
      d.order=d.second?[2,1]:[1,2]
      d.pocket=at(d.anchor,a+pi,158)
      d.go('keys',3.2,'channel',d.second?'REVERSE 2 -> 1':'STEP 1 -> 2',()=>d.gap('FIND RIM POCKET'),()=>{
        for(const f of d.plates) {
          const over=dist(f,d.p)<=32+d.p.r
          if(over&&!f.over&&!f.pressed&&f.n<=2) {
            if(f.n===d.order[d.progress]) {
              f.pressed=true
              d.progress++
              ring(f,32)
              if(d.progress===2) {d.stage.call='AXLE JAMMED'}
            } else f.gray=d.clock+.25
          }
          f.over=over
        }
      })
    },
    b(d) {
      d.rays=d.plates.filter(f=>!f.pressed).map(f=>ray(d,f,0))
      d.go('bolt',1.5,'windup',d.progress===2?'CENTER OPEN':'RIM POCKET',()=>{
        release(d);bolts(d)
      },null,Math.min(3,d.rays.length+Number(d.second&&d.progress<2)))
    }
  })

  function runway(p,a,len) {
    // Keep the complete runway on the practice floor, even at a corner.
    for(const turn of [0,half,-half,pi]) {
      const q=at(p,a+turn,len)
      if(dist(fit(q,14),q)<.01) return a+turn
    }
    return a
  }
  function verdict(d,ok) {
    const pair=ok&&d.obeyed
    d.obeyed=ok
    if(pair) {d.obeyed=false;d.solve()}
    else d.gap()
  }
  function stamp(d,center,r,wind,paid) {
    d.stamp={...center,r}
    d.go('stamp',wind,'windup',paid?'AVOID REAR STAMP':'DODGE STAMP',()=>{
      release(d)
      if(dist(d.p,center)<=r+d.p.r) d.hit()
      ring(center,r)
      verdict(d,paid)
    },null,1)
  }
  register('four-winds',{
    call:'CHOOSE A HEADING',ready:'WATCH THE HAND',reverse:true,
    layout:d=>[fit(at(d.anchor,0,144),48)],
    enter(d) {
      const p=d.p
      p.vx=p.vy=0
      d.heading=runway(p,p.heading??-half,120)
      d.runway=line(pos(p),at(p,d.heading,120),44)
      d.go('runway',1.2,'channel','MOVE FORWARD',()=>d.ready())
    },
    noRush:d=>['hand','boot','runway'].includes(d.stage?.name),
    transform(d) {d.obeyed=false},
    a(d) {
      d.paidTax=true
      d.go('hand',1.35,'windup','STOP MOVING',()=>{
        d.protect=.4
        const p=pos(d.p)
        if(d.second) return stamp(d,at(p,d.heading,-68),48,1.3,d.paidTax)
        if(d.paidTax) return verdict(d,true)
        d.tax=line(at(p,d.heading,-340),at(p,d.heading,340),54)
        d.go('tax',1.1,'windup','DODGE TAX',()=>{
          release(d);strike(d,d.tax);verdict(d,false)
        },null,1)
      },()=>{
        if(d.stage.elapsed>1+1e-9 && d.p.walking) d.paidTax=false
      })
    },
    b(d) {
      d.heading=runway(d.p,d.p.heading??d.heading,96)
      d.boot=line(pos(d.p),at(d.p,d.heading,64),40)
      d.distance=0
      d.go('boot',1.6,'channel','MOVE FORWARD',()=>{
        if(d.distance>=64-1e-6) verdict(d,true)
        else stamp(d,pos(d.p),50,1.15,false)
      },()=>{
        const {walkX:x,walkY:y}=d.p
        const u=Math.cos(d.heading),v=Math.sin(d.heading)
        if(Math.abs(x*v-y*u)<Math.max(.01,Math.hypot(x,y)*.35))
          d.distance=G.U.clamp(d.distance+x*u+y*v,0,64)
        if(d.distance>=64-1e-6) d.stage.call='ORDER MET'
      })
    }
  })

  function mirrors(d) {
    d.shards=(d.second?[0]:[0,pi]).map(a=>({...at(d.anchor,a,74),a}))
    d.locked=0
  }
  function aisle(d) {
    const x=d.p.x-d.anchor.x,y=d.p.y-d.anchor.y
    return d.shards.some(({a})=>x*Math.cos(a)+y*Math.sin(a)>=0 &&
      Math.abs(y*Math.cos(a)-x*Math.sin(a))<=38)
  }
  function wave(d,back=false) {
    d.wave=back?290:132
    d.go(back?'echoWave':'wave',158/145,'channel','STAND IN AISLE',()=>{
      if(!back&&d.second) return d.go('echoTell',1.25,'windup','WAVE RETURNS',()=>wave(d,true),null,1)
      if(d.locked) d.locked--
      d.gap()
    },k=>{
      d.wave=back?290-k*158:132+k*158
      if(Math.abs(dist(d.p,d.anchor)-d.wave)>d.p.r+6) return
      if(aisle(d)) {
        if(d.locked) d.locked--
        d.solve()
      } else d.hit()
    },1)
  }
  register('halo',{
    call:'STAND IN HALO',ready:'FIND THE AISLE',wipe:true,pad:132,
    layout(d) {
      d.refuges=[-1,1].map(i=>at(d.anchor,0,i*76))
      return [pos(d.anchor)]
    },
    enter(d) {
      d.sound('enter',true)
      d.wiped=wipe()
      if(!d.refuges.some(q=>dist(q,d.p)<=54)) d.hit(false,true)
      d.curtain=d.clock
      mirrors(d)
    },
    restore:mirrors,transform:mirrors,
    a(d) {
      d.go('inner',1.55,'windup',d.second&&!d.locked?'TURN THE SHARD':'STAND IN AISLE',()=>{
        release(d)
        d.go('burn',.65,'channel','STAND IN AISLE',()=>{
          if(d.locked) d.locked--
          d.gap('STAND IN AISLE')
        },()=>{
          const r=dist(d.p,d.anchor)
          if(r+d.p.r>=92 && r-d.p.r<=290 && !aisle(d)) d.hit()
        },1)
      },null,1)
    },
    b(d) {
      d.go('outer',1.3,'windup','EXIT THE DISK',()=>{
        release(d)
        if(dist(d.p,d.anchor)<=132+d.p.r) d.hit()
        wave(d)
      },null,1)
    },
    tick(d) {
      if(!d.second||d.locked||!['inner','outer','gap','ready','recover'].includes(d.stage.name)) return
      const f=d.shards[0]
      if(dist(f,d.p)>32+d.p.r) return
      f.a=angle(d.anchor,d.p)
      move(f,at(d.anchor,f.a,74))
      d.locked=2
      ring(f,36)
      d.stage.call='STAND IN AISLE'
    }
  })
})()
