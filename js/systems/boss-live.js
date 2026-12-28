// These encounters follow the runner. All projectiles, fixtures and clocks
// belong to the encounter, including during a handoff to an endless wave.
;(()=>{
  const E=G.Encounters,{pos,at,angle,dist,mix,fit}=E
  const pi=Math.PI,tau=2*pi
  const move=(b,q)=>Object.assign(b,fit(q,b.r))
  const art=G.LiveArt
  const land=(d,k,cap)=>d.p.hurt(d.owner.damage*k,null,d.owner,d.p.maxHp*cap)
  function approach(b,q,step) {
    move(b,mix(b,q,Math.min(1,step/(dist(b,q)||1))))
  }
  function rage(d) {
    const e=d.owner
    if(d.second || e.hp>e.maxHp*.5) return false
    d.phase=e.phase=2
    e.rageAt=e.age
    d.sound('phase2')
    return true
  }

  // Sunforge. A single reward owner survives both ash intervals. During
  // the split the second bird has its own health, statuses and burst budget.
  function flight(d) {
    const e=d.owner
    if(d.phase===2 && !d.bodies[1].ash) move(d.bodies[1],at(d.p,-2.71,184))
    d.lunge=null
    d.nextDive=1.15
    d.turn=0
    d.storms=[]
    d.nextFlame=.35
    d.go(['','flight','twins','rings'][d.phase],Infinity,'hover')
    if(e.ash && d.bodies.every(b=>b.ash)) ashes(d)
  }
  function hatch(d,phase) {
    const e=d.owner
    d.phase=phase
    const hp=d.baseHp*(phase===3?.5:.2)
    if(phase===3) d.bodies[1].anim.dispose()
    const bodies=[e]
    if(phase===2) {
      const twin=new G.Enemy(e.c,e.x,e.y,G.Enemies.BOSS_SLOTS[e.slot],true,e.slot)
      Object.assign(twin,{encounter:d,hover:true,damage:e.damage,trailPoints:[],age:e.age})
      bodies.push(twin)
    }
    d.bodies=e.targets=e.bodies=bodies
    for(const b of bodies) {
      Object.assign(b,{hp,maxHp:hp,pressure:0,trail:1,phase,ash:false,burn:0,poison:0,freeze:0,flash:0})
      b.resize(d.baseScale*(phase===3?1.52:1))
      b.trailPoints.length=0
      move(b,at(d.p,b===e?-.43:-2.71,phase===3?164:184))
      G.FX.sparks(b.x,b.y,'#ffb236',18,160)
    }
    flight(d)
    if(phase>1) d.sound('phase2')
  }
  function ashes(d) {
    d.storms=[]
    d.go('ashes',1.24,'idle','',()=>hatch(d,d.phase+1))
  }
  function rebirth(d,b) {
    if(d.phase===3) return false
    b.ash=true
    b.hp=b.poison=b.burn=0
    if(b===d.owner) d.lunge=null
    d.cinders.push({...pos(b),age:0,h:b.bodyH})
    G.FX.sparks(b.x,b.y-b.bodyH*.45,'#ffc75d',24,150)
    d.sound('b',true,++d.index)
    if(!d.parked && d.bodies.every(o=>o.ash)) ashes(d)
    return true
  }
  function swoop(d,dt) {
    const b=d.owner
    if((d.nextDive-=dt)<=0 && !d.lunge && dist(b,d.p)>146) {
      const end=fit(at(d.p,angle(b,d.p),106),b.r)
      d.lunge={from:pos(b),to:end,width:44}
      d.sound('a',false,++d.index)
    }
    const l=d.lunge
    if(l) {
      const old=pos(b)
      approach(b,l.to,dt*495)
      if(!l.hit && G.Combat.segment(old,b,d.p,l.width)) {
        l.hit=true
        land(d,.78,.29)
        G.FX.hostile.sparks(d.p.x,d.p.y,'#ff8e35',12,160)
      }
      if(dist(b,l.to)<1) {
        d.lunge=null
        d.nextDive=G.U.rand(.86,1.35)
        d.turn=0
      }
    } else {
      if((d.turn-=dt)<=0) {
        d.turn=G.U.rand(.23,.44)
        const a=angle(d.p,b)+(Math.random()<.5?-1:1)*G.U.rand(.68,1.36)
        d.perch=fit(at(d.p,a,G.U.rand(166,238)),b.r)
      }
      approach(b,d.perch,dt*386)
    }
  }
  function flames(d,b,dt) {
    const ring=d.phase===3
    const side=Math.sin(d.clock*1.75)*(ring?1.12:.57)
    approach(b,at(d.p,(ring?-pi/2:pi)+side,ring?164:205),dt*245)
    if((d.nextFlame-=dt)<=0) {
      d.nextFlame+=ring?1.92:.32
      // A falling ember snapshots the feet. A live wall closes from the
      // outside in, with a constant minimum opening even near the center.
      const f={...pos(d.p),age:0,r:ring?168:34}
      if(ring) {
        f.gap=G.U.rand(0,tau)
        if(d.st.arena) f.gap=angle(d.p,d.anchor)
      }
      d.storms.push(f)
      d.sound('b',true,++d.index)
    }
    d.storms=d.storms.filter(f=>{
      f.age+=dt
      const r=dist(f,d.p)
      if(!ring) {
        if(f.age<.43) return true
        G.EncounterActions.burst(d,f,f.r,'fire')
        G.FX.hostile.sparks(f.x,f.y,'#ffab25',9,138)
        if(r<=f.r+d.p.r) land(d,.48,.16)
        return false
      }
      f.r=Math.max(16,168-f.age*97)
      f.half=Math.asin(Math.min(.93,48/f.r))
      const span=tau-2*f.half,n=Math.ceil(f.r*span/15)
      f.flames=Array.from({length:n},(_,i)=>at(f,f.gap+f.half+(i+.5)*span/n,f.r))
      if(!f.hit && f.flames.some(q=>dist(q,d.p)<=d.p.r+11)) {
        f.hit=true
        land(d,.91,.34)
      }
      return f.r>16
    })
  }
  E.register('solar-forge',{
    art,roaming:true,framing:{height:948,offset:95},layout:d=>[at(d.anchor,-.43,184)],
    enter(d) {
      d.baseHp=d.owner.maxHp
      d.baseScale=d.owner.scale*.8
      d.cinders=[]
      d.sunburst=true
      hatch(d,1)
    },
    shift(){},rebirth,restore:flight,
    health(d) {
      return {hp:d.bodies.reduce((sum,b)=>sum+b.hp,0),maxHp:d.owner.maxHp*d.bodies.length}
    },
    dispose(d) {d.lunge=null;d.storms=[]},
    facing:(d,b)=>b===d.owner && d.lunge?angle(b,d.lunge.to):angle(b,d.p),
    tick(d,dt) {
      d.cinders=d.cinders.filter(q=>(q.age+=dt)<1.24)
      if(d.stage.name==='ashes') return
      const [a,b]=d.bodies
      if(b && !b.ash) {
        b.age+=dt
        b.pressure*=Math.exp(-1.15*dt)
        b.statuses(dt,d.p)
      }
      if(!a.ash && d.phase<3) swoop(d,dt)
      if(d.phase===3 || (b && !b.ash)) flames(d,b||a,dt)
      else d.storms=[]
    }
  })

  // Ulbriss. The rim temporarily replaces the boss in both targeting
  // paths. A breach consumes the entire trap, without drops or kill procs.
  function release(d) {
    if(!d.owner) return
    for(const panel of d.wall||[]) panel.dead=true
    d.wall=d.owner.targets=null
    d.cage=null
    d.owner.sealed=false
  }
  function breach(d,q) {
    G.FX.sparks(q.x,q.y,'#a9fff1',28,225)
    G.FX.sparks(q.x,q.y,'#ffbc42',13,144)
    d.sound('b',true)
    release(d)
    d.owner.exposed=true
    d.go('exposed',d.profile.exposed,'exposed','',()=>trap(d))
  }
  function trap(d) {
    const {p,owner:e}=d
    d.anchor=fit(p,134)
    if(dist(d.site,d.anchor)>0) {
      Object.assign(d.site,d.anchor)
      G.World.openArena(d.site)
    }
    d.cage=128
    d.fill=0
    d.nextDrain=1
    e.sealed=true
    e.exposed=false
    move(e,at(d.anchor,-pi/2,158))
    E.contain(p)
    d.go('cauldron',Infinity,'channel')
    d.sound('a')
    const weak=G.U.randInt(0,11)
    const hp=110*p.atk
    d.wall=e.targets=Array.from({length:12},(_,i)=>{
      const a=i*tau/12
      return {...at(d.anchor,a,d.cage),a,r:34,hp,maxHp:hp,weak:i===weak,
        types:e.types,boss:true,bodyH:30,fixture:true,
        hurt(n) {
          if(this.dead) return 0
          const dealt=Math.min(this.hp,n*(this.weak?3:1))
          this.hp-=dealt
          this.flashUntil=d.clock+.14
          G.FX.damage(this,dealt)
          if(this.hp<=0) breach(d,this)
          return dealt
        }}
    })
  }
  E.register('ninth-mire',{
    art,framing:{height:935,offset:94},layout:d=>[at(d.anchor,-pi/2,158)],pad:134,
    enter:trap,restore:trap,dispose:release,noRush:d=>!!d.cage,
    shift:rage,
    tick(d,dt) {
      if(!d.cage) {
        approach(d.owner,d.p,dt*65)
        return
      }
      d.fill=Math.min(1,d.elapsed/(d.second?4:5))
      if(d.elapsed>=d.nextDrain) {
        const n=d.nextDrain++
        const damage=Math.max(8,d.p.maxHp*.04)*(1+.5*(n-1))
        d.p.hurt(damage,null,{...pos(d.p),court:d,planeHazard:true,sourceName:'Drowning'})
        G.Audio.environment('gasp')
      }
    }
  })

  // Kezrath. Trace the leading edge through the swept angles, even when
  // a fast spin would skip a small enemy between consecutive frames.
  function reap(d) {
    const e=d.owner
    d.blade=angle(e,d.p)-2
    d.reach=188
    d.grip=110
    d.go(d.second?'whirl':'sweep',d.second?Infinity:.72,'idle','',()=>pursue(d))
    d.struck=new Map()
    d.sound(d.second?'b':'a')
  }
  function pursue(d) {
    d.struck=null
    d.runTo=null
    if(d.second) return reap(d)
    d.go('pursue',1.12,'idle','',()=>reap(d))
  }
  function slice(d,dt) {
    const e=d.owner,turn=dt*(d.second?9.8:5.75)
    const steps=Math.ceil(turn/.065)
    const targets=[d.p,...G.EnemyMgr.list.filter(o=>!o.boss&&!o.dead&&!o.submerged&&!o.yielding)]
    for(let i=0;i<steps;i++) {
      d.blade+=turn/steps
      const tip=at(e,d.blade,d.reach),heel=at(e,d.blade,d.grip)
      for(const o of targets) {
        if(o.dead || d.struck.get(o)>d.clock || !G.Combat.segment(heel,tip,o,32)) continue
        d.struck.set(o,d.clock+(d.second?.59:1))
        if(o===d.p) land(d,d.second?1.16:1.62,d.second?.38:.54)
        else o.hurt(e.damage*3.4,'#e7a6ff',0,0,0,{credit:false})
      }
    }
    for(const [o,t] of d.struck) if(t<=d.clock || o.dead) d.struck.delete(o)
  }
  E.register('unpaid-names',{
    art,roaming:true,framing:{height:865,offset:70},openWorld:true,layout:d=>[at(d.anchor,-1.05,192)],
    enter:pursue,restore:pursue,
    shift(d) {if(rage(d) && !d.parked) reap(d)},
    facing:d=>d.struck?d.blade:angle(d.owner,d.p),
    tick(d,dt) {
      const e=d.owner
      if(d.second) {
        // Commit to each pass so a sidestep can shake the reaper.
        if(!d.runTo || dist(e,d.runTo)<3 || d.clock>=d.redirect) {
          d.runTo=fit(at(d.p,angle(e,d.p),143),e.r)
          d.redirect=d.clock+1.18
        }
        approach(e,d.runTo,dt*177)
      } else if(dist(e,d.p)>105) approach(e,d.p,dt*(d.struck?65:140))
      if(d.struck) slice(d,dt)
    }
  })

  // Firmament Titan. Carry the actual creature sprite through capture,
  // ingestion and descent. Only completed captures grant healing.
  function clearSky(d) {
    for(const {foe} of d.pulls||[]) if(foe.yielding===d.id) delete foe.yielding
    d.pulls=[]
    d.meteors=[]
    d.pass=null
  }
  function sky(d) {
    clearSky(d)
    d.rain=.24
    d.breath=.78
    d.sweep=2.6
    d.go('hailfire',Infinity,'hover')
  }
  function drop(d,foe) {
    const r=foe?70:57
    const q=fit(at(d.p,G.U.rand(0,tau),G.U.rand(0,foe?138:286)),r)
    d.meteors.push({...q,foe,r,age:0,fall:d.second?.75:1.06})
    d.sound('a',true,++d.index)
  }
  function inhale(d) {
    const e=d.owner
    const foes=G.EnemyMgr.list.filter(o=>E.ordinary(o)&&!o.yielding&&dist(o,e)<332)
    foes.sort((a,b)=>dist(a,e)-dist(b,e))
    for(const foe of foes.slice(0,2)) {
      foe.yielding=d.id
      d.pulls.push({foe,from:pos(foe),age:0})
    }
  }
  function storm(d,dt) {
    const e=d.owner
    d.pulls=d.pulls.filter(q=>{
      const {foe,from}=q
      if(foe.dead || foe.retired) return false
      const k=Math.min(1,(q.age+=dt)/(d.second?.57:.85))
      Object.assign(foe,mix(from,at(e,-pi/2,e.bodyH*.55),k*k))
      if(k<1) return true
      delete foe.yielding
      foe.die('#ff9945',false)
      foe.fade=1
      const gain=Math.min(e.maxHp-e.hp,e.maxHp*.018)
      e.hp+=gain
      if(gain>0) G.FX.heal(e,gain)
      drop(d,foe)
      return false
    })
    d.meteors=d.meteors.filter(q=>{
      if((q.age+=dt)<q.fall) return true
      if(dist(q,d.p)<=q.r+d.p.r) land(d,.8,.3)
      G.EncounterActions.burst(d,q,q.r,'fire')
      G.FX.hostile.sparks(q.x,q.y,'#ffcb50',16,212)
      return false
    })
    if(d.pass) {
      const q=d.pass,old=pos(e)
      if((q.age+=dt)<0) return
      d.pose('charge')
      const k=Math.min(1,q.age/q.duration)
      move(e,mix(q.from,q.to,k))
      if(!q.hit && G.Combat.segment(old,e,d.p,104)) {
        q.hit=true
        land(d,1.1,.4)
      }
      if(k===1) {
        d.pass=null
        d.pose('hover')
      }
    } else {
      approach(e,at(d.p,-pi/2+1.2*Math.sin(d.clock*1.45),186),dt*152)
    }
  }
  E.register('last-sky',{
    art,roaming:true,framing:{height:892,offset:76},openWorld:true,layout:d=>[at(d.anchor,-.81,190)],
    enter:sky,restore:sky,dispose:clearSky,
    shift(d) {
      if(!rage(d)) return
      d.rain*=.44
      d.breath*=.44
      d.sweep*=.44
    },
    tick(d,dt) {
      if((d.rain-=dt)<=0) {
        drop(d)
        d.rain+=d.second?.32:.76
      }
      if((d.breath-=dt)<=0) {
        inhale(d)
        d.breath+=d.second?2.4:5.6
      }
      if((d.sweep-=dt)<=0) {
        const e=d.owner,to=fit(at(d.p,angle(e,d.p),142),e.r)
        const wind=d.second?.69:.91
        d.pass={from:pos(e),to,wind,age:-wind,width:104,duration:d.second?.47:.67}
        d.sweep+=d.second?2.18:4.8
        d.pose('windup')
        d.sound('b',false,++d.index)
      }
      storm(d,dt)
    }
  })
})()
