// Shared player input for browser and headless trials. No writes to game state.
export function evade(G,p,st,axis) {
  // The Plains encounters use floor shapes instead of legacy boss marks.
  // Read only the current telegraph and steer with the same axes as a player.
  const duel=st.encounter
  if(duel) {
    const {at,angle,dist,mix,closest}=G.Encounters
    const s=duel.stage.name
    const toward=(q,r=9)=>dist(p,q)<=r?[0,0]:G.U.norm(q.x-p.x,q.y-p.y)
    if(s==='enter') return duel.refuges?toward(duel.refuges[1]):axis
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
    if(duel.owner) return toward(closest(duel.owner,p.x,p.y),55)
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
