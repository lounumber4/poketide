// Sapphire Shoals. Plans publish the same fixed paths and disks used by the
// floor painter. Only the owner advances the clock or spends the hit budget.
;(()=>{
  const E=G.Encounters,{pos,angle,at,mix,dist,fit}=E
  const pi=Math.PI,up=-pi/2
  const line=(from,to,width)=>({from:pos(from),to:pos(to),width})
  const on=(p,l)=>G.Combat.segment(l.from,l.to,p,l.width)
  const ring=(q,r,col='#55ffce')=>G.FX.impact.ring(q.x,q.y,6,r,col,.34,4)
  const move=(b,q)=>Object.assign(b,pos(q))
  const wind=d=>d.owner.signature.timing.wind[d.phase-1]
  const impact=d=>d.sound(d.cue,true)
  const above=d=>[at(d.anchor,up,d.st.arena?92:112)]
  const framing={height:946,offset:98}
  function clear(d) {
    d.blink=null
    d.gustUntil=d.streamUntil=0
  }
  function register(name,plan) {
    E.register(name,{art:G.ShoalsArt,framing,wordless:true,noRush:()=>true,dispose:clear,transform:clear,...plan})
  }
  // Draw the destination before folding the departing sprite. The movement
  // commits in the stage callback, so a phase change cancels it atomically.
  function blink(d,body,q) {
    d.blink={body,from:pos(body),to:pos(q),at:d.clock+.16}
  }
  function arrive(d) {
    const {body,to}=d.blink
    move(body,to)
    body.trailPoints.length=0
    d.blink.at=d.clock
  }
  function remember(d,seconds) {
    const a=d.history
    a.push({...pos(d.p),t:d.st.time})
    while(a.length>2 && a[1].t<d.st.time-seconds) a.shift()
  }
  function catchWind(d) {
    if(d.collected || !d.p.walked || !on(d.p,d.tail)) return
    d.collected=true
    d.gustUntil=d.clock+4
    ring(d.p,40)
  }
  function bolt(d) {
    const q=d.owner,a=angle(q,d.p)
    d.bolt=line(q,at(q,a,dist(q,d.p)+144),46)
    d.bent=false
    d.go('bolt',wind(d),'windup','',()=>{
      impact(d)
      if(d.bent) ring(d.owner,84)
      else if(on(d.p,d.bolt)) d.hit()
      if(!d.second) return d.bent?d.solve():d.gap()
      d.eye={...fit(d.bent?d.bend:at(d.p,angle(d.p,d.anchor),76),58),r:56}
      d.go('return',wind(d),'channel','',()=>{
        impact(d)
        if(dist(d.eye,d.p)>d.eye.r) d.hit()
        ring(d.eye,82)
        if(d.bent) d.solve()
        else d.gap()
      },null,1)
    },()=>{
      if(!d.bent&&d.gustUntil>d.clock&&d.p.walked&&on(d.p,d.bolt)) {
        d.bent=true
        d.bend=pos(d.p)
        d.gustUntil=0
        ring(d.p,56)
      }
    },1)
  }
  register('squall',{
    layout:above,
    preview(d) {
      d.sign=d.st.crosswind=-(d.st.crosswind||-1)
      d.history=[]
    },
    approach(d) {
      remember(d,.4)
      d.history.at(-1).steering=d.p.steering
      let x=0,y=0
      for(const q of d.history) if(q.t>d.st.time-.4+1e-9&&q.steering!=null) {
        x-=Math.cos(q.steering)
        y-=Math.sin(q.steering)
      }
      d.push=Math.hypot(x,y)>.1?fit(at(d.p,Math.atan2(y,x),60),d.p.r):null
    },
    enter(d) {
      if(d.push) G.World.move(d.p,d.push.x-d.p.x,d.push.y-d.p.y)
      d.streamUntil=d.clock+3
    },
    tick(d,dt) {
      if(d.clock<d.streamUntil) G.World.move(d.p,d.st.crosswind*32*dt,0)
      if(d.stage.name==='ready'||d.stage.name==='squall') {
        const q=at(d.anchor,0,68*Math.sin(d.clock*2)*d.st.crosswind)
        const dest=at(q,up,d.st.arena?92:112)
        move(d.owner,mix(d.owner,dest,Math.min(1,140*dt/Math.max(1,dist(d.owner,dest)))))
      }
    },
    a(d) {
      const p=d.p,q=fit({x:p.x,y:p.y+(p.motion?.y||0)*.18},50)
      const sign=d.sign
      d.sign=-sign
      d.wind=sign
      const from=fit(at(q,0,-sign*154),38),to=fit(at(q,0,sign*154),38)
      d.gust=line(from,to,74)
      d.tail=line(from,from,44)
      d.head=from;d.collected=false;d.gustUntil=0
      d.go('squall',wind(d),'windup','',()=>{
        impact(d)
        let struck=false
        d.go('gust',dist(from,to)/(d.second?326:274),'charge','',()=>{
          d.tail.to=to
          d.gap('',()=>catchWind(d))
        },k=>{
          const old=d.head
          d.head=mix(from,to,k)
          if(!struck && G.Combat.segment(old,d.head,p,74)) {
            struck=true
            if(d.hit(true)) G.World.move(p,48*sign,0)
          }
          if(dist(from,d.head)>64) {
            d.tail.to=at(d.head,0,-sign*64)
            catchWind(d)
          }
        },1)
      },null,1)
    },
    b(d) {
      blink(d,d.owner,fit({x:d.p.x-136*d.wind,y:d.p.y-76},64))
      d.go('upwind',.16,'teleport_out','',()=>{arrive(d);bolt(d)})
    }
  })

  // A single published capsule is swept end to end. Only the bright
  // leading edge hits, leaving the crossed part safe to step back onto.
  function sweep(d,name,l,warning,travel,end) {
    d.sweep=l
    d.head=l.from
    d.go(name,warning,'windup','',()=>{
      impact(d)
      let struck=false
      d.go('sweep',travel,'charge','',end,k=>{
        const old=d.head
        d.head=mix(l.from,l.to,k)
        if(!struck && G.Combat.segment(old,d.head,d.p,l.width)) {
          struck=true
          d.hit()
        }
      },1)
    },null,1)
  }
  function discharge(d,name,seconds,lanes,end) {
    d.lanes=lanes
    d.go(name,seconds,'windup','',()=>{
      impact(d)
      for(const l of lanes) G.FX.impact.line(l.from.x,l.from.y,l.to.x,l.to.y,'#ff455a',l.width)
      const hit=lanes.some(l=>on(d.p,l))
      if(hit) d.hit()
      end(hit)
    },null,lanes.length)
  }
  register('borrowed-hours',{
    layout:above,
    enter(d) {d.side=1},
    a(d) {
      const o=d.owner,a=angle(o,d.p)
      const l=line(o,at(o,a,Math.max(340,dist(o,d.p)+90)),92)
      sweep(d,'cleave',l,d.second?.86:1.06,.44,()=>d.gap())
    },
    b(d) {
      d.side*=-1
      blink(d,d.owner,fit({x:d.anchor.x+d.side*120,y:d.anchor.y-84},60))
      d.go('vanish',.16,'teleport_out','',()=>{
        arrive(d)
        // An open channel on either side of the aimed surge.
        const a=d.second?pi/2+d.side*.32:pi/2
        const lanes=(d.second?[-1,0,1]:[0,d.side]).map(i=>{
          const q=at(d.p,a+pi/2,132*i)
          return line(at(q,a,-275),at(q,a,275),62)
        })
        discharge(d,'surge',d.second?.9:1.1,lanes,()=>{
          const wave=d.wave={...pos(d.owner),inner:94,outer:186}
          d.go('crash',d.second?.92:1.08,'channel','',()=>{
            impact(d)
            const r=dist(wave,d.p)
            ring(wave,wave.outer,'#ff455a')
            if(r+d.p.r>=wave.inner&&r-d.p.r<=wave.outer) {d.hit();d.gap()}
            else d.solve()
          },null,1)
        })
      })
    }
  })

  function thrust(d) {
    const lanes=d.lanes
    impact(d)
    d.go('thrust',d.second?.77:.32,'charge','',()=>d.gap(),k=>{
      for(const [i,l] of lanes.entries()) {
        const t=(d.elapsed-i*.45)/.32
        if(t<=0||l.done) continue
        const b=d.bodies[l.i],old=pos(b)
        move(b,mix(l.from,l.to,Math.min(1,t)))
        if(G.Combat.segment(old,b,d.p,l.width)) d.hit()
        if(t>=1-1e-9) l.done=true
      }
    },lanes.length)
  }
  function fan(d) {
    const b=d.bodies[d.lanes.at(-1).i],old=pos(d.blink.body)
    arrive(d)
    move(b,old)
    b.trailPoints.length=0
    impact(d)
    let struck=false
    d.go('blades',.74,'channel','',()=>{
      d.lead=1-d.lead
      if(struck) d.gap()
      else d.solve()
    },k=>{
      for(const l of d.blades) {
        const prev=l.tip??l.from
        l.tip=mix(l.from,l.to,k)
        if(!struck&&G.Combat.segment(prev,l.tip,d.p,l.width)) {
          struck=true
          d.hit()
        }
      }
    },d.blades.length)
  }
  register('second-shore',{
    layout:d=>[-1,1].map(i=>({x:d.anchor.x+82*i,y:d.anchor.y-96})),
    enter(d) {d.lead=0;d.parryUntil=d.clock+.4},
    parry:(d,b)=>d.clock<d.parryUntil && b!==d.bodies[d.lead],
    facing(d,b) {
      if(!['lunge','thrust'].includes(d.stage.name)) return
      const l=d.lanes.find(l=>d.bodies[l.i]===b)
      if(l) return angle(l.from,l.to)
    },
    a(d) {
      const q=fit(d.p,118),lead=d.lead
      const starts=d.bodies.map(pos)
      const set=[lead,1-lead].map(i=>{
        const a=pi*(i?.75:.25)
        return {...line(at(q,a,-140),at(q,a,140),44),i}
      })
      d.lanes=d.second?set:[set[0]]
      d.go('lunge',d.second?.68:.64,'windup','',()=>thrust(d),k=>{
        for(const l of set) move(d.bodies[l.i],mix(starts[l.i],l.from,Math.min(1,k*3)))
        if(d.second&&k>=.5) d.lead=1-lead
      },d.lanes.length)
    },
    b(d) {
      const {to,i}=d.lanes.at(-1),a=angle(to,d.p)
      d.blades=[-1,0,1].map(j=>line(to,at(to,a+j*.53,Math.max(280,dist(to,d.p)+60)),16))
      d.go('exchange',.6,'windup','',()=>{
        blink(d,d.bodies[1-i],to)
        d.go('swap',.16,'teleport_out','',()=>fan(d),null,3)
      },null,3)
    }
  })

  register('glass-sea',{
    layout:above,
    enter(d) {d.side=1},
    a(d) {
      d.side*=-1
      const a=d.side*(d.second?.42:.22)
      const l=line(at(d.p,a,-280*d.side),at(d.p,a,280*d.side),84)
      sweep(d,'arcane',l,d.owner.signature.timing.figure[d.phase-1],.56,()=>d.gap())
    },
    b(d) {
      const lanes=(d.second?[-1,0,1]:[-1,1]).map(i=>{
        const a=pi/2+i*(d.second?pi/3:pi/4)
        return line(at(d.p,a,-246),at(d.p,a,246),34)
      })
      discharge(d,'volley',d.second?1:1.15,lanes,hit=>hit?d.gap():d.solve())
    }
  })

  const strip=(d,i)=>at(d.anchor,0,(i-1)*116)
  const laneOf=(d,p)=>G.U.clamp(1+Math.round((p.x-d.anchor.x)/116),0,2)
  function frame(d) {
    d.cage={x:174,y:180}
    d.flow=1;d.flood=[0,0,0]
    d.flood[d.p.x>d.anchor.x?0:2]=d.clock+8
    d.next=1
    E.contain(d.p)
  }
  function flood(d,i) {
    d.flood[i]=d.clock+5
    d.next=(i+d.flow+3)%3
    if(d.flood.every(v=>v>d.clock)) d.flood[d.next]=0
  }
  function breaker(d,sign) {
    const p=d.p
    const candidates=[0,1,2].sort((a,b)=>dist(strip(d,a),p)-dist(strip(d,b),p))
    // Budget the warning alone at chilled walking speed, even against
    // the launch edge. Reopen the nearest strip before painting the gate.
    const warning=sign<0?1.25:1.16
    const reach=p.creature.spd*p.S.spd*1.68*.68*G.DevMode.values.playerSpeed*(warning-.4)
    const reachable=j=>Math.abs(strip(d,j).x-p.x)<=reach+42-p.r
    const dry=candidates.filter(j=>d.flood[j]<=d.clock&&reachable(j))
    const repeat=sign<0&&d.passed&&reachable(d.gate)
    const alternate=sign>0?dry.find(j=>j!==laneOf(d,p)):null
    const i=repeat?d.gate:alternate??dry[0]??candidates[0]
    d.flood[i]=0
    d.gate=i;d.gapX=strip(d,i).x
    d.wallSign=sign;d.wallY=d.anchor.y-sign*180
    d.passed=false;d.crossed=false
    const home=pos(d.owner),rim=fit({x:d.anchor.x+(i===0?120:-120),y:d.wallY+sign*46},d.owner.r)
    d.go(sign>0?'breaker':'undertow',warning,'windup','',()=>{
      impact(d)
      d.go('wave',1.68,'charge','',()=>{
        const j=d.next===i?(i+d.flow+3)%3:d.next
        flood(d,d.passed?j:i)
        if(d.second&&sign>0) breaker(d,-1)
        else d.gap()
      },k=>{
        d.wallY=d.anchor.y+sign*(360*k-180)
        const bank={x:d.gapX+(i===0?72:-72),y:d.anchor.y-sign*64}
        move(d.owner,mix(rim,bank,Math.min(1,k*2)))
        if(!d.crossed && sign*(d.wallY-p.y)>=0) {
          d.crossed=true
          d.passed=Math.abs(p.x-d.gapX)<=42-p.r
          if(!d.passed) d.hit()
          else ring(p,40)
        }
      },2)
    },k=>move(d.owner,mix(home,rim,Math.min(1,k*2))),2)
  }
  register('whitecaps',{
    layout:above,pad:180,enter:frame,restore:frame,
    contain(d) {
      const {p,cage,anchor}=d,old=pos(p)
      for(const axis of ['x','y']) {
        const r=cage[axis]-p.r
        p[axis]=G.U.clamp(p[axis],anchor[axis]-r,anchor[axis]+r)
      }
      return p.x!==old.x||p.y!==old.y
    },
    water:d=>d.flood[laneOf(d,d.p)]>d.clock?'deep':'sandbar',
    speed:d=>d.cage&&d.plan.water(d)==='deep'?.7:1,
    dispose(d) {
      clear(d)
      if(d.flood) G.Environment.clearBreath(d.p)
      d.flood=null
    },
    a:d=>breaker(d,1),
    b(d) {
      const q=d.breach={...pos(d.p),r:62},i=laneOf(d,q)
      d.drain=d.flood[i]>d.clock
      d.go('breach',1.04,'windup','',()=>{
        blink(d,d.owner,fit(q,d.owner.r))
        d.go('submerge',.16,'teleport_out','',()=>{
          arrive(d);impact(d)
          ring(q,q.r,'#ff576e')
          if(dist(q,d.p)<=q.r+d.p.r) d.hit()
          if(d.drain) {
            d.flood[i]=0
            d.flow=-d.flow
            d.next=(i+d.flow+3)%3
            d.solve()
          } else d.gap()
        },null,1)
      },null,1)
    }
  })
})()
