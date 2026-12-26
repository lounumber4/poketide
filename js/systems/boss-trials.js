// Persistent fixtures belong to their caster. Count reservations across all
// live echoes, including wind-ups, before spending a shared warning slot.
G.BossTrials=(()=>{
  const pi=Math.PI,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const live=o=>o && !o.dead && !o.retired
  const casters=dex=>G.EnemyMgr.list.filter(b=>b.signature && b.dex===dex && live(b))
  const count=(dex,fn)=>casters(dex).reduce((n,b)=>n+fn(b),0)
  const busy=(e,...kinds)=>casters(e.dex).some(b=>b.marks.some(m=>kinds.includes(m.rite)))
  const pos=({x,y})=>({x,y})
  const hit=(e,p,k,effect)=>G.BossCombat.strike(e,p,e.damage*k,effect)
  const caps={pools:2,pairs:2,beads:4,force:92}
  const sound=(e,beat)=>G.Audio.rite(e.dex,beat)
  // Test the intervening floor as well as the destination. A gap across
  // a blocked tile isn't usable from the runner's side of the obstacle.
  function path(p,q) {
    if(p.hover) return true
    const n=Math.ceil(dist(p,q)/6)
    for(let i=1;i<=n;i++)
      if(!G.World.floor(G.U.lerp(p.x,q.x,i/n),G.U.lerp(p.y,q.y,i/n))) return false
    return true
  }

  // One parent becomes the first half. Fusion reuses that same body, never
  // calls the split code again, and cannot mint a kill, drop or corpse.
  function distill(e,f) {
    const brews=e.brews??=[]
    if(count(224,b=>b.brews?.length||0)>=caps.pairs) return
    const mass=e.maxHp*.032
    const a=G.BossRites.recruit(e,f,'oozes',156,mass,80,1.35)
    if(!a) return
    a.rising=f.wind+.01
    f.brew={a,mass,pending:f,left:14,touch:0}
    brews.push(f.brew)
  }
  function split(e,f) {
    const q=f.brew
    if(!q || !live(q.a)) return
    const {a,mass}=q
    q.pending=null
    const hp=a.hp*.375
    const b=G.BossRites.recruit(e,f.ends[1],'oozes',156,hp,80,.82)
    if(!b) {q.fused=true;return}
    q.b=b
    for(const [i,o] of [a,b].entries()) {
      Object.assign(o,f.ends[i],{hp,maxHp:mass*.375,trailHp:0,rising:.3})
      o.resize(.82)
    }
    sound(e,'bubble')
  }
  function brewTick(e,p,dt) {
    for(let i=(e.brews?.length||0)-1;i>=0;i--) {
      const q=e.brews[i],{a,b}=q
      if((q.left-=dt)<=0 || q.pending && !e.marks.includes(q.pending)) {
        for(const o of [a,b]) if(live(o)) o.die(null,false)
      }
      if(!live(a) && !live(b)) {e.brews.splice(i,1);continue}
      if(q.pending || q.fused) continue
      if(!live(a) || !live(b)) {
        const last=live(a)?a:b
        const safe=e.springs??=[]
        if(count(224,o=>o.springs?.length||0)<2) safe.push({...pos(last),left:12,r:54})
        last.die(null,false)
        e.brews.splice(i,1)
        sound(e,'pop')
        continue
      }
      const draw=(q.draw??0)>0
      if(draw) q.draw-=dt
      for(const half of [a,b]) {
        const mate=half===a?b:a
        // Lure a nearby half off course. The reversing current temporarily
        // overpowers the lure. Roots and ordinary projectile knockback work.
        half.brewTarget=!draw && dist(half,p)<80?p:mate
        half.brewSpeed=draw?146:half.brewTarget===p?93:46
      }
      q.touch=dist(a,b)<=a.r+b.r+2?q.touch+dt:0
      if(q.touch+1e-9>=.75) {
        q.fused=true
        a.brewTarget=null
        a.maxHp=q.mass
        a.hp=Math.min(q.mass,a.hp+b.hp+q.mass*.25)
        a.resize(1.35)
        b.die(null,false)
        sound(e,'bubble')
      }
    }
    for(let i=(e.springs?.length||0)-1;i>=0;i--)
      if((e.springs[i].left-=dt)<=0) e.springs.splice(i,1)
    for(let i=(e.pools?.length||0)-1;i>=0;i--) {
      const z=e.pools[i]
      if((z.left-=dt)<=0) {e.pools.splice(i,1);continue}
      z.x+=z.dx*dt;z.y+=z.dy*dt
      if((z.next-=dt)>0 || dist(z,p)>z.r+p.r || G.Game.st.landing) continue
      if(casters(224).some(b=>b.springs?.some(s=>dist(p,s)<=s.r))) continue
      z.next=1.55
      hit(e,p,.26,'poison')
      if(e.dead) return
    }
  }

  // Called exactly once from the ordinary credited-death path, after the
  // Ash Bell gets first refusal and before the swamp queues a return.
  function claim(o) {
    let total=0,nearest,d=Infinity
    for(const b of G.EnemyMgr.list) {
      if(b.dex!==225 || !b.signature || b.encounter || !live(b)) continue
      total+=(b.beads?.length||0)+(b.charges||0)
      const gap=dist(b,o)
      if(gap<d) {nearest=b;d=gap}
    }
    if(!nearest || total>=caps.beads) return false
    const beads=nearest.beads??=[]
    beads.push({...pos(o),age:0})
    sound(nearest,'chain'+(total+1))
    return true
  }
  function collect(e,p,dt) {
    const list=e.beads
    if(!list?.length) return
    const calling=e.marks.some(m=>m.rite==='roll' && m.t+dt<0)
    for(let i=list.length-1;i>=0;i--) {
      const q=list[i]
      q.age=Math.min(2,q.age+dt)
      if(G.Combat.segment(q,e,p,13)) {
        list.splice(i,1)
        sound(e,'snap')
        G.FX.impact.ring(p.x,p.y,6,45,'#dbacff',.3,4)
      } else if(!calling && q.age>=2-1e-9) {
        list.splice(i,1)
        e.charges=(e.charges||0)+1
        sound(e,'chain'+e.charges)
      }
    }
  }
  function cut(e,p,f) {
    const delta=Math.atan2(p.y-f.y,p.x-f.x)-f.aim
    if(dist(f,p)<=f.r+p.r && Math.cos(delta)>=Math.cos(f.span/2)) hit(e,p,f.returning?.7:1)
    e.charges=0
    sound(e,'scrape')
    G.FX.impact.ring(f.x,f.y,12,85,'#dbacff',.28,3)
  }

  // The same curved distance function drives both foam edges and collision.
  // A single pass has two segments separated by exactly 72 open world units.
  const curl=y=>y*y*.00086
  const front=f=>f.t*227
  function wall(e,p,f) {
    if(f.t < -f.wind || f.hit) return
    const x=p.x-f.x,y=p.y-f.y
    const across=y*f.cos-x*f.sin,along=x*f.cos+y*f.sin
    if(Math.abs(across)<=36 || Math.abs(across)>f.r) return
    if(Math.abs(along-front(f)-curl(across))<=14+p.r) {
      f.hit=true
      hit(e,p,.84,'frost')
    }
  }
  function pull(e,p,f,dt) {
    const d=dist(f,p)
    if(d<=f.eye || d>f.r || G.Game.st.landing || G.Wilderness.guards(e) || G.BossItems.is(p,'keel')) return
    const x=(f.x-p.x)/d,y=(f.y-p.y)/d
    const t=p.steering
    const steer=t==null?0:(y*Math.cos(t)-x*Math.sin(t))*f.sign
    f.drift=G.U.clamp(f.drift+dt*(steer>.55?1.6:-1),0,1)
    const radial=Math.min(62,(d-f.eye)*3),side=-(21+46*f.drift)*f.sign
    const k=dt*Math.min(1,caps.force/Math.hypot(radial,side))
    G.World.move(p,(x*radial-y*side)*k,(y*radial+x*side)*k)
  }

  // Only input can write a heading. Ignore displacement from knockback,
  // currents, auto-dashes and camera motion. Echoes read one shared history.
  const quarter=a=>Math.floor((a+pi*2+pi/4)/(pi/2))%4
  function turn(last,a) {return last!=null && Math.cos(a-last)<=1e-8}
  function remember(p,dt) {
    const st=G.Game.st
    const h=st.writ??={samples:[],idle:0,time:0,pips:0}
    const a=p.steering
    if(a==null) {
      h.time=0
      if((h.idle+=dt)>=1.2-1e-9) {
        h.q=h.samples.at(-1)??h.q??0
        h.pips=2
      }
      return
    }
    const q=quarter(a)
    h.idle=0
    if(turn(h.angle,a)) {
      h.pips=Math.max(0,h.pips-1)
      h.time=0
      h.angle=a
      h.samples.splice(0,2,q)
      G.Audio.rite(227,'quarter'+q)
      return
    }
    if((h.time+=dt)<.6-1e-9) return
    h.time=0
    h.angle=a
    if(h.samples.length===2) h.samples.shift()
    h.samples.push(q)
    if(h.samples.length===2 && h.samples[0]===q) {
      if(h.pips<2 || h.q!==q) G.Audio.rite(227,'quarter'+q)
      h.q=q;h.pips=2
    } else if(h.pips<2) {h.q=q;h.pips=1}
  }
  function judge(e,p,f) {
    if(f.q==null || dist(f,p)<=f.inner || dist(f,p)>f.r) return
    if(quarter(Math.atan2(p.y-f.y,p.x-f.x))===f.q) hit(e,p,.93)
  }

  function patterns({mark,step}) {
    function rite(e,kind,at,r,wind,fields={}) {
      const f=mark(e,at,r,{power:0,rite:kind,wind,duration:0,...fields})
      if(f && !f.delay) sound(e,kind)
      return f
    }
    function cleave(e,p,a) {
      if(busy(e,'cleave')) return
      const span=(108+18*(e.charges||0))*pi/180
      rite(e,'cleave',e,338,1.6,{aim:a,span,planted:true,duration:e.phase===2?.95:0})
    }
    function gate(e,p,a,delay=0) {
      if(busy(e,'gate')) return
      rite(e,'gate',p,274,1.5,{delay,aim:a,cos:Math.cos(a),sin:Math.sin(a),duration:1.1})
    }
    function breach(e,p,a,delay=0) {
      if(busy(e,'breach') || !delay && busy(e,'eye')) return
      const from=e.oldEye||pos(p)
      const end=step(from,a,112)
      rite(e,'breach',end,72,1.3,{from,delay})
    }
    function writ(e,p,a) {
      if(busy(e,'writ','witness')) return
      const h=G.Game.st.writ
      const q=h?.pips===2?h.q:null
      const heading=(q??quarter(a))*pi/2
      const center=step(p,heading,-82)
      // At a blocked center leave the runner already in the safe disk.
      if(!path(p,center)) Object.assign(center,pos(p))
      const narrow=e.pattern==='narrowAppeal',wind=narrow?1.8:1.4
      const f=rite(e,'writ',center,228,wind,{q,narrow,inner:narrow?114:36})
      if(!f || q==null || e.phase!==2) return
      const other=h.samples.find(n=>n!==q)??(q+1)%4
      rite(e,'witness',center,f.r,1,{q:other,inner:36,delay:wind})
    }
    function tiltedVat(e,p,a) {
      if(count(224,b=>(b.pools?.length||0)+b.marks.filter(f=>f.rite==='vat').length)>=caps.pools) return
      e.pours=(e.pours||0)+1
      const dir=a+(e.pours%2?1:-1)*1.13
      const clear=[pi,pi/2,-pi/2].some(turn=>path(p,step(p,dir+turn,100)))
      rite(e,'vat',clear?p:step(p,dir,112),57,1.2,{dx:Math.cos(dir)*27,dy:Math.sin(dir)*27})
    }
    return {
      tiltedVat,
      bitterDistillate(e,p,a) {
        const center=step(p,a,-46)
        const ends=[-1,1].map(s=>step(center,a+pi/2,s*111))
        const f=rite(e,'split',center,29,1,{ends})
        if(f) distill(e,f)
      },
      backwash(e,p,a) {
        const f=rite(e,'wash',p,105,1.4)
        if(!e.pools?.length && f) tiltedVat(e,p,a)
      },
      rollCall(e) {rite(e,'roll',e,78,1.2)},
      finalAccount:cleave,counterweight:cleave,
      sounding(e,p,a) {
        if(busy(e,'eye','gate','breach')) return
        const eye=step(p,a+pi/2,104)
        if(!path(p,eye)) Object.assign(eye,pos(p))
        // Slide along the wall's travel axis. Even at the far end of the
        // slide the original center stays inside the eye and the gate.
        const end=step(eye,a,32)
        if(!p.hover && !path(eye,end)) Object.assign(end,pos(eye))
        const f=rite(e,'eye',eye,248,1.4,{eye:48,sign:e.spin||1,drift:0,duration:3,start:eye,end})
        if(!f) return
        e.oldEye=end
        gate(e,eye,a,1.4)
        if(e.phase===2) breach(e,p,a,3.1)
      },
      breakerGate(e,p,a) {
        const gap=step(p,a+pi/2,65)
        gate(e,path(p,gap)?gap:p,a)
      },
      belowKeel(e,p,a) {breach(e,p,a)},
      firstWrit:writ,narrowAppeal:writ,secondWitness:writ
    }
  }
  function tick(e,p,dt) {
    if(e.dex===224) brewTick(e,p,dt)
    if(e.dex===225) collect(e,p,dt)
    if(e.dex===227 && G.EnemyMgr.list.find(b=>b.dex===227 && b.signature && live(b))===e) remember(p,dt)
  }
  function update(e,p,f,dt) {
    if(f.t < -f.wind) return
    if(f.delay && f.t-dt < -f.wind) sound(e,f.rite==='witness'?'quarter'+f.q:f.rite)
    if(f.rite==='gate') return wall(e,p,f)
    if(f.rite==='writ' && f.narrow) f.inner=114-84*Math.min(1,1+f.t/f.wind)
    if(f.t<0) return
    if(f.rite==='eye') {
      if(!f.fired) sound(e,'surf')
      const t=Math.min(1,f.t/f.duration)
      f.x=G.U.lerp(f.start.x,f.end.x,t)
      f.y=G.U.lerp(f.start.y,f.end.y,t)
      if(f.t<f.duration && !f.released) pull(e,p,f,dt)
      return
    }
    if(f.rite==='cleave') {
      if(!f.fired) {
        cut(e,p,f)
        if(f.duration) {
          f.returning=true
          f.span=pi/4
          f.wind=.95
          sound(e,'return')
        }
      } else if(f.t>=f.duration) cut(e,p,f)
      return
    }
    if(f.fired) return
    switch(f.rite) {
      case 'vat': {
        const pools=e.pools??=[]
        pools.push({...pos(f),dx:f.dx,dy:f.dy,r:f.r,left:8,next:0})
        sound(e,'pop')
        break
      }
      case 'split':split(e,f);break
      case 'wash':
        for(const z of e.pools||[]) {z.dx*=-1;z.dy*=-1}
        for(const q of e.brews||[]) q.draw=1.6
        sound(e,'bubble')
        break
      case 'roll':sound(e,'chain'+Math.max(1,e.charges||0));break
      case 'breach':
        for(const m of e.marks) if(m.rite==='eye') m.released=true
        e.spin=-(e.spin||1)
        e.x=f.x;e.y=f.y
        G.FX.impact.ring(f.x,f.y,7,f.r,'#a4f7ff',.38,6)
        sound(e,'surf')
        if(dist(p,f)<=p.r+f.r) hit(e,p,1.05,'frost')
        break
      case 'writ':case 'witness':
        if(f.q!=null) {
          judge(e,p,f)
          sound(e,'gavel')
          G.FX.impact.ring(f.x,f.y,f.inner,f.r,'#ffda74',.31,5)
        }
        break
    }
  }
  function dismiss(e,st) {
    if(e.dex===224) {e.pools=[];e.brews=[];e.springs=[]}
    if(e.dex===225) {e.beads=[];e.charges=0}
    if(e.dex===227 && !casters(227).length) st.writ=null
  }
  const labels={vat:'TILTED VAT',split:'BITTER DISTILLATE',wash:'BACKWASH',roll:'ROLL CALL',
    cleave:'FINAL ACCOUNT',eye:'SOUNDING',gate:'BREAKER GATE',breach:'BELOW THE KEEL',witness:'SECOND WITNESS'}
  function cue(e) {
    const f=e.marks?.findLast(m=>m.rite && m.t>=-m.wind)
    if(!f) return ''
    if(f.returning) return 'COUNTERWEIGHT'
    if(f.rite==='writ') return f.q==null?'CLEAR WRIT':f.narrow?'NARROW APPEAL':'FIRST WRIT'
    return labels[f.rite]
  }
  return {patterns,claim,tick,update,cue,dismiss,caps,front,curl,turn}
})()
