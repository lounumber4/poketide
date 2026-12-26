// Props participate in nearest-target and piercing queries, but never walk,
// deal contact damage, cast a native spell, or create loot on their own.
G.BossDuels=(()=>{
  const tau=Math.PI*2
  const live=o=>!o.dead && !o.retired
  const owned=e=>(e.retinue||[]).filter(live)
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
  const pos=({x,y})=>({x,y})
  const at=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d})
  const labels={step:'SPLIT STEP',wake:'CROSSED WAKE',glass:'GLASS RIPOSTE',
    wheel:'LOCKWHEEL',mend:'MENDING PROCESSION',reverse:'COUNTERMARCH',
    thunder:'QUIET THUNDER',ice:'FROST SCRIPT',ember:'CINDER SEAL',
    ridge:'RIDGE RISE',root:'ROOT OF STONE',scree:'SCREE RUN',
    colors:'RAISE COLORS',lance:'PROCESSIONAL LANCE',join:'JOINING DAY'}
  function cue(e) {
    const f=e.marks?.find(m=>m.rite && m.t>=-m.wind)
    return labels[f?.rite] || ({pearlThrust:'PEARL THRUST',copperFork:'COPPER FORK'})[e.pattern] || ''
  }
  function prop(e,q,kind,hp,r) {
    const a=G.BossRites.recruit(e,q,kind,e.dex,hp,1,1)
    if(a) Object.assign(a,{fixture:true,r,bodyH:kind==='mirrors'?e.bodyH:58,rising:0})
    return a
  }
  function stagger(e,label) {
    e.marks.length=0
    e.pendingFan=e.figure=e.dash=null
    e.shotTime=0
    G.BossCombat.recover(e)
    G.FX.callout(e.x,e.y-e.bodyH,label,'#baffde')
    G.Audio.rite(e.dex,'break')
  }
  function exchange(e,copy) {
    if(!copy || !live(copy)) return
    const from=pos(e)
    Object.assign(e,pos(copy))
    Object.assign(copy,from)
    G.Audio.rite(219,'step')
  }
  function reflect(e,p,a) {
    const twins=owned(e)
    for(const side of [-1,1].slice(twins.length)) {
      const q=at(p,a+side*1.24,211)
      const t=prop(e,q,'mirrors',1,e.r*.86)
      if(t) twins.push(t)
    }
    e.silver=e.maxHp*.023
    return twins
  }
  function riposte(e,p) {
    if(!e.pendingFan || e.exposed || G.BossCombat.zones(e)>0) return
    const from=e.pendingFan
    e.pendingFan=null
    e.attacking=true
    for(const i of [-1,0,1]) {
      const a=angle(from,p)+i*.34
      G.BossCombat.mark(e,from,9,{rite:'glass',a,to:at(from,a,404),wind:.95,duration:0})
    }
    G.Audio.rite(219,'glass')
  }
  function orbit(e,dt) {
    const st=G.Game.st
    if(st.wheel && st.wheel!==e) return
    // An overlapping landing can retire a tablet without a credited break.
    // Rebuild the whole set so the cursor never points at a missing plate.
    if(e.wheel && owned(e).length!==4-e.wheel.next) {
      for(const o of owned(e)) o.die(null,false)
      e.wheel=null
      e.jam=e.age+2
    }
    if(!e.wheel && !(e.jam>e.age)) {
      if(G.EnemyMgr.list.length>117) return
      st.wheel=e
      e.wheel={a:-.42,dir:e.direction||1,next:1}
      for(let i=1;i<=3;i++) {
        const t=prop(e,e,'tablets',e.maxHp*.013,25)
        if(t) t.number=i
      }
    }
    const w=e.wheel
    if(!w) return
    w.a+=dt*w.dir*.76
    for(const t of owned(e)) {
      const a=w.a+(t.number-1)*tau/3
      t.x=e.x+Math.cos(a)*165
      t.y=e.y+Math.sin(a)*141-29
    }
  }
  // Only the lit plate admits damage. The first mistaken projectile stops
  // here, subsequent projectiles pass through the darkened plate.
  function deflect(t) {
    if(t.recruit!=='tablets' || t.number===t.leader.wheel?.next) return false
    if(t.darkUntil>t.leader.age) return true
    t.darkUntil=t.leader.age+.55
    G.Audio.rite(220,'wrong')
    G.FX.hostile.ring(t.x,t.y,7,32,'#ead096',.25,3)
    return true
  }
  function hit(e,n) {
    if(e.dex===219 && e.silver>0 && (e.silver-=n)<=0) {
      for(const t of owned(e)) t.stun=1.5
      stagger(e,'GUARD BROKEN')
    }
  }
  function broken(t,move) {
    const e=t.leader
    if(!live(e)) return
    if(t.recruit==='mirrors') {
      if(!(e.silver>0) || t.stun || move.mirrorVolley?.shattered || e.pendingFan) return
      if(move.mirrorVolley) move.mirrorVolley.shattered=true
      e.pendingFan=pos(t)
      riposte(e,G.Game.player)
    } else if(t.recruit==='tablets') {
      const w=e.wheel
      G.Audio.rite(220,'key'+w.next)
      if(++w.next>3) {
        e.wheel=null
        e.jam=e.age+6
        stagger(e,'JAMMED')
      }
    } else {
      if(e.marks.some(m=>m.rite==='lance') || e.dash?.lance) {
        e.dismounted=true
        e.anim.play('Hurt',{speed:.17})
        stagger(e,'DISMOUNTED')
      } else e.marks=e.marks.filter(m=>m.rite!=='join')
      gifts()
    }
  }
  function sky() {return G.Game.st.sky??={knots:0,travel:0}}
  function kill(q,p) {
    const b=G.EnemyMgr.list.find(o=>o.signature && !o.encounter && o.dex===221 && live(o))
    if(!b || dist(q,p)>85) return
    const s=sky()
    s.knots=Math.min(3,s.knots+1)
    s.travel=0
    s.last=pos(p)
    G.Audio.rite(221,'knot')
  }
  function track(p) {
    const s=sky()
    if(s.last && dist(p,s.last)>0) {
      s.direction=angle(s.last,p)
      s.travel+=dist(p,s.last)
      if(s.travel>=100) {
        s.knots=Math.max(0,s.knots-Math.floor(s.travel/100))
        s.travel%=100
      }
    }
    s.last=pos(p)
  }
  function plant(e,f) {
    if(owned(e).some(b=>b.sun===f.sun)) return
    const b=prop(e,f,'banners',e.maxHp*.022,23)
    if(b) {
      b.sun=f.sun
      G.Audio.rite(223,f.sun?'sun':'wind')
    }
  }
  function ordinary(o) {
    return live(o) && !o.boss && !o.miniBoss && !o.elite && !o.recruit && !o.leader &&
      !o.standard && !o.outrider && !o.grave && !o.carrier && !o.submerged
  }
  function gifts() {
    const list=G.EnemyMgr.list,flags=list.filter(o=>o.recruit==='banners' && live(o) && live(o.leader))
    const now=G.Game.st.time
    let count=0
    for(const o of list) {
      const sun=ordinary(o) && flags.find(b=>b.sun && dist(o,b)<=132)
      const wind=ordinary(o) && flags.find(b=>!b.sun && dist(o,b)<=132)
      if(!sun) {o.inSun=false;o.sunWard=false}
      if((sun || wind) && count<8) {
        count++
        if(sun && !o.inSun && !(now<o.sunReady)) o.sunWard=true
        o.tailwind=!!wind
      } else o.sunWard=o.tailwind=false
      o.inSun=!!sun
    }
  }
  function block(o) {
    if(o.pennant) {
      const d=o.pennant
      o.pennant=null
      if(d.clock<d.wardUntil&&!d.ended) {
        G.FX.hostile.ring(o.x,o.y,7,32,'#ffdf74',.25,3)
        return true
      }
    }
    if(!o.sunWard) return false
    o.sunWard=false
    o.sunReady=G.Game.st.time+3
    G.FX.hostile.ring(o.x,o.y,8,38,'#ffdf74',.25,4)
    return true
  }
  function patterns({mark,line,beams}) {
    function warn(e,q,r,rite,wind,opts={}) {
      return mark(e,q,r,{rite,wind,duration:0,planted:true,...opts})
    }
    function chain(e,p,a) {
      const s=sky(),direction=s.direction??a
      const end=at(p,direction,183)
      const links=[['thunder',p,52,1.1]]
      if(s.knots) links.push(['ice',at(p,direction,-42),19,1.2,end])
      if(s.knots>=2) links.push(['ember',end,74,1.4])
      if(e.phase===2 && s.knots===3) {links.reverse();s.knots--}
      let delay=0
      for(const [kind,q,r,wind,to] of links) {
        if(!warn(e,q,r,kind,wind,{delay,to})) break
        delay+=wind
      }
    }
    function colors(e,p,a) {
      const flags=owned(e)
      if(flags.length===2) {
        // Move the front with the runner. Old poles stay vulnerable until impact.
        for(const b of flags) warn(e,at(p,a+(b.sun?1.85:-1.85),148),26,'colors',1.3,{sun:b.sun,flag:b})
      } else for(const sun of [true,false]) if(!flags.some(b=>b.sun===sun))
        warn(e,at(p,a+(sun?1.85:-1.85),148),26,'colors',1.3,{sun})
    }
    return {
      splitStep(e,p,a) {
        const twins=reflect(e,p,a)
        for(const [i,t] of twins.entries()) warn(e,t,31,'step',1.2,{swap:i===0?t:null})
        if(!twins.length) warn(e,e,31,'step',1.2)
      },
      pearlThrust(e,p,a) {line(e,e,at(p,a,124),35,{wind:1.12,effect:'frost'})},
      crossedWake(e,p,a) {
        const [t]=reflect(e,p,a)
        const dest=q=>at(p,angle(q,p),154)
        const first=warn(e,e,26,'wake',1.4,{to:dest(e),actor:e,duration:.24})
        const other=t && warn(e,t,26,'wake',1.4,{to:dest(t),actor:t,duration:.24})
        if(other) first.partner=other
      },
      lockwheel(e,p,a) {
        orbit(e,0)
        if(G.Game.st.wheel!==e || !e.wheel) return line(e,e,p,32,{wind:1.1})
        warn(e,e,342,'wheel',1.1,{a:a-e.wheel.dir*tau/8,dir:e.wheel.dir,duration:1.12})
      },
      procession(e) {
        orbit(e,0)
        warn(e,e,156,'mend',2.4)
      },
      countermarch(e) {orbit(e,0);warn(e,e,165,'reverse',1.3)},
      quietThunder:chain,reverseScript:chain,
      copperFork(e,p,a) {beams(e,a,2,.53,39,{wind:1.15,effect:'flood'})},
      ...G.Cairns.patterns({mark,step:at}),
      raiseColors:colors,
      processionalLance(e,p,a) {
        const flag=owned(e).sort((x,y)=>dist(y,e)-dist(x,e))[0]
        if(!flag) return colors(e,p,a)
        warn(e,e,44,'lance',1.25,{to:pos(flag)})
      },
      joiningDay(e,p,a) {
        const [b,d]=owned(e)
        if(!d) return colors(e,p,a)
        warn(e,b,14,'join',1.6,{to:pos(d)})
      }
    }
  }
  function tick(e,p,dt) {
    if(e.dex===219) riposte(e,p)
    if(e.dex===220) orbit(e,dt)
    if(e.dex===221) track(p)
    if(e.dex===222) G.Cairns.tick(e,p,dt)
    if(e.dex===223 && !e.exposed) e.dismounted=false
  }
  function update(e,p,f) {
    const k=f.rite
    if(f.t < -f.wind) return
    if(!f.cued) {
      f.cued=true
      G.Audio.rite(e.dex,k)
    }
    if(k==='wake' && f.t>=-.72 && f.partner) {
      const t=f.partner.actor
      if(live(t) && e.marks.includes(f.partner)) {
        exchange(e,t)
        f.actor=t
        f.partner.actor=e
      }
      f.partner=null
    }
    if(f.t<0) return
    if(k==='wheel') {
      f.ray=f.a+f.dir*tau/4*Math.min(1,f.t/f.duration)
      if(!f.hit && G.Combat.segment(f,at(f,f.ray,f.r),p,30)) {
        f.hit=true
        G.BossCombat.strike(e,p,e.damage*.87,'push')
      }
      return
    }
    if(k==='wake' && live(f.actor)) {
      const u=Math.min(1,f.t/f.duration)
      f.actor.x=G.U.lerp(f.x,f.to.x,u)
      f.actor.y=G.U.lerp(f.y,f.to.y,u)
    }
    if(f.fired) return
    if(k==='step') exchange(e,f.swap)
    if(k==='wake') {
      G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,'#81eaff',32)
      if(G.Combat.segment(f,f.to,p,2*f.r)) G.BossCombat.strike(e,p,e.damage*.93,'frost')
    }
    if(k==='glass' && G.Projectiles.all().filter(q=>q.splinter && q.life>0).length<6) {
      G.Projectiles.spawn({...pos(f),boss:e,splinter:true,friendly:false,r:9,
        vx:Math.cos(f.a)*285,vy:Math.sin(f.a)*285,life:1.42,dmg:e.damage*.62,color:'#9cfaff'})
      e.shotTime=1.43
    }
    if(k==='reverse') {
      e.direction=-(e.direction||1)
      if(e.wheel) e.wheel.dir=e.direction
    }
    if(k==='mend' && e.wheel) {
      e.hp=Math.min(e.maxHp,e.hp+owned(e).length*e.maxHp*.02)
      G.FX.hostile.ring(e.x,e.y,156,12,'#ffe499',.45,5)
    }
    if(['thunder','ice','ember'].includes(k)) {
      const col=k==='thunder'?'#99baff':k==='ice'?'#acffff':'#ff874d'
      if(f.to) G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,col,2*f.r)
      else G.FX.impact.ring(f.x,f.y,5,f.r,col,.4,8)
      if(G.BossEncounter.covers(f,p)) G.BossCombat.strike(e,p,e.damage*.82,k==='ice'?'frost':'push')
    }
    if(e.dex===222) G.Cairns.fire(e,p,f)
    if(k==='colors') {
      if(f.flag) {if(live(f.flag)) Object.assign(f.flag,pos(f))}
      else plant(e,f)
      gifts()
    }
    if(k==='join') {
      for(const b of owned(e)) b.sun=!b.sun
      gifts()
    }
    if(k==='lance') e.dash={from:f,to:f.to,t:0,chain:1,lance:true}
  }
  function dismiss(e,st) {
    if(st.wheel===e) st.wheel=null
    if(e.dex===221 && !G.EnemyMgr.list.some(b=>b!==e && live(b) && b.signature && b.dex===221)) st.sky=null
    if(e.dex===222) G.Cairns.dismiss(e)
    if(e.dex===223) gifts()
    e.wheel=null
    e.pendingFan=null
  }
  return {patterns,tick,update,cue,owned,kill,deflect,broken,hit,gifts,block,dismiss}
})()
