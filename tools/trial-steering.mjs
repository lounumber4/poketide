// Shared player input for browser and headless trials. No writes to game state.
export function evade(G,p,st,axis) {
  // Dodge committed trajectories with ordinary movement input.
  const duel=st.encounter
  // In a live run, dodge nearby creatures even during a boss attack.
  const radius=duel && p.signature.kind==='sword'?96:90
  const crowd=G.EnemyMgr.queryCircle(p.x,p.y,radius).filter(e=>!e.boss)
  if(duel && (st.arena || !crowd.length)) {
    const {at,angle,dist,mix,closest}=G.Encounters
    const s=duel.stage.name
    const toward=(q,r=9)=>dist(p,q)<=r?[0,0]:G.U.norm(q.x-p.x,q.y-p.y)
    if(duel.owner) {
      const o=duel.owner
      if(duel.dex===56) {
        const ring=duel.storms.find(f=>f.gap!=null)
        if(ring && dist(p,ring)<ring.r+20) return toward(at(ring,ring.gap,ring.r+38))
        if(duel.phase===2 && !duel.bodies[1].ash) {
          const center=st.arena?{x:-126,y:0}:at(duel.anchor,Math.PI,126)
          const a=angle(center,p)
          let best=Infinity,goal
          for(let i=0;i<24;i++) {
            const q={...at(p,i*Math.PI/12,72),r:p.r+6}
            if(!G.World.floor(q.x,q.y)) continue
            let score=dist(q,at(center,a+.62,126))
            if(duel.lunge && G.Combat.segment(o,duel.lunge.to,q,44)) score+=150
            for(const f of duel.storms) score+=Math.max(0,112-dist(q,f))*4
            if(score<best) {goal=q;best=score}
          }
          if(goal) return toward(goal)
        }
        if(duel.lunge) {
          const a=angle(o,duel.lunge.to)+Math.PI/2
          return toward(at(p,a,Math.cos(angle(o,p)-a)>0?70:-70))
        }
        return toward(o,85)
      }
      if(duel.dex===225) return toward(o,26)
      if(duel.dex===114) {
        const l=duel.pass
        const speed=p.creature.spd*p.S.spd*1.68
        let best=Infinity,goal
        const plan=evade.paths??=new WeakMap()
        const last=plan.get(duel)
        const cost=q=>{
          if(!G.World.floor(q.x,q.y) || !G.World.floor(q.x+Math.sign(q.x)*13,q.y+Math.sign(q.y)*13)) return Infinity
          const r=dist(q,p)
          let score=r+Math.max(0,dist(q,o)-84)*1.58
          if(last) score+=dist(q,last)*.36
          for(const f of duel.meteors) {
            const t=Math.max(0,f.fall-f.age-.025)
            const end=mix(p,q,Math.min(1,t*speed/(r||1)))
            score+=Math.max(0,f.r+18-dist(end,f))*(t<.4?185:34)
          }
          if(l) {
            const first=Math.max(0,-l.age)
            const ratio=Math.min(1,speed*first/(r||1))
            const end={...mix(p,q,ratio),r:p.r+3}
            if(G.Combat.segment(l.from,l.to,q,l.width)) score+=900
            if(G.Combat.segment(l.from,l.to,end,l.width)) score+=200
            for(let i=0;i<=8;i++) {
              const t=l.duration*i/8-l.age
              if(t<0) continue
              const b=mix(l.from,l.to,i/8)
              const u=mix(p,q,Math.min(1,t*speed/(r||1)))
              score+=Math.max(0,70-dist(u,b))*220
            }
          }
          return score
        }
        for(const r of [0,34,60,78,100,122,147,180]) for(let i=0;i<(r?24:1);i++) {
          const q={...at(p,i*Math.PI/12,r),r:p.r+6}
          const score=cost(q)
          if(score<best) {goal=q;best=score}
        }
        plan.set(duel,goal)
        return goal?toward(goal,2):[0,0]
      }
    }
    if(duel.dex===69&&duel.owner) {
      const o=duel.owner
      if(duel.aim!=null) {
        const a=duel.aim+Math.PI/2
        const sign=Math.cos(angle(o,p)-a)>0?1:-1
        const side=[1,-1].map(i=>at(o,a,sign*i*86))
        return toward(side.find(q=>G.World.floor(q.x,q.y))??side[0])
      }
      return toward(o,78)
    }
    if(duel.dex===220&&['blast','deadbolts'].includes(s)) {
      const plate=duel.plates.filter(f=>f.pressed).sort((a,b)=>dist(p,a)-dist(p,b))[0]
      if(plate) return toward(at(plate,angle(duel.owner,plate),26),3)
    }
    if(duel.stage.marks && duel.owner) {
      const d=duel,o=d.owner,pi=Math.PI
      const safe=q=>!d.stage.marks.some(m=>G.EncounterActions.covers(m,q))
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
          if(d.cage&&dist(q,d.anchor)>d.cage-p.r||!safe(q)) continue
          const target=closest(o,q.x,q.y)
          const score=r+Math.max(0,dist(q,target)-50)*.76
          if(score<best) {best=score;goal=q}
        }
      }
      if(goal) dodgeGoals.set(d.stage,goal)
      return goal?toward(goal,2):[0,0]
    }
    if(s==='enter') return duel.plan.wordless?[0,0]:axis
    if(duel.dex===226) {
      if(['breaker','wave','undertow'].includes(s)) return toward({x:duel.gapX,y:duel.anchor.y-duel.wallSign*46})
      if(s==='breach'||s==='submerge') return toward(at(duel.breach,angle(duel.breach,duel.anchor),94))
    }
    if(s==='keys') return toward(duel.plates[duel.order[duel.progress]-1])
    if(duel.owner) return toward(closest(duel.owner,p.x,p.y),55)
  }
  // Steer using visible bodies and telegraphs. Stay within weapon range,
  // favour the existing orbit, and give an imminent landing priority.
  const boss=G.EnemyMgr.list.find(e=>e.boss&&!e.dead)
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
