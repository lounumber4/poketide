// Transient swamp state belongs to one run. Remains are positions, never
// enemies in the target list. A grave, in contrast, takes ordinary hits.
G.Fen=(()=>{
  const M=()=>G.EnemyMechanics
  const list=()=>G.EnemyMgr.list
  const alive=e=>e && !e.dead && !e.retired
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const at=({x,y})=>({x,y})
  const side=(p,a,n)=>({x:p.x-Math.sin(a)*n,y:p.y+Math.cos(a)*n})
  const near=(a,b,r)=>dist(a,b)<=r
  const caps={returns:6,adds:10,graves:8,corpses:12,fields:32}
  const handles=e=>e.dex>=156 && e.dex<=174
  const room=()=>list().length<120 &&
    list().filter(o=>alive(o) && (o.leader?.miniBoss || o.returned)).length<caps.adds
  const state=st=>st.fen??={corpses:[],returns:[],fields:[],vents:[],next:3,weights:[1,0,0,0],turn:0}
  const safe=()=>G.Wilderness.guards({key:'b'})
  const guarded=st=>st.landing || st.echo || st.encounter
  function field(s,e,spec) {
    if(s.fields.length>=caps.fields) return
    const z={...at(e),owner:e,key:'b',age:0,next:0,...spec}
    s.fields.push(z)
    return z
  }
  function poison(s,e,p,r=45,life=3.1,power=.54,interval=.85) {
    return field(s,e,{...at(p),kind:'venom',r,life,power,interval,poison:true})
  }
  function dismiss(s,e) {
    for(const z of s.fields) if(z.owner===e && z.node) z.node.dead=true
    s.fields=s.fields.filter(z=>z.owner!==e)
  }
  function death(e,excess,claimed=false) {
    const st=G.Game.st
    if(guarded(st)) return
    const s=state(st)
    if(e.miniBoss) return dismiss(s,e)
    const spec=e.c.mechanics?.[0],kind=spec?.kind
    const fuse=kind==='fuse'?spec:spec?.fuse
    if(fuse) {
      const blast=M().hooks.fuse(fuse,e)
      field(s,e,{...blast,life:blast.wind})
      return
    }
    // A nearby sovereign has first claim on a body. Keep on-death
    // explosions, but never enqueue a second return or guard at this site.
    if(claimed) return
    if(kind==='reanimate') {
      const count=s.returns.length+list().filter(o=>alive(o) && o.returned).length
      if(!e.caller && count<caps.returns &&
          M().hooks.reanimate(spec,excess/e.maxHp,Number(!!e.returned))) {
        s.returns.push({...at(e),age:0,spec,body:e})
      } else if(spec.hex) poison(s,e,e,spec.r,3.6,spec.power)
      return
    }
    if(e.returned || e.caller || e.leader) return
    if(s.corpses.length>=caps.corpses) s.corpses.shift()
    s.corpses.push({...at(e),age:0,dex:e.dex,guard:{
      c:[38,39,40].includes(e.dex)?e.c:G.getCreature(38),
      maxHp:e.maxHp,speed:e.speed,damage:e.damage,scale:e.scale
    }})
  }
  function raise(z) {
    if(!room() || list().filter(o=>alive(o) && o.returned).length>=caps.returns) return
    const b=z.body
    const unit=new G.Enemy(b.c,z.x,z.y,{hp:b.maxHp*.48,dmg:0,spd:b.speed,xp:0})
    unit.damage=b.damage
    unit.resize(b.scale,Math.min(1.02,b.scale-.05))
    unit.returned=true
    unit.leader=b.leader
    unit.goldDrop=0
    list().push(unit)
    const arena=G.Game.st.arena
    if(arena?.target===b) arena.target=unit
    G.FX.impact.ring(z.x,z.y,6,38,'#cbff85',.38)
  }
  function grave(s,e,f,p) {
    if(list().length>=120 || list().filter(o=>o.grave && alive(o)).length>=caps.graves) return
    const node=new G.Enemy(G.getCreature(38),p.x,p.y,{
      hp:e.miniBoss ? e.summonHp*.058 : e.maxHp*.44,spd:0,dmg:0,xp:0})
    node.grave=f
    node.goldDrop=0
    node.resize(.76)
    node.r=16
    const z=field(s,e,{...f,...at(p),age:0,node,linked:true})
    if(z) list().push(node)
  }
  function corpse(e,s,r) {
    const guard=s.corpses.findLast(o=>[38,39,40].includes(o.dex) && near(e,o,r))
    return guard||s.corpses.findLast(o=>near(e,o,r))
  }
  function ally(e,r) {
    const eligible=o=>alive(o) && !o.grave && o!==e && !o.boss && !o.miniBoss && near(e,o,r)
    return list().find(o=>(o.leader || o.caller || o.returned) && eligible(o)) || list().find(eligible)
  }
  function ready(e,spec,st) {
    const s=state(st)
    if(spec.kind==='cairn' || spec.kind==='drag') return !!corpse(e,s,spec.kind==='drag'?310:spec.r)
    if(spec.kind==='thread') return !!ally(e,spec.range)
    if(spec.venom && !s.fields.some(z=>z.owner===e && z.kind==='drain')) {
      e.turn=0
      e.cool=1
      return false
    }
    return true
  }
  function plan(e,p,f) {
    const s=state(G.Game.st)
    f.fen=true
    switch(f.kind) {
      case 'cairn':case 'drag':
        f.body=corpse(e,s,f.kind==='drag'?310:f.r)
        if(f.kind==='cairn') Object.assign(f,at(f.body),{r:34})
        break
      case 'thread':
        f.partnerUnit=ally(e,f.range)
        f.to=at(f.partnerUnit)
        break
      case 'hop': f.from=at(e);break
      case 'graves':
        f.sites=Array.from({length:f.count},(_,i)=>side(p,f.a,(i-(f.count-1)/2)*(f.sentry?103:138)))
        break
      case 'shore':
        f.sites=[-1,1].map(i=>side(p,f.a,49*i))
        break
      case 'lanterns': case 'mire':
        f.pools=[0,-1,1].map(i=>({...side(p,f.a,i*(f.spread||113)),r:f.r}))
        break
      case 'consume':
        f.food=list().find(o=>o.leader===e && o.dex===159 && alive(o) && near(e,o,f.r))
        break
    }
  }
  function windup(e,f) {
    if(f.kind==='hop') {
      const k=G.U.clamp((f.age/f.wind-.45)/.55,0,1)
      e.x=G.U.lerp(f.from.x,f.x,k)
      e.y=G.U.lerp(f.from.y,f.y,k)
      f.lift=45*Math.sin(Math.PI*k)
    }
  }
  function interrupt(e,n) {
    if(n<e.c.mechanics[0].interrupt*e.maxHp) return
    e.intent=null
    e.horn=null
    e.cool=e.c.mechanics[0].recover
  }
  function release(e,p,f,st) {
    const s=state(st)
    const start=extra=>field(s,e,{...f,age:0,...extra})
    switch(f.kind) {
      case 'charge':
        if(f.venom) {
          const z=poison(s,e,e,16,2.8)
          if(z) {z.to=at(e);f.trailPool=z}
        }
        return false
      case 'horn':e.horn={...f,age:0};break
      case 'cairn':case 'drag': {
        const i=s.corpses.indexOf(f.body)
        if(i<0) break
        s.corpses.splice(i,1)
        if(f.kind==='cairn') grave(s,e,f,f)
        else start({life:f.life+.95,travel:f.life,from:at(f.body)})
        break
      }
      case 'thread':if(alive(f.partnerUnit)) start({poison:true});break
      case 'mire':for(const pool of f.pools) start({...pool,pools:null,poison:true});break
      case 'lanterns':
        f.pools.forEach((pool,i)=>start({...pool,pools:null,life:f.life+i*f.step,order:i+1}))
        break
      case 'consume':
        if(alive(f.food) && near(e,f.food,f.r)) {
          f.food.die(null,false)
          e.hp=Math.min(e.maxHp,e.hp+e.maxHp*f.heal)
          G.FX.impact.ring(e.x,e.y,12,62,'#cbff85',.44)
        }
        break
      case 'graves':for(const site of f.sites) grave(s,e,f,site);break
      case 'shore':
        start({...at(e),kind:'drain',r:f.range,anchor:true})
        for(const [i,site] of f.sites.entries()) {
          const from=side(site,f.a,i?100:-100)
          start({...site,from,body:at(from),travel:1.35,life:2.3+i*.65,power:f.burst})
        }
        break
      case 'venom':poison(s,e,f,f.r,f.life,f.power,f.interval);break
      case 'drain':case 'hex':case 'web':case 'hop':case 'route':start();break
      default:return false
    }
    return true
  }
  function hit(z,p,power=z.power) {
    return !safe() && p.hurt(z.owner.damage*power,null,z)
  }
  function detonate(z,p,power) {
    if(M().covers(z,p)) hit(z,p,power)
    G.FX.impact.ring(z.x,z.y,7,z.r,'#ff925b',.35,5)
  }
  function drain(z,p) {
    if(z.age<z.next || safe()) return
    const s=G.Game.st.fen,e=z.owner
    const quick=z.quick && (s.fields.some(o=>o.poison && M().covers(o,e)) ||
      s.vents.some(v=>v.ring>1 && v.age>=v.wind && near(v,e,v.r)) ||
      G.Environment.traps.some(t=>t.armed && ['mire','spores'].includes(t.type) && near(t,e,t.r)))
    z.next=z.age+(quick||z.interval)
    if(hit(z,p)) e.hp=Math.min(e.maxHp,e.hp+e.damage*z.power*.65)
  }
  function tickField(z,p,dt) {
    const e=z.owner,k=z.kind
    z.age+=dt
    if(z.node) {
      if(!alive(z.node) || !alive(e)) {z.node.dead=true;return false}
      if(k==='cairn') {
        z.age+=dt*(haste(z)-1)
        if(z.age<z.life) return true
        z.node.dead=true
        raise({body:z.body.guard,...at(z)})
        return false
      }
      if(z.sentry) z.node.anim.dir=G.Sprites.dirFromAngle(Math.atan2(p.y-z.y,p.x-z.x))
      if(!near(z,p,z.range)) z.linked=false
      if(z.age>=z.life) {
        z.node.dead=true
        if(z.linked) detonate(z,p,z.burst)
        return false
      }
      if(z.linked && z.age<z.life-.85) drain(z,p)
      return true
    }
    if(k==='drain') {
      if(!z.anchor) Object.assign(z,at(e))
      if(!alive(e) || !near(p,z,z.r) || z.age>=z.life || safe()) return false
      if(z.anchor) {
        p.vx+=(z.x-p.x)*dt*2.3
        p.vy+=(z.y-p.y)*dt*2.3
      }
      drain(z,p)
      return true
    }
    if(k==='thread') {
      if(!alive(e) || !alive(z.partnerUnit) || !near(e,z.partnerUnit,z.range)) return false
      Object.assign(z,at(e))
      z.to=at(z.partnerUnit)
    }
    if(z.travel) {
      const u=Math.min(1,z.age/z.travel)
      z.body.x=G.U.lerp(z.from.x,z.x,u)
      z.body.y=G.U.lerp(z.from.y,z.y,u)
      z.ignited=u===1
    }
    if(z.age>=z.life) {
      if(['lanterns','drag','shore','blast'].includes(k)) detonate(z,p)
      return false
    }
    if(k==='hex' && !z.bit && z.age>=z.bite) {
      z.bit=true
      detonate(z,p)
    }
    if(safe() || !M().covers(z,p)) return true
    if(['hex','web','hop','route','mire','lanterns','drag'].includes(k)) p.chill=Math.max(p.chill,.22)
    if(k==='web' && alive(e) && near(z,p,z.core)) drain(z,p)
    if(z.poison && z.age>=z.next) {
      z.next=z.age+z.interval
      hit(z,p)
    }
    return true
  }
  function haste(z) {
    const caller=list().find(e=>alive(e) && e.horn && near(e,z,e.horn.r))
    return caller?.horn.haste||1
  }
  function tick(st,p,dt) {
    const s=state(st)
    G.Bog.tick(st,p,dt)
    if(guarded(st)) {
      for(const z of s.fields) if(z.node) z.node.dead=true
      for(const e of list()) e.horn=null
      s.returns.length=s.fields.length=s.corpses.length=0
      return
    }
    for(const e of list()) if(e.horn && (e.horn.age+=dt)>=e.horn.life) e.horn=null
    s.corpses=s.corpses.filter(z=>(z.age+=dt)<7)
    s.returns=s.returns.filter(z=>{
      if(z.spec.hex && !safe() && near(z,p,z.spec.r)) p.chill=Math.max(p.chill,.22)
      if((z.age+=dt*haste(z))<z.spec.life) return true
      raise(z)
      return false
    })
    s.fields=s.fields.filter(z=>tickField(z,p,dt))
  }
  return {handles,plan,windup,ready,release,death,tick,room,dismiss,interrupt,caps}
})()
