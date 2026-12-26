// Dreadmire Swamp. Each stage owns its warning, collision and payoff.
// Floor geometry is also the renderer contract. No timers outlive a stage.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const line=(a,b,width)=>({from:pos(a),to:pos(b),width})
  const on=(p,l)=>G.Combat.segment(l.from,l.to,p,l.width)
  const move=(p,q)=>Object.assign(p,pos(q))
  const ring=(q,r,col='#67ffdb')=>G.FX.impact.ring(q.x,q.y,7,r,col,.32,4)
  const impact=d=>d.sound(d.cue,true)
  const above=d=>[at(d.anchor,up,86)]
  function register(name,plan) {
    E.register(name,{art:G.SwampArt,framing:{height:946,offset:86},wordless:true,holdOnWarning:true,
      noRush:()=>true,pad:186,restore:plan.enter,...plan})
  }
  function blink(d,body,to,end) {
    d.blink={body,from:pos(body),to,at:d.clock+.16}
    d.go('blink',.16,'teleport_out','',()=>{
      move(body,to)
      body.trailPoints.length=0
      d.blink.at=d.clock
      end()
    })
  }

  // The mint knot grants one lamp. A blocked siphon spends it before
  // either damage or healing can be booked to the shared owner.
  function lanterns(d) {
    d.lead=0
    d.left=0
    d.knot=mix(...d.points,.5)
  }
  function light(d) {
    if(!d.lamp&&d.p.walked&&dist(d.p,d.knot)<=30) {
      d.lamp=true
      ring(d.p,44)
    }
  }
  function drain(d,hit) {
    impact(d)
    const lit=d.lamp
    d.lamp=false
    if(hit) {
      if(lit) {
        for(const b of d.bodies) ring(b,50)
        return d.solve()
      }
      if(d.hit()) {
        const b=d.owner
        b.hp=Math.min(b.maxHp,b.hp+.01*b.maxHp)
        ring(b,48,'#ff5269')
      }
    }
    d.gap()
  }
  function procession(d) {
    const l=d.ray
    d.bead=l.from
    d.go('procession',dist(l.from,l.to)/120,'charge','',()=>drain(d,false),k=>{
      const old=d.bead
      d.bead=mix(l.from,l.to,k)
      if(d.lamp&&dist(d.p,d.knot)<=30 || G.Combat.segment(old,d.bead,d.p,l.width))
        drain(d,true)
    },1)
  }
  register('last-lantern',{
    layout:d=>sides.map(i=>({x:d.anchor.x+120*i,y:d.anchor.y-56})),
    preview:lanterns,approach:light,enter:lanterns,
    dispose(d) {d.lamp=false;d.blink=null},
    transform(d) {d.blink=null},
    tick(d,dt) {
      if(['split','ready'].includes(d.stage.name)) light(d)
      if(['gap','wick','exposed'].includes(d.stage.name)) {
        const a=Math.sin(d.clock*2)*.23
        const center=at(d.anchor,up,56)
        for(const [i,b] of d.bodies.entries()) {
          const q=at(center,a,i===d.left?-150:150)
          move(b,mix(b,q,Math.min(1,dt*5)))
        }
      }
    },
    a(d) {
      const from=pos(d.p),b=d.bodies[d.lead]
      d.lead=1-d.lead
      const a=d.p.steering??(dist(d.p,d.anchor)>72?angle(from,d.anchor):up+(d.lead?-.64:.64))
      const center=fit(from,114)
      const to=d.second?at(center,a,104):fit(at(from,a,92),48)
      if(!d.second&&dist(to,from)<70) move(to,fit(at(from,a+pi,92),46))
      blink(d,b,to,()=>{
        const other=d.bodies[d.lead]
        if(d.second) {
          move(other,at(center,a,-104))
          d.ray=line(b,other,40)
          d.knot=mix(b,other,.5)
        } else {
          // Pull the idle lamp clear of the caster's robe and the beam.
          const side=to.x<d.anchor.x?1:-1
          move(other,fit({x:d.anchor.x+side*150,y:d.anchor.y-74},48))
          d.ray=line(b,at(from,angle(b,from),66),40)
        }
        other.trailPoints.length=0
        d.left=d.bodies[0].x<d.bodies[1].x?0:1
        d.go('siphon',d.second?1.02:1.1,'windup','',()=>{
          if(d.second) return procession(d)
          const l=d.ray
          G.FX.impact.line(l.from.x,l.from.y,l.to.x,l.to.y,'#fff4cf',l.width)
          drain(d,on(d.p,l))
        },()=>{
          if(d.second&&d.lamp&&dist(d.p,d.knot)<=30) drain(d,true)
        },1)
      })
    },
    b(d) {
      const a=dist(d.p,d.anchor)>50?angle(d.p,d.anchor):d.p.steering??up
      d.knot=fit(at(d.p,a,62),98)
      d.flanks=sides.map(i=>line(at(d.knot,a+pi/2,36*i),at(d.knot,a+pi/2,90*i),16))
      d.go('wick',1.42,'channel','',()=>{
        impact(d)
        if(dist(d.p,d.knot)>36&&d.flanks.some(l=>on(d.p,l))) d.hit(true)
        d.gap()
      },()=>light(d),2)
    }
  })

  // A pour owns exactly one drifting spill. Pulse count is read again
  // at each lid strike so a rinse or a Cork can cancel the remaining bill.
  function rinse(d) {
    if(d.stains) ring(d.p,56)
    d.stains=0
  }
  function pour(d) {
    if(d.second) d.slope=(d.slope+pi/2)%(2*pi)
    d.flowUntil=d.clock+3
    d.spill={...at(d.anchor,d.slope,-168),r:48,start:d.clock}
    d.tap=at(d.anchor,d.slope,176)
    d.pools=[]
    d.drops=[]
    E.contain(d.p)
  }
  function vat(d) {
    d.cage=218
    d.stains=0
    d.slope=0
    pour(d)
  }
  function stain(d) {
    d.stains=Math.min(2,d.stains+1)
    ring(d.p,38,'#ff5269')
  }
  function culture(d) {
    impact(d)
    const [a,b]=d.drops
    d.go('culture',2.38,'channel','',()=>{
      d.pools=d.drops.map((q,i)=>{
        const start=d.second?at(at(d.anchor,d.slope,-92),d.slope+pi/2,sides[i]*93):pos(q)
        return {...start,start,t:d.clock,r:48}
      })
      d.drops=[]
      d.gap()
    },(k,dt)=>{
      const p=d.p
      const nearest=dist(p,a)<dist(p,b)?a:b
      if(p.walked&&dist(p,nearest)<=70&&!d.lured) d.lured=nearest
      const targets=[pos(b),pos(a)]
      for(const [i,q] of d.drops.entries()) {
        const target=q===d.lured?p:targets[i]
        const speed=q===d.lured?58:30
        move(q,at(q,angle(q,target),Math.min(dist(q,target),dt*speed)))
      }
      if(dist(a,b)>14) return
      const q=d.splash=mix(a,b,.5)
      d.drops=[]
      d.go('fusion',1.04,'windup','',()=>{
        ring(q,82,'#ff5269')
        if(dist(p,q)<=82+p.r) stain(d)
        d.gap()
      },null,2)
    },1)
  }
  function boil(d) {
    impact(d)
    if(!d.stains) {
      ring(d.owner,78)
      d.spill=null
      d.flowUntil=0
      return d.solve()
    }
    ring(d.p,80,'#ff5269')
    d.hit(true)
    if(--d.stains) d.go('pulse',.8,'channel','',()=>boil(d),null,1)
    else {pour(d);d.gap()}
  }
  register('ninth-mire',{
    layout:above,enter:vat,purge:rinse,
    dispose(d) {
      d.stains=d.flowUntil=0
      d.slope=d.spill=d.lured=null
      d.pools=[];d.drops=[]
    },
    transform:pour,
    tick(d,dt) {
      if(!d.cage) return
      if(d.clock<=d.flowUntil+1e-9) {
        const v=at({x:0,y:0},d.slope,38*dt)
        G.World.move(d.p,v.x,v.y)
      }
      const z=d.spill
      if(z) {
        move(z,at(d.anchor,d.slope,Math.min(168,-168+(d.clock-z.start)*40)))
        if(!z.spent&&dist(z,d.p)<=z.r+d.p.r) {z.spent=true;stain(d)}
      }
      if(d.second) for(const q of d.pools) move(q,at(q.start,d.slope,Math.min(196,(d.clock-q.t)*42)))
      if(dist(d.p,d.tap)<=32||d.pools.some(q=>dist(d.p,q)<=q.r)) rinse(d)
      if(['ready','foam','culture','gap'].includes(d.stage.name)) {
        const q=at(d.anchor,0,96*Math.sin(d.clock*1.5))
        q.y-=84
        move(d.owner,mix(d.owner,q,Math.min(1,dt*4)))
      }
    },
    a(d) {
      if(!d.spill) pour(d)
      d.lured=null
      d.drops=sides.map(i=>at(at(d.anchor,d.slope,88),d.slope+pi/2,48*i))
      d.go('foam',.96,'windup','',()=>culture(d))
    },
    b(d) {d.go('boil',1.32,'windup','',()=>boil(d),null,1)}
  })

  // The court borrows up to two ordinary foes after the opening meal.
  // They stay targetable but cannot run their own AI or drop loot twice.
  function returnSeat(d,q) {
    const e=q.foe
    if(!e?.offering) return
    delete e.offering
    if(!e.dead) {
      move(e,q.home)
      e.yielding=d.id
    }
  }
  function clearCourt(d) {
    for(const q of d.seats||[]) returnSeat(d,q)
    d.seats=[]
    d.mobile=null
    d.teeth=0
  }
  function ribs(d) {
    d.source=pos(d.owner)
    const headings=[pi*.12,pi*.88,pi/2]
    d.ribs=headings.slice(0,d.ribCount).map(a=>at(d.owner,a,112))
  }
  // A rib projects a parallel, 90-wide shadow away from the firing origin.
  function shields(d) {
    const q=d.source
    if(d.mobile) move(d.mobile,mix(q,d.p,.54))
    d.shadows=[...d.ribs,...(d.mobile?[d.mobile]:[])].map(b=>{
      const a=angle(q,b)
      return {...line(b,at(q,a,320),90),a}
    })
  }
  function covered(d) {
    return d.shadows.some(l=>{
      const x=d.p.x-l.from.x,y=d.p.y-l.from.y
      return x*Math.cos(l.a)+y*Math.sin(l.a)>=0 &&
        Math.abs(y*Math.cos(l.a)-x*Math.sin(l.a))<=l.width/2
    })
  }
  function offerings(d) {
    clearCourt(d)
    ribs(d)
    const candidates=d.reserve.filter(e=>!e.dead&&!e.retired&&e.yielding===d.id)
    d.seats=sides.map((i,j)=>{
      const q={x:d.anchor.x+i*(d.second?54:82),y:d.anchor.y+88}
      const e=candidates[j]
      if(e) {
        q.home=pos(e)
        q.foe=e
        delete e.yielding
        e.offering=true
        move(e,q)
      }
      q.cord=line(d.owner,q,16)
      return q
    })
    d.knot=mix(...d.seats,.5)
    d.source=pos(d.second?d.seats[1]:d.owner)
    d.go('offer',1.92,'channel','',()=>{
      impact(d)
      for(const q of d.seats) {
        if(!q.cut&&(!q.foe||E.wipe(e=>e===q.foe))) d.teeth++
        returnSeat(d,q)
      }
      if(!d.second&&!d.teeth) d.solve()
      else d.gap()
    },()=>{
      if(!d.p.walked) return
      if(d.second) {
        if(!d.mobile&&dist(d.p,d.knot)<=30) {
          d.seats[0].cut=true
          d.mobile=pos(d.knot)
          ring(d.knot,54)
        }
      } else for(const q of d.seats) {
        if(!q.cut&&dist(d.p,d.owner)>36&&on(d.p,q.cord)) {
          q.cut=true
          ring(q,38)
          returnSeat(d,q)
        }
      }
    })
  }
  register('drowned-court',{
    wipe:true,layout:d=>[at(d.anchor,up,40)],
    preview(d) {
      const nearby=G.EnemyMgr.list.filter(e=>E.ordinary(e)&&dist(e,d.anchor)<=320)
        .sort((a,b)=>dist(a,d.anchor)-dist(b,d.anchor))
      d.meal=nearby.slice(0,6).map(e=>({e,from:pos(e)}))
      d.reserve=nearby.slice(6,8)
    },
    enter(d) {
      d.wiped=E.wipe(e=>d.meal.some(v=>v.e===e))
      d.meal=[]
      d.ribCount=Math.max(2,Math.ceil(d.wiped/2))
      d.teeth=0
      d.sound('enter',true)
      ribs(d)
    },
    restore:ribs,dispose:clearCourt,transform:clearCourt,
    a:offerings,
    b(d) {
      shields(d)
      d.go('dividend',1.36,'windup','',()=>{
        impact(d)
        const safe=covered(d)
        if(!safe&&dist(d.source,d.p)<=320) d.hit()
        ring(d.source,320,'#ff5269')
        const stripped=!!d.mobile
        d.ribs.length=Math.max(1,d.ribs.length-d.teeth)
        clearCourt(d)
        if(stripped&&safe) d.solve()
        else d.gap()
      },()=>shields(d),1)
    }
  })

  // Chalk graves work on an empty floor. Once a march starts, its fixed
  // routes are the only source of echoes. Bearers use targetable, lootless
  // grave nodes, so even an auto-attack on the arrival frame has one owner.
  function retire(d) {
    for(const l of d.routes||[]) if(l.body) l.body.dead=true
    d.routes=[]
    d.echoes=[]
    d.blink=null
  }
  function cemetery(d) {
    retire(d)
    d.first=d.shelter=null
    d.reversed=false
    d.thread=null
    d.bell=at(d.anchor,up,64)
    d.graves=[{x:d.anchor.x,y:d.anchor.y+128},
      ...sides.map(i=>({x:d.anchor.x+i*98,y:d.anchor.y+22}))]
    // Only use a recent position when it leaves all three seals legible.
    for(const q of d.sites||[]) {
      const g=d.graves.find(v=>!v.used&&dist(v,q)<52)
      if(g&&dist(q,d.bell)<=200&&dist(q,d.bell)>=112&&
        d.graves.every(v=>v===g||(dist(v,q)>108&&dist(v,q)<=200))) {
        move(g,q)
        g.used=true
      }
    }
    d.sites=[]
  }
  function seal(d) {
    if(d.shelter) return
    const p=d.p
    for(const q of d.graves) {
      if(q===d.first||dist(p,q)>38) continue
      q.sealed=true
      ring(q,52)
      if(d.second&&!d.first) {
        d.first=q
        const next=d.graves.filter(v=>v!==q).sort((a,b)=>dist(a,p)-dist(b,p))[0]
        d.thread=line(q,next,22)
        d.bell=pos(q)
      } else d.shelter=q
      break
    }
  }
  function turnBack(d) {
    if(!d.thread||d.reversed||!on(d.p,d.thread)||dist(d.first,d.p)<48||!d.p.walked) return
    d.reversed=true
    ring(d.p,48)
  }
  function march(d) {
    impact(d)
    d.routes=d.graves.filter(q=>!q.sealed).map(q=>{
      const l=line(q,d.bell,42)
      const c=G.getCreature(38)
      const e=l.body=new G.Enemy(c,q.x,q.y,{hp:d.owner.maxHp*.009,spd:70,dmg:0,xp:0})
      e.grave=true
      e.goldDrop=0
      e.r=16
      G.EnemyMgr.list.push(e)
      return l
    })
    d.go('march',2.86,'charge','',()=>{
      for(const l of d.routes) l.body.dead=true
      d.gap()
    },(k,dt)=>{
      turnBack(d)
      for(const l of d.routes) {
        const e=l.body
        if(e.dead) continue
        const goal=d.reversed?l.from:l.to
        if(dist(e,goal)>70*dt+1e-8) move(e,at(e,angle(e,goal),70*dt))
        else {
          e.dead=true
          if(!d.reversed) d.echoes.push(l)
          ring(goal,35,d.reversed?'#67ffdb':'#ff5269')
        }
      }
      if(d.routes.every(l=>l.body.dead)) d.gap()
    })
  }
  function toll(d) {
    impact(d)
    const safe=d.shelter&&dist(d.p,d.shelter)<=48
    if(!safe&&dist(d.p,d.bell)<=260) d.hit()
    ring(d.bell,260,'#ff5269')
    if(!d.echoes.length) return safe?d.solve():d.gap()
    d.go('echo',1.12,'channel','',()=>{
      impact(d)
      if(d.echoes.some(l=>on(d.p,l))) d.hit()
      for(const l of d.echoes) G.FX.impact.line(l.from.x,l.from.y,l.to.x,l.to.y,'#fff4cf',42)
      retire(d)
      d.gap()
    },null,d.echoes.length)
  }
  register('ash-bell',{
    layout:above,
    preview(d) {
      d.sites=[...d.st.remains,...(d.st.fen?.corpses||[])].reverse().map(pos)
      d.ashes=G.EnemyMgr.list.filter(e=>E.ordinary(e)&&dist(e,d.anchor)<300).slice(0,6).map(pos)
      cemetery(d)
    },
    approach:seal,
    enter(d) {d.ashes=[];d.fresh=true},
    restore:cemetery,transform:cemetery,dispose:retire,
    tick(d,dt) {
      if(d.stage.name==='ready'||d.stage.name==='pall') seal(d)
      if(d.stage.name==='pall') {
        const q=at(d.anchor,up,98)
        q.x+=92*Math.sin(d.clock*2)
        move(d.owner,mix(d.owner,q,Math.min(1,dt*4)))
      }
    },
    a(d) {
      if(!d.fresh) cemetery(d)
      d.fresh=false
      d.go('pall',d.second?2.04:1.52,'windup','',()=>march(d),()=>turnBack(d))
    },
    b(d) {
      blink(d,d.owner,pos(d.bell),()=>{
        d.go('toll',1.34,'windup','',()=>toll(d),null,1)
      })
    }
  })

  // The two scale pans are a choice of blocked band. Never damage the
  // runner for a pledge, and never close the 108-unit crossing between them.
  function scales(d) {
    d.weights=sides.map(i=>({x:d.anchor.x+48*i,y:d.anchor.y+62,inner:i<0}))
    d.inner=false
    d.closed=false
    d.chains=[]
  }
  function pledge(d) {
    if(d.choice) return
    const q=d.weights.find(w=>dist(d.p,w)<=32)
    if(q) {
      d.choice=q
      d.inner=q.inner
      ring(q,42)
    }
  }
  function clampCourt(d) {
    const {p,anchor}=d
    const r=dist(p,anchor),min=d.closed&&d.inner?62+p.r:0
    const max=(d.closed&&!d.inner?170:210)-p.r
    if(r>=min&&r<=max) return false
    move(p,at(anchor,r?angle(anchor,p):pi/2,G.U.clamp(r,min,max)))
    return true
  }
  function balance(d) {
    d.cage=210
    d.closed=false
    d.chains=[]
    E.contain(d.p)
  }
  function cut(d,l) {
    if(!d.p.walked||dist(d.p,d.anchor)<46||!on(d.p,l)) return false
    l.cut=true
    ring(l.to,46)
    impact(d)
    return true
  }
  function cleave(d,back) {
    const a=d.arc
    // The first stroke releases the band. The short return must allow
    // crossing straight through the center even on an inner pledge.
    d.closed=!back
    E.contain(d.p)
    d.go(back?'swing':'cleave',back?1.25:1.32,'windup','',()=>{
      impact(d)
      if(dist(d.p,d.anchor)<=260&&Math.cos(angle(d.anchor,d.p)-a)>=Math.cos(d.half)) d.hit()
      ring(at(d.anchor,a,110),88,'#ff5269')
      if(d.second&&!back) {
        d.arc+=pi
        cleave(d,true)
      } else {d.closed=false;d.gap()}
    },()=>{
      if(back&&cut(d,d.loose)) {
        d.inner=!d.inner
        d.closed=false
        d.solve()
      }
    },1)
  }
  register('unpaid-names',{
    layout:d=>[at(d.anchor,up,28)],
    preview:scales,approach:pledge,
    enter(d) {
      balance(d)
      d.go('pledge',1.2,'idle','',()=>{
        d.closed=true
        E.contain(d.p)
        d.begin('a')
      },()=>pledge(d))
    },
    restore:balance,transform:balance,contain:clampCourt,
    dispose(d) {d.chains=[];d.closed=false},
    facing:d=>['cleave','swing'].includes(d.stage.name)?d.arc:undefined,
    a(d) {
      const a=dist(d.p,d.anchor)>68?angle(d.anchor,d.p):pi/2
      d.loose=null
      d.chains=sides.map(i=>{
        const to=fit(at(d.anchor,a+1.02*i,150),24)
        return line(d.anchor,to,18)
      })
      d.go('names',1.94,'channel','',()=>{
        d.closed=false
        d.gap()
      },()=>{
        if(d.second&&d.loose) return
        for(const l of d.chains) if(!l.cut&&cut(d,l)) {
          d.loose=d.chains.find(v=>!v.cut)
          if(!d.loose) {
            d.closed=false
            d.solve()
          }
          break
        }
      })
    },
    b(d) {
      d.arc=angle(d.anchor,d.loose?.to??d.p)
      d.half=d.loose?.4*pi:pi/2
      if(!d.loose) d.loose=line(d.anchor,at(d.anchor,d.arc,150),18)
      cleave(d,false)
    }
  })
})()
