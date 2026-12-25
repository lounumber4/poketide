// All damaging shapes are BossCombat marks. Recruits are targetable props
// whose movement belongs to the cast, with no native AI, contact or loot.
G.BossLegends=(()=>{
  const pi=Math.PI,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),pos=({x,y})=>({x,y})
  const at=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)})
  const live=o=>o && !o.dead && !o.retired
  const first=id=>G.EnemyMgr.list.find(o=>o.signature && o.dex===id && live(o))
  const busy=kind=>G.EnemyMgr.list.some(o=>o.signature && live(o) && o.marks.some(m=>m.rite===kind))
  const crew=(e,kind)=>(e.retinue||[]).filter(o=>o.recruit===kind && live(o))
  const sound=(e,k,pan)=>G.Audio.rite(e.dex,k,pan)
  const hit=(e,p,k)=>G.BossCombat.strike(e,p,e.damage*k)
  function prop(e,q,kind,hp,r) {
    const o=G.BossRites.recruit(e,q,kind,e.dex,hp*e.maxHp,1,1)
    if(o) Object.assign(o,{fixture:true,crafted:true,r,bodyH:kind==='hosts'?e.bodyH:50,rising:0})
    return o
  }
  function move(o,q,speed,dt) {
    const k=Math.min(1,speed*dt/(dist(o,q)||1))
    o.x+=k*(q.x-o.x);o.y+=k*(q.y-o.y)
  }
  // Keep the warning elsewhere if there is no straight escape corridor.
  function clear(p,q) {
    if(p.hover) return true
    const n=Math.ceil(dist(p,q)/6)
    for(let i=1;i<=n;i++)
      if(!G.World.floor(G.U.lerp(p.x,q.x,i/n),G.U.lerp(p.y,q.y,i/n))) return false
    return true
  }
  function escape(p,test) {
    if(!test(p)) return true
    for(let i=0;i<16;i++) {
      const q={...at(p,i*pi/8,90),r:p.r+5}
      if(!test(q) && clear(p,q)) return true
    }
    return false
  }

  // Each captured shot falls on the pad that was lit at interception.
  function transmute(e,s) {
    if(e.dex!==228 || !e.signature || s.orb || s.m?.ultHits || s.m?.area ||
        ['beam','aura','meteor','orbit','mine','trail'].includes(s.m?.kind)) return false
    const f=e.marks.find(m=>m.rite==='bow')
    if(!f || !live(f.copy) || f.petals.length>=3) return false
    const q=pos(f.copy)
    f.petals.push({...q,at:e.age})
    e.pile={...q,petals:f.petals}
    G.FX.impact.line(s.x,s.y,f.copy.x,f.copy.y,'#86ffcf',3)
    sound(e,'leaf')
    return true
  }
  function exchange(e,f) {
    if(!live(f.copy)) return
    const from=pos(e)
    Object.assign(e,pos(f.copy));Object.assign(f.copy,from)
    e.contactAt=e.age+.6
    sound(e,'wood')
    G.FX.impact.ring(e.x,e.y,12,84,'#8affcf',.34,4)
  }
  const crescent=(f,p)=>dist(f,p)<=f.r+p.r && dist(f,p)>=f.inner-p.r &&
    Math.cos(angle(f,p)-f.aim)>=Math.cos(f.span/2)

  function track(p,dt) {
    const h=G.Game.st.scent??={time:0,side:1}
    const a=p.steering
    if(a==null || !p.motion?.x && !p.motion?.y) {if(!h.marked) h.time=0;return}
    if(h.angle==null) h.angle=a
    if(G.BossTrials.turn(h.angle,a)) {
      h.side=Math.sin(a-h.angle)<0?-1:1
      h.marked=false;h.angle=a;h.time=0
    } else if(Math.cos(a-h.angle)<.9) {
      h.angle=a;h.time=0
    } else if(!h.marked && (h.time+=dt)>=1.5-1e-9) {
      h.marked=true
      G.Audio.rite(229,'howl')
    }
  }
  function hunt(e,p,dt) {
    if(first(229)===e) track(p,dt)
    if(e.attacking || e.exposed) {e.stalking=false;return}
    // Stalk once before each intercept, then commit even without a scent.
    if(!e.stalking) return
    const d=dist(p,e),left=Math.max(0,e.closeAt-e.age)
    const q=at(p,angle(p,e)+.48*dt,Math.min(456,150+left*330))
    move(e,q,330,dt)
    if(left<1e-9 || G.Game.st.scent?.marked && d<=310) {
      if(dist(p,e)>300) Object.assign(e,at(p,angle(p,e),300))
      e.stalking=false
      e.cool=0
    }
  }
  function stalk(e) {
    if(e.dex!==229) return
    e.stalking=true
    e.closeAt=e.age+3
    e.cool=3
  }

  // The worker races the runner to individual plates. Only one hit per
  // interval can make scrap, but every point of damage can spoil the weld.
  function shed(e,n) {
    const f=e.marks.find(m=>m.rite==='weld')
    if(live(f?.unit) && !f.spoiled && (f.loss+=n)>=e.maxHp*.03) {
      f.spoiled=true
      f.unit.loaded=false
      G.FX.callout(e.x,e.y-e.bodyH,'WELD BROKEN','#acfaff')
      sound(e,'break')
    }
    if(e.nextPlate>e.age+1e-9) return
    let total=0
    for(const o of G.EnemyMgr.list) if(o.signature && o.dex===230 && live(o)) total+=o.scrap?.length||0
    if(total>=6) return
    e.nextPlate=e.age+.65
    const a=e.scatter??=angle(e,G.Game.player)
    e.scatter+=2.4
    const q=[0,1,-1,2,-2,pi].map(turn=>at(e,a+turn,109+total%2*45))
      .find(q=>G.World.floor(q.x,q.y))
    if(!q) return
    const scrap=e.scrap??=[]
    scrap.push({...q,left:8})
    sound(e,'clank')
  }
  function forge(e,p,dt) {
    if(!e.retinue?.length && !e.scrap?.length) return
    const worker=crew(e,'workers')[0],units=crew(e,'machines')
    const plates=e.scrap||[]
    for(let i=plates.length-1;i>=0;i--) {
      const q=plates[i]
      if((q.left-=dt)<=1e-9) plates.splice(i,1)
      else if(dist(p,q)<=p.r+16) {
        plates.splice(i,1)
        G.FX.impact.ring(q.x,q.y,4,35,'#93ffea',.26,3)
        sound(e,'hiss')
      }
    }
    const rail=e.marks.some(m=>m.rite==='rail')
    for(const u of units) if(u.walking && !rail && dist(u,p)>130) move(u,p,66,dt)
    if(!worker || worker.stun || !plates.length) return
    const target=plates.reduce((a,b)=>dist(worker,a)<dist(worker,b)?a:b)
    move(worker,target,137,dt)
    if(dist(worker,target)>17) return
    const unit=units.find(u=>!u.loaded && !u.walking)
    if(!unit) return
    plates.splice(plates.indexOf(target),1)
    if(++unit.stock===3) {
      unit.loaded=true;unit.stock=0
      G.FX.impact.ring(unit.x,unit.y,4,42,'#ffcb51',.32,3)
    }
  }

  // Echoes share one aperture and one set of charges. A matching attack
  // never double dips. Passive damage cannot spend a stored attack.
  const sky=()=>G.Game.st.aperture??={i:0,left:6,charges:0,spin:1}
  const elements=G.Colors.filter(c=>c.id!=='C')
  const rocks=6
  function advance() {
    const h=sky()
    h.i=(h.i+1)%5;h.left=6
    G.Audio.rite(231,'shift')
  }
  function weakness(m) {
    const h=sky()
    if(h.charges && !m.dot && !m.indirect && m.kind!=='burst') {h.charges--;return 1.4}
    return m.type?.toUpperCase()===elements[h.i].id?1.4:1
  }
  const opening=(f,p)=>Math.cos(angle(f,p)-f.gap)>=Math.cos(f.open)
  function orbit(e,p,f,dt) {
    const h=sky()
    if(f.reverse && f.t>=-1.5 && f.t<0) {
      const tick=Math.floor((f.t+1.5)*2)
      if(f.tick!==tick) {f.tick=tick;sound(e,'tick')}
    }
    if(f.t<0) {
      if(f.reverse) f.gap+=h.spin*.65*dt
      return
    }
    if(!f.fired && f.reverse) {h.spin*=-1;advance()}
    f.gap+=dt*h.spin*.65
    const d=dist(f,p)-f.r
    if(Math.abs(d)>f.width+p.r) {
      f.side=Math.sign(d)
      f.crossing=true
    } else if(!opening(f,p)) {
      f.crossing=false
      if((f.ready??0)<=f.t && !G.Game.st.landing) {
        f.ready=f.t+1
        hit(e,p,.64)
      }
    } else if(f.crossing && d*f.side<=0) {
      h.charges=3;f.crossing=false
      G.FX.callout(p.x,p.y-p.bodyH,'ATTUNED','#b4ffed')
      sound(e,'shift')
    }
  }
  function well(e,p,f,dt) {
    const d=dist(f,p)
    if(d<12 || d>f.r || G.Game.st.landing || G.Wilderness.guards(e) || G.BossItems.is(p,'keel')) return
    const k=Math.min(72,(d-12)*3)*dt/d
    G.World.move(p,(f.x-p.x)*k,(f.y-p.y)*k)
  }

  function patterns({mark,step}) {
    function warn(e,rite,q,r,wind,fields={}) {
      const f=mark(e,q,r,{rite,wind,duration:0,power:0,planted:true,...fields})
      if(f && !f.delay) sound(e,rite,Math.sign(q.x-G.Game.player.x)*.7)
      return f
    }
    function bow(e,p,a) {
      if(busy('bow')) return
      if(!p.hover && !G.World.floor(e.x,e.y)) return
      const q=[1.08,-1.08,0,pi].map(t=>step(p,a+t,187)).find(q=>clear(p,q) && dist(e,q)>130)
      if(!q) return
      const copy=crew(e,'hosts')[0]||prop(e,q,'hosts',.018,43)
      if(!copy) return
      for(const o of G.EnemyMgr.list) if(o.signature && o.dex===228) o.pile=null
      Object.assign(copy,q)
      warn(e,'bow',e,66,1.2,{copy,petals:[],duration:e.phase===2?1.4:0})
    }
    function banquet(e,p) {
      if(busy('banquet')) return
      const q=e.pile||e
      const f=warn(e,'banquet',q,300,1.1,{aim:angle(q,p),inner:108,span:1.96})
      if(f && !escape(p,z=>crescent(f,z))) f.aim+=pi
    }
    function pack(e,p,a) {
      const ring=e.pattern==='ringQuarry',h=G.Game.st.scent
      const prey=h?.marked?step(p,h.angle,105):pos(p)
      const team=crew(e,'hounds')
      for(let i=0;i<(ring?3:2);i++) {
        const dir=a+[1.14,-1.14,pi][i]
        const start=step(p,dir,223)
        const dog=team[i]||prop(e,start,'hounds',.022,23)
        if(!dog || dog.stun) continue
        Object.assign(dog,start)
        const to=step(prey,angle(start,prey),106)
        const f=warn(e,'flank',start,17,ring && i<2?2.8:1.3,{dog,to,delay:i===2?1.5:0,duration:.28})
        if(!f) break
        if(!escape(p,z=>e.marks.some(m=>G.Combat.segment(m,m.to,z,m.r*2)))) e.marks.pop()
      }
      if(ring) sound(e,'howl')
    }
    function pounce(e,p,a) {
      const h=G.Game.st.scent
      const to=step(p,(p.steering??a)-pi/2*(h?.side||1),95)
      const f=warn(e,'pounce',e,36,1.2,{to,duration:.32})
      if(f && !escape(p,z=>G.Combat.segment(f,to,z,72))) e.marks.pop()
    }
    function call(e,p,a) {
      const q=e.scrap?.[0]||step(e,a+1.11,137)
      const worker=crew(e,'workers')[0]
      const f=warn(e,'call',worker||e,29,1.2,{to:pos(q),worker})
      if(worker && f) worker.stun=1.2
    }
    function battery(e,p) {
      const units=crew(e,'machines')
      const gun=units.find(u=>u.walking)||units.find(u=>u.loaded)||units[0]
      const q=gun||e,a=angle(q,p)
      for(const s of gun?.walking?[-.23,.23]:[0]) {
        const to=step(q,a+s,454)
        const f=warn(e,'rail',q,gun?.loaded?30:22,1.3,{to,gun})
        if(f && !escape(p,z=>e.marks.some(m=>G.Combat.segment(m,m.to,z,m.r*2)))) e.marks.pop()
      }
    }
    function weld(e) {
      const unit=crew(e,'machines').find(u=>u.loaded && !u.walking)
      warn(e,'weld',unit||e,57,2,{unit,loss:0})
    }
    function north(e,p,a,delay=0) {
      if(busy('north')) return
      const q=step(p,a+pi/2,105)
      warn(e,'north',clear(p,q)?q:p,162,1.4,{delay,duration:2})
    }
    function belt(e,p,a) {
      if(busy('belt')) return
      const reverse=e.pattern==='eclipseTurn'
      // A stranded runner must be able to wait out a full rotation. If no
      // route crosses the annulus, move the entire belt outside the pocket.
      const r=escape(p,z=>Math.abs(dist(e,z)-186)<=16+z.r)?186:254
      const f=warn(e,'belt',e,r,1.6,{open:.86,gap:a,reverse,width:16,duration:3.6,
        side:Math.sign(dist(e,p)-r),crossing:Math.abs(dist(e,p)-r)>16+p.r})
      if(f) north(e,p,a,1)
    }
    return {courtesyBow:bow,briarBanquet:banquet,lastInvitation:bow,
      scentCut:pack,lowPounce:pounce,ringQuarry:pack,
      hammerCall:call,rivetBattery:battery,walkingFoundry:weld,
      hollowOrbit:belt,fallingNorth:north,eclipseTurn:belt}
  }
  function update(e,p,f,dt) {
    if(f.t < -f.wind) return
    if(f.delay && f.t-dt < -f.wind) sound(e,f.rite,Math.sign(f.x-p.x)*.7)
    if(f.rite==='belt') return orbit(e,p,f,dt)
    if(f.dog && !live(f.dog) || f.gun && !live(f.gun) || f.copy && !live(f.copy) || f.unit && !live(f.unit)) {
      f.t=f.duration
      return
    }
    if(f.t<0) return
    switch(f.rite) {
      case 'bow':
        if(!f.fired || f.t>=f.duration) exchange(e,f)
        break
      case 'banquet':
        e.pile=null
        if(crescent(f,p)) hit(e,p,.93)
        break
      case 'flank':case 'pounce': {
        const o=f.dog||e,k=Math.min(1,f.t/f.duration)
        const last=pos(o)
        o.x=G.U.lerp(f.x,f.to.x,k);o.y=G.U.lerp(f.y,f.to.y,k)
        if(!f.hit && G.Combat.segment(last,o,p,f.r*2)) {f.hit=true;hit(e,p,f.dog?.64:.93)}
        if(k===1 && f.dog && !f.hit) f.dog.stun=2.25
        break
      }
      case 'call': {
        if(f.worker && !live(f.worker)) break
        const worker=f.worker||prop(e,f,'workers',.024,19)
        if(!worker) break
        Object.assign(worker,f.to)
        const unit=prop(e,at(f.to,angle(f.to,e)+pi/2,74),'machines',.035,25)
        if(unit) unit.stock=0
        sound(e,'forge')
        break
      }
      case 'rail':
        G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,'#ff9158',f.r*2)
        if(G.Combat.segment(f,f.to,p,f.r*2)) hit(e,p,f.gun?.walking?.65:.9)
        break
      case 'weld':
        if(!f.spoiled && live(f.unit) && f.unit.loaded) {
          f.unit.walking=true;f.unit.loaded=false
          sound(e,'forge')
        }
        break
      case 'north':well(e,p,f,dt);break
    }
  }
  function tick(e,p,dt) {
    if(e.dex===229) hunt(e,p,dt)
    if(e.dex===230) forge(e,p,dt)
    if(e.dex===231 && first(231)===e && (sky().left-=dt)<=1e-9) advance()
  }
  function dismiss(e,st) {
    if(e.dex===228) e.pile=null
    if(e.dex===229 && !first(229)) st.scent=null
    if(e.dex===230) e.scrap=[]
    if(e.dex===231 && !first(231)) st.aperture=null
  }
  const labels={banquet:'BRIAR BANQUET',pounce:'LOW POUNCE',call:'HAMMER CALL',
    rail:'RIVET BATTERY',north:'FALLING NORTH'}
  function cue(e) {
    const f=e.marks?.find(m=>m.rite && m.t>=-m.wind)
    if(!f) return e.stalking?'STALKING':''
    if(f.rite==='bow') return f.fired?'LAST INVITATION':'COURTESY BOW'
    if(f.rite==='flank') return e.pattern==='ringQuarry'?'RING THE QUARRY':'SCENT CUT'
    if(f.rite==='weld') return f.spoiled?'WELD BROKEN':'WALKING FOUNDRY'
    if(f.rite==='belt') return f.reverse?'ECLIPSE TURN':'HOLLOW ORBIT'
    return labels[f.rite]
  }
  return {patterns,tick,update,dismiss,cue,transmute,shed,weakness,elements,rocks,stalk}
})()
