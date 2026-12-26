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
    d.truce=false
    d.ghosts=[]
    d.echoes=[]
    d.shards=[]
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
  function sample(a,k) {
    const n=(a.length-1)*G.U.clamp(k,0,1),i=Math.floor(n)
    return mix(a[i],a[Math.min(i+1,a.length-1)],n-i)
  }
  // Capture harmless glass copies before the spawn lock retires hostile
  // projectiles. Neither encounters nor their shields convert player shots.
  function suspend(d,limit) {
    d.ghosts=G.Projectiles.all().filter(q=>!q.friendly&&!q.boss&&q.life>q.t)
      .sort((a,b)=>dist(a,d.p)-dist(b,d.p)).slice(0,limit).map(pos)
    d.history=[]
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

  function unspool(d) {
    const path=d.path
    arrive(d)
    impact(d)
    const p=d.p
    const start=pos(d.owner)
    const perch={x:start.x,y:Math.min(start.y,Math.max(d.points[0].y,start.y-144))}
    // Leave the fold clear even on a short L-shaped recording.
    const rest=[perch,d.points[0],start].find(q=>dist(q,d.pin)>=94)??start
    d.echoes=d.second?[pos(path[0]),pos(path.at(-1))]:[pos(path.at(-1))]
    let struck=false
    d.go('replay',d.second?1.1:1.38,'channel','',()=>{
      d.echoes=[]
      d.gap()
    },k=>{
      move(d.owner,mix(start,rest,Math.min(1,k*2.2)))
      for(const [i,q] of d.echoes.entries()) {
        const old=pos(q)
        move(q,sample(path,d.second?(i?1-k/2:k/2):1-k))
        if(!struck && (!d.second||dist(p,d.fold)>64) && G.Combat.segment(old,q,p,64)) {
          d.hit();struck=true
        }
      }
    },d.echoes.length)
  }
  register('borrowed-hours',{
    layout:above,
    preview:d=>suspend(d,12),
    approach:d=>remember(d,2),
    enter(d) {
      d.intro=d.history.length?d.history:[pos(d.p)]
      d.pin=d.intro.find(q=>dist(q,d.p)<=100)??pos(d.p)
    },
    tick(d) {
      if(d.stage.name==='ready'&&d.intro) d.shadow=sample(d.intro,1-d.k)
    },
    a(d) {
      d.path=[pos(d.p)]
      d.go('record',1.4,'channel','',()=>{
        d.fold=sample(d.path,.5)
        d.pin=d.second?d.fold:d.path[0]
        const end=fit(d.path.at(-1),d.owner.r)
        // A stationary recording still needs a visible, cuttable thread.
        if(dist(end,d.pin)<75) {
          const a=dist(end,d.anchor)>32?angle(end,d.anchor):up
          Object.assign(end,fit(at(end,a,132),d.owner.r))
        }
        d.destination=end
        d.go('rewind',.88,'windup','',()=>{
          blink(d,d.owner,end)
          d.go('vanish',.16,'teleport_out','',()=>unspool(d),null,d.second?2:1)
        },null,d.second?2:1)
      },()=>d.path.push(pos(d.p)))
    },
    b(d) {
      d.thread=line(d.pin,d.owner,14)
      d.go('thread',1.82,'channel','',()=>{
        const b=d.owner
        b.hp=Math.min(b.maxHp,b.hp+b.maxHp*.015)
        ring(b,70,'#ff8862')
        d.gap()
      },()=>{
        if(d.p.walked&&on(d.p,d.thread)) {impact(d);ring(d.p,52);d.solve()}
      },1)
    }
  })

  function gild(d) {
    if(d.pearl.gold||!d.p.walked||!on(d.p,d.rail)) return
    d.pearl.gold=true
    ring(d.pearl,38,'#ffe474')
  }
  function thrust(d) {
    const lanes=d.lanes
    impact(d)
    d.go('thrust',d.second?.77:.32,'charge','',()=>{
      d.rail={...lanes.at(-1),width:18}
      d.pearl={...pos(d.rail.to),gold:false}
      d.gap('',()=>gild(d))
    },k=>{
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
    const b=d.bodies[d.rail.i],old=pos(d.blink.body)
    arrive(d)
    move(b,old)
    impact(d)
    const returned=d.pearl.gold
    if(returned) d.blades=[line(d.pearl,b,16)]
    d.go('blades',returned?.32:1.26,'channel','',()=>{
      d.lead=1-d.lead
      if(returned) {ring(b,75);d.solve()}
      else d.gap()
    },k=>{
      for(const l of d.blades) {
        const prev=l.tip??l.from
        l.tip=mix(l.from,l.to,k)
        if(!returned && G.Combat.segment(prev,l.tip,d.p,16)) d.hit()
      }
    },returned?0:3)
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
      d.go('lunge',d.second?1.18:.98,'windup','',()=>thrust(d),k=>{
        for(const l of set) move(d.bodies[l.i],mix(starts[l.i],l.from,Math.min(1,k*3)))
        if(d.second&&k>=.5) d.lead=1-lead
      },d.lanes.length)
    },
    b(d) {
      const a=angle(d.pearl,d.p)
      d.blades=[-1,0,1].map(i=>line(d.pearl,at(d.pearl,a+i*22*pi/180,252),16))
      d.go('exchange',.94,'windup','',()=>{
        blink(d,d.bodies[1-d.rail.i],d.pearl)
        d.go('swap',.16,'teleport_out','',()=>fan(d),()=>gild(d),3)
      },()=>gild(d),3)
    }
  })

  function crystal(d,q) {
    d.patch={...fit(q,58),r:58}
    d.nextPatch=null
  }
  function mirrors(d) {
    d.truce=false
    const b=d.owner,h=d.history
    const n=d.sealed?0:Math.max(d.second?1:0,d.glints)
    d.rays=Array.from({length:n},(_,i)=>{
      const q=h.findLast(v=>v.t<=d.st.time-i*.4+1e-8)??h[0]
      const a=angle(b,q)
      return line(b,at(b,a,Math.max(320,dist(b,q)+126)),36)
    })
    d.go('answer',wind(d),'windup','',()=>{
      impact(d)
      if(!n) {ring(b,84);return d.solve()}
      if(d.rays.some(l=>on(d.p,l))) d.hit()
      for(const l of d.rays) G.FX.impact.line(b.x,b.y,l.to.x,l.to.y,'#fff6da',l.width)
      d.gap()
    },null,n)
  }
  register('glass-sea',{
    layout:above,
    preview:d=>suspend(d,6),
    approach:d=>remember(d,.85),
    enter(d) {
      d.shards=[-1,0,1].map(i=>fit({x:d.anchor.x+i*100,y:d.anchor.y+62}))
      d.history.push({...pos(d.p),t:d.st.time})
    },
    tick(d) {
      remember(d,.85)
      if(d.clock>=5) d.shards=[]
      if(d.stage.name==='ready') {
        const q=d.shards.find(v=>dist(v,d.p)<24+d.p.r)
        if(q) {crystal(d,q);d.shards.splice(d.shards.indexOf(q),1)}
      }
    },
    intercept(d,shot) {
      if(shot.boss||!d.shards) return false
      const i=d.shards.findIndex(q=>dist(q,shot)<=shot.r+19)
      if(i<0) return false
      ring(d.shards.splice(i,1)[0],42)
      return true
    },
    a(d) {
      if(!d.patch || d.index>1 || dist(d.patch,d.p)>156) {
        const a=dist(d.p,d.anchor)>32?angle(d.p,d.anchor):0
        crystal(d,at(d.p,a,74))
      }
      d.glints=0;d.sealed=false;d.nextPatch=null
      let bank=0,drain=0,still=0
      d.go('mirror',d.owner.signature.timing.figure[d.phase-1],'channel','',()=>{
        d.truce=false
        d.gap()
      },(k,dt)=>{
        const inside=dist(d.p,d.patch)<=d.patch.r
        d.truce=inside
        if(inside) {
          bank=0;drain+=dt
          if(drain>=.3-1e-9) {d.glints=Math.max(0,d.glints-1);drain=0}
          still=d.p.walked?0:still+dt
          if(d.second&&!d.nextPatch&&still>=.32) {
            const a=angle(d.patch,d.anchor)
            d.nextPatch={...fit(at(d.patch,a,94),44),r:44}
            d.stage.duration=Math.max(d.stage.duration,d.elapsed+1.1)
          }
        } else {
          still=drain=0
          bank+=dt
          if(bank>=.4-1e-9) {d.glints=Math.min(3,d.glints+1);bank=0}
        }
        if(d.nextPatch&&dist(d.p,d.nextPatch)<=d.nextPatch.r) {
          d.glints=0;d.sealed=true;d.truce=false
          ring(d.nextPatch,62)
          d.begin('b')
        }
      })
    },
    b:mirrors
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
    speed:d=>d.cage&&d.flood[laneOf(d,d.p)]>d.clock?.7:1,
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
