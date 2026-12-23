// Signature casts belong to a player, so restarting a run drops every lock,
// cooldown and pending hit. Damage uses the same path as learned spells.
G.Signatures = (() => {
  const nearest=(p,r)=>G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,r)
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y)
  const within=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r})
  function reach(p,a,limit) {
    if(p.hover) return limit
    let safe=0
    while(safe<limit) {
      const next=Math.min(limit,safe+4),q=within(p,a,next)
      if(!G.World.floor(q.x,q.y)) break
      safe=next
    }
    return safe
  }
  function step(p,dt,dx,dy) {
    p.steering=dx||dy?Math.atan2(dy,dx):null
    p.guardTime=Math.max(0,p.guardTime-dt)
    if(p.creature.signature.kind!=='channel' || p.guardTime || p.steering==null ||
       p.snag || !nearest(p,72)) return
    const distance=reach(p,p.steering,96)
    if(distance<48) return
    const end=within(p,p.steering,distance)
    G.FX.weapon(true).line(p.x,p.y-24,end.x,end.y-24,'#89ecff',12)
    G.FX.ring(p.x,p.y,26,6,'#9dfaff',.24)
    p.x=end.x; p.y=end.y
    p.guardTime=5
    p.invuln=Math.max(p.invuln,.18)
    G.FX.ring(p.x,p.y,6,26,'#9dfaff',.24)
  }
  function block(p) {
    if(p.creature.signature?.kind!=='lunge' || p.guardTime>0) return false
    p.guardTime=6
    p.invuln=.35
    G.FX.ring(p.x,p.y-24,16,52,'#fff2a6',.32)
    G.FX.callout(p.x,p.y-p.bodyH,'BLOCK','#ffe49d')
    G.Audio.keyword('ward')
    return true
  }
  function start(p,m) {
    const target=nearest(p,m.range)
    if(!target) return
    const a=m.kind==='breath' && p.steering!=null?p.steering:angle(p,target)
    const cast={m,a,target,x:p.x,y:p.y,time:0,ticks:0,hit:new Set()}
    if(m.kind==='lunge') {
      if(p.snag) return
      cast.length=reach(p,a,Math.min(m.range,dist(p,target)+52))
      if(cast.length<8) return
    }
    if(!p.anim.busy()) p.anim.play('Attack')
    G.Audio.cast(m.type)
    return cast
  }
  function sweep(p,s,hit) {
    const {m,time,a}=s
    if(time<.24) return
    // The blade takes 210 ms to cross the sector. A moving foe can only
    // be caught once, even if knockback keeps it on the cutting edge.
    const edge=Math.min(1,(time-.24)/.21)*m.arc
    for(const e of G.EnemyMgr.queryCircle(p.x,p.y,m.range)) {
      if(s.hit.has(e)) continue
      const offset=angle(p,e)-a
      const pos=Math.atan2(Math.sin(offset),Math.cos(offset))+m.arc/2
      if(pos<0 || pos>edge) continue
      s.hit.add(e)
      hit(p,e,m)
    }
  }
  function lunge(p,s,hit) {
    if(s.time<.1) return
    const u=G.U.clamp((s.time-.1)/.36,0,1)
    const travel=1-Math.abs(1-2*u)
    const q=within(s,s.a,s.length*travel)
    if(u<=.5 || !s.returning) {
      const tip=u>.5?within(s,s.a,s.length):q
      for(const e of G.EnemyMgr.list) {
        if(e.dead || s.hit.has(e) || !G.Combat.segment(p,tip,e,s.m.width)) continue
        s.hit.add(e)
        hit(p,e,s.m)
      }
      s.returning=u>=.5
    }
    p.x=q.x; p.y=q.y
    p.invuln=Math.max(p.invuln,.06)
  }
  function tick(p,spell,m,dt,hit) {
    spell.t-=dt
    if(!p.cast) {
      if(spell.t>0) return
      p.cast=start(p,m)
      if(!p.cast) return
      spell.t=m.cd
    }
    const s=p.cast
    // Keep the windup and release in proportion when cast speed changes.
    m=s.m
    s.time+=dt*m.def.params.cd/m.cd
    if(m.kind==='breath' && p.steering!=null) s.a=p.steering
    if(m.kind==='channel') s.a=angle(p,s.target)
    p.anim.dir=G.Sprites.dirFromAngle(s.a)
    switch(m.kind) {
      case 'longbow':
        if(s.time<.12) return
        G.Projectiles.spawn({m,x:p.x,y:p.y,vx:m.speed*Math.cos(s.a),vy:m.speed*Math.sin(s.a),
          r:m.size,life:m.range/m.speed,hits:new Set(),pierce:Infinity})
        break
      case 'breath':
        while(s.ticks<3 && s.time>=.12+s.ticks*.18) {
          for(const e of G.EnemyMgr.queryCircle(p.x,p.y,m.range))
            if(Math.cos(angle(p,e)-s.a)>=Math.cos(m.arc/2)) hit(p,e,m)
          s.ticks++
        }
        if(s.time<.66) return
        break
      case 'scythe':
        if(s.time<.5) sweep(p,s,hit)
        if(s.time<.62) return
        break
      case 'lunge':
        lunge(p,s,hit)
        if(s.time<.46) return
        break
      case 'channel':
        if(!s.target.dead && dist(p,s.target)<=m.range) {
          while(s.ticks<7 && s.time>=.18+s.ticks*.16 && !s.target.dead) {
            hit(p,s.target,m,1+.35*s.ticks)
            s.ticks++
          }
          if(!s.target.dead && s.time<1.24) return
        }
        // A kill frees the staff for the next windup. A broken lock still
        // costs its recovery and neither carries ramp to a fresh target.
        spell.t=s.target.dead?0:Math.min(spell.t,m.cd*.22)
        break
    }
    p.cast=null
  }
  return {tick,step,block}
})()
