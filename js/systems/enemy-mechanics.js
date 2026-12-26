// Each cast owns a snapshot of its origin, aim and dimensions. The renderer
// and hit tests consume the same shape, even if the player changes direction.
G.EnemyMechanics=(()=>{
  const tau=2*Math.PI
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const offset=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)})
  const registry={
    charge:'lane',snare:'lane',rally:'circle',summon:'circle',pull:'target',
    slow:'target',shockwave:'annulus',cone:'sector',fissure:'lane',
    blast:'target',push:'circle',chill:'sector',mire:'target',
    guard:'circle',link:'circle',flare:'sector',thrust:'lane',dive:'target',
    sectors:'sector',plant:'circle',landing:'circle',
    brine:'circle',surface:'target',salt:'sector',breaker:'sector',eddies:'target',
    surge:'lane',mirrors:'target',leap:'target',bell:'circle',trench:'lane',wall:'lane',
    fuse:'circle',reanimate:'circle',venom:'target',drain:'circle',hex:'target',
    cairn:'circle',graves:'target',hop:'target',drag:'target',thread:'lane',
    consume:'circle',web:'target',horn:'circle',shore:'target',lanterns:'target',route:'lane',
    prints:'circle',ignite:'circle',pumice:'target',plates:'circle',fracture:'lane',
    powder:'circle',blocks:'target',glass:'circle',roll:'lane',slab:'target',kiln:'circle',
    fork:'lane',shatter:'target',fanfall:'target',plunge:'lane',parry:'circle',cross:'lane',
    mortar:'target',shed:'circle',
    flank:'lane',seed:'target',spores:'target',rootline:'lane',heartbark:'circle',
    crisscross:'lane',petals:'lane','briar-fork':'lane',pipes:'target','spore-slam':'target',
    herd:'lane','oak-ring':'target',weave:'target',hive:'target',moonrun:'lane',
    'root-ring':'annulus',rose:'lane',burrow:'target',fan:'target',divide:'target','grove-slam':'target'
  }
  const bearing=(from,to)=>Math.atan2(to.y-from.y,to.x-from.x)
  function lane(start,a,length,r) {
    return {x:start.x,y:start.y,a,length,r,to:offset(start,a,length)}
  }
  // Each track is a list of consecutive legs. A bend, a projected rider
  // and the real mount all use the same swept capsules as their warnings.
  function tracks(e,p,f) {
    const {a,length,r,pattern}=f
    const side=(o,d)=>offset(o,a+tau/4,d)
    const straight=(o,b)=>[lane(o,b,length,r)]
    if(pattern==='beacon') {
      const light=G.Solar.allies(e,210).find(o=>o.c.mechanics?.[0].renew && dist(e,o)>65)
      const turn=light||side(offset(e,a,Math.min(128,dist(e,p)*.58)),72)
      f.beacon={x:turn.x,y:turn.y}
      return [[lane(e,bearing(e,turn),dist(e,turn),r),
        lane(turn,bearing(turn,p),Math.min(260,dist(turn,p)+55),r)]]
    }
    if(pattern==='parallel') return [straight(e,a),straight(side(e,106),a)]
    if(pattern==='lit') return (e.lit||[a,a-.62]).map(b=>straight(e,b))
    if(pattern==='split') {
      // The open seam widens as the two mounted bodies accelerate apart.
      return [straight(e,a-.24),straight(side(e,50),a+.24)]
    }
    if(pattern==='center') return [0,-46,46].map(d=>straight(side(e,d),a))
    if(pattern==='pass') {
      const guard=G.Solar.allies(e,170,true).find(o=>o.guard && dist(o,p)<dist(e,p))
      if(guard) return [straight(e,bearing(e,side(guard,39)))]
    }
    return [straight(e,a)]
  }
  function plan(e,p,spec) {
    const shape=registry[spec.kind]
    if(!shape) throw Error('Unknown cast '+spec.kind)
    const origin=shape==='target'?p:e
    const a=Math.atan2(p.y-e.y,p.x-e.x)
    const f={...spec,wind:G.Tactics.windup(spec.wind),shape,a,x:origin.x,y:origin.y,age:0,types:e.types,tint:e.c.tint,sourceName:e.c.name}
    if(shape==='lane' && spec.length) f.to=offset(e,a,spec.length)
    if(G.Fen.handles(e)) G.Fen.plan(e,p,f)
    if(G.Peaks.handles(e)) G.Peaks.plan(e,p,f)
    if(G.Forest.handles(e)) G.Forest.plan(e,p,f)
    if(spec.tidal) G.Brine.plan(e,p,f)
    if(f.kind==='push' && f.arc) f.shape='sector'
    if(f.kind==='charge' && f.pattern) {
      f.tracks=tracks(e,p,f)
      f.length=f.tracks[0].reduce((n,l)=>n+l.length,0)
      f.to=f.tracks[0].at(-1).to
      f.a=f.tracks[0][0].a
    }
    if(f.kind==='sectors') {
      f.fans=[0,-1,1].map(i=>({...f,kind:'flare',a:a+i*f.arc,safe:i===1}))
    }
    if(f.brace) {
      const ally=G.Solar.allies(e,95,true).find(o=>o.guard)
      if(ally) {
        const start=offset(ally,a+tau/4,32)
        Object.assign(f,lane(start,bearing(start,p),spec.length,spec.r))
      }
    }
    if(spec.adds) f.sites=spec.adds.map((dex,i)=>({...offset(e,a+tau*i/spec.adds.length,spec.r),dex}))
    return f
  }
  function covers(f,p) {
    if(f.branches) return f.branches.some(l=>covers(l,p))
    if(f.kind==='wall') return G.Brine.coversWall(f,p)
    if(f.pools) return f.pools.some(pool=>covers(pool,p))
    if(f.tracks) return f.tracks.some(path=>path.some(l=>covers(l,p)))
    if(f.fans) return f.fans.some(l=>!l.safe && covers(l,p))
    if(f.to) return G.Combat.segment(f,f.to,p,2*f.r)
    const d=dist(f,p)
    if(f.shape==='annulus') return Math.abs(d-f.r)<=f.width/2+p.r
    if(d>f.r+p.r) return false
    if(f.shape==='sector' && d>p.r) {
      const a=Math.atan2(p.y-f.y,p.x-f.x)-f.a
      return Math.cos(a)>=Math.cos(f.arc/2)
    }
    return true
  }
  function rally(e,f) {
    const allies=G.Solar.allies(e,f.r,!!f.formation).slice(0,f.limit)
    if(f.formation) G.Solar.row(e,f,allies)
    for(const o of allies) {
      if(e.standard && o.rally && o.rally.owner!==e) continue
      if(o.rally) expire(o,Infinity)
      // Preserve the endless speed ceiling. Remove only the bonus applied.
      const speed=Math.min(365,o.speed*f.speed)
      o.rally={owner:e,left:f.life,speed:o.speed?speed/o.speed:1,damage:f.damage}
      o.speed=speed
      o.damage*=f.damage
    }
  }
  function flash(st,p,f,damage) {
    G.FX.impact.ring(f.x,f.y,7,f.r,f.tint,.33)
    if(!covers(f,p) || G.Wilderness.guards(f)) return
    if(damage) p.hurt(damage,null,f)
    if(st.plains) st.plains.flare={a:f.a,left:f.life}
  }
  function expire(o,dt) {
    const b=o.rally
    if((b.left-=dt)>0 && !b.owner.dead && !b.owner.retired) return
    o.speed/=b.speed
    o.damage/=b.damage
    o.rally=null
  }
  function zone(st,f,damage) {
    const zones=st.foeZones??=[]
    if(zones.length>=12) zones.shift()
    const z={...f,elapsed:0,next:0,dmg:damage*(f.power??0)}
    zones.push(z)
    return z
  }
  function fields(st,p,dt) {
    G.Plains.tick(st,p,dt)
    if(st.plane.id==='bog') G.Fen.tick(st,p,dt)
    if(st.plane.id==='peaks') G.Peaks.tick(st,p,dt)
    if(st.plane.id==='wilds') G.Forest.tick(st,p,dt)
    if(st.plane.id==='tides' && (st.landing || st.echo)) {
      G.Shoals.clear(st)
      G.Brine.clear(p)
    }
    if(st.reflections) {
      if(st.landing || st.echo) st.reflections.length=0
      st.reflections=st.reflections.filter(f=>{
        if((f.age+=dt)<f.wind) return true
        flash(st,p,f,f.damage)
        return false
      })
    }
    const zones=st.foeZones
    if(!zones) return
    if(st.landing || st.echo) zones.length=0
    let pulled=false
    for(let i=zones.length-1;i>=0;i--) {
      const f=zones[i]
      if((f.elapsed+=dt)>=f.life) {zones.splice(i,1);continue}
      if(!covers(f,p) || G.Wilderness.guards(f)) continue
      if(f.kind==='pull' && !pulled && !G.BossItems.is(p,'keel')) {
        const k=f.force*dt/Math.max(20,dist(f,p))
        p.vx+=(f.x-p.x)*k
        p.vy+=(f.y-p.y)*k
        pulled=true
      }
      if(f.kind==='slow'||f.kind==='mire') p.chill=Math.max(p.chill,.25)
      if(f.dmg && f.elapsed>=f.next) {
        p.hurt(f.dmg,null,f)
        f.next=f.elapsed+f.interval
      }
    }
  }
  function release(e,p,f,st) {
    const hit=()=>p.hurt(e.damage*f.power,null,e)
    e.anim.play('Attack')
    if(f.tidal) return G.Brine.release(e,p,f,st,zone)
    if(f.woodland) return G.Forest.release(e,p,f)
    if(f.fen && G.Fen.release(e,p,f,st)) return
    if(f.volcanic && f.kind!=='charge') return G.Peaks.release(e,f)
    switch(f.kind) {
      case 'charge':
        f.progress=0
        if(f.trail) f.crack=zone(st,{...f.trail,x:e.x,y:e.y,to:{x:e.x,y:e.y},
          types:e.types,tint:f.tint,sourceName:e.c.name},e.damage)
        return
      case 'thrust':
        G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,f.tint,2*f.r)
        if(covers(f,p)) hit()
        return
      case 'guard': {
        const allies=f.limit?G.Solar.allies(e,f.r).slice(0,f.limit):[]
        G.Solar.row(e,f,allies)
        break
      }
      case 'link': G.Solar.connect(e,f);break
      case 'plant': G.Solar.plant(e,f);break
      case 'sectors':
        e.lit=f.fans.filter(l=>!l.safe).map(l=>l.a)
        e.rest=f.recover
        flash(st,p,f,e.damage*f.power)
        return
      case 'dive':
        G.FX.impact.line(e.x,e.y-e.bodyH,f.x,f.y,f.tint,9)
        // Fall through to the flash at the marked point.
      case 'flare':case 'landing':
        flash(st,p,f,f.power?e.damage*f.power:0)
        return
      case 'rally': rally(e,f);break
      case 'summon': {
        const held=G.EnemyMgr.list.filter(o=>!o.dead && o.leader===e).length
        for(const s of f.sites.slice(0,Math.max(0,f.limit-held))) {
          const add=G.Spawner.summon(e,s.dex,s.x,s.y)
          if(add) G.FX.impact.ring(s.x,s.y,6,34,f.tint,.4)
        }
        return
      }
      case 'pull':case 'slow':case 'mire':case 'fissure':
        zone(st,f,e.damage)
        return
      case 'snare':
        G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,f.tint,2*f.r)
        if(covers(f,p) && hit() && !p.snag && !p.snagImmune)
          p.snag={left:f.root,zone:{...f,key:'g',theme:{snag:f.root,speed:0,pull:0}}}
        return
      default:
        if(covers(f,p) && hit()) {
          if(f.kind==='chill') p.chill=Math.max(p.chill,f.life)
          if(f.kind==='push') {
            const a=Math.atan2(p.y-f.y,p.x-f.x)
            p.vx+=f.force*Math.cos(a);p.vy+=f.force*Math.sin(a)
          }
        }
        if(f.shape==='sector') {
          for(let i=-1;i<=1;i++) {
            const q=offset(f,f.a+i*f.arc/2,f.r)
            G.FX.impact.line(f.x,f.y,q.x,q.y,f.tint,7)
          }
          return
        }
    }
    G.FX.impact.ring(f.x,f.y,10,f.r,f.tint,.32,f.width||5)
  }
  function advance(e,p,f,dt) {
    if(f.woodland) return G.Forest.advance(e,p,f,dt)
    if(f.kind==='wall') return G.Brine.sweep(e,p,f,dt)
    if(f.tracks) return ride(e,p,f,dt)
    const start={x:e.x,y:e.y}
    f.progress=Math.min(1,f.progress+dt*f.speed/f.length)
    Object.assign(e,offset(f,f.a,f.length*f.progress))
    if(f.crack) f.crack.to={x:e.x,y:e.y}
    if(f.venom && f.trailPool) f.trailPool.to={x:e.x,y:e.y}
    if(!f.hit && G.Combat.segment(start,e,p,2*f.r)) {
      f.hit=true
      p.hurt(e.damage*f.power,null,e)
    }
    return f.progress>=1
  }
  function ride(e,p,f,dt) {
    const before=f.progress*f.length,after=Math.min(f.length,before+f.speed*dt)
    f.progress=after/f.length
    for(const [i,track] of f.tracks.entries()) {
      let total=0
      for(const leg of track) {
        const end=total+leg.length
        if(before<end && after>=total) {
          const start=offset(leg,leg.a,Math.max(0,before-total))
          const next=offset(leg,leg.a,Math.min(leg.length,after-total))
          if(!i) {
            Object.assign(e,next)
            e.anim.dir=G.Sprites.dirFromAngle(leg.a)
            if(f.volcanic) G.Peaks.trail(e,f,leg,next)
          } else if(f.partner) Object.assign(f.partner,next)
          else leg.rider=next
          if(!f.hit && G.Combat.segment(start,next,p,2*leg.r)) {
            f.hit=true
            p.hurt(e.damage*f.power,null,e)
          }
        }
        total=end
      }
    }
    if(after<f.length) return false
    if(f.volcanic) G.Peaks.finish(e,f)
    if(f.partner) f.partner.dead=true
    if(f.pattern==='counter') G.Solar.shield(e,f.a+Math.PI,1.85)
    if(f.pattern==='lit') e.lit=null
    return true
  }
  function update(e,p,dt,d) {
    const st=G.Game.st
    if(st.landing || st.echo || G.BossEncounter.dueAt(st,st.boss)-st.time<2) {
      if(e.intent?.partner) e.intent.partner.dead=true
      e.intent=null
      e.huntDelay=0
      e.submerged=false
      e.combo=null
      if(e.c.mechanics.some(m=>m.tidal) || G.Fen.handles(e) || G.Peaks.handles(e) || G.Forest.handles(e)) e.turn=0
      e.lit=null
      e.rest=0
      e.cool=Math.max(e.cool,1.5)
      return false
    }
    if(e.huntDelay>0) e.huntDelay-=dt
    if(!e.intent) {
      const spec=e.c.mechanics[e.turn??0]
      if(spec.kind==='fuse' || spec.kind==='reanimate') return false
      if(G.Peaks.handles(e)) {
        const hold=G.Peaks.passive(e,p,spec,dt,d)
        if(hold!=null) return hold
      }
      e.cool-=dt
      if(e.rest>0) {
        e.rest-=dt
        e.anim.loop('Idle')
        return true
      }
      if(e.cool>0 || e.stun || e.root || d>spec.reach && !e.lit && !e.combo || e.march || e.flank) return false
      if(spec.kind==='plant' && e.banner && !e.banner.dead && !e.banner.retired) return false
      if(G.Fen.handles(e) && !G.Fen.ready(e,spec,st)) return false
      // A short cast can finish before the 750 ms gap between hunters ends.
      if(e.miniBoss) {
        if(G.EnemyMgr.list.some(o=>o!==e && !o.dead && o.huntDelay>0)) return false
        e.huntDelay=.75-dt
      }
      e.intent=plan(e,p,spec)
      if(spec.tidal) G.Brine.begin(e,e.intent,spec.wind)
      if(spec.pattern==='split') G.Solar.pair(e,e.intent)
      if(spec.brace) G.Solar.shield(e,e.intent.a,e.intent.wind+.15)
      e.vx=e.vy=0
      if(e.miniBoss) G.Audio.warning()
    }
    const f=e.intent
    e.anim.dir=G.Sprites.dirFromAngle(f.a)
    e.anim.loop('Idle')
    if(f.progress==null) {
      f.age+=dt
      if(f.volcanic && f.origin) G.Peaks.flight(f)
      if(f.kind==='glass') f.glint=f.wind-f.age<=G.Tactics.windup(.22)
      if(f.kind==='leap' && f.wind>0) G.Brine.leap(e,f)
      if(f.fen) G.Fen.windup(e,f)
      if(f.age+1e-9<f.wind) return true
      release(e,p,f,st)
    }
    if(f.progress!=null && !advance(e,p,f,dt)) return true
    e.intent=null
    if(f.rest) e.rest=f.rest
    if(f.tidal && f.follow || (f.fen || f.volcanic || f.woodland) && (e.turn??0)+1<e.c.mechanics.length) e.rest=f.recover
    e.cool=f.recover
    e.turn=((e.turn??0)+1)%e.c.mechanics.length
    return true
  }

  // Shared calculations used by the enemy-only families.
  const hooks={
    // Incoming direction points from the defender to the attack source.
    guard({facing,arc,reduction},angle,area=false) {
      return area || Math.cos(angle-facing)<Math.cos(arc/2)?1:1-reduction
    },
    reflect({fraction,cap},damage,active) {return active?Math.min(cap,damage*fraction):0},
    link({range,rate},distance,dt) {return distance<=range?rate*dt:0},
    // Subtracting the remaining HP from a scaled hit can lose a few ulps.
    reanimate({burst,limit},overkill,revives) {return revives<limit && overkill+1e-12<burst},
    bounce({vx,vy},nx,ny) {
      const dot=vx*nx+vy*ny
      return {vx:vx-2*dot*nx,vy:vy-2*dot*ny}
    },
    flank({spread,range},p,a,side) {return offset(p,a+side*spread,range)},
    fuse({wind,r,power},at) {return {kind:'blast',wind:G.Tactics.windup(wind),r,power,x:at.x,y:at.y}},
    phase({delay,life},age) {return age<delay?'hidden':age<delay+life?'active':'spent'}
  }

  function arc(c,f,r,k=1) {
    c.beginPath();c.arc(f.x,f.y,r,-tau/4,tau*(k-.25))
  }
  function warning(c,f) {
    const k=G.U.clamp(f.age/f.wind,0,1)
    if(f.woodland) return G.Grove.warning(c,f,k)
    if(f.fen && G.Bog.warning(c,f,k)) return
    if(f.volcanic && G.Caldera.warning(c,f,k)) return
    if(f.tidal && G.Brine.warning(c,f,k,warning)) return
    if(f.fans) {
      for(const l of f.fans) warning(c,{...l,age:f.age})
      return
    }
    if(f.tracks) {
      for(const track of f.tracks) for(const l of track)
        G.Hazards.lane(c,l.x,l.y,l.a,l.length,2*l.r,k)
      if(f.beacon) {
        arc(c,f.beacon,14);G.Danger.outline(c,'#ffe065',4)
        arc(c,f.beacon,6);c.fillStyle='#fffada';c.fill()
      }
      return
    }
    if(f.shape==='lane') {
      G.Hazards.lane(c,f.x,f.y,f.a,f.length,2*f.r,k)
      if(f.kind==='snare') {
        c.save();c.translate(f.x,f.y);c.rotate(f.a)
        for(let x=18;x<f.length;x+=32) for(const side of [-1,1]) {
          c.beginPath();c.moveTo(x-5,side*f.r);c.lineTo(x+3,side*(f.r-9));c.lineTo(x+5,side*f.r)
          G.Danger.outline(c,f.tint,2)
        }
        c.restore()
      }
      return
    }
    const col=f.tint
    if(f.shape==='sector') {
      c.beginPath();c.moveTo(f.x,f.y)
      c.arc(f.x,f.y,f.r,f.a-f.arc/2,f.a+f.arc/2);c.closePath()
      if(f.safe) {
        c.fillStyle='#41ffd123';c.fill();G.Danger.outline(c,'#70ffcf',2)
        return
      }
      c.fillStyle=G.Danger.crimson+'32';c.fill();G.Danger.outline(c,col)
      c.beginPath();c.arc(f.x,f.y,f.r*k,f.a-f.arc/2,f.a+f.arc/2)
      G.Danger.outline(c,G.Danger.light,2)
      return
    }
    if(f.kind==='guard' || f.kind==='link' || f.kind==='rally' || f.kind==='plant') {
      arc(c,f,f.r,k);G.Danger.outline(c,col,2)
      return
    }
    if(f.shape==='annulus') {
      arc(c,f,f.r)
      c.strokeStyle=G.Danger.crimson+'65';c.lineWidth=f.width;c.stroke()
      for(const r of [f.r-f.width/2,f.r+f.width/2]) {
        arc(c,f,r);G.Danger.outline(c,col)
      }
    } else {
      arc(c,f,f.r)
      c.fillStyle=col+'25';c.fill();G.Danger.outline(c,col)
      if(['dive','reflection','landing'].includes(f.kind)) {
        arc(c,f,Math.max(3,f.r*(1-k)));G.Danger.outline(c,G.Danger.crimson,3)
      }
      for(const site of f.sites||[]) {arc(c,site,22);G.Danger.outline(c,G.Danger.light)}
    }
    arc(c,f,f.r-5,k);G.Danger.outline(c,G.Danger.light,3)
  }
  function tether(c,a,b,col) {
    c.beginPath();c.moveTo(a.x,a.y-12);c.lineTo(b.x,b.y-12)
    G.Danger.outline(c,col,3)
    c.strokeStyle='#ffffd9';c.lineWidth=1;c.stroke()
  }
  function ground(c,st) {
    const reduced=G.Settings.get('reduceMotion')
    G.Shoals.channels(c,st.shoals)
    function paint(f) {
      const key=f.kind==='pull'?'u':'b'
      G.HazardArt.paint(c,{...f,key,theme:{life:f.life}},reduced)
    }
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.solar) tether(c,e.solar.owner,e,e.solar.renew?'#83eaff':'#ffae2e')
      if(e.standard) {
        c.save();c.setLineDash([7,12]);arc(c,e,e.standard.r)
        G.Danger.outline(c,'#ffd982',2);c.restore()
      }
      const cast=e.intent
      if(cast?.kind==='dive' && cast.bird && !reduced) {
        const k=G.U.clamp(2*cast.age/cast.wind-1,0,1)
        const hawk=cast.anim??=new G.Sprites.Animator(119,.58)
        hawk.dir=G.Sprites.dirFromAngle(cast.a)
        hawk.draw(c,G.U.lerp(e.x,cast.x,k),G.U.lerp(e.y-e.bodyH,cast.y,k)-48*Math.sin(k*Math.PI))
      }
      if(cast?.partner && !cast.partner.dead) tether(c,e,cast.partner,'#ffcd60')
      else if(cast?.tracks?.length>1) {
        for(const [leg] of cast.tracks.slice(1)) {
          const pos=leg.rider||leg
          c.save()
          c.globalAlpha*=leg.rider ? .85 : .55
          const rider=leg.anim??=new G.Sprites.Animator(cast.pattern==='lit'?e.anim.dex:126,
            cast.pattern==='lit'?e.scale:1.2)
          rider.dir=G.Sprites.dirFromAngle(leg.a)
          rider.draw(c,pos.x,pos.y)
          c.restore()
        }
      }
      if(!cast?.fen && ['slow','pull','mire'].includes(cast?.kind)) paint(cast)
      if(e.rally) {
        const from=e.rally.owner
        c.beginPath();c.moveTo(from.x,from.y-12);c.lineTo(e.x,e.y-8)
        G.Danger.outline(c,'#ffc842',2)
      }
    }
    for(const z of st.foeZones||[]) {
      if(z.kind==='trench') {
        c.save();c.lineCap='round'
        c.beginPath();c.moveTo(z.x,z.y);c.lineTo(z.to.x,z.to.y)
        for(const [width,col] of [[2*z.r+4,'#82ffff'],[2*z.r,'#151a51'],[5,'#5674f4']]) {
          c.strokeStyle=col;c.lineWidth=width;c.stroke()
        }
        c.restore()
      } else if(z.kind==='fissure') {
        c.save()
        c.translate(z.x,z.y);c.rotate(Math.atan2(z.to.y-z.y,z.to.x-z.x))
        const d=dist(z,z.to)
        c.lineCap='round'
        c.beginPath();c.moveTo(0,0);c.lineTo(d,0)
        c.strokeStyle='#ff481562';c.lineWidth=z.r*2;c.stroke()
        c.beginPath();c.moveTo(0,0)
        for(let i=12;i<d;i+=12) c.lineTo(i,i%24?6:-5)
        c.lineTo(d,0);G.Danger.outline(c,'#ff5424',8)
        c.lineWidth=3;c.strokeStyle='#ffdd62';c.stroke()
        c.restore()
      } else {
        paint(z)
        if(st.shoals || st.fen) {arc(c,z,z.r);G.Danger.outline(c,z.tint,2)}
      }
    }
    // Keep aiming lines above active pools, below heads and markers.
    if(st.fen) G.Bog.ground(c,st)
    if(st.forest) {
      G.Grove.ground(c,st)
      draw(c,st)
    }
    if(st.peaks) {
      G.Caldera.ground(c,st)
      draw(c,st)
    }
    if(st.shoals || st.fen) for(const e of G.EnemyMgr.list) {
      if(!e.dead && e.intent) warning(c,e.intent)
    }
  }
  function draw(c,st) {
    c.save()
    G.Plains.cracks(c,st.plains)
    G.Brine.draw(c,st)
    for(const f of st.reflections||[]) warning(c,f)
    for(const z of st.foeZones||[]) if(!z.to && !st.shoals && !st.fen) {arc(c,z,z.r);G.Danger.outline(c,z.tint,2)}
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.intent && !st.shoals && !st.fen) warning(c,e.intent)
      if(e.guard) {
        const {facing,arc}=e.guard
        c.beginPath();c.arc(e.x,e.y-9,e.r+13,facing-arc/2,facing+arc/2)
        G.Danger.outline(c,'#65dafa',6)
        c.lineWidth=2;c.strokeStyle='#f7ffff';c.stroke()
      }
      if(e.rally) {
        c.save();c.translate(e.x+21,e.barY())
        c.beginPath();c.moveTo(-8,4);c.lineTo(-10,-6);c.lineTo(-4,-2)
        c.lineTo(0,-10);c.lineTo(4,-2);c.lineTo(10,-6);c.lineTo(8,4)
        c.closePath();c.fillStyle='#ffcd42';c.fill()
        G.Danger.outline(c,'#fff2a4',1.5);c.restore()
      }
    }
    c.restore()
  }
  return {registry,plan,covers,update,rally,expire,fields,ground,draw,hooks}
})()
