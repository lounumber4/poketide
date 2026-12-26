// Woodland casts lock their strike geometry before winding up. Only drifting
// spores and called allies move their targets after the warning.
G.Forest=(()=>{
  const tau=2*Math.PI,caps={fields:32,pods:16,marks:3,flankers:8}
  const handles=e=>e.c.enemyOnly && e.c.planes[0]==='wilds' && e.dex!==195
  const at=({x,y})=>({x,y})
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
  const offset=(o,a,r)=>({x:o.x+r*Math.cos(a),y:o.y+r*Math.sin(a)})
  const state=st=>st.forest??={fields:[],marks:[],next:4,ring:0,turn:0,weights:[1,0,0,0]}
  const list=()=>G.EnemyMgr.list
  const covers=(q,p)=>G.EnemyMechanics.covers(q,p)
  const ripening=z=>z.kind==='pod' && z.age<z.wind
  function line(from,to,r) {
    return {...at(from),to:at(to),r,a:angle(from,to),length:dist(from,to)}
  }
  function route(f,points,skip=0) {
    f.route=points.slice(1).map((q,i)=>line(points[i],q,f.r))
    f.branches=f.route.slice(skip)
    f.length=f.route.reduce((sum,l)=>sum+l.length,0)
  }
  function plan(e,p,f) {
    const {a,kind,r}=f
    const side=(q,d)=>offset(q,a+tau/4,d)
    const circle=(q,radius=r)=>({...at(q),r:radius})
    const pod=(minDistance=0,remaining=0)=>state(G.Game.st).fields.filter(z=>
      ripening(z) && z.wind-z.age>=remaining && dist(z,p)<108 && dist(z,p)>=minDistance)
      .sort((x,y)=>dist(x,p)-dist(y,p))[0]
    f.woodland=true
    if(f.fraction) f.braceAt={...at(e),r:e.r+20,a,arc:f.arc}
    switch(kind) {
      case 'flank': case 'crisscross': {
        const other=kind==='crisscross' && G.Solar.allies(e,260).find(o=>!o.submerged)
        // Cross the partner's approach halfway down it, then turn in.
        const target=other?offset(other,angle(other,p),dist(other,p)*.55):p
        const sign=other?Math.sign(Math.sin(angle(e,other)-a))||1:(e.y>p.y?1:-1)
        const turn=G.EnemyMechanics.hooks.flank(f,p,a,sign)
        const points=other?[e,target,turn]:[e,turn]
        points.push(offset(p,angle(turn,p),48))
        route(f,points,points.length-2)
        break
      }
      case 'petals':
        f.pools=[circle(p,f.blast)]
        route(f,[e,offset(p,a,70)])
        break
      case 'briar-fork': {
        const fork=offset(e,a,Math.min(103,dist(e,p)*.53))
        const left=f.length-dist(e,fork)
        f.branches=[line(e,fork,r),line(fork,offset(fork,a,left),r),
          line(fork,offset(fork,a+.79,left),r)]
        break
      }
      case 'herd': {
        // Prefer a live mine, otherwise sow one just beyond the prey.
        const seed=pod(44,f.wind+1.15)
        f.mine=seed
        const q=seed||offset(p,a,84)
        f.pools=[circle(q,f.blast)]
        const bearing=angle(q,p)
        const turn=offset(p,bearing,68)
        route(f,[e,offset(q,bearing+1.27,124),turn,offset(p,bearing,-28)],2)
        break
      }
      case 'burrow': {
        const q=pod()
        const end=q?offset(q,angle(e,q),54):offset(p,a,38)
        Object.assign(f,at(end))
        f.braceAt={...f.braceAt,...at(end)}
        f.tunnel=line(e,end,10)
        break
      }
      case 'oak-ring':
        f.pools=Array.from({length:5},(_,i)=>circle(offset(p,a+i*tau/5,f.spread)))
        break
      case 'weave':
        f.pools=[-1,1].map(i=>circle(side(p,i*106)))
        f.vine=line(...f.pools,f.width/2)
        break
      case 'fan':
        // Show fallback buds only when the moth needs to sow its own.
        f.pools=state(G.Game.st).fields.some(z=>ripening(z) && dist(z,f)<=r && z.wind-z.age>f.wind)
          ?[]:[-1,1].map(i=>circle(side(p,i*67),f.blast))
        break
      case 'moonrun':
        route(f,[e,offset(p,a,138)])
        break
      case 'divide':
        f.pools=[-1,0,1].map(i=>circle(offset(p,a,i*96)))
        break
    }
  }
  function field(e,kind,from,r,wind,life,power=0,extra={}) {
    const s=state(G.Game.st)
    if(s.fields.length>=caps.fields) return
    const z={kind,...at(from),r,wind,age:0,life,owner:e,types:e.types,dmg:e.damage*power,...extra}
    s.fields.push(z)
    return z
  }
  function plant(e,f,points,delay) {
    const {fields}=state(G.Game.st)
    // Reserve a whole pattern. Never leave a link with a missing end.
    const n=points.length
    if(fields.filter(ripening).length+n>caps.pods ||
      fields.length+n+Number(!!f.vine)>caps.fields) return []
    return points.map(q=>field(e,'pod',q,q.r,delay,.36,f.power))
  }
  function cloud(e,f,drift=f.drift,a=f.a) {
    return field(e,'cloud',f,f.r,0,f.life,0,{vx:drift*Math.cos(a),vy:drift*Math.sin(a)})
  }
  function call(e,f,targets) {
    const free=caps.flankers-list().filter(o=>o.flank).length
    if(free<=0) return
    const group=G.Solar.allies(e,365).filter(o=>!o.intent && !o.flank && !o.march && !o.rush && !o.wind)
    for(const [i,o] of group.slice(0,Math.min(f.limit,free)).entries()) {
      const goal=targets[i%targets.length],d=42*Math.floor(i/targets.length)
      o.flank={owner:e,goal,target:at(goal),dx:Math.cos(f.a)*d,dy:Math.sin(f.a)*d,left:1.85}
    }
  }
  function brace(e,f,pods) {
    if(pods && !pods.length) return
    e.bark={a:f.a,left:f.life,arc:f.arc,cap:f.cap,fraction:f.fraction,pods}
  }
  function reflect(e,dealt,dx,dy,move) {
    const b=e.bark,p=G.Game.player,st=G.Game.st
    const from=move.from??(dx||dy?Math.atan2(-dy,-dx):angle(e,p))
    if(st.landing || st.echo || b.cool>0 || Math.cos(from-b.a)<Math.cos(Math.min(tau,b.arc)/2)) return
    const dmg=G.EnemyMechanics.hooks.reflect(b,dealt,true)
    // No source contact multiplier, bump or recursive thorns on a return.
    if(p.hurt(dmg,null,e)) {
      b.cool=.65
      G.FX.impact.line(e.x,e.y,p.x,p.y,'#ffbc48',4)
    }
  }
  function strike(p,q,dmg,root) {
    if(!covers(q,p) || G.Wilderness.guards(q) || !p.hurt(dmg,null,q)) return false
    if(root && !p.snag && !p.snagImmune)
      p.snag={left:root,zone:{...at(q),types:q.types,key:'g',theme:{snag:root,speed:0,pull:0}}}
    return true
  }
  function release(e,p,f) {
    const {kind,r,life,delay,pools}=f
    const split=q=>[-1,1].map(i=>offset(q,f.a+tau/4,i*111))
    if(f.route || f.tunnel) f.progress=0
    switch(kind) {
      case 'heartbark': brace(e,f);break
      case 'rootline': case 'rose': case 'briar-fork': case 'root-ring':
        if(kind==='root-ring') G.FX.impact.ring(f.x,f.y,r-12,r+12,f.tint,.28,8)
        else for(const l of f.branches||[f]) G.FX.impact.line(l.x,l.y,l.to.x,l.to.y,f.tint,9)
        strike(p,f,e.damage*f.power,f.root)
        if(f.fraction) brace(e,f)
        break
      case 'seed': plant(e,f,[f],delay);break
      case 'spores': cloud(e,f);break
      case 'pipes': {
        const z=cloud(e,f)
        if(z) call(e,f,[z])
        break
      }
      case 'petals':
        f.bud=plant(e,f,pools,delay)[0]
        break
      case 'herd':
        if(!f.mine || !ripening(f.mine)) plant(e,f,pools,delay)
        break
      case 'spore-slam':
        G.FX.impact.ring(f.x,f.y,9,r,f.tint,.32,7)
        strike(p,f,e.damage*f.power)
        cloud(e,f,0)
        field(e,'rim',f,r,G.Tactics.windup(delay),.32,.54,{shape:'annulus',width:f.width,root:f.root})
        break
      case 'oak-ring': case 'divide':
        brace(e,f,plant(e,f,pools,life))
        if(kind==='divide') call(e,f,split(f))
        break
      case 'weave': {
        const pair=plant(e,f,pools,delay)
        if(pair.length) field(e,'vine',f.vine,f.vine.r,0,delay,.47,
          {to:f.vine.to,pair,root:f.root})
        break
      }
      case 'hive':
        for(const sign of [-1,1]) cloud(e,f,f.drift,f.a+sign*tau/4)
        call(e,f,split(f))
        break
      case 'moonrun': call(e,f,split(p));break
      case 'burrow': e.submerged=true;break
      case 'fan': {
        if(pools.length) plant(e,f,pools,delay)
        for(const z of state(G.Game.st).fields) {
          if(!ripening(z) || dist(z,f)>r) continue
          const left=z.wind-z.age
          if(left>.72) z.wind=z.age+Math.max(.72,left*.56)
        }
        cloud(e,f)
        break
      }
      case 'grove-slam':
        strike(p,f,e.damage*f.power)
        G.FX.impact.ring(f.x,f.y,10,r,'#ffd789',.33,10)
        e.openBark=f.rest||f.recover
        break
    }
  }
  function advance(e,p,f,dt) {
    if(f.bud && ripening(f.bud)) return false
    if(f.tunnel) {
      const l=f.tunnel
      f.progress=Math.min(1,f.progress+f.speed*dt/Math.max(1,l.length))
      Object.assign(e,offset(l,l.a,l.length*f.progress))
      if(f.progress<1) return false
      e.submerged=false
      G.FX.impact.ring(f.x,f.y,10,f.r,f.tint,.28,6)
      strike(p,f,e.damage*f.power)
      brace(e,f)
      return true
    }
    const speed=f.speed*(f.kind==='herd'?.65+.85*f.progress:1)
    let start=f.length*f.progress,end=Math.min(f.length,start+speed*dt)
    const done=end>=f.length
    f.progress=end/f.length
    for(const l of f.route) {
      if(start<l.length && end>=0) {
        const from=offset(l,l.a,Math.max(start,0)),to=offset(l,l.a,Math.min(l.length,end))
        Object.assign(e,to)
        e.anim.dir=G.Sprites.dirFromAngle(l.a)
        e.anim.loop('Walk')
        if(!f.hit && f.branches.includes(l) && G.Combat.segment(from,to,p,2*l.r)) {
          f.hit=true
          e.anim.play('Attack')
          if(p.hurt(e.damage*f.power,null,e) && f.kind==='herd') {
            const a=angle(p,f.pools[0])
            p.vx+=f.force*Math.cos(a)
            p.vy+=f.force*Math.sin(a)
          }
        }
      }
      start-=l.length
      end-=l.length
    }
    return done
  }
  function dismiss(s,e) {
    s.fields=s.fields.filter(q=>q.owner!==e)
    for(const o of list()) if(o.flank?.owner===e) o.flank=null
  }
  function tick(st,p,dt) {
    const s=state(st),clear=st.landing||st.echo||st.encounter
    G.Grove.tick(s,st,p,dt)
    if(clear) {
      s.fields.length=0
      p.snag=null
      if(p.chill<=.25) p.chill=0
    }
    for(const e of list()) {
      if(clear) {
        e.flank=e.bark=null
        e.openBark=0
        if(e.intent?.woodland) {e.submerged=false;e.intent=null;e.turn=0}
        continue
      }
      const b=e.bark,step=e.flank
      if(b) {
        b.cool=Math.max(0,(b.cool||0)-dt)
        if((b.left-=dt)<=0 || b.pods && !b.pods.some(ripening)) e.bark=null
      }
      if(e.openBark) e.openBark=Math.max(0,e.openBark-dt)
      if(step) {
        if(step.owner.dead || step.owner.retired || (step.left-=dt)<=0) e.flank=null
        else step.target={x:step.goal.x+step.dx,y:step.goal.y+step.dy}
      }
    }
    s.fields=s.fields.filter(z=>{
      z.age+=dt
      if(z.age>=z.wind+z.life || z.pair && !z.pair.every(ripening)) return false
      if(z.kind==='cloud') {
        z.x+=z.vx*dt
        z.y+=z.vy*dt
        if(covers(z,p) && !G.Wilderness.guards(z)) p.chill=Math.max(p.chill,.25)
      } else if(z.age>=z.wind && !z.hit) z.hit=strike(p,z,z.dmg,z.root)
      return true
    })
  }
  return {caps,handles,plan,release,advance,reflect,dismiss,tick,strike}
})()
