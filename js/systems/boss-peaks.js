// Cinderfang Peaks. Each tell publishes the geometry used for its hit test.
// Only encounter-owned stages advance motion, resolve impacts or grant breaks.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const move=(o,q)=>Object.assign(o,pos(q))
  const line=(from,to,width)=>({from:pos(from),to:pos(to),width})
  const on=(q,l)=>G.Combat.segment(l.from,l.to,q,l.width)
  const ring=(q,r,col='#67ffdb')=>G.FX.impact.ring(q.x,q.y,6,r,col,.32,4)
  const strike=l=>G.FX.impact.line(l.from.x,l.from.y,l.to.x,l.to.y,'#fff4cf',l.width)
  const impact=d=>d.sound(d.cue||'enter',true)
  const above=d=>[at(d.anchor,up,90)]
  function register(name,plan) {
    E.register(name,{art:G.PeaksArt,framing:{height:968,offset:84},pad:186,wordless:true,
      holdOnWarning:true,noRush:()=>true,restore:plan.enter,...plan})
  }
  // holdCrowd moves the board away before landing. Select by warning-time
  // feet, then recheck eligibility and ownership when the blow actually lands.
  function mark(d,test) {
    d.marked=new Set(G.EnemyMgr.list.filter(e=>E.ordinary(e)&&test(e)))
  }
  function crush(d) {
    d.wiped=E.wipe(e=>d.marked.has(e)&&e.yielding===d.id)
    d.marked.clear()
    impact(d)
  }
  function blink(d,to,arrive) {
    const body=d.owner
    d.blink={body,from:pos(body),to,at:d.clock+.16}
    d.go('blink',.16,'teleport_out','',()=>{
      move(body,to)
      body.trailPoints.length=0
      d.blink.at=d.clock
      arrive()
    })
  }
  function record(d) {
    const h=d.history
    if(d.p.steering!=null&&d.p.walked) d.heading=d.p.steering
    if(h.length&&d.clock-h.at(-1).t<1/30-1e-8) return
    h.push({...pos(d.p),t:d.clock})
    while(d.clock-h[0].t>1.5) h.shift()
  }
  function dash(d,body,l,duration,end,{arrival=false,sample}={}) {
    let hit=false
    impact(d)
    d.go('dash',duration,'charge','',()=>end(hit),k=>{
      const last=pos(body)
      move(body,mix(l.from,l.to,k))
      sample?.()
      if(!hit&&G.Combat.segment(last,body,d.p,l.width)) {
        hit=true
        d.hit(arrival,arrival)
        if(arrival) end(true)
      }
    },1)
  }

  // Twin ignition. Keep a live wick only until the relay takes over.
  // Crossing the blue stripe turns its landing cold for both birds.
  function nest(d) {
    d.history=[]
    d.fuses=[]
    d.cold=false
    d.ignited=false
    d.rimUntil=0
    d.dive=d.end=null
  }
  function snuff(d) {
    const x=d.p.x-d.anchor.x
    if(!d.cold&&d.p.walked&&Math.abs(d.p.y-d.anchor.y)<=166&&
      (Math.abs(x)<=35||x*d.lastX<0)) {
      d.cold=true
      ring(d.p,48)
    }
    d.lastX=x
  }
  function fuse(d) {
    const points=[at(d.anchor,up,44)]
    for(const q of d.history) if(dist(q,points.at(-1))>22) points.push(pos(q))
    if(points.length<3) {
      const a=angle(d.owner,d.p)
      points.splice(0,points.length,at(d.owner,a,32),at(mix(d.owner,d.p,.5),a+pi/2,42))
    }
    points.push(fit(d.p,46))
    d.end=points.at(-1)
    d.fuses=points.slice(1).map((q,i)=>line(points[i],q,40))
    d.go('fuse',1.18,'windup','',()=>{
      impact(d)
      d.ignited=true
      d.go('burn',1.24,'channel','',()=>{
        d.fuses=[]
        d.gap()
      },k=>{
        snuff(d)
        const n=d.fuses.length
        const lit=Math.min(d.plan.hotCount(d),Math.ceil(k*3*n))
        if(!d.scorched&&d.fuses.some((l,i)=>i<lit&&on(d.p,l))) {
          d.scorched=true
          d.hit()
        }
      },1)
    },()=>snuff(d),1)
  }
  function sunrise(d) {
    d.end=at(d.anchor,up,12)
    d.fuses=d.bodies.map((b,i)=>{
      move(b,at(d.end,0,112*sides[i]))
      return line(b,d.end,32)
    })
    d.go('eggs',1.7,'channel','',()=>{
      impact(d)
      if(!d.cold) {
        for(const b of d.bodies) ring(b,76,'#ff5269')
        if(d.bodies.some(b=>dist(b,d.p)<=76+d.p.r)||d.fuses.some(l=>on(d.p,l))) d.hit()
      }
      d.fuses=[]
      d.gap()
    },()=>snuff(d),2)
  }
  register('solar-forge',{
    // Cooling cancels the eggs or the back half of the wick, never the dive.
    hotCount(d) {
      if(!d.cold) return d.fuses?.length??0
      return d.stage.name==='eggs'?0:Math.floor(d.fuses.length/2)
    },
    layout:d=>sides.map(i=>({x:d.anchor.x+116*i,y:d.anchor.y-50})),
    enter(d) {
      nest(d)
      for(const b of d.bodies) move(b,d.anchor)
      d.rimUntil=d.clock+2.5
      impact(d)
    },
    restore:nest,transform:nest,dispose:nest,
    tick(d,dt) {
      record(d)
      const s=d.stage.name
      if(d.clock<d.rimUntil&&Math.abs(d.p.x-d.anchor.x)>35&&
        Math.abs(dist(d.p,d.anchor)-128)<=14+d.p.r) {
        d.rimUntil=0
        d.hit(true,true)
      }
      if(s==='split') {
        for(const [i,b] of d.bodies.entries()) move(b,mix(d.anchor,d.points[i],d.k))
      } else if(['ready','recover','gap','phase2_burst'].includes(s)) {
        for(const [i,b] of d.bodies.entries()) {
          const q=at(d.points[i],up,32*sides[i]*Math.sin(3*d.clock))
          move(b,mix(b,q,Math.min(1,dt*6)))
        }
      }
    },
    a(d) {
      d.lastX=d.p.x-d.anchor.x
      d.cold=d.scorched=d.ignited=false
      if(d.second) sunrise(d)
      else fuse(d)
    },
    b(d) {
      const diver=d.bodies[1],l=d.dive=line(diver,d.end,46)
      d.go('relay',1.12,'windup','',()=>dash(d,diver,l,.4,()=>{
        ring(d.end,48,d.cold?'#67ffdb':'#ff5269')
        if(d.cold) d.solve()
        else d.gap()
      }),null,1)
    }
  })

  // Accumulate signed turns, not frame counts. A reversal starts a new
  // streak. The pale hound follows arc length, including short final legs.
  function hunt(d) {
    d.history=[]
    d.blink=d.collar=d.ghost=d.ghostHead=null
    d.leap=null
    d.lanes=[]
  }
  function prints(d) {
    const a=d.heading??0
    d.prints=[32,64,96].map(n=>fit(at(d.p,a,n),48))
  }
  function retrace(d) {
    const path=[{...pos(d.p),length:0}]
    for(let j=d.history.length-1;j>=0;j--) {
      const q=d.history[j],last=path.at(-1),n=Math.min(160-last.length,dist(last,q))
      if(n<.01) continue
      path.push({...at(last,angle(last,q),n),length:last.length+n})
      if(path.at(-1).length>=160) break
    }
    return path
  }
  function ghostAt(path,k) {
    const n=path.at(-1).length*k
    const i=path.findIndex(q=>q.length>=n)
    if(i<=0) return path[0]
    const a=path[i-1],b=path[i]
    return mix(a,b,(n-a.length)/(b.length-a.length))
  }
  function bracket(d) {
    const a=d.heading??0
    d.turn=Math.abs(d.curve)>=pi/3-1e-6?Math.sign(d.curve):0
    const center=at(d.p,a,90)
    const offsets=d.turn?[44*d.turn,120*d.turn]:[-52,52]
    d.lanes=offsets.map(h=>{
      const q=at(center,a+pi/2,h)
      return line(at(q,a,-120),at(q,a,120),36)
    })
    d.ghost=d.second?retrace(d):null
    d.ghostHead=d.ghost?.[0]
    d.go('bracket',d.second?1.34:1.12,'windup','',()=>{
      impact(d)
      let elapsed=0,hit=false
      d.go('hounds',d.second?.8:.45,'charge','',()=>{d.ghost=null;d.gap()},k=>{
        const t=d.elapsed
        const bite=elapsed<.45&&d.lanes.some(l=>G.Combat.segment(
          mix(l.from,l.to,elapsed/.45),mix(l.from,l.to,Math.min(1,t/.45)),d.p,36))
        const previous=d.ghostHead
        if(d.ghost) d.ghostHead=ghostAt(d.ghost,k)
        if(!hit&&(bite||d.ghost&&G.Combat.segment(previous,d.ghostHead,d.p,36))) {
          hit=true;d.hit()
        }
        elapsed=t
      },d.second?3:2)
    },null,d.second?3:2)
  }
  function pounce(d) {
    const q=fit(at(d.p,d.heading??0,105),50)
    const a=angle(q,d.p)-d.turn*.21
    d.leap=line(q,fit(at(q,a,230),48),56)
    blink(d,q,()=>{
      const l=d.leap
      let closest=Infinity
      d.go('pounce',1.14,'windup','',()=>{
        dash(d,d.owner,l,.32,hit=>{
          if(hit) {d.collar=null;return d.gap()}
          d.go('collar',1.5,'idle','',()=>{d.collar=null;d.gap()},()=>{
            if(d.p.walked&&dist(d.collar,d.p)<=32) {
              ring(d.collar,46)
              d.collar=null
              d.solve()
            }
          })
        },{sample(){
          const n=dist(d.owner,d.p)
          if(n<closest) {closest=n;d.collar=pos(d.owner)}
        }})
      },null,1)
    })
  }
  register('ember-hunt',{
    framing:{height:1060,offset:50},
    layout(d) {
      const a=d.heading=d.p.steering??0
      const q=at(d.anchor,a,48)
      d.stride=line(fit(at(q,a,-80),46),fit(at(q,a,80),46),42)
      prints(d)
      return [d.stride.from]
    },
    enter(d) {hunt(d);dash(d,d.owner,d.stride,.4,()=>d.ready(),{arrival:true})},
    restore:hunt,transform:hunt,dispose:hunt,
    tick(d,dt) {
      record(d)
      if(d.stage.name!=='read') return
      prints(d)
      const a=d.p.steering
      if(a!=null&&d.p.walked) {
        if(d.last!=null) {
          const delta=Math.atan2(Math.sin(a-d.last),Math.cos(a-d.last))
          if(delta*d.curve<0) d.curve=0
          d.curve+=delta
        }
        d.last=a
      }
      // Stalk on the upper flank so the sprite leaves the path visible.
      const q=fit(at(d.p,d.heading+(Math.cos(d.heading)>=0?up:-up),128),50)
      move(d.owner,mix(d.owner,q,Math.min(1,dt*3)))
    },
    a(d) {
      d.last=null;d.curve=0
      prints(d)
      d.go('read',1.45,'channel','',()=>bracket(d))
    },
    b:pounce
  })

  // A cold center, four hot arms. The vent is both the bearing of the
  // next fissure and a bridge across the rebound when intercepted.
  function fault(d,q) {
    const r=dist(q,d.anchor)
    return r>48&&r<=300+q.r&&Math.min(Math.abs(q.x-d.anchor.x),Math.abs(q.y-d.anchor.y))<=32+q.r
  }
  function settle(d) {
    d.shove=d.vent=d.aim=null
    d.frozen=false
  }
  function breathe(d) {
    const o=d.owner,a=d.aim
    impact(d)
    const inside=q=>{
      const r=dist(q,o)
      if(r<=q.r) return true
      const delta=Math.acos(G.U.clamp(Math.cos(angle(o,q)-a),-1,1))
      return r<=280+q.r&&delta<=d.half+Math.asin(q.r/r)
    }
    E.wipe(inside)
    if(inside(d.p)) d.hit()
    d.vent=fit(at(o,a,Math.min(216,Math.max(134,dist(o,d.p)))),34)
    d.heatUntil=d.clock+4
    d.bearing=angle(o,d.vent)
    d.aim=null
    ring(d.vent,54,'#ff5269')
    d.gap()
  }
  function quake(d,back) {
    const end=()=>{
      if(d.second&&!back) {
        d.gate=d.frozen?90:76
        d.go('rebound',1.12,'windup','',()=>quake(d,true),null,1)
      } else {
        const won=d.frozen
        settle(d)
        if(won) d.solve()
        else d.gap()
      }
    }
    impact(d)
    let hit=false
    d.go(back?'outward':'inward',190/150,'channel','',end,k=>{
      d.radiusNow=back?70+190*k:260-190*k
      const r=dist(d.p,d.owner)
      if(Math.abs(r-d.radiusNow)>d.p.r+12) return
      const a=angle(d.owner,d.p)-d.bearing
      if(Math.cos(a)>0&&Math.abs(Math.sin(a)*d.radiusNow)<=d.gate/2) {
        if(!back&&d.vent&&!d.frozen&&dist(d.vent,d.p)<=40) {
          d.frozen=true
          ring(d.vent,64)
        }
      } else if(!hit) {hit=true;d.hit()}
    },1)
  }
  register('deep-furnace',{
    wipe:true,layout:above,
    preview(d) {mark(d,e=>fault(d,e))},
    enter(d) {
      crush(d)
      let spent=false
      d.go('shock',.65,'charge','',()=>d.ready(),k=>{
        const p=d.p
        if(spent||!fault(d,p)||Math.abs(dist(p,d.anchor)-(48+252*k))>p.r+20) return
        spent=true
        if(!d.hit(false,true)) return
        const x=p.x-d.anchor.x,y=p.y-d.anchor.y
        d.shove={a:Math.abs(x)<Math.abs(y)?(x<0?pi:0):(y<0?up:-up),left:.24}
      },1)
    },
    restore:settle,transform:settle,dispose:settle,
    tick(d,dt) {
      if(d.shove) {
        const delta=at({x:0,y:0},d.shove.a,66*Math.min(dt,d.shove.left)/.24)
        G.World.move(d.p,delta.x,delta.y)
        if((d.shove.left-=dt)<=0) d.shove=null
      }
      // The open fissure always takes precedence over the vent underneath.
      if(!d.vent||d.frozen||d.scorched||d.clock>=d.heatUntil) return
      const across=dist(d.p,d.owner)*Math.sin(angle(d.owner,d.p)-d.bearing)
      if(d.stage.name!=='gap'&&Math.abs(across)<=d.gate/2) return
      if(dist(d.p,d.vent)<=54+d.p.r) {
        d.hit(true)
        d.scorched=true
      }
    },
    a(d) {
      d.scorched=false
      d.half=65*pi/360
      const aim=()=>{d.aim=angle(d.owner,d.p)}
      aim()
      d.go('inhale',.5,'channel','',()=>{
        d.go('breath',1.18,'windup','',()=>breathe(d),null,1)
      },aim,1)
    },
    b(d) {
      d.gate=90
      d.radiusNow=260
      d.go('heel',1.25,'windup','',()=>quake(d,false),null,1)
    }
  })

  // One physical star buys a single change. Resolve it on the final input
  // tick before freezing the sequence, including its second origin.
  function mint(d) {
    d.coins=[0,1,2].map(i=>at(d.anchor,pi/2+i*2*pi/3,96))
    d.star=d.coins[0]
    d.bombs=d.coins.slice(1)
    d.nextCross=true
    d.spent=false
    d.blink=d.beam=d.dummy=null
  }
  function takeStar(d) {
    if(d.spent||dist(d.p,d.star)>32) return false
    d.spent=true
    ring(d.star,50)
    return true
  }
  function tollShape(kind,o) {
    return kind==='cross'?{kind,o,arms:[0,pi/2].map(a=>line(at(o,a,-160),at(o,a,160),60))}:{kind,o}
  }
  function collectToll(d,i) {
    const {kind,o,arms}=d.order[i]
    d.current=i
    d.go(kind,1.18,'windup','',()=>{
      impact(d)
      if(arms) for(const l of arms) strike(l)
      else ring(o,184,'#ff5269')
      const r=dist(d.p,o)
      if(arms?arms.some(l=>on(d.p,l)):r>=98-d.p.r&&r<=184+d.p.r) d.hit()
      if(d.order[i+1]) collectToll(d,i+1)
      else d.gap()
    },null,arms?2:1)
  }
  function wheel(d) {
    d.current=0
    const cross=fit(at(d.p,d.p.steering??0,68),80),kiln=pos(d.owner)
    const choose=()=>{
      const first=d.nextCross!==d.spent
      d.order=[tollShape(first?'cross':'ring',first?cross:kiln)]
      if(d.second) d.order.push(tollShape(first?'ring':'cross',pos(d.star)))
    }
    choose()
    d.go('choice',1.54,'channel','',()=>{
      d.nextCross=!d.nextCross
      collectToll(d,0)
    },()=>{
      if(takeStar(d)) choose()
    })
  }
  function bid(d) {
    const o=d.owner
    d.spent=false
    const to=d.coins.filter(q=>dist(q,o)>30&&dist(q,d.star)>30)
      .sort((a,b)=>dist(b,d.p)-dist(a,d.p))[0]
    blink(d,to,()=>{
      const aim=angle(o,d.p)
      d.sweep=110*pi/180
      d.start=aim-d.sweep/2
      d.dummy=fit(at(o,aim+.48,126),28)
      const ray=k=>line(o,at(o,d.start+k*d.sweep,280),42)
      d.beam=ray(0)
      d.go('bid',1.16,'windup','',()=>{
        impact(d)
        d.go('sweep',1.4,'channel','',()=>{
          d.star=fit(at(o,d.start+d.sweep,170),32)
          d.beam=d.dummy=null
          d.gap()
        },k=>{
          d.beam=ray(k)
          const hit=E.wipe(e=>on(e,d.beam))
          if(hit||on({...d.dummy,r:13},d.beam)) {
            d.star=d.dummy
            d.beam=d.dummy=null
            ring(d.star,48)
            d.solve()
          } else if(on(d.p,d.beam)) {
            d.hit()
            d.star=fit(at(o,d.start+d.sweep,170),32)
            d.dummy=d.beam=null
            d.gap()
          }
        },1)
      },null,1)
    })
  }
  register('toll',{
    wipe:true,layout:d=>[at(d.anchor,up,112)],
    preview(d) {mint(d);mark(d,e=>d.bombs.some(q=>dist(e,q)<=52+e.r))},
    approach:takeStar,
    tick(d) {if(d.stage.name==='ready') takeStar(d)},
    enter(d) {
      crush(d)
      for(const q of d.bombs) ring(q,52,'#ff5269')
      if(d.bombs.some(q=>dist(q,d.p)<=52+d.p.r)) d.hit(true,true)
    },
    restore:mint,transform:mint,
    dispose(d) {d.blink=d.beam=d.dummy=d.star=null;d.order=[]},
    a:wheel,b:bid
  })

  // Only the smith is a target. The worker, cannon and reflected rivet
  // are props. Test the runner before the worker, even on the last tick.
  function foundry(d) {
    d.belts=sides.map(i=>line(at(d.anchor,0,i*226),at(d.anchor,0,i*42),48))
    d.gun=at(d.anchor,0,132)
    d.walkDown=false
    d.worker=at(d.anchor,0,-132)
    d.rails=[]
    d.returned=null
    d.loaded=0
    d.fresh=false
    d.plates=[]
  }
  function supply(d,n=3) {
    d.loaded=0
    d.rails=[]
    d.returned=null
    d.worker=at(d.anchor,0,-132)
    d.plates=Array.from({length:n},(_,i)=>({
      x:d.anchor.x+82*(i-(n-1)/2),y:d.anchor.y+(i%2?80:42)
    }))
    d.lastHot=pos(d.plates[0])
  }
  function race(d) {
    if(!d.fresh) supply(d)
    d.fresh=false
    d.go('race',2.92,'channel','',()=>d.gap(),(k,dt)=>{
      const w=d.worker
      for(const q of d.plates) if(!q.taken&&!q.cold&&dist(d.p,q)<=32) {
        q.cold=true
        ring(q,42)
      }
      const hot=d.plates.filter(q=>!q.cold&&!q.taken).sort((a,b)=>dist(w,a)-dist(w,b))
      if(hot.length) {
        const q=hot[0]
        d.lastHot=pos(q)
        move(w,at(w,angle(w,q),Math.min(90*dt,dist(w,q))))
        if(dist(w,q)<=16) {
          q.taken=true
          d.loaded++
          ring(q,32,'#ffbe54')
        }
      }
      if(d.second) {
        d.gun.y+=(d.walkDown?1:-1)*56*dt
        if(Math.abs(d.gun.y-d.anchor.y)>=78) d.walkDown=d.gun.y<d.anchor.y
      }
    })
  }
  function rail(d,o,a) {
    const l=line(o,at(o,a,366),44)
    // Order plates by projection along the actual shot, including grazes.
    const along=q=>(q.x-o.x)*Math.cos(a)+(q.y-o.y)*Math.sin(a)
    const cover=d.plates.filter(q=>q.cold&&on({...q,r:21},l))
      .sort((p,q)=>along(p)-along(q))[0]
    if(cover) {
      l.cover=cover
      l.far=l.to
      l.stop=Math.max(0,along(cover)-22)
      l.to=at(o,a,l.stop)
      l.behind=q=>along(q)>=l.stop
    }
    return l
  }
  function fire(d) {
    const o=d.gun,p=d.p,a=angle(o,p.steering==null?p:at(p,p.steering,64))
    d.rails=[rail(d,o,a)]
    if(d.loaded>=2) {
      if(d.second) {
        const target=d.plates.filter(q=>!q.cold&&!q.taken).sort((a,b)=>dist(o,a)-dist(o,b))[0]??d.lastHot
        d.rails.push(rail(d,o,angle(o,target)))
      } else {
        const side=angle(o,d.anchor)-a
        d.rails.push(rail(d,at(o,a+pi/2,Math.sin(side)>0?88:-88),a))
      }
    }
    d.go('rail',1.28,'windup','',()=>{
      impact(d)
      for(const l of d.rails) {
        strike(l)
        const burns=q=>on(q,l)&&!l.behind?.(q)
        E.wipe(burns)
        if(burns(p)) d.hit()
        if(l.cover) d.returned=l.cover
      }
      if(!d.returned) return d.gap()
      d.go('rivet',.34,'charge','',()=>{
        ring(d.owner,80)
        d.solve()
      })
    },null,d.rails.length)
  }
  register('unfinished-wars',{
    wipe:true,layout:above,
    preview(d) {foundry(d);mark(d,e=>d.belts.some(l=>on(e,l)))},
    enter(d) {
      crush(d)
      supply(d,G.U.clamp(d.wiped,3,4))
      d.fresh=true
    },
    restore:foundry,dispose:foundry,
    transform:foundry,
    a:race,b:fire
  })
})()
