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

  // The expanding crest is a countdown. The entire red band lands at
  // once, leaving both the eye and the far side open for the dodge.
  function shock(d,origin,inner,outer,seconds,end) {
    const q=d.wave={...pos(origin),inner,outer}
    d.go('shockwave',seconds,'channel','',()=>{
      impact(d)
      ring(q,outer,'#ff455a')
      const r=dist(d.p,q),hit=r+d.p.r>=inner && r-d.p.r<=outer
      if(hit) d.hit()
      end(hit)
    },null,1)
  }
  function punish(d,hit) {
    if(hit) d.gap()
    else d.solve()
  }
  function sweep(d,name,a,width,spacing,seconds,end) {
    const lanes=d.lanes=(d.second?[-1,0,1]:[0,1]).map(i=>{
      const q=at(d.p,a+pi/2,spacing*i)
      return line(at(q,a,-268),at(q,a,268),width)
    })
    d.go(name,seconds,'windup','',()=>{
      impact(d)
      for(const l of lanes) G.FX.impact.line(l.from.x,l.from.y,l.to.x,l.to.y,'#ff455a',l.width)
      if(lanes.some(l=>on(d.p,l))) d.hit()
      end()
    },null,lanes.length)
  }
  register('ninth-mire',{
    layout:above,
    enter(d) {d.cage=218;E.contain(d.p)},
    tick(d,dt) {
      if(['ready','gap','recover'].includes(d.stage.name)) {
        const q=at(d.points[0],0,96*Math.sin(d.clock*1.5))
        move(d.owner,mix(d.owner,q,Math.min(1,dt*4)))
      }
    },
    a(d) {
      const home=pos(d.owner),q=d.slam={...fit(d.p,52),r:78}
      d.go('slam',d.second?.96:1.16,'windup','',()=>{
        impact(d)
        ring(q,q.r,'#ff455a')
        if(dist(q,d.p)<=q.r+d.p.r) d.hit()
        shock(d,q,98,170,d.second?.9:1.04,()=>d.gap())
      },k=>move(d.owner,mix(home,q,Math.max(0,k*4-3))),1)
    },
    b(d) {
      sweep(d,'tendrils',d.second?pi*.32:0,58,130,d.second?.9:1.04,()=>{
        const a=angle(d.p,d.anchor)+pi/2
        const pools=d.pulses=(d.second?[-1,0,1]:[0,1]).map(i=>({...at(d.p,a,124*i),r:46}))
        d.go('pulse',d.second?.82:.98,'windup','',()=>{
          impact(d)
          for(const q of pools) ring(q,q.r,'#ff455a')
          const hit=pools.some(q=>dist(q,d.p)<=q.r+d.p.r)
          if(hit) d.hit()
          punish(d,hit)
        },null,pools.length)
      })
    }
  })

  // Grave nodes are targetable, lootless and driven solely by this stage.
  // Only the nova's disk destroys survivors. The others fade on the reset.
  function clearCourt(d) {
    for(const l of d.rushes||[]) l.body.dead=true
    d.rushes=[]
  }
  function nova(d) {
    const q=d.nova={...pos(d.p),r:106}
    d.go('nova',d.second?1.04:1.2,'windup','',()=>{
      impact(d)
      ring(q,q.r,'#ff455a')
      for(const {body} of d.rushes) if(!body.dead&&dist(q,body)<=q.r+body.r) {
        ring(body,42)
        body.die('#67ffdb',false)
      }
      const hit=dist(q,d.p)<=q.r+d.p.r
      if(hit) d.hit()
      punish(d,hit)
    },null,1)
  }
  register('drowned-court',{
    wipe:true,layout:above,
    preview(d) {
      const nearby=G.EnemyMgr.list.filter(e=>E.ordinary(e)&&dist(e,d.anchor)<=320)
        .sort((a,b)=>dist(a,d.anchor)-dist(b,d.anchor))
      d.meal=nearby.slice(0,6).map(e=>({e,from:pos(e)}))
    },
    enter(d) {
      d.wiped=E.wipe(e=>d.meal.some(v=>v.e===e))
      d.meal=[]
      d.sound('enter',true)
    },
    restore:clearCourt,dispose:clearCourt,transform:clearCourt,
    a(d) {
      clearCourt(d)
      sweep(d,'lances',angle(d.owner,d.p),42,110,d.second?.76:.92,()=>{
        shock(d,d.owner,76,156,d.second?.84:.98,()=>d.gap())
      })
    },
    b(d) {
      const p=d.p,sign=p.x>=d.anchor.x?1:-1
      const rushes=d.rushes=(d.second?[-1,0,1]:[0,p.y>d.anchor.y?-1:1]).map(i=>{
        const q=at(p,pi/2,i*100)
        const l=line(fit(at(q,0,-sign*222),18),fit(at(q,0,sign*32),18),38)
        const e=l.body=new G.Enemy(G.getCreature(38),l.from.x,l.from.y,
          {hp:d.owner.maxHp*.012,spd:0,dmg:0,xp:0})
        e.grave=true
        e.goldDrop=0
        e.r=16
        G.EnemyMgr.list.push(e)
        return l
      })
      d.go('raise',d.second?.74:.88,'windup','',()=>{
        impact(d)
        d.go('rush',.48,'charge','',()=>nova(d),k=>{
          for(const l of rushes) if(!l.body.dead) {
            const old=pos(l.body)
            move(l.body,mix(l.from,l.to,k))
            if(G.Combat.segment(old,l.body,p,l.width)) d.hit()
          }
        },rushes.length)
      },null,rushes.length)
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

  register('unpaid-names',{
    layout:above,
    enter(d) {d.cage=210;E.contain(d.p)},
    facing(d) {
      if(['lunge','dash'].includes(d.stage.name)) return angle(d.strike.from,d.strike.to)
      if(d.stage.name==='cleave') return d.arc
    },
    a(d) {
      const o=d.owner,a=angle(o,d.p)
      let to=at(d.p,a,92)
      if(dist(to,d.anchor)>160) to=at(d.anchor,angle(d.anchor,to),160)
      const l=d.strike=line(o,fit(to,o.r),56)
      d.go('lunge',d.second?.64:.78,'windup','',()=>{
        impact(d)
        d.go('dash',.3,'charge','',()=>d.gap(),k=>{
          const old=pos(o)
          move(o,mix(l.from,l.to,k))
          if(G.Combat.segment(old,o,d.p,l.width)) d.hit()
        },1)
      },null,1)
    },
    b(d) {
      d.arc=angle(d.owner,d.p)
      d.half=d.second?1.18:1.04
      d.reach=164
      d.go('cleave',d.second?.94:1.12,'windup','',()=>{
        impact(d)
        const o=d.owner,p=d.p
        const inside=dist(o,p)<=d.reach+p.r&&Math.cos(angle(o,p)-d.arc)>=Math.cos(d.half)
        const edge=sides.some(i=>G.Combat.segment(o,at(o,d.arc+i*d.half,d.reach),p,0))
        if(inside||edge) d.hit()
        ring(at(o,d.arc,86),78,'#ff455a')
        shock(d,o,86,168,d.second?.8:.96,hit=>punish(d,hit))
      },null,1)
    }
  })
})()
