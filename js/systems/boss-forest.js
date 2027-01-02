// Elderwood Forest. The damage budget, phase handoff and
// shared bodies belong to Encounters. Props never enter the enemy list.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI
  const move=(o,q)=>Object.assign(o,pos(q))
  const impact=d=>d.sound(d.cue||'enter',true)
  function register(name,plan) {
    E.register(name,{art:G.ForestArt,wordless:true,
      pad:186,noRush:()=>true,restore:plan.enter,...plan})
  }
  function push(p,a,n) {
    G.World.move(p,Math.cos(a)*n,Math.sin(a)*n)
  }
  // The alpha is the only pack enemy. The spirits have animation and movement
  // state, but no HP, hurtbox, linked owner or entry in either target list.
  function summonPack(d) {
    const rear=angle(d.owner,d.p)
    d.wolves=[-1,0,1].map(side=>({
      ...fit(at(d.p,rear+side*1.16,132),26),side,
      anim:new G.Sprites.Animator(67,d.st.arena?.92:1.18)
    }))
    d.sweep=-.56
    d.nextDart=.45
    impact(d)
  }
  function approach(b,q,step) {
    move(b,mix(b,q,Math.min(1,step/(dist(b,q)||1))))
  }
  function flank(d,w,rear,dt) {
    const bearing=angle(d.p,w)
    const goal=rear+w.side*1.16+1.02*Math.sin(d.sweep)
    // Turn around the runner instead of cutting through on a reversal.
    const turn=Math.atan2(Math.sin(goal-bearing),Math.cos(goal-bearing))
    const a=bearing+G.U.clamp(turn,-.65,.65)
    // Keep the high flank clear of the boss meter on landscape screens.
    const r=(143+13*Math.sin(2*d.sweep+2*w.side))*(1+.22*Math.min(0,Math.sin(a)))
    const q=fit(at(d.p,a,r),26)
    w.anim.dir=G.Sprites.dirFromAngle(angle(w,d.p))
    w.anim.loop('Walk',d.second?1.6:1.22)
    approach(w,q,dt*(d.second?340:265))
  }
  function dart(d,w,dt) {
    const flight=w.dart
    flight.age+=dt
    if(flight.age<0) return
    const last=pos(w),p=d.p
    approach(w,flight.to,dt*flight.speed)
    if(!flight.spent && G.Combat.segment(last,w,p,22)) {
      flight.spent=true
      // Only a rear intercept counts. A crossed-up wolf cannot pull the
      // runner backwards, and a dash passes straight through it.
      const a=angle(p,d.owner)
      if(!p.rush && Math.cos(a-flight.aim)>.65) {
        const motion=p.motion
        const away=-(motion.x*Math.cos(a)+motion.y*Math.sin(a))
        const strength=1-G.U.clamp(away/210,0,.75)
        d.shove={left:.16,speed:(d.second?44:32)*strength/.16}
        G.FX.sparks(p.x,p.y-12,'#a2edff',8,118)
      }
    }
    if(dist(w,flight.to)<1) w.dart=null
  }
  function herd(d,dt) {
    const p=d.p,rear=angle(d.owner,p)
    const interval=d.second?1.52:2.12
    // Five opportunities per orbit give the middle wolf a turn even
    // when a dodge or a phase change shifts the pack's timing.
    d.sweep+=dt*2*pi/(5*interval)
    d.nextDart-=dt
    let best,alignment=.78
    for(const w of d.wolves) {
      w.anim.update(dt)
      if(w.dart) {dart(d,w,dt);continue}
      flank(d,w,rear,dt)
      const r=dist(w,p),score=Math.cos(angle(p,w)-rear)
      if(r>78 && r<172 && score>alignment) {best=w;alignment=score}
    }
    if(d.nextDart<=0 && best && dist(p,d.owner)>66) {
      const aim=angle(best,p),wind=d.second?.36:.44
      best.dart={aim,wind,age:-wind,to:fit(at(p,aim,18),20),speed:d.second?660:560}
      best.anim.loop('Idle')
      d.nextDart=interval
    }
    if(d.shove) {
      const q=d.shove,t=Math.min(q.left,dt)
      if(!p.rush) push(p,angle(p,d.owner),Math.min(t*q.speed,Math.max(0,dist(p,d.owner)-36)))
      q.left-=t
      if(q.left<=0 || p.rush) d.shove=null
    }
  }

  function hunt(d,dt) {
    const o=d.owner,p=d.p
    const closing=d.cue==='a'||d.stage.name==='stalk'
    const a=angle(p,o)+dt*.58*Math.sin(d.clock*2.2)
    const q=fit(at(p,a,closing?82:162),o.r)
    o.anim.loop('Walk',1.25)
    approach(o,q,dt*(dist(o,p)>320?355:d.second?210:175))
  }
  function strike(d,bite) {
    const o=d.owner,p=d.p
    const aim=d.aim=angle(o,p)
    const reach=bite?Math.min(32,Math.max(0,dist(o,p)-52)):G.U.clamp(dist(o,p)-34,18,290)
    const to=fit(at(o,aim,reach),o.r)
    const wind=bite?(d.second?.4:.48):(d.second?.56:.66)
    o.anim.loop('Idle')
    d.go(bite?'bite':'pounce',wind,'windup','',()=>{
      const from=pos(o)
      const travel=bite?.18:Math.max(.2,dist(from,to)/(d.second?640:560))
      let spent=false
      impact(d)
      d.go(bite?'snap':'leap',travel,'charge','',()=>{
        d.aim=null
        d.gap()
      },k=>{
        if(spent) return
        const last=pos(o)
        move(o,mix(from,to,k))
        const jaw=bite?at(o,aim,52*Math.sin(k*pi)):o
        if(G.Combat.segment(last,jaw,p,bite?42:62)) {
          spent=true
          d.hit(bite)
        }
      })
    })
  }
  register('first-hunt',{
    roaming:true,noRush:()=>false,
    layout:d=>[at(d.anchor,-.32,154)],
    preview(d) {d.site.preview[0].anim.scale*=.78},
    enter(d) {
      d.owner.resize(d.owner.scale*.78)
      summonPack(d)
    },
    restore:summonPack,
    transform(d) {
      d.aim=null
      d.nextDart=Math.max(.35,d.nextDart-.6)
    },
    dispose(d) {
      for(const w of d.wolves||[]) {
        if(d.owner.dead) G.FX.sparks(w.x,w.y-22,'#a2edff',12,135)
        w.anim.dispose()
      }
      d.wolves=[]
      d.shove=null
    },
    tick(d,dt) {
      if(!d.owner) return
      herd(d,dt)
      if(['ready','gap'].includes(d.stage.name)) hunt(d,dt)
    },
    a:d=>strike(d,false),
    b(d) {
      if(dist(d.owner,d.p)>112) {
        d.go('stalk',.65,'idle','',()=>strike(d,dist(d.owner,d.p)<=112),(_,dt)=>hunt(d,dt))
      } else strike(d,true)
    }
  })
})()
