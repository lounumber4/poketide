// Cinderfang Peaks. Attack motion drives both art and contact.
// Only encounter-owned stages advance motion, resolve impacts or grant breaks.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const move=(o,q)=>Object.assign(o,pos(q))
  const line=(from,to,width)=>({from:pos(from),to:pos(to),width})
  const on=(q,l)=>G.Combat.segment(l.from,l.to,q,l.width)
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
  const A=G.EncounterActions
  function hunt(d) {d.blink=null}
  register('ember-hunt',{
    framing:{height:1060,offset:50},
    layout(d) {
      const q=at(d.anchor,0,48)
      d.stride=line(at(q,0,-80),at(q,0,80),42)
      return [d.stride.from]
    },
    enter(d) {
      hunt(d)
      const b=d.owner,l=d.stride
      impact(d)
      d.go('dash',.4,'charge','',()=>d.ready(),k=>{
        const last=pos(b)
        move(b,mix(l.from,l.to,k))
        if(G.Combat.segment(last,b,d.p,l.width)) {d.hit(true,true);d.ready()}
      })
    },
    restore:hunt,transform:hunt,dispose:hunt,
    tick(d,dt) {
      if(['ready','recover','gap','phase2_burst'].includes(d.stage.name)) {
        const q=at(at(d.anchor,up,100),0,124*Math.sin(2*d.clock))
        move(d.owner,mix(d.owner,q,Math.min(1,dt*7)))
      }
    },
    a(d) {
      const p=d.p,a=angle(d.owner,p)
      const jaws=(d.second?[-1,0,1]:sides).map(i=>{
        const v=a+i*.49
        return line(at(p,v,-172),at(p,v,172),36)
      })
      A.attack(d,'bracket',d.second?.88:1.02,jaws,{flight:'hounds',duration:.49})
    },
    b(d) {
      const side=d.p.x>d.anchor.x?-1:1
      blink(d,at(at(d.anchor,0,side*140),up,70),()=>{
        const o=d.owner,q=fit(at(d.p,angle(o,d.p),92),56)
        A.attack(d,'pounce',d.second?.72:.88,[A.line(o,q,56,o)],{flight:'dash',duration:.32})
      })
    }
  })

  function rubble(d,k) {
    d.rocks=[]
    for(let i=0;i<4;i++) {
      const a=i*pi/2,q=at(d.anchor,a,48+252*k)
      for(const side of [-1,0,1]) d.rocks.push({...at(q,a+pi/2,side*18),a,r:18})
    }
  }
  // Only used to select ordinary enemies displaced before the arrival.
  function fault(d,q) {
    const r=dist(q,d.anchor)
    return r>48&&r<=300+q.r&&Math.min(Math.abs(q.x-d.anchor.x),Math.abs(q.y-d.anchor.y))<=32+q.r
  }
  function settle(d) {
    d.shove=d.aim=d.trail=d.stream=null
    d.embers=[]
    d.heat=[]
    d.rain=null
    d.nextScorch=0
  }
  // The encounter ledger restarts on A/B. Carry fire grace across that
  // boundary too, including a patch under the next windup.
  function singe(d) {
    if(d.clock<d.nextScorch) return
    d.nextScorch=d.clock+.9
    d.hit(true)
  }
  function scorchMark(d) {
    // Shorten a breath aimed into a practice edge along the same ray.
    // Keep the full pool inside both the live jet and the playable floor.
    let n=160
    const bounds=d.st.arena?.bounds
    if(bounds) for(const key of ['x','y']) {
      const v=key==='x'?Math.cos(d.aim):Math.sin(d.aim)
      n=Math.min(n,(bounds[key]-Math.sign(v)*d.owner[key])/(Math.abs(v)+34/160))
    }
    return {...at(d.owner,d.aim,n),r:n*34/160,until:d.clock+2.3}
  }
  function burns(d,q) {
    const o=d.owner,r=dist(o,q),a=d.stream
    if(r<=d.range+q.r&&Math.cos(angle(o,q)-a)>=Math.cos(d.jet)) return true
    return sides.some(i=>G.Combat.segment(o,at(o,a+i*d.jet,d.range),q,0))
  }
  // Sweep toward the open shoulder, so that side gets the most time
  // to escape. If both are obstructed, extend the windup.
  function breathWind(d) {
    const p=d.p,b=d.st.arena?.bounds
    function room(sign) {
      const q=at(p,d.aim+sign*pi/2,114)
      const wall=b?Math.min(b.x-Math.abs(q.x),b.y-Math.abs(q.y))-p.r:Infinity
      if(d.heat.some(v=>G.Combat.segment(p,q,v,2*p.r))) return -114
      return wall
    }
    const direct=room(d.turn),reverse=room(-d.turn)
    if(direct<0&&reverse>direct) d.turn*=-1
    return (d.second?.7:.8)+(Math.max(direct,reverse)<0?.24:0)
  }
  // Track briefly, then lock the entire swept sector before ignition.
  // Consecutive jets share one hit ledger, even across a change of aim.
  function inhale(d,left) {
    d.range=280
    d.half=.57
    d.jet=.27
    d.turn=left%2?1:-1
    const track=()=>{d.aim=angle(d.owner,d.p)}
    track()
    d.go('inhale',.22,'channel','',()=>{
      d.go('breath',breathWind(d),'windup','',()=>{
        impact(d)
        const sweep=k=>{d.stream=d.aim+d.turn*(2*k-1)*(d.half-d.jet)}
        let coal
        sweep(0)
        d.go('blaze',1.16,'channel','',()=>{
          d.stream=d.aim=null
          if(left>1) inhale(d,left-1)
          else d.gap()
        },k=>{
          sweep(k)
          E.wipe(e=>burns(d,e))
          if(burns(d,d.p)) singe(d)
          // The footprint fits entirely inside the central sweep.
          if(k>=.5&&!coal) {
            coal=scorchMark(d)
            d.heat.push(coal)
          }
        })
      })
    },track)
  }
  function strafe(d) {
    const o=d.owner
    const side=o.x>d.anchor.x?-1:1
    const trail=d.trail=line(o,at(d.points[0],0,side*122),48)
    const p=d.p
    // One ember targets the player, the other rekindles the last pool.
    // That keeps the two impacts and the flight inside three footprints.
    const embers=d.embers=[{...pos(p),r:44},{...pos(d.heat.at(-1)),r:44}]
    let scorched=false
    const burn=()=>{
      if(on(d.p,{...trail,to:o})) {scorched=true;singe(d)}
    }
    d.go('embers',d.second?.72:.86,'windup','',()=>{
      impact(d)
      d.go('strafe',.62,'charge','',()=>{
        impact(d)
        for(const q of embers) A.burst(d,q,q.r,'fire')
        if(embers.some(q=>dist(q,p)<=q.r+p.r)) {scorched=true;singe(d)}
        d.heat=embers.map(q=>({...q,until:d.clock+2.45}))
        d.embers=[]
        d.go('afterburn',1.6,'channel','',()=>{
          d.trail=null
          if(scorched) d.gap()
          else d.solve()
        },burn)
      },k=>{
        move(o,mix(trail.from,trail.to,k))
        burn()
      })
    })
  }
  register('deep-furnace',{
    wipe:true,layout:above,
    preview(d) {settle(d);mark(d,e=>fault(d,e))},
    enter(d) {
      crush(d)
      let spent=false
      rubble(d,0)
      d.go('shock',.65,'charge','',()=>d.ready(),k=>{
        const p=d.p
        rubble(d,k)
        if(spent||!d.rocks.some(q=>dist(p,q)<=p.r+q.r)) return
        spent=true
        if(!d.hit(false,true)) return
        const x=p.x-d.anchor.x,y=p.y-d.anchor.y
        d.shove={a:Math.abs(x)<Math.abs(y)?(x<0?pi:0):(y<0?up:-up),left:.24}
      })
    },
    restore:settle,transform:settle,dispose:settle,
    solve(d) {
      // Rain on the opposite flank while the jaw is down. Keep the
      // melee approach clear for the entire exposed window.
      const side=d.owner.x>d.anchor.x?-1:1
      const q=at(at(d.anchor,0,side*126),pi/2,96)
      const wind=1.28
      d.rain={...q,r:40,at:d.clock+wind,wind}
    },
    tick(d,dt) {
      if(d.heat.length) d.heat=d.heat.filter(q=>q.until>d.clock)
      if(d.rain&&d.clock>=d.rain.at) {
        const q=d.rain
        d.heat.push({...q,until:d.clock+2.45})
        A.burst(d,q,q.r,'fire')
        d.rain=null
      }
      if(d.heat.some(q=>dist(q,d.p)<=q.r+d.p.r)) singe(d)
      if(d.shove) {
        const delta=at({x:0,y:0},d.shove.a,66*Math.min(dt,d.shove.left)/.24)
        G.World.move(d.p,delta.x,delta.y)
        if((d.shove.left-=dt)<=0) d.shove=null
      }
    },
    a:d=>inhale(d,d.second?3:2),
    b:strafe
  })

  // A double toll in frenzy. Both attacks commit before any damage.
  function mint(d) {
    d.bombs=sides.map(i=>at(d.anchor,up+i*pi/3,96))
    d.blink=null
  }
  register('toll',{
    wipe:true,layout:d=>[at(d.anchor,up,112)],
    preview(d) {mint(d);mark(d,e=>d.bombs.some(q=>dist(e,q)<=52+e.r))},
    enter(d) {
      crush(d)
    },
    restore:mint,transform:mint,dispose:mint,
    a(d) {
      const q=pos(d.p)
      const arms=[0,pi/2].map(a=>line(at(q,a,-180),at(q,a,180),48))
      A.attack(d,'cross',d.second?.86:1.06,arms,{end(){
        if(d.second) A.attack(d,'ring',.86,[A.blast(q,176,92)],{pose:'channel'})
        else d.gap()
      }})
    },
    b(d) {
      const side=d.p.x>d.anchor.x?-1:1
      blink(d,fit(at(at(d.p,up,42),0,side*96),60),()=>{
        const o=d.owner,a=angle(o,d.p)
        A.attack(d,'scythe',d.second?1.14:1.24,[A.arc(o,a,.75,206)])
      })
    }
  })

  function foundry(d) {
    d.belts=sides.map(i=>line(at(d.anchor,0,i*226),at(d.anchor,0,i*42),48))
  }
  register('unfinished-wars',{
    wipe:true,layout:above,
    preview(d) {foundry(d);mark(d,e=>d.belts.some(l=>on(e,l)))},
    enter:crush,restore:foundry,dispose:foundry,transform:foundry,
    a(d) {
      const q=pos(d.p)
      A.attack(d,'hammer',d.second?.94:1.08,[A.blast(q,78)],{end(){
        A.attack(d,'anvil',d.second?.78:.96,[A.blast(q,168,86)],{pose:'channel'})
      }})
    },
    b(d) {
      const o=d.owner,a=angle(o,d.p)
      const rails=(d.second?[-1,0,1]:[0,1]).map(i=>{
        const q=at(o,a+pi/2,i*110)
        return line(q,at(q,a,386),44)
      })
      A.attack(d,'rail',d.second?.8:.95,rails,{flight:'rivet',duration:.46})
    }
  })
})()
