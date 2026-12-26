// Shared player input for browser and headless trials. No writes to game state.
export function evade(G,p,st,axis) {
  // Encounter plans use floor shapes instead of legacy boss marks.
  // Read only the current telegraph and steer with the same axes as a player.
  const duel=st.encounter
  if(duel) {
    const {at,angle,dist,mix,closest}=G.Encounters
    const s=duel.stage.name
    const toward=(q,r=9)=>dist(p,q)<=r?[0,0]:G.U.norm(q.x-p.x,q.y-p.y)
    if(duel.dex===231&&duel.belt) {
      const a=duel.belt.gaps.slice().sort((a,b)=>Math.cos(angle(duel.anchor,p)-b)-Math.cos(angle(duel.anchor,p)-a))[0]
      return toward(at(duel.anchor,a,dist(duel.anchor,p)<52?0:116),3)
    }
    if(duel.dex===69) {
      const lead=duel.bodies[duel.leader]
      if(lead&&['ready','split','recover','flush','claim','pursuit','gap','alpha','plunge'].includes(s)) {
        const q=duel.points[duel.leader]
        return toward(at(q,angle(duel.anchor,q)+Math.PI/2,62))
      }
    }
    if(duel.dex===229&&s==='enter')
      return toward(at(duel.anchor,angle(duel.stride.from,duel.stride.to)+Math.PI/2,78))
    // Read the current red shapes and take a short step to open floor.
    // Favor a pocket near the boss so melee builds can punish the dodge.
    if((duel.stage.marks||[24,216,219,224,37,225,50,63].includes(duel.dex))&&duel.owner) {
      const d=duel,o=d.owner,pi=Math.PI
      const on=(l,q)=>G.Combat.segment(l.from,l.to,q,l.width)
      const outside=(q,l)=>!on(l,q)
      const band=q=>dist(q,d.wave)<d.wave.inner-q.r||dist(q,d.wave)>d.wave.outer+q.r
      const cone=(q,r)=>dist(q,o)>r+q.r||dist(q,o)>q.r&&
        Math.cos(angle(o,q)-(d.aim??d.arc))<Math.cos(d.half+Math.asin(q.r/dist(q,o)))
      let safe
      if(d.stage.marks) safe=q=>!d.stage.marks.some(m=>G.EncounterActions.covers(m,q))
      if(d.dex===63) {
        if(['trample','rush','fork'].includes(s)) safe=q=>d.course.every(l=>outside(q,l))
        if(s==='afterstep') safe=q=>d.prints.every(v=>v.spent||v.at-d.elapsed>d.wind||dist(q,v)>52+q.r)
        if(s==='gap'&&d.cue==='a') return [0,0]
      }
      if(s==='arcane'||s==='cleave'&&d.dex===216||s==='sweep'&&!d.stage.marks) safe=q=>outside(q,d.sweep)
      if(['volley','surge','lances','tendrils'].includes(s)||d.dex===219&&['lunge','thrust'].includes(s))
        safe=q=>d.lanes.every(l=>outside(q,l))
      if(['exchange','swap','blades'].includes(s)) safe=q=>d.blades.every(l=>outside(q,l))
      if(s==='crash'||s==='shockwave') safe=band
      if(s==='slam') safe=q=>dist(q,d.slam)>d.slam.r+q.r
      if(s==='pulse') safe=q=>d.pulses.every(v=>dist(q,v)>v.r+q.r)
      if(d.dex===37&&(s==='raise'||s==='rush')) safe=q=>d.rushes.every(l=>l.body.dead||outside(q,l))
      if(s==='nova') safe=q=>dist(q,d.nova)>d.nova.r+q.r
      if(d.dex===225) {
        if(s==='lunge'||s==='dash') safe=q=>outside(q,d.strike)
        if(s==='cleave') safe=q=>cone(q,d.reach)
      }
      if(s==='breath'||s==='blaze') safe=q=>cone(q,d.range)
      if(d.dex===50&&d.trail) safe=q=>outside(q,d.trail)&&d.embers.every(v=>dist(q,v)>v.r+q.r)
      if(d.dex===50) {
        const clear=safe
        if(d.heat.length) safe=q=>(!clear||clear(q))&&d.heat.every(v=>dist(q,v)>v.r+q.r)
        else if(!safe&&s!=='shock') return toward(o,23)
      }
      if(safe) {
        // Browser trials serialize evade by itself. Store the destination
        // on the pilot so it commits to one side for each fixed tell.
        const dodgeGoals=evade.goals??=new WeakMap()
        const chosen=dodgeGoals.get(d.stage)
        if(chosen&&safe(chosen)) return toward(chosen,2)
        const bounds=st.arena?.bounds
        let best=Infinity,goal
        for(const r of [0,44,72,96,120,144,176,204]) {
          if(r>best) break
          for(let i=0;i<(r?24:1);i++) {
            const q={...at(p,i*pi/12,r),r:p.r+6}
            if(bounds&&(Math.abs(q.x)>bounds.x-p.r||Math.abs(q.y)>bounds.y-p.r)) continue
            if(d.dex===228&&(Math.abs(q.x-d.anchor.x)>d.half-p.r||Math.abs(q.y-d.anchor.y)>150-p.r)) continue
            if(d.cage&&dist(q,d.anchor)>d.cage-p.r||!safe(q)) continue
            const target=d.dex===50&&d.trail?d.trail.to:d.stage.marks?closest(o,q.x,q.y):o
            const score=r+Math.max(0,dist(q,target)-50)*(s==='breath'||s==='strafe'||s==='afterburn'?1.35:.76)
            if(score<best) {best=score;goal=q}
          }
        }
        if(goal) dodgeGoals.set(d.stage,goal)
        return goal?toward(goal,2):[0,0]
      }
    }
    if(duel.dex===43) {
      if(['enter','split','ready','wick'].includes(s)&&!duel.lamp) return toward(duel.knot)
      if(s==='siphon'||s==='procession') {
        const l=duel.ray,q=mix(l.from,l.to,.5)
        if(duel.lamp) return toward(q)
        const a=angle(l.from,l.to)+Math.PI/2
        return toward([at(q,a,87),at(q,a,-87)].sort((a,b)=>dist(a,p)-dist(b,p))[0])
      }
    }
    if(s==='enter') return duel.refuges?toward(duel.refuges[1]):duel.plan.wordless?[0,0]:axis
    if(duel.dex===30) {
      if(s==='squall'||s==='gust') {
        const l=duel.gust,mid=mix(l.from,l.to,.5)
        if(s==='gust'&&dist(l.from,duel.head)>156) return toward(mix(l.from,duel.tail.to,.7))
        return toward({x:mid.x,y:mid.y+(mid.y>duel.anchor.y?-84:84)})
      }
      if(s==='gap'&&duel.cue==='a') return toward(mix(duel.tail.from,duel.tail.to,.5))
      if(s==='bolt'&&!duel.bent) {
        if(duel.gustUntil>duel.clock) return toward(duel.owner)
        return toward(at(mix(duel.bolt.from,duel.bolt.to,.5),angle(duel.bolt.from,duel.bolt.to)+Math.PI/2,81))
      }
      if(s==='return') return toward(duel.eye)
    }
    if(duel.dex===226) {
      if(s==='wave'&&duel.crossed&&(!duel.second||duel.wallSign<0)||s==='gap'&&duel.cue==='a') {
        const wet=[0,1,2].filter(i=>duel.flood[i]>duel.clock)
          .map(i=>at(duel.anchor,0,(i-1)*84)).sort((a,b)=>dist(a,p)-dist(b,p))
        return toward(wet[0]??duel.owner)
      }
      if(['breaker','wave','undertow'].includes(s)) return toward({x:duel.gapX,y:duel.anchor.y-duel.wallSign*46})
      if(s==='breach'||s==='submerge') return toward(at(duel.breach,angle(duel.breach,duel.anchor),94))
    }
    if(s==='green') return toward(duel.target)
    if(s==='stop') return [0,0]
    if(s==='keys') return toward(duel.plates[duel.order[duel.progress]-1])
    if(s==='blast'&&duel.shelter) return toward(duel.shelter)
    if(s==='inner'||s==='outer') {
      const b=duel.owner
      return toward(at(b,angle(b,p),s==='inner'?duel.inner-28:duel.outer+26))
    }
    if(s==='lance'||s==='charge') return toward(at(duel.lance.to,0,duel.lance.sign*62))
    if(s==='ranks'||s==='ribbons') return toward(mix(duel.center.from,duel.center.to,.5))
    if(s==='swoop'||s==='dive') return toward(at(duel.cross,0,duel.cross.x>duel.anchor.x?-116:116))
    if(s==='eye'||s==='gust') return toward(duel.eye)
    // In open fights the horde keeps moving even when the boss is exposed.
    // Fall through to normal crowd avoidance until the approach clears.
    const crowded=!duel.lock && s==='exposed' && G.EnemyMgr.queryCircle(p.x,p.y,96).some(e=>!e.boss)
    if(duel.owner&&!crowded) return toward(closest(duel.owner,p.x,p.y),55)
  }
  // Steer using visible bodies and telegraphs. Stay within weapon range,
  // favour the existing orbit, and give an imminent landing priority.
  const boss=G.EnemyMgr.list.find(e=>e.boss&&!e.dead)
  const crowd=G.EnemyMgr.queryCircle(p.x,p.y,90).filter(e=>!e.boss)
  if(!boss && !st.landing && !crowd.length) return axis
  const speed=p.creature.spd*p.S.spd*1.68
  const range={scythe:108,breath:154,sword:120,channel:boss?.exposed?125:215,longbow:245}[p.signature.kind]
  const hostiles=G.Projectiles.all().filter(o=>!o.friendly)
  const marks=boss?.marks||[]
  let best=Infinity,chosen=axis
  for(let i=-1;i<16;i++) {
    const a=i*Math.PI/8,u=i<0?0:Math.cos(a),v=i<0?0:Math.sin(a)
    let score=1-u*axis[0]-v*axis[1]
    // Sample before the shorter ranged and charge warnings can expire.
    for(const t of [.1,.18,.48]) {
      const q={x:p.x+u*speed*t,y:p.y+v*speed*t,r:p.r+7}
      if(!p.hover && !G.World.floor(q.x,q.y)) score+=18
      const dist=o=>Math.hypot(q.x-o.x,q.y-o.y)
      if(st.landing) {
        score+=Math.abs(dist(st.landing)-202)/15
        if(dist(st.landing)<175) score+=50
      } else if(boss) {
        const d=dist(boss)
        score+=Math.abs(d-range)/22
        if(d<94) score+=50
        for(const m of marks) {
          if(boss.signature?.timing && m.t < -m.wind) continue
          if(boss.signature?.timing && !m.to && m.power) {
            // Start escaping fast disks as soon as they appear. Prefer
            // the nearest edge even if every short step is still inside.
            score+=Math.max(0,m.r+q.r-dist(m))*2
          } else if(m.t+t>=-.25 && G.BossEncounter.covers(m,q)) score+=70
        }
        for(const shot of hostiles)
          if(Math.hypot(q.x-shot.x-shot.vx*t,q.y-shot.y-shot.vy*t)<q.r+shot.r+10) score+=35
      }
      for(const z of G.Hazards.zones) if(z.wind-z.age<t+.25 && dist(z)<z.r+10) score+=35
      for(const e of crowd) if(dist(e)<e.r+28) score+=10
      if(!boss && !st.landing) score+=Math.hypot(q.x,q.y)/200
    }
    if(score<best) {best=score;chosen=[u,v]}
  }
  return chosen
}
