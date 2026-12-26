// Shared physical paths for Peaks attacks. All points stored in fields are
// snapshots. Only a burning fuse and the unwinding end of a trail can move.
G.Peaks=(()=>{
  const tau=2*Math.PI
  const caps={fields:36,prints:8,adds:6,reflections:8,vents:3}
  const handles=e=>e.c.enemyOnly && e.c.planes[0]==='peaks'
  const list=()=>G.EnemyMgr.list
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const at=({x,y})=>({x,y})
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
  const offset=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)})
  const state=st=>st.peaks??={fields:[],vents:[],next:4,turn:0,weights:[1,0,0,0],ring:0}
  const landing=st=>st.landing || st.echo || st.encounter
  function field(e,kind,from,r,wind,life,power,extra={}) {
    const st=G.Game.st
    if(landing(st)) return
    const s=state(st)
    if(kind==='print' && s.fields.filter(z=>z.kind==='print').length>=caps.prints) return
    // Drop footprints before displacing any of the larger, committed attacks.
    if(s.fields.length>=caps.fields) {
      const i=s.fields.findIndex(z=>z.kind==='print')
      if(i<0 || kind==='print') return
      s.fields.splice(i,1)
    }
    wind=G.Tactics.windup(wind)
    const z={kind,...at(from),r,wind,life,age:0,next:wind,dmg:e.damage*power,
      types:e.types,owner:e.leader||e,...extra}
    s.fields.push(z)
    return z
  }
  function crack(e,from,to,r,wind,life,power) {
    return field(e,'fissure',from,r,wind,life,power,{to:at(to)})
  }
  function join(e,a,b,life) {
    if(a && b) crack(e,a,b,18,.94,life,.57)
  }
  function leg(o,to,r) {
    return {...at(o),to:at(to),a:angle(o,to),length:dist(o,to),r}
  }
  function path(f,points) {
    const legs=points.slice(1).map((q,i)=>leg(points[i],q,f.r))
    f.tracks=[legs]
    f.a=legs[0].a
    f.to=legs.at(-1).to
    f.length=Math.max(.001,legs.reduce((n,l)=>n+l.length,0))
  }
  function target(st,p,reach) {
    let best,range=reach
    for(const z of [...state(st).fields,...st.peaks.vents,...(st.foeZones||[])]) {
      if(z.kind!=='fissure') continue
      const a=angle(z,z.to)
      const along=(p.x-z.x)*Math.cos(a)+(p.y-z.y)*Math.sin(a)
      const q=offset(z,a,G.U.clamp(along,0,dist(z,z.to)))
      if(dist(q,p)<range) {best=q;range=dist(q,p)}
    }
    return best
  }
  function plan(e,p,f) {
    f.volcanic=true
    if(f.arc) f.shellRadius=e.bodyH*.57+13
    const aim=f.a
    const side=(v,d)=>offset(v,aim+tau/4,d)
    const point=(x,y)=>side(offset(e,aim,x),y)
    const sites=ds=>ds.map(d=>({...side(p,d),r:f.r}))
    switch(f.kind) {
      case 'powder':
        f.ally=list().find(o=>!o.dead && o.dex===177 && !o.fuse && dist(o,e)<=f.r)
        break
      case 'blocks': case 'fanfall': case 'slab': case 'pumice': case 'mortar':
        f.origin={x:e.x,y:e.y-e.bodyH*.62}
        f.pools=sites(f.kind==='fanfall'?[-f.spread,0,f.spread]:f.spread?[-f.spread,f.spread]:[0])
        if(f.kind==='mortar') {
          const q=target(G.Game.st,p,245)
          if(q) Object.assign(f.pools[0],q)
          f.linked=!!q
        }
        break
      case 'roll':
        path(f,Array.from({length:8},(_,i)=>point(f.length*i/7,68*Math.sin(i*Math.PI/7))))
        break
      case 'fork':
        path(f,[at(e),point(-f.length,0)])
        f.forks=[-1,1].map(k=>leg(f.to,point(90,86*k),f.r))
        break
      case 'cross': {
        const d=G.U.clamp(dist(e,p),58,f.length),r=76
        // Two diagonal strokes with a dry return along the far edge.
        path(f,[at(e),point(2*d,r),point(2*d,0),point(0,r)])
        f.center=point(d,r/2)
        break
      }
      case 'plunge':
        path(f,[at(e),e.combo?.[1]||at(p)])
        f.pounce=true
        break
      case 'kiln': case 'shed':
        f.sites=(f.kind==='kiln'?[-1,1]:[-1,0,1]).map(k=>point(k?-28:-74,69*k))
        if(f.kind==='shed') {
          e.plates=f.plates
          // Split the bombs across the aim point. Converging on the same
          // player would collapse the craters into a single point.
          f.targets=[-1,0,1].map(k=>side(p,k*142))
        }
        break
    }
  }
  // Impact reduction is sampled before removing exactly one layer.
  function chip(e,n) {
    const m=e.c.mechanics[0],scaled=n*(1-m.reduction*e.plates)
    e.plates--
    const p=G.Game.player,a=angle(e,p)
    if(m.kind==='glass') {
      e.shell=null
      if(e.intent?.kind==='glass') e.intent=null
    }
    if(!e.plates && m.kind==='fracture')
      crack(e,e,offset(e,a,m.length),m.r,m.wind,m.life,m.power)
    if(m.kind==='shatter') for(const k of [-1,1]) {
      field(e,'fragment',offset(p,a+tau/4,k*m.spread),m.r,m.wind,.25,m.power,
        {origin:{x:e.x,y:e.y-e.bodyH*.64}})
    }
    return scaled
  }
  function reflect(e,shot,p) {
    const s=e.shell
    if(landing(G.Game.st) || !s || Math.cos(Math.atan2(-shot.vy,-shot.vx)-s.a)<Math.cos(s.arc/2)) return false
    // Replace the incoming shot in place. A returning, piercing or homing
    // projectile cannot keep its friendly callbacks or hit another enemy.
    const shots=G.Projectiles.all(),i=shots.indexOf(shot)
    if(shots.filter(o=>o.reflection).length>=caps.reflections) return false
    const a=Math.atan2(-shot.vy,-shot.vx)
    const dmg=G.EnemyMechanics.hooks.reflect(s,(shot.m.dmg??1)*p.atk,true)
    shots[i]={...offset(e,a,e.r+4),vx:338*Math.cos(a),vy:338*Math.sin(a),
      r:6,life:1.23,t:0,dmg,types:e.types,sourceName:e.c.name,friendly:false,reflection:true}
    return true
  }
  function ignite(e,delay=0) {
    if(e.dead || e.fuse) return
    const m=e.c.mechanics[0]
    // Carriers still need their travel time to reach the marked sites.
    e.fuse={age:0,wind:G.Tactics.windup(m.wind)+delay,r:m.r,power:m.power}
  }
  function spawn(owner,q,bomb=false) {
    if(list().filter(o=>o.carrier && !o.dead).length>=caps.adds) return
    const o=G.Spawner.summon(owner,177,q.x,q.y)
    if(!o) return
    o.carrier=bomb?'bomb':'runner'
    o.resize(bomb?.68:.82)
    o.cool=0
    return o
  }
  function burn(e,dt) {
    const f=e.fuse
    f.age+=dt
    if(f.age>=f.wind) {
      const z=field(e,'burst',e,f.r,0,.28,f.power)
      if(e.carrier==='bomb' && z) {
        const group=e.batch
        field(e,'crater',e,37,0,group.life,.32)
        join(e,group.last,z,group.life)
        group.last=at(z)
      }
      e.die(null,false)
      return true
    }
    // Commit the last part of the countdown to a stationary, killable body.
    if(f.wind-f.age<G.Tactics.windup(.72)) {e.anim.loop('Idle');return true}
    if(e.batch) {
      const a=angle(e,e.target),d=dist(e,e.target)
      e.anim.dir=G.Sprites.dirFromAngle(a)
      e.anim.loop(d>1?'Walk':'Idle')
      if(!e.root && !e.stun) Object.assign(e,offset(e,a,Math.min(d,dt*265)))
      return true
    }
    return false
  }
  function passive(e,p,m,dt,d) {
    if(m.kind==='prints') {
      if((e.printTime=(e.printTime||0)-dt)<=0 && d<m.reach && (!e.print || dist(e,e.print)>24)) {
        e.print=at(e)
        e.printTime=m.recover
        field(e,'print',e,m.r,.24,m.life,m.power,{interval:m.interval})
      }
      return false
    }
    if(m.kind==='ignite') {
      if(!e.fuse && d<=m.reach && !e.march) ignite(e)
      return e.fuse?burn(e,dt):false
    }
    if(['plates','fracture','shatter'].includes(m.kind)) return false
    if(m.kind==='glass' && (e.shell || !e.plates)) return false
  }
  // Integrate the flight against the same simulation clock as its landing.
  // Arcs finish on the locked circle even if the target or thrower moves.
  function flight(f) {
    const t=G.U.clamp((f.age/f.wind-.13)/.87,0,1)
    for(const q of f.pools||[f]) {
      q.stone={x:G.U.lerp(f.origin.x,q.x,t),y:G.U.lerp(f.origin.y,q.y,t)-304*t*(1-t)}
    }
  }
  function release(e,f) {
    const {kind,r,life,power,pools}=f
    if(f.tracks) {f.progress=0;return}
    if(f.arc && (kind!=='glass' || e.plates)) {
      e.shell={...f,left:life}
    }
    if(pools) {
      for(const q of pools) {
        if(kind==='mortar') field(e,'charge',q,r,f.delay,.3,power)
        else field(e,kind,q,r,0,.24,power)
      }
      if(kind==='blocks') join(e,pools[0],pools[1],life)
      if(kind==='slab') {
        const a=f.a+tau/4
        crack(e,offset(f,a,-f.length/2),offset(f,a,f.length/2),16,.93,life,.58)
      }
      if(kind==='fanfall') e.combo=pools
    }
    if(kind==='powder') {
      // The Mid pool has no natural runners. Call one if none was in range.
      const o=f.ally || spawn(e,offset(e,f.a,38))
      if(!o || o.dead || o.retired || dist(e,o)>r) return
      ignite(o,1.2)
      if(o.rally) G.EnemyMechanics.expire(o,Infinity)
      const speed=Math.min(365,o.speed*f.speed)
      o.rally={owner:e,left:life,speed:speed/o.speed,damage:1}
      o.speed=speed
    }
    if(kind==='kiln' || kind==='shed') {
      const bomb=kind==='shed',batch={life}
      for(const [i,q] of f.sites.entries()) {
        if(bomb && !e.plates) break
        const o=spawn(e,q,bomb)
        if(!o) break
        if(bomb) {e.plates--;o.batch=batch;o.target=f.targets[i]}
        else o.track=at(o)
        ignite(o,1.18+dist(q,e)*.003)
      }
    }
  }
  function trail(e,f,l,next) {
    if(f.kind==='plunge' || f.kind==='cross' && l===f.tracks[0][1]) return
    if(!l.burn) {
      l.burn=crack(e,l,l,f.r,0,f.life,.32)
      if(f.kind==='roll') {
        if(l.burn) l.burn.curve=f.curve??={}
        else f.curve=null
      }
    }
    if(l.burn) l.burn.to=at(next)
  }
  function finish(e,f) {
    if(f.kind==='roll' || f.kind==='cross')
      field(e,'eruption',f.center||f.to,f.blast,.86,.37,.94)
    if(f.forks) for(const l of f.forks) crack(e,l,l.to,l.r,.94,f.life,f.power)
    if(f.kind==='plunge') {
      for(const q of e.combo||[]) field(e,'lava',q,q.r,.78,e.c.mechanics[0].life,.54)
      e.combo=null
    }
  }
  function dismiss(s,e) {
    s.fields=s.fields.filter(z=>z.owner!==e)
    for(const o of list()) if(o.leader===e && o.carrier) o.dead=true
  }
  function tick(st,p,dt) {
    const s=state(st)
    G.Caldera.tick(s,st,p,dt)
    if(landing(st)) {
      s.fields.length=0
      for(const o of list()) {
        if(o.carrier) o.dead=true
        o.shell=o.fuse=null
      }
      for(const shot of G.Projectiles.all()) if(shot.reflection) shot.life=0
      return
    }
    for(const e of list()) {
      if(e.dead) continue
      if(e.shell?.left!=null && (e.shell.left-=dt)<=0) e.shell=null
      if(e.track && dist(e.track,e)>52) {
        field(e,'vent',e,24,.96,.68,.46)
        e.track=at(e)
      }
    }
    s.fields=s.fields.filter(z=>{
      z.age+=dt
      if(z.age>=z.wind+z.life) return false
      if(z.origin) flight(z)
      if(z.age>=z.next && G.EnemyMechanics.covers(z,p) && !G.Wilderness.guards(z)) {
        z.hit=p.hurt(z.dmg,null,z)
        z.next=z.age+(z.interval||.84)
      }
      return true
    })
  }
  return {caps,handles,chip,reflect,plan,passive,flight,release,trail,finish,dismiss,tick}
})()
