// Plane clocks advance with simulation time only. Geometry lives in Routes,
// temporary barriers use the same feet test as walking and blinking.
G.Environment=(()=>{
  const walls=new Map(), traps=[], embers=[], lashes=[]
  const key=(x,y)=>Math.floor(x/32)+','+Math.floor(y/32)
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  let plane,rain,shift,cycle,fade,trapDelay,drain,pulse,ambience,treeScan,cut
  let suspended
  function suspendCourt(d) {
    restoreCourt(d.id)
    const inside=o=>distance(o,d.anchor)<=d.radius+Math.max(32,o.r||0)
    suspended={id:d.id,walls:[...walls].filter(([,w])=>inside(w)),groups:[]}
    for(const [key] of suspended.walls) walls.delete(key)
    for(const list of [traps,embers,lashes]) {
      const removed=[]
      for(let i=list.length-1;i>=0;i--) if(inside(list[i])) removed.push(...list.splice(i,1))
      suspended.groups.push({list,removed})
    }
  }
  function restoreCourt(id) {
    if(!suspended||suspended.id!==id) return
    for(const [key,w] of suspended.walls) walls.set(key,w)
    // Restart their warnings so an expiring trap cannot hit on exit.
    for(const {list,removed} of suspended.groups) for(const t of removed.reverse()) {
      t.age=0;t.armed=false;t.solid=false
      list.push(t)
    }
    suspended=null
  }
  function clearThreats() {
    suspended=null
    walls.clear()
    traps.length=embers.length=lashes.length=0
    rain=2.9
    shift=4
    treeScan=trapDelay=drain=pulse=fade=cut=0
  }
  function reset(p) {
    plane=p
    cycle=0
    ambience=1
    clearThreats()
  }
  function blocked(x,y) {
    if(walls.size && walls.has(key(x,y))) return true
    return traps.some(t=>t.solid && key(t.x,t.y)===key(x,y))
  }
  const wet=zone=>zone==='shallow' || zone==='deep'
  function water(p) {
    const d=G.Game.st.encounter
    if(d?.cage && d.p===p && d.plan.water) return d.plan.water(d)
    if(traps.some(t=>t.type==='undertow' && t.armed && distance(t,p)<=t.r) ||
       G.Shoals.undertow(G.Game.st.shoals,p)) return 'deep'
    return G.Routes.water(p.x,p.y,G.Routes.tide(G.Game.st.time))
  }
  function speed(p) {
    if(G.Game.st.landing || G.Wilderness.guards({planeHazard:true}) || (plane.id==='tides' && G.Game.st.echo)) return 1
    // Flooded courts supply their own lane speed and gate travel budget.
    if(G.Game.st.encounter?.plan.water) return 1
    const zone=plane.id==='tides' && !G.BossItems.is(p,'tide')?water(p):null
    let factor=zone==='deep'?.56:zone==='shallow'?.8:1
    for(const t of traps) if(t.armed && t.slow && inside(t,p)) factor=Math.min(factor,t.slow)
    return factor
  }
  function breathe(dt,p,st) {
    const zone=water(p),was=p.water
    p.water=zone
    if(wet(zone) && was!==zone) G.Audio.environment('wade')
    // Protection and landing grace refill air at the dry-ground rate.
    const rate=G.Shoals.safe(st) || G.BossItems.is(p,'tide')?-.8:zone==='deep'?1/5:zone==='shallow'?1/16:-.8
    p.drowning=G.U.clamp(p.drowning+dt*rate,0,1)
    if(p.drowning>=.7 && (pulse-=dt)<=0) {
      G.Audio.environment('heartbeat')
      pulse=.84
    }
    if(p.drowning<1) {drain=0; return}
    if((drain-=dt)<=0) {
      drain=1
      // Keep the early danger floor, but let higher-health builds weather longer crossings.
      const court=st.encounter?.plan.water && st.encounter.cage ? st.encounter : null
      p.hurt(Math.max(8,p.maxHp*.04),null,{x:p.x,y:p.y,planeHazard:true,sourceName:'Drowning',court})
      G.Audio.environment('gasp')
    }
  }

  function clearBreath(p) {
    p.drowning=p.submersion=drain=pulse=0
    p.wake=null
    p.water=plane.id==='tides'?'sandbar':null
  }

  function wake(b,p,r=134) {
    if(distance(p,b)>r-22 || lashes.length>=2 ||
       lashes.some(l=>l.x===b.x && l.y===b.y)) return
    lashes.push({x:b.x,y:b.y,age:0,wind:.84,angle:Math.atan2(p.y-b.y,p.x-b.x),arc:.83,r,planeHazard:true,sourceName:'Tree lash'})
    G.Audio.warning()
  }
  function trees(dt,p,st) {
    if((treeScan-=dt)<=0) {
      treeScan=.09
      for(const b of G.Routes.nearby(p.x,p.y,120)) {
        if(b.kind==='corrupt') wake(b,p)
      }
    }
    for(let i=lashes.length-1;i>=0;i--) {
      const l=lashes[i]
      l.age+=dt
      if(!l.hit && l.age>=l.wind) {
        l.hit=true
        G.Audio.environment('treeLash')
        const a=Math.atan2(p.y-l.y,p.x-l.x)-l.angle
        if(distance(l,p)<=l.r && Math.cos(a)>=Math.cos(l.arc)) p.hurt(14+st.time/52,null,l)
      }
      if(l.age>=3.2) lashes.splice(i,1)
    }
  }
  function barrage(dt,p,st,depth) {
    for(let i=embers.length-1;i>=0;i--) {
      const z=embers[i]
      if(z.elapsed!=null) {
        if((z.elapsed+=dt)>=z.theme.life) embers.splice(i,1)
      } else if((z.age+=dt)>=z.wind) {
        z.elapsed=0
        if(distance(z,p)<=z.r) p.hurt(12+st.time/60,null,z)
        G.Audio.environment('lavaSizzle')
      }
    }
    if((rain-=dt)>0) return
    rain=Math.max(1.32,2.3-depth*.065)
    const a=++cycle*2.4
    // Stagger an aimed impact and satellites. Lock all positions on cast.
    for(let i=0;i<Math.min(5,3+Math.floor(depth/6));i++) {
      const angle=a+i*2.4,d=i?105+27*i:0
      const x=p.x+Math.cos(angle)*d,y=p.y+Math.sin(angle)*d
      embers.push({x,y,key:'r',r:i?37:44,wind:1.03+.07*i,age:0,planeHazard:true,theme:G.Hazards.themes.r})
    }
    G.Audio.warning()
  }

  function canGrow(x,y,p) {
    const exit=G.Game.st.forest?.exit
    if(exit && G.Combat.segment(exit,exit.to,{x,y,r:0},52)) return false
    return Math.hypot(x,y)>86 && Math.hypot(p.x-x,p.y-y)>45 &&
      !G.Chests.reserved(x,y) && G.World.floor(x,y)
  }
  // A new solid tile is safe if its passable neighbors are still joined.
  // A bounded search can err on the side of an extra gate. Existing gates
  // count as exits because the player can always cut them.
  function separates(x,y) {
    const queue=[],seen=new Set()
    function visit(i,j) {
      if(Math.abs(i)>12 || Math.abs(j)>12 || !(i||j)) return
      const id=i+25*j
      if(seen.has(id)) return
      const u=x+i*32,v=y+j*32
      if(!walls.get(key(u,v))?.hp && !G.World.floor(u,v)) return
      seen.add(id)
      queue.push([i,j])
    }
    const sides=[[1,0],[0,1],[-1,0],[0,-1]]
    for(const [i,j] of sides) visit(i,j)
    if(queue.length<2) return false
    const goals=queue.splice(1)
    seen.clear()
    seen.add(queue[0][0]+25*queue[0][1])
    for(let k=0;k<queue.length;k++) {
      const [x,y]=queue[k]
      for(const [i,j] of sides) visit(x+i,y+j)
      if(goals.every(([i,j])=>seen.has(i+25*j))) return false
    }
    return true
  }
  function grove(dt,p,depth) {
    if(walls.size && (fade-=dt)<=0) walls.clear()
    if((shift-=dt)>0) return
    // A full reopening between growths also releases any existing dead end.
    // Rotate the two gates and offset the returns on every new ring.
    cycle++
    fade=8.5
    shift=Math.max(10.5,14-depth*.18)
    const cx=Math.floor(p.x/32)*32+16,cy=Math.floor(p.y/32)*32+16
    function grow(i,j,gate=false) {
      const x=cx+32*i,y=cy+32*j
      if(!canGrow(x,y,p)) return
      const hp=gate || separates(x,y)?3:0
      walls.set(key(x,y),{x,y,kind:gate?'bramble':'trunk',hp})
    }
    for(const side of [-1,1]) {
      for(let k=-5;k<=5;k++) {
        grow(5*side,k,cycle%2 && k===0)
        if(Math.abs(k)<5) grow(k,5*side,!(cycle%2) && k===0)
      }
      for(let k=0;k<4;k++) grow((6+k)*side,side*(cycle%2?3:-3))
    }
    G.Audio.environment('rustle')
  }
  function chop(p,range) {
    if(!walls.size || plane.id!=='wilds') return false
    let gate,nearest=Infinity
    for(const wall of walls.values()) {
      if(!wall.hp) continue
      const d=distance(wall,p)
      if(d>range) continue
      // Prefer the exit the player is walking into over a closer one behind them.
      if(d<=48 && p.steering!=null && Math.cos(Math.atan2(wall.y-p.y,wall.x-p.x)-p.steering)>=.5) {
        gate=wall
        break
      }
      if(d<nearest) {gate=wall;nearest=d}
    }
    if(!gate) return false
    // Cuts have their own recovery so a new enemy can be attacked immediately.
    if(cut) return true
    gate.hp--
    cut=.48/Math.max(.6,p.S.atkSpd)
    if(p.steering==null) p.anim.dir=G.Sprites.dirFromAngle(Math.atan2(gate.y-p.y,gate.x-p.x))
    if(!p.anim.busy()) p.anim.play('Attack')
    G.FX.weapon(true).line(p.x,p.y-18,gate.x,gate.y-18,'#ffeba6',5)
    G.Audio.environment('brambleSnap')
    if(!gate.hp) walls.delete(key(gate.x,gate.y))
    return true
  }

  const inside=(t,p)=>t.to?G.Combat.segment(t,t.to,{x:p.x,y:p.y,r:0},t.r*2):distance(t,p)<=t.r
  // Heavy, caster, swarm, charger, elite and burster deaths respectively.
  const effects={
    plains:['rubble','flare','grassFire','dust','standard','spikes'],
    bog:['mud','spores','leech','root','sapling','mire'],
    tides:['undertow','rime','foam','kelp','whirlpool','eddy'],
    peaks:['slag','ember','cinders','magma','vent','scald'],
    wilds:['log','thorn','snare','vine','thicket','briars']
  }
  function death(e) {
    const st=G.Game.st
    const burst=e.role==='bomber'
    if(e.boss || e.caller || traps.length>=3 || (!burst && trapDelay>0) || G.BossEncounter.locked(st)) return
    const role=burst?5:e.elite?4:['tank','shielder'].includes(e.role)?0:
      ['ranged','beamer','zoner','fan','summoner'].includes(e.role)?1:
      ['charger','jumper'].includes(e.role)?3:2
    // Sparse, deterministic rolls leave combat and reward randomness untouched.
    if(!burst && !e.elite && G.U.hash(e.x,e.y,G.World.seed+e.dex)>(role===2?.07:.54)) return
    const type=effects[plane.id][role]
    const barrier=['log','standard','thicket'].includes(type)
    const x=barrier?Math.floor(e.x/32)*32+16:e.x,y=barrier?Math.floor(e.y/32)*32+16:e.y
    const slow=['mud','dust','rubble','foam','rime','snare','root','kelp','vine','whirlpool'].includes(type)
    const snare=['root','snare','kelp','vine'].includes(type)
    const wind=burst?.9:1,life=burst?2.7:3.8
    const t={x,y,type,role,barrier,sourceName:e.c?.name,slow:snare?.38:slow?.62:0,r:burst?56:e.elite?54:39,
      age:0,wind,life,key:plane.color.toLowerCase(),planeHazard:true,next:wind}
    if(role===3) {
      const a=e.aim??Math.atan2(st.time%2-1,1)
      t.r=24
      t.to={x:x+Math.cos(a)*88,y:y+Math.sin(a)*88}
    }
    if(type==='briars' || type==='mire') t.slow=type==='briars'?.38:.54
    traps.push(t)
    trapDelay=e.elite?1.6:.62
    return t
  }
  function updateTraps(dt,p) {
    trapDelay=Math.max(0,trapDelay-dt)
    for(let i=traps.length-1;i>=0;i--) {
      const t=traps[i]
      if((t.age+=dt)>=t.life) {traps.splice(i,1); continue}
      if(t.age<t.wind) continue
      if(!t.armed) {
        t.armed=true
        if(t.role===5) {
          if(inside(t,p) && p.hurt(11,null,t)) {
            if(t.type==='spikes') {
              const [u,v]=G.U.norm(p.x-t.x,p.y-t.y)
              p.vx+=u*245;p.vy+=v*245
            }
            if(t.type==='briars') p.chill=1.2
            if(t.type==='mire') {p.venom=1.6;p.venomRate=2;p.bossVenom=false;p.venomTypes=[t.key]}
          }
          t.next=t.type==='scald'?t.wind+.86:t.life
          G.FX.impact.ring(t.x,t.y,6,t.r,G.Danger.violet,.28,4)
        }
        if(t.barrier) {
          t.solid=canGrow(t.x,t.y,p) && !separates(t.x,t.y)
          if(!t.solid) t.slow=.55
        }
      }
      if(G.Wilderness.guards(t) && (t.type==='sapling' || t.type==='whirlpool' || t.type==='eddy')) continue
      if(t.type==='sapling') {
        if(t.age<t.life-.85) wake(t,p,102)
        continue
      }
      if((t.type==='whirlpool'||t.type==='eddy') && !G.BossItems.is(p,'keel') && inside(t,p)) {
        const [u,v]=G.U.norm(t.x-p.x,t.y-p.y)
        G.World.move(p,u*dt*24,v*dt*24)
      }
      if(t.solid || t.slow || t.type==='undertow' || t.age<t.next) continue
      t.next+=['flare','thorn','ember'].includes(t.type)?t.life:1.1
      if(!inside(t,p)) continue
      const hit=p.hurt(7,null,t)
      if(hit && t.type==='thorn') p.chill=1.1
      if(hit && t.type==='spores') {
        p.venom=1.6;p.venomRate=2;p.bossVenom=false;p.venomTypes=[t.key]
      }
    }
  }
  function update(dt,p,st) {
    if(plane.id==='tides') G.Shoals.tick(st,p,dt)
    if(plane.id==='tides'||st.encounter?.plan.water) breathe(dt,p,st)
    if(G.BossEncounter.locked(st)) return
    updateTraps(dt,p)
    if((ambience-=dt)<=0) {
      ambience=6.5
      G.Audio.environment(plane.ambientSound)
    }
    const depth=G.Chests.depthLevel(Math.hypot(p.x,p.y))
    switch(plane.id) {
      case 'bog': trees(dt,p,st);break
      case 'peaks': barrage(dt,p,st,depth);break
      case 'wilds': grove(dt,p,depth);cut=Math.max(0,cut-dt);break
    }
  }
  return {reset,suspendCourt,restoreCourt,clearThreats,blocked,death,update,breathe,clearBreath,chop,speed,water,walls,traps,embers,lashes,effects,
    get remaining(){return fade}}
})()
