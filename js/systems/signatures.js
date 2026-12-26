// Signature casts belong to a player, so restarting a run drops every lock,
// cooldown and pending hit. Damage uses the same path as learned spells.
G.Signatures = (() => {
  const nearest=(p,r)=>G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,r)
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y)
  const within=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r})
  const near=(p,r)=>G.EnemyMgr.queryCircle(p.x,p.y,r)
  const spread=m=>m.evolved?m.arc*.68:0
  function gap(a,b) {
    const turn=2*Math.PI,d=Math.abs(a-b)%turn
    return Math.min(d,turn-d)
  }
  // Bearings that intersect a disk form a closed interval. Near the end
  // of the cone the disk can reach the tip but not its tangent point.
  function coneLimit(d,r,m) {
    if(d>m.range+r) return -1
    if(d<=r) return Math.PI
    const extra=d*d-r*r<=m.range*m.range?Math.asin(r/d):
      Math.acos(G.U.clamp((d*d+m.range*m.range-r*r)/(2*d*m.range),-1,1))
    return m.arc/2+extra
  }
  const inside=(p,e,a,m)=>gap(angle(p,e),a)<=coneLimit(dist(p,e),e.r,m)+1e-9
  function breathAim(p,m) {
    const targets=near(p,m.range).map(e=>{
      const d=dist(p,e)
      // The five evolved cones overlap, forming one continuous sweep.
      return {a:angle(p,e),d,limit:Math.min(Math.PI,coneLimit(d,e.r,m)+spread(m)),
        rank:e.boss?2:e.elite?1:0}
    }).sort((a,b)=>b.rank-a.rank || a.d-b.d)
    let aim=p.steering??(Math.PI/2-p.anim.dir*Math.PI/4)
    let best=0,bestBosses=0,bestElites=0,priority=Infinity,offset=Infinity
    // Maximum overlap occurs at an interval edge. Also try the bearings
    // themselves to center the highest-priority foe whenever possible.
    for(const t of targets) for(const a of [t.a,t.a-t.limit,t.a+t.limit]) {
      let count=0,bosses=0,elites=0,first=-1
      for(let i=0;i<targets.length;i++) {
        const q=targets[i]
        if(gap(a,q.a)>q.limit+1e-9) continue
        if(!count) first=i
        if(q.rank===2) bosses++
        else if(q.rank===1) elites++
        count++
      }
      if(!count) continue
      const delta=gap(a,targets[first].a)
      // With equal coverage, prefer more bosses, then more elites, before
      // breaking ties by the nearest priority target and alignment.
      const advantage=count-best || bosses-bestBosses || elites-bestElites || priority-first || offset-delta
      if(advantage>0) {
        aim=a;best=count;bestBosses=bosses;bestElites=elites;priority=first;offset=delta
      }
    }
    return aim
  }
  const weapon=()=>G.FX.weapon(true)
  function control(e,key,duration) {
    // Boss patterns, including committed dashes and punish windows, keep their clocks.
    if(!e.boss) e[key]=Math.max(e[key],duration)
  }
  function trail(p,kind,life,shape) {
    const f={kind,life,next:.22,...shape}
    p.trails.push(f)
    return f
  }
  function tickTrails(p,dt,hit) {
    for(let i=p.trails.length-1;i>=0;i--) {
      const f=p.trails[i]
      f.life-=dt
      if(f.life<=0) {p.trails.splice(i,1);continue}
      if((f.next-=dt)>0) continue
      f.next+=f.kind==='vine'?.12:.36
      const covers=e=>f.path?f.path.some((q,j)=>j && G.Combat.segment(f.path[j-1],q,e,f.width)):inside(f,e,f.a,f.m)
      for(const e of G.EnemyMgr.queryCircle(p.x,p.y,Infinity,covers)) {
        if(f.kind==='vine') control(e,'root',.42)
        else hit(p,e,{...f.m,indirect:true},.48)
      }
    }
  }
  function ultCost(p) {
    const t=G.Game.st.time
    return (560+12*t+.036*t*t)*(p.ultimate.quick?2/3:1)
  }
  function charge(p,dealt) {
    const u=p.ultimate
    // Bank a fraction at impact so increasing wave strength cannot drain
    // earned progress, including while waiting for a target.
    const next=u.charge+dealt/ultCost(p)
    u.charge=next>=1-1e-12?1:next
  }
  function onKill(p,e) {
    const m=p.moves[0]
    if(m.kind!=='scythe') return
    p.souls++
    if(m.lvl>=2 && p.wisps.length<6) p.wisps.push({x:e.x,y:e.y})
  }
  function burst(p,m,hit,origin,r,dmg,tint) {
    weapon().ring(origin.x,origin.y-16,10,r,tint,.4,6)
    for(const e of near(origin,r)) hit(p,e,{...m,dmg,drain:0,knock:0,area:true})
  }
  function harvest(p,m,dt,hit) {
    if(m.lvl===1) return
    // Resolve after kill credit. A nova can earn new wisps without recursing.
    const n=p.wisps.length
    if(n===6 && m.lvl===3) {
      p.wisps.length=0
      p.souls=0
      G.Audio.cue('soul')
      burst(p,m,hit,p,182,m.dmg*.8,'#e7baff')
      for(let i=0;i<10;i++) {
        const q=within(p,i*Math.PI/5,175)
        weapon().line(p.x,p.y-16,q.x,q.y-16,'#fceadc',5)
      }
      return
    }
    for(let i=0;i<n;i++) {
      const w=p.wisps[i],q=within(p,G.Game.st.time*2.6+i*2*Math.PI/n,63)
      w.x=G.U.damp(w.x,q.x,9,dt)
      w.y=G.U.damp(w.y,q.y,9,dt)
      for(const e of near(w,9)) {
        if(e.wispUntil>G.Game.st.time) continue
        e.wispUntil=G.Game.st.time+.65
        hit(p,e,{...m,knock:0,drain:0},.22)
      }
    }
  }
  function ultStats(m) {
    const damage=m.evolved?320:[160,200,250][m.lvl-1]
    return m.kind==='breath'?{damage:damage/2,radius:145,hits:3,blast:92}:{damage,radius:245,hits:1}
  }
  function ultimate(p,m,dt,hit,truce) {
    const u=p.ultimate
    if(u.flare && (u.flare.life-=dt)<=0) u.flare=null
    if(truce || u.charge<1 || u.flare) return
    const target=nearest(p,245)
    if(!target) return
    u.charge=0
    const {damage,radius,hits,blast}=ultStats(m)
    const center=m.kind==='breath'?target:p
    const {x,y}=center,tint=G.U.TYPE_COLOR[m.type]
    u.flare={x,y,radius,life:.7}
    G.Audio.cast(m,'ult')
    weapon().ring(x,y-14,8,radius,tint,.6,5)
    // Leave a gap between shields even when every flare fully recharges the next.
    if(m.kind==='sword') p.invuln=Math.max(p.invuln,0.6)
    if(m.kind==='breath') {
      for(let i=0;i<hits;i++) {
        const q=within(center,i*Math.PI*2/hits,53)
        weapon().line(q.x+42,q.y-180,q.x,q.y-12,'#ff9544',22)
        burst(p,{...m,ultHits:hits},hit,q,blast,damage,'#ffcf68')
      }
      return
    }
    const victims=near(center,radius)
    if(m.kind==='scythe') p.heal(4*victims.length,false,18)
    for(const e of victims) {
      if(m.kind==='longbow') control(e,'root',2)
      if(m.kind==='channel') control(e,'freeze',2)
      if(m.kind==='scythe') weapon().line(e.x,e.y-20,x,y-28,tint,7)
      hit(p,e,{...m,dmg:damage,ultHits:1,drain:0,knock:0})
    }
  }
  function arrow(p,m,origin,a,volley,split,mirrorVolley,exclude) {
    const {x,y}=origin
    const life=m.range/m.speed
    const vine=m.evolved?trail(p,'vine',life+.65,{path:[{x,y}],width:14,next:0}):null
    G.Projectiles.spawn({m,x,y,vx:m.speed*Math.cos(a),vy:m.speed*Math.sin(a),
      r:m.size,life,hits:new Set(exclude),pierce:split?0:Number.MAX_SAFE_INTEGER,split,volley,mirrorVolley,vine,homing:m.evolved?2.1:0})
  }
  function arrowHit(p,shot,e) {
    if(shot.volley || shot.vine) control(e,'root',shot.volley?1.5:.5)
    if(!shot.split) return
    const a=Math.atan2(shot.vy,shot.vx),m=shot.m
    for(const d of [-.31,.31]) arrow(p,{...m,dmg:m.dmg*.78,range:m.range*.64},
      shot,a+d,shot.volley,false,shot.mirrorVolley,shot.hits)
  }
  function breath(p,s,hit) {
    const {m}=s
    const delay=m.lvl===3?.42:.12,count=m.evolved?5:3,interval=.36/(count-1)
    const sweep=spread(m)
    s.phase=(s.time-delay)/.18
    s.a=s.aim+sweep*(G.U.clamp(s.phase/2,0,1)*2-1)
    while(s.ticks<count && s.time>=delay+s.ticks*interval) {
      if(!m.evolved || !s.ticks) s.aim=breathAim(p,m)
      const a=s.a=s.aim+sweep*(s.ticks*2/(count-1)-1)
      for(const e of G.EnemyMgr.queryCircle(p.x,p.y,m.range,b=>inside(p,b,a,m))) hit(p,e,m)
      if(m.evolved && s.ticks%2===0) {
        trail(p,'magma',1.35,{path:[{x:p.x,y:p.y},within(p,a,m.range)],width:38,m})
      } else if(!m.evolved && m.lvl>=2 && s.ticks===count-1) {
        trail(p,'fire',1.05,{x:p.x,y:p.y,m,a})
      }
      s.ticks++
    }
    p.anim.dir=G.Sprites.dirFromAngle(s.a)
    return s.time>=delay+.54
  }
  function throwBlade(p,s,hit) {
    const {m,a}=s,speed=525
    // Carry the orbiting souls' echoes, plus one from each outbound hit.
    G.Projectiles.spawn({m:{...m,dmg:m.dmg*.4,drain:0},spectral:true,harvest:p.wisps.length,
      x:p.x,y:p.y,vx:speed*Math.cos(a),vy:speed*Math.sin(a),r:24,
      boom:.39,bsp:710,life:3,pierce:Number.MAX_SAFE_INTEGER,hits:new Set(),
      onReturn(owner,blade) {
        if(blade.harvest) {
          G.Audio.cue('soul')
          burst(owner,m,hit,owner,132,m.dmg*.24*Math.min(4,blade.harvest),'#c381ff')
        }
      }})
  }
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
    p.sunShield=Math.max(0,p.sunShield-dt)
    p.wardCooldown=Math.max(0,p.wardCooldown-dt)
    if(p.noRush || p.creature.signature.kind!=='channel' || p.guardTime || p.steering==null ||
       p.snag || p.rush || !nearest(p,72)) return
    const distance=reach(p,p.steering,96)
    if(distance<48) return
    const end=within(p,p.steering,distance)
    G.FX.weapon(true).line(p.x,p.y-24,end.x,end.y-24,'#89ecff',12)
    G.FX.ring(p.x,p.y,26,6,'#9dfaff',.24)
    p.x=end.x; p.y=end.y
    p.guardTime=5
    G.Audio.cue('blink')
    p.invuln=Math.max(p.invuln,.18)
    G.FX.ring(p.x,p.y,6,26,'#9dfaff',.24)
  }
  // Limit stacked sustain only when both upgrades are active, in either order.
  function drainPair(p) {
    const m=p.signature
    if(!m?.evolved) return
    const evo=m.def.evolution
    if(evo.drainSupport && p.moves.some(s=>s.ascended && s.id===evo.drainSupport)) return evo
  }
  // All strokes and piercing hits share one timer. A consumed ward cannot
  // refresh on a second victim or the returning cut of the same combo.
  function ward(p) {
    if(p.wardCooldown>0) return
    const evo=p.signature.def.evolution
    p.wardCooldown=evo.wardCooldown
    p.sunShield=drainPair(p)?.volleyWard ?? evo.wardDuration
    weapon().ring(p.x,p.y-24,16,48,'#ffe697',p.sunShield,4)
  }
  function block(p) {
    if(p.creature.signature?.kind!=='sword') return false
    if(p.sunShield) {
      p.sunShield=0
      p.invuln=.12
    } else {
      if(p.guardTime>0) return false
      p.guardTime=drainPair(p)?.blockCooldown ?? 6
      p.invuln=.35
    }
    G.FX.ring(p.x,p.y-24,16,52,'#fff2a6',.32)
    G.FX.callout(p.x,p.y-p.bodyH,'BLOCK','#ffe49d')
    G.Audio.cue('block')
    return true
  }
  function findTarget(p,m) {
    if(m.kind==='breath') return near(p,m.range)[0]
    if(m.kind!=='sword') return nearest(p,m.range)
    // Count a large foe whose near edge is already inside the blade's reach.
    return G.Projectiles.nearest(near(p,m.waveRange??m.range),p.x,p.y,Infinity)
  }
  function start(p,m) {
    const target=findTarget(p,m)
    if(!target && G.Environment.chop(p,m.waveRange??m.range)) return
    // Animate the weapon independently so both feet keep their walk/idle cycle.
    if(m.kind==='sword') return {m,time:0,ticks:0,target}
    if(!target) return
    const a=m.kind==='breath'?breathAim(p,m):angle(p,target)
    const cast={m:G.Combat.activation(m),a,aim:a,target,time:0,ticks:0,hit:new Set()}
    if(m.lvl===3 && m.kind==='longbow') cast.number=++p.strikes
    if(!p.anim.busy()) p.anim.play('Attack')
    G.Audio.cast(m)
    return cast
  }
  function sweep(p,s,hit) {
    const {m,time,a}=s
    if(time<.24) return
    // The blade takes 210 ms to cross the sector. A moving foe can only
    // be caught once, even if knockback keeps it on the cutting edge.
    const edge=Math.min(1,(time-.24)/.21)*m.arc
    function crossed(e) {
      const offset=angle(p,e)-a
      const pos=Math.atan2(Math.sin(offset),Math.cos(offset))+m.arc/2
      return pos>=0 && pos<=edge
    }
    for(const e of G.EnemyMgr.queryCircle(p.x,p.y,m.range,crossed)) {
      if(s.hit.has(e.owner||e)) continue
      s.hit.add(e.owner||e)
      hit(p,e,m)
    }
  }
  function swordWave(p,m,a) {
    const speed=m.def.evolution.waveSpeed
    G.Projectiles.spawn({m:{...m,dmg:m.waveDamage,knock:0},x:p.x,y:p.y,
      vx:speed*Math.cos(a),vy:speed*Math.sin(a),r:m.waveWidth/2,life:m.waveRange/speed,
      hits:new Set(),pierce:Number.MAX_SAFE_INTEGER})
    G.Audio.cast(m,'radiantWave')
  }
  function sword(p,s,hit) {
    const {m}=s,count=m.lvl>=2?2:1
    // Sample the current player position and nearest target at each impact.
    // The cast owns only the blade's clock and bearing, never the player's feet.
    const beat=.22
    while(s.ticks<count && s.time>=beat*s.ticks) {
      const reverse=s.ticks===1,spin=m.lvl===3 && ++p.strikes%3===0
      const target=reverse?findTarget(p,m):s.target
      const a=s.a=target?angle(p,target):p.steering??(Math.PI/2-p.anim.dir*Math.PI/4)
      if(p.steering==null) p.anim.dir=G.Sprites.dirFromAngle(a)
      s.swing={reverse,spin,at:beat*s.ticks}
      s.ticks++
      G.Audio.cast(m,spin?'sunwheel':reverse?'backhand':'cast')
      const cut={...m,range:m.sweepRange,knock:m.knock*(spin?m.spinKnock:1)}
      const tip=!spin && m.thrustWidth && within(p,a,m.range)
      const covers=e=>spin || inside(p,e,a,cut) || (tip && G.Combat.segment(p,tip,e,m.thrustWidth))
      for(const e of G.EnemyMgr.queryCircle(p.x,p.y,tip?m.range:cut.range,covers))
        hit(p,e,cut,reverse && !spin?m.backhand:1)
      if(m.evolved) swordWave(p,m,a)
    }
    s.swing.progress=(s.time-s.swing.at)/beat
    return s.time>=beat*count
  }
  function channel(p,s,hit) {
    const {m,target}=s
    if(target.dead || target.submerged || dist(p,target)>m.range) return false
    const targets=[target]
    if(m.lvl>1) {
      const extra=near(p,m.range).filter(e=>(e.owner||e)!==(target.owner||target))
      const origin=m.evolved?p:target
      extra.sort((a,b)=>dist(origin,a)-dist(origin,b))
      targets.push(...extra.slice(0,m.evolved?2:1))
    }
    s.targets=targets
    while(s.ticks<7 && s.time>=.18+s.ticks*.16 && !target.dead) {
      for(const e of targets) {
        if(s.ticks===6 && m.lvl===3 && (m.evolved || e===target)) control(e,'freeze',1.25)
        hit(p,e,m,(1+.35*s.ticks)*(e===target?1:m.evolved?.72:.53))
      }
      s.ticks++
    }
    return !target.dead && s.time<1.24
  }
  function tick(p,spell,m,dt,hit,attackDt=dt,truce=false) {
    tickTrails(p,dt,hit)
    ultimate(p,m,dt,hit,truce)
    if(m.kind==='scythe') harvest(p,m,dt,hit)
    if(!truce) spell.t-=attackDt
    if(!p.cast) {
      if(truce || spell.t>0) return
      p.cast=start(p,m)
      if(!p.cast) return
      spell.t=m.cd
    }
    const s=p.cast
    // Keep the windup and release in proportion when cast speed changes.
    m=s.m
    s.time+=attackDt*m.def.params.cd/m.cd
    if(m.kind==='channel') s.a=angle(p,s.target)
    if(m.kind!=='sword') p.anim.dir=G.Sprites.dirFromAngle(s.a)
    switch(m.kind) {
      case 'longbow': {
        if(s.time<.12) return
        const volley=s.number%5===0,mirrorVolley={}
        arrow(p,m,p,s.a,volley,m.lvl>=2,mirrorVolley)
        if(volley) for(const a of [-.45,-.22,.22,.45]) arrow(p,m,p,s.a+a,true,false,mirrorVolley)
        break
      }
      case 'breath':
        if(!breath(p,s,hit)) return
        break
      case 'scythe':
        if(s.time<.5) sweep(p,s,hit)
        if(m.evolved && s.time>=.4 && !s.thrown) {
          s.thrown=true
          throwBlade(p,s,hit)
        }
        if(s.time<.62) return
        break
      case 'sword':
        if(!sword(p,s,hit)) return
        break
      case 'channel':
        if(channel(p,s,hit)) return
        // A kill frees the staff for the next windup. A broken lock still
        // costs its recovery and neither carries ramp to a fresh target.
        spell.t=s.target.dead?0:Math.min(spell.t,m.cd*.22)
        break
    }
    p.cast=null
  }
  return {tick,step,block,ward,drainPair,onKill,arrowHit,breathAim,charge,ultCost,ultStats}
})()
