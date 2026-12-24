// Each cast owns a snapshot of its origin, aim and dimensions. The renderer
// and hit tests consume the same shape, even if the player changes direction.
G.EnemyMechanics=(()=>{
  const tau=2*Math.PI
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const offset=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)})
  const registry={
    charge:'lane',snare:'lane',rally:'circle',summon:'circle',pull:'target',
    slow:'target',shockwave:'annulus',cone:'sector',fissure:'lane',
    blast:'target',push:'circle',chill:'sector',mire:'target'
  }
  function plan(e,p,spec) {
    const shape=registry[spec.kind]
    if(!shape) throw Error('Unknown cast '+spec.kind)
    const origin=shape==='target'?p:e
    const a=Math.atan2(p.y-e.y,p.x-e.x)
    const f={...spec,shape,a,x:origin.x,y:origin.y,age:0,types:e.types,tint:e.c.tint}
    if(shape==='lane') f.to=offset(e,a,spec.length)
    if(spec.adds) f.sites=spec.adds.map((dex,i)=>({...offset(e,a+tau*i/spec.adds.length,spec.r),dex}))
    return f
  }
  function covers(f,p) {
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
    const allies=G.EnemyMgr.list.filter(o=>o!==e&&!o.dead&&!o.boss&&!o.miniBoss&&dist(e,o)<=f.r)
    for(const o of allies.sort((a,b)=>dist(a,e)-dist(b,e)).slice(0,f.limit)) {
      if(o.rally) expire(o,Infinity)
      // Preserve the endless speed ceiling. Remove only the bonus applied.
      const speed=Math.min(365,o.speed*f.speed)
      o.rally={owner:e,left:f.life,speed:o.speed?speed/o.speed:1,damage:f.damage}
      o.speed=speed
      o.damage*=f.damage
    }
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
    const zones=st.foeZones
    if(!zones) return
    if(st.landing) zones.length=0
    let pulled=false
    for(let i=zones.length-1;i>=0;i--) {
      const f=zones[i]
      if((f.elapsed+=dt)>=f.life) {zones.splice(i,1);continue}
      if(!covers(f,p) || G.Wilderness.guards(f)) continue
      if(f.kind==='pull' && !pulled) {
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
    switch(f.kind) {
      case 'charge':
        f.progress=0
        if(f.trail) f.crack=zone(st,{...f.trail,x:e.x,y:e.y,to:{x:e.x,y:e.y},
          types:e.types,tint:f.tint},e.damage)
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
    const start={x:e.x,y:e.y}
    f.progress=Math.min(1,f.progress+dt*f.speed/f.length)
    Object.assign(e,offset(f,f.a,f.length*f.progress))
    if(f.crack) f.crack.to={x:e.x,y:e.y}
    if(!f.hit && G.Combat.segment(start,e,p,2*f.r)) {
      f.hit=true
      p.hurt(e.damage*f.power,null,e)
    }
    return f.progress>=1
  }
  function update(e,p,dt,d) {
    const st=G.Game.st
    if(st.landing || st.echo || G.BossEncounter.dueAt(st,st.boss)-st.time<2) {
      e.intent=null
      e.cool=Math.max(e.cool,1.5)
      return false
    }
    if(!e.intent) {
      const spec=e.c.mechanics[e.turn??0]
      if((e.cool-=dt)>0 || e.stun || e.root || d>spec.reach) return false
      // Separate the starts of deep hunts. Waiting hunters keep pursuing.
      if(e.miniBoss && G.EnemyMgr.list.some(o=>!o.dead && o.miniBoss && o.intent?.age<.75)) return false
      e.intent=plan(e,p,spec)
      e.vx=e.vy=0
      G.Audio.warning()
    }
    const f=e.intent
    e.anim.dir=G.Sprites.dirFromAngle(f.a)
    e.anim.loop('Idle')
    if(f.progress==null) {
      if((f.age+=dt)+1e-9<f.wind) return true
      release(e,p,f,st)
    }
    if(f.progress!=null && !advance(e,p,f,dt)) return true
    e.intent=null
    e.cool=f.recover
    e.turn=((e.turn??0)+1)%e.c.mechanics.length
    return true
  }

  // Pure event helpers for later families. No hooks on the legacy roster.
  const hooks={
    // Incoming direction points from the defender to the attack source.
    guard({facing,arc,reduction},angle,area=false) {
      return area || Math.cos(angle-facing)<Math.cos(arc/2)?1:1-reduction
    },
    reflect({fraction,cap},damage,active) {return active?Math.min(cap,damage*fraction):0},
    link({range,rate},distance,dt) {return distance<=range?rate*dt:0},
    reanimate({burst,limit},overkill,revives) {return revives<limit && overkill<burst},
    bounce({vx,vy},nx,ny) {
      const dot=vx*nx+vy*ny
      return {vx:vx-2*dot*nx,vy:vy-2*dot*ny}
    },
    flank({spread,range},p,a,side) {return offset(p,a+side*spread,range)},
    fuse({wind,r,power},at) {return {kind:'blast',wind,r,power,x:at.x,y:at.y}},
    phase({delay,life},age) {return age<delay?'hidden':age<delay+life?'active':'spent'}
  }

  function arc(c,f,r,k=1) {
    c.beginPath();c.arc(f.x,f.y,r,-tau/4,tau*(k-.25))
  }
  function warning(c,f) {
    const k=G.U.clamp(f.age/f.wind,0,1)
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
      c.fillStyle=G.Danger.crimson+'32';c.fill();G.Danger.outline(c,col)
      c.beginPath();c.arc(f.x,f.y,f.r*k,f.a-f.arc/2,f.a+f.arc/2)
      G.Danger.outline(c,G.Danger.light,2)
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
      for(const site of f.sites||[]) {arc(c,site,22);G.Danger.outline(c,G.Danger.light)}
    }
    arc(c,f,f.r-5,k);G.Danger.outline(c,G.Danger.light,3)
  }
  function ground(c,st) {
    const reduced=G.Settings.get('reduceMotion')
    function paint(f) {
      const key=f.kind==='pull'?'u':'b'
      G.HazardArt.paint(c,{...f,key,theme:{life:f.life}},reduced)
    }
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(['slow','pull','mire'].includes(e.intent?.kind)) paint(e.intent)
      if(e.rally) {
        const from=e.rally.owner
        c.beginPath();c.moveTo(from.x,from.y-12);c.lineTo(e.x,e.y-8)
        G.Danger.outline(c,'#ffc842',2)
      }
    }
    for(const z of st.foeZones||[]) {
      if(z.kind==='fissure') {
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
      } else paint(z)
    }
  }
  function draw(c,st) {
    c.save()
    for(const z of st.foeZones||[]) if(!z.to) {arc(c,z,z.r);G.Danger.outline(c,z.tint,2)}
    for(const e of G.EnemyMgr.list) {
      if(e.dead) continue
      if(e.intent) warning(c,e.intent)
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
  return {registry,plan,covers,update,expire,fields,ground,draw,hooks}
})()
