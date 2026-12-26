// Shared player input for browser and headless trials. No writes to game state.
export function evade(G,p,st,axis) {
  // Encounter plans use floor shapes instead of legacy boss marks.
  // Read only the current telegraph and steer with the same axes as a player.
  const duel=st.encounter
  if(duel) {
    const {at,angle,dist,mix,closest}=G.Encounters
    const s=duel.stage.name
    const toward=(q,r=9)=>dist(p,q)<=r?[0,0]:G.U.norm(q.x-p.x,q.y-p.y)
    if(duel.dex===228) {
      if(s==='bow') return toward(duel.course)
      if(duel.cut||s==='gap') return toward(duel.anchor)
    }
    if(duel.dex===221) {
      if(s==='knot') {
        const a=duel.direction??(p.x>duel.anchor.x?Math.PI:0)
        const sign=duel.stroke>=42?-1:1
        return [sign*Math.cos(a),sign*Math.sin(a)]
      }
      if(s==='script') return toward(at(duel.queue[0],duel.heading+Math.PI/2,100))
      if(s!=='exposed') return toward(duel.anchor)
    }
    if(duel.dex===113) {
      if(s==='tilt'||s==='mass')
        return toward(duel.charged?(duel.second?duel.wells[1-duel.push]:duel.anchor):duel.wells[duel.push])
      return toward(duel.anchor)
    }
    if(duel.dex===114) {
      if(s==='enter'||s==='rain') return toward(duel.pads[1])
      if(s==='prism') return toward(duel.pads[duel.choices[0]])
      if(s==='starfall'&&duel.progress<duel.row.length)
        return toward(duel.pads.find((q,i)=>!duel.row.includes(i)))
    }
    if(duel.dex===231) {
      if(s==='return'||s==='outward') return toward(at(duel.anchor,duel.belt.gaps[0],110),3)
      if(s==='eclipse') return toward(duel.saved?at(duel.saved,angle(duel.saved,duel.owner),48):duel.lost)
      if(s!=='exposed'&&s!=='relocate') {
        const [a,b]=duel.moons
        const q=a.y<=b.y?a:b
        if(s==='enter'||s==='deposit') return toward(q)
        return toward(at(duel.anchor,angle(duel.anchor,q),104),3)
      }
    }
    if(duel.dex===69) {
      const lead=duel.bodies[duel.leader]
      if(lead&&['ready','split','recover','flush','claim','pursuit','gap','alpha','plunge'].includes(s)) {
        const q=duel.points[duel.leader]
        return toward(at(q,angle(duel.anchor,q)+Math.PI/2,62))
      }
    }
    if(duel.dex===218) {
      if(s==='pollen'&&duel.pollen||s==='ready') return toward(mix(...duel.combs,.5))
      if(s==='sickle'||s==='harvest'||s==='pollen'||s==='gap') return toward(duel.hub)
    }
    if(duel.dex===10) {
      if(s==='graft') {
        const l=duel.links.at(-1)
        if(!l.cut&&dist(p,l.q)<10) return [1,0]
        return toward(l.q)
      }
      if(s==='gap'&&duel.cue==='a') return [0,0]
      if(s==='seed'||s==='bite') return toward(duel.bodies[duel.links.length-1],24)
    }
    if(duel.dex===63) {
      if(s==='columns'||s==='ready') return toward(duel.anchor)
      if(s==='trample'||s==='rush'||s==='fork') {
        return toward(duel.pad)
      }
      if(s==='afterstep'||s==='gap'&&duel.cue==='a') return toward(duel.pad)
    }
    if(duel.dex===222) {
      if(s==='rake') {
        const l=duel.rake,a=angle(l.from,l.to)
        const side=Math.sin(angle(l.from,duel.rock)-a)<0?1:-1
        return toward(at(mix(l.from,l.to,.33),a+side*Math.PI/2,80))
      }
      if(s==='kneel'||s==='sentinel'||s==='gap'&&duel.cue==='a') {
        if(duel.roll) return toward(duel.owner,48)
        const q=duel.rock,a=angle(q,duel.seam)
        return toward(Math.cos(angle(p,q)-a)>.62?q:at(q,a,-46),2)
      }
    }
    if(duel.dex===56) {
      const o=duel.anchor
      if(['split','ready','recover'].includes(s)) return toward(at(o,0,-68))
      if(['eggs','fuse','burn'].includes(s)) {
        if(!duel.cold) return toward(at(o,Math.PI/2,72),1)
        return toward({x:o.x+60,y:o.y+48})
      }
      if(s==='relay'||s==='dash'||s==='gap'&&duel.cue==='a') return toward(at(o,Math.PI/2,65))
    }
    if(duel.dex===229) {
      if(s==='enter') return toward(at(duel.anchor,angle(duel.stride.from,duel.stride.to)+Math.PI/2,78))
      if(s==='read') return toward(duel.anchor)
      if(s==='bracket'||s==='hounds') {
        const l=duel.lanes[0],a=angle(l.from,l.to)
        return toward(at(mix(l.from,l.to,.42),a+Math.PI/2,duel.turn?-110*duel.turn:52))
      }
      if(s==='pounce'||s==='dash'&&duel.cue==='b') {
        const l=duel.leap,a=angle(l.from,l.to)+Math.PI/2
        const targets=[-88,88].map(h=>at(mix(l.from,l.to,.5),a,h))
        return toward(targets.sort((a,b)=>dist(a,duel.anchor)-dist(b,duel.anchor))[0])
      }
      if(s==='collar') return toward(duel.collar)
    }
    if(duel.dex===50) {
      if(s==='breath') {
        const side=Math.cos(duel.aim)>0?-1:1
        return toward(at(duel.owner,duel.aim+1.32*side,90))
      }
      if(duel.vent) return s==='gap'?[0,0]:toward(duel.vent)
    }
    if(duel.dex===217) {
      if(s==='cross') {
        const {o}=duel.order[duel.current]
        const corners=[-1,1].flatMap(x=>[-1,1].map(y=>({x:o.x+68*x,y:o.y+68*y})))
        return toward(corners.sort((a,b)=>dist(a,duel.owner)-dist(b,duel.owner))[0])
      }
      if(s==='ring') return toward(duel.order[duel.current].o)
      if(s==='bid'||s==='sweep') return toward(at(duel.owner,duel.start-.96,76))
    }
    if(duel.dex===230) {
      if(s==='race'||s==='gap'&&duel.cue==='a'||s==='rail') {
        const q=duel.plates.at(-1)
        if(!q.cold&&!q.taken) return toward(q)
        if(q.cold) return toward(at(q,angle(duel.gun,q),42))
        return toward(duel.owner)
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
    if(duel.dex===224&&duel.cage) {
      if(duel.stains) return toward(duel.tap)
      if(s==='foam'||s==='culture') return toward(at(duel.anchor,duel.slope,-44))
      if(s==='fusion'||s==='boil'||s==='pulse') return toward(duel.owner,54)
    }
    if(duel.dex===37) {
      if(s==='offer') {
        if(duel.second) return toward(duel.knot)
        const q=duel.seats.find(q=>!q.cut)
        if(q) return toward(mix(duel.owner,q,.53))
      }
      if(s==='dividend'&&!duel.mobile) {
        const targets=duel.shadows.map(l=>at(l.from,l.a,28))
        return toward(targets.sort((a,b)=>dist(p,a)-dist(p,b))[0])
      }
    }
    if(duel.dex===215) {
      if(['enter','ready','pall'].includes(s)) return toward(duel.shelter??duel.thread?.to??duel.graves[0])
      if(s==='toll'&&duel.shelter) return toward(duel.shelter)
      if(s==='echo') return toward(duel.shelter??at(duel.anchor,-Math.PI/2,150))
    }
    if(duel.dex===225) {
      if(s==='names') {
        if(duel.second&&duel.loose) return toward(duel.chains.find(l=>l.cut).to)
        const l=duel.chains.find(l=>!l.cut)
        if(l) return toward(mix(l.from,l.to,.64))
      }
      if(s==='cleave') return toward(at(duel.anchor,duel.arc+Math.PI,78))
      if(s==='swing') return toward(mix(duel.loose.from,duel.loose.to,.55))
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
    if(duel.dex===216) {
      if(s==='thread') return toward(mix(duel.pin,duel.owner,.5))
      if(s==='record') return toward(duel.owner,45)
      if(['rewind','vanish','replay'].includes(s)) {
        if(duel.second) return toward(duel.fold)
        const end=duel.path.at(-1)
        return toward(at(end,angle(duel.path[0],end)+Math.PI/2,80))
      }
    }
    if(duel.dex===219) {
      if(s==='lunge'||s==='thrust') return toward(at(mix(duel.lanes[0].from,duel.lanes[0].to,.5),0,111))
      if((s==='gap'&&duel.cue==='a')||s==='exchange') return toward(mix(duel.rail.from,duel.rail.to,.5))
    }
    if(duel.dex===24) {
      if(s==='mirror') return toward(duel.nextPatch??duel.patch)
      if(s==='answer'&&duel.rays.length) {
        const l=duel.rays[0]
        return toward(at(mix(l.from,l.to,.45),angle(l.from,l.to)+Math.PI/2,86))
      }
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
