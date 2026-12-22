// Boss-owned timelines keep delayed strikes, charges and impact geometry together.
// Each mark freezes its aim when announced. Death removes every pending mark.
G.BossCombat = (() => {
  const TAU=Math.PI*2, point=({x,y})=>({x,y})
  const step=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d})
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y)
  function init(e,slot) {
    e.signature=G.Bosses[e.dex]
    e.accent=G.U.TYPE_COLOR[e.signature.color.toLowerCase()]
    Object.assign(e,{slot,phase:1,index:0,cool:.95,age:0,lock:0,marks:[],trail:1,pressure:0})
  }
  // Diminishing returns for clustered hits. One large strike and many pellets
  // of the same total strength spend the same amount of the burst allowance.
  function mitigate(e,n) {
    const capacity=e.maxHp*.075
    const dealt=(capacity-e.pressure)*-Math.expm1(-n/capacity)
    e.pressure+=dealt
    return dealt
  }
  function enter(e) {
    G.FX.ring(e.x,e.y,18,160,e.accent,.8,5)
    G.FX.shake(6,e.x-G.Game.player.x,e.y-G.Game.player.y)
    G.Audio.bossEntrance()
  }
  function shift(e,pl) {
    if(e.phase!==1 || e.hp>e.maxHp*e.signature.threshold) return
    e.phase=2
    e.index=0
    e.marks.length=0
    e.dash=null
    e.lock=0
    e.marching=e.dex===63
    G.FX.ring(e.x,e.y,15,135,e.accent,.55,6)
    G.FX.shake(7,e.x-pl.x,e.y-pl.y)
    G.FX.callout(e.x,e.y-e.bodyH,'PHASE II',e.accent)
    G.Audio.bossPhase()
    cast(e,pl)
  }
  function reward(e) {
    const st=G.Game.st
    st.rewards.push(e.c.name)
    for(let i=0;i<10;i++) {
      const p=step(e,i*TAU/10,42+i%2*22)
      st.drops.push({...p,bonus:true,value:e.xp*.025})
      if(i%3===0) G.FX.sheet(p.x,p.y-38,'s3-boss-firework')
    }
    G.FX.ring(e.x,e.y,12,144,e.accent,.65,5)
    G.FX.shake(7,e.x-G.Game.player.x,e.y-G.Game.player.y)
    G.Audio.bossDefeat()
  }
  function strike(e,pl,damage,effect) {
    if(!pl.hurt(damage,null,e)) return
    if(effect==='frost') pl.chill=1.75
    if(effect==='poison') {pl.venom=2.5; pl.venomRate=e.damage*.12}
    if(effect==='drain') {
      e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.025)
      G.FX.line(pl.x,pl.y,e.x,e.y-32,'#ff668d',7)
    }
    if(effect==='push'||effect==='pull') {
      const [u,v]=G.U.norm(pl.x-e.x,pl.y-e.y), force=effect==='push'?690:-410
      pl.vx+=force*u; pl.vy+=force*v
    }
  }
  function mark(e,from,r,opts={}) {
    const wind=opts.wind??(e.phase===2?.76:.94)
    const f={...point(from),r,power:.86,...opts,wind,t:-wind-(opts.delay||0)}
    e.marks.push(f)
    return f
  }
  function line(e,from,to,width,opts) {return mark(e,from,width/2,{to,...opts})}
  function burst(e,from,a,n,span,opts={}) {
    for(let i=0;i<n;i++){
      const dir=a+(i-(n-1)/2)*span/(span===TAU?n:Math.max(1,n-1))
      const speed=(opts.speed||163)*(e.phase===2?1.15:1)
      G.Projectiles.spawn({...point(from),boss:e,friendly:false,oa:dir,
        vx:Math.cos(dir)*speed,vy:Math.sin(dir)*speed,r:opts.r||7,life:opts.life||3.25,
        dmg:e.damage*.63,color:e.accent,effect:opts.effect,turn:opts.turn,gravity:opts.gravity})
    }
  }
  function volley(e,a,n,span,opts={}) {
    const p=point(e)
    const fire=()=>burst(e,p,a,n,span,opts)
    const warning={delay:opts.delay,wind:opts.wind,fire,power:0}
    if(span===TAU) mark(e,p,48,warning)
    else mark(e,p,112,{...warning,aim:a,span:Math.max(.12,span)})
  }
  function beams(e,a,n,spread,width,opts={}) {
    for(let i=0;i<n;i++){
      const dir=a+(i-(n-1)/2)*spread
      line(e,e,step(e,dir,440),width,{...opts,delay:i*(opts.interval||0)})
    }
  }
  function wave(e,r,opts={}) {
    mark(e,e,r,{wave:true,duration:r/208,power:.93,...opts})
  }
  function dive(e,pl,{leap=false,trail=false,chain=1}={}) {
    const a=angle(e,pl), to=step(e,a,Math.min(435,dist(e,pl)+54))
    line(e,e,to,42,{wind:e.phase===2?.63:.88,power:0,fire:f=>{
      e.dash={from:f,to,t:0,leap,chain,hit:false}
      if(trail) for(let i=0;i<6;i++)
        mark(e,step(f,a,dist(f,to)*i/6),31,{wind:.42,duration:2.3,power:.48})
    }})
  }
  function reinforcements(e,wolves) {
    const n=e.phase===2?5:3
    for(let i=0;i<n;i++){
      const pos=step(e,TAU*i/n+e.age,104)
      mark(e,pos,24,{power:0,delay:i*(e.phase===2?.09:.22),fire:()=>{
        const ally=G.Spawner.summon(e,wolves?67+i%2:[38,44,39][i%3],pos.x,pos.y)
        if(ally && wolves && e.phase===2) {ally.speed*=1.3;ally.howled=true}
      }})
    }
  }
  function cluster(e,pl,n,r,d,opts={}) {
    for(let i=0;i<n;i++){
      const p=i?step(pl,i*2.4+e.age,d*Math.sqrt(i)):pl
      mark(e,p,r,{delay:i*.16,fall:true,...opts})
    }
  }
  // The first entry of the second cycle is also the immediate half-health response.
  const patterns={
    thornSweep(e,pl,a){
      for(let i=-1;i<=1;i++) volley(e,a+i*.38,5,1.1,{delay:(i+1)*.24})
    },
    scales(e){
      const rapid=e.phase===2
      mark(e,e,82,{fire:()=>{
        e.shield=rapid?1.5:1.1
        e.regen=rapid?2:1.3
      }})
    },
    splitBurst(e,pl,a){
      e.regen=2
      for(let i=-1;i<=1;i++) volley(e,a+i*1.05,6,.77,{turn:i*.22})
    },
    cross(e,pl,a){beams(e,a+Math.PI/4,4,TAU/4,34)},
    bastion(e){
      mark(e,e,148,{power:.55,fire:()=>{
        for(const ally of G.EnemyMgr.queryCircle(e.x,e.y,148)) ally.shield=2.2
      }})
    },
    judgment(e,pl){cluster(e,pl,5,54,84,{inner:16}); wave(e,185)},
    dive(e,pl){dive(e,pl)},
    feathers(e,pl,a){beams(e,a,2,.24,32)},
    vortex(e){wave(e,240,{effect:'push'}); volley(e,0,10,TAU,{turn:.8})},
    twinDive(e,pl){dive(e,pl,{chain:2})},
    runes(e,pl,a){beams(e,a,5,.28,26,{interval:.19})},
    frostNova(e){wave(e,235,{effect:'frost'}); volley(e,0,9,TAU,{effect:'frost'})},
    mandala(e,pl,a){
      for(let i=0;i<4;i++) volley(e,a+i*TAU/32,8,TAU,{delay:i*.28,turn:.36,speed:130})
    },
    lightning(e,pl){
      for(let i=0;i<3;i++) mark(e,{x:pl.x+(pl.motion?.x||0)*i*.33,y:pl.y+(pl.motion?.y||0)*i*.33},
        48,{fall:true,delay:i*.28})
    },
    cyclone(e,pl,a){
      for(let i=0;i<4;i++) volley(e,a+i*.43,5,TAU,{delay:i*.25,turn:.7})
    },
    tempest(e,pl,a){
      for(const side of [-1,1]) mark(e,step(pl,a+Math.PI/2,side*49),74,{fall:true,duration:1.1})
      mark(e,step(pl,a+.65,166),36,{power:0,fire:f=>{e.x=f.x;e.y=f.y}})
    },
    raise(e){reinforcements(e,false)},
    mire(e,pl){cluster(e,pl,3,58,86,{duration:3.5,effect:'poison',power:.55,fall:false})},
    soulDrain(e){wave(e,270,{effect:'drain'})},
    bloodLance(e,pl,a){beams(e,a,1,0,38,{effect:'drain'})},
    bats(e,pl,a){
      for(let i=0;i<5;i++) volley(e,a+i*.45,4,TAU,{delay:i*.21,turn:-.65,r:9})
    },
    ambush(e,pl){dive(e,pl)},
    siphon(e){wave(e,225,{effect:'drain'});volley(e,0,12,TAU,{effect:'drain'})},
    breath(e,pl,a){
      for(let i=-2;i<=2;i++) volley(e,a+i*.29,5,.55,{delay:(i+2)*.16,speed:215,life:1.4,r:10})
    },
    bombs(e,pl){cluster(e,pl,4,53,63)},
    meteors(e,pl){cluster(e,pl,8,61,70,{power:1.08})},
    scorch(e){mark(e,e,192,{inner:125,duration:2.8,power:.65});wave(e,220)},
    salvo(e,pl,a){
      const fast=e.phase===2
      for(let i=0;i<(fast?4:3);i++) volley(e,a+.12*(i%2),3,.42,{delay:i*(fast?.18:.34),speed:245})
    },
    fireDive(e,pl){dive(e,pl,{trail:true})},
    rebirth(e){
      e.shield=2.4
      G.FX.dmgText(e.x,e.y-e.bodyH,'Rebirth Flare',e.accent)
      wave(e,240);volley(e,0,16,TAU)
    },
    slam(e){mark(e,e,136,{wind:1.18,power:1.1,effect:'push'});wave(e,248,{delay:.44})},
    venom(e,pl,a){
      for(let i=-1;i<=1;i++) volley(e,a+i*.54,6,1.38,{delay:(i+1)*.28,effect:'poison'})
    },
    twinQuake(e){wave(e,290);wave(e,290,{delay:.84})},
    pack(e){reinforcements(e,true)},
    fangs(e,pl,a){volley(e,a,11,2.6,{speed:210})},
    leap(e,pl){dive(e,pl,{leap:true})},
    howl(e){
      mark(e,e,108,{fire:()=>{
        for(const wolf of G.EnemyMgr.list) if(wolf.leader===e && !wolf.howled){
          wolf.speed*=1.3; wolf.howled=true
          G.FX.ring(wolf.x,wolf.y,4,35,e.accent)
        }
      }})
      reinforcements(e,true)
    },
    leapChain(e,pl){dive(e,pl,{leap:true,chain:3})},
    rails(e,pl,a){
      for(const side of [-1,1]){
        const start=step(e,a+TAU/4,side*26)
        line(e,start,step(start,a,480),34)
      }
    },
    gravity(e,pl,a){volley(e,a,6,TAU,{gravity:true,effect:'pull',r:11,life:4})},
    matrix(e,pl,a){beams(e,a+Math.PI/8,8,TAU/8,28)},
    shockwave(e){wave(e,315,{effect:'push'})},
    pillars(e,pl,a){
      for(let i=-2;i<=2;i++) mark(e,step(pl,a+TAU/4,i*65),48,{delay:(i+2)*.19,fall:true})
    },
    cosmic(e,pl,a){
      for(let i=0;i<3;i++) volley(e,a+i*.23,14,TAU,{delay:i*.38,turn:i%2?.25:-.25})
    },
    constellation(e,pl,a){
      for(let i=0;i<6;i++){
        const p=step(pl,a+i*TAU/5,i===5?0:104)
        mark(e,p,49,{drift:step({x:0,y:0},a+i,44),delay:i*.16,fall:true,duration:1.1})
      }
    },
    resonance(e){wave(e,310);wave(e,230,{delay:.83});volley(e,0,12,TAU,{delay:.42})}
  }
  function cast(e,pl) {
    const cycle=e.phase===1?e.signature.phase1:e.signature.phase2
    e.pattern=cycle[e.index++%cycle.length]
    if(e.pattern==='rebirth' && e.index>1) e.pattern=cycle[e.index++%cycle.length]
    e.anim.play('Attack')
    patterns[e.pattern](e,pl,angle(e,pl))
    const wind=Math.max(...e.marks.map(f=>-f.t))
    e.lock=wind
    e.cool=wind+(e.phase===1?1.95:1.23)
  }
  function speed(e,v,d) {
    if(e.dash || e.lock>0) return 0
    if(e.marching) return e.speed*1.42
    return v*(e.phase===2?1.22:1)*(d>390?1.55:1)
  }
  function update(e,pl,dt) {
    e.age+=dt
    e.pressure*=Math.exp(-1.15*dt)
    e.trail=G.U.damp(e.trail,e.hp/e.maxHp,2.3,dt)
    e.lock-=dt
    if(e.regen>0){
      e.regen-=dt
      e.hp=Math.min(e.maxHp,e.hp+dt*e.maxHp*(e.phase===2?.018:.009))
    }
    if(e.dash){
      const d=e.dash,k=Math.min(1,(d.t+=dt)/.28)
      e.x=G.U.lerp(d.from.x,d.to.x,k); e.y=G.U.lerp(d.from.y,d.to.y,k)
      if(!d.hit && dist(e,pl)<=pl.r+d.from.r) {strike(e,pl,e.damage); d.hit=true}
      if(k===1){
        e.dash=null
        if(d.chain>1) {
          dive(e,pl,{chain:d.chain-1,leap:d.leap})
          e.lock=.63; e.cool=Math.max(e.cool,2.1)
        }
      }
    }
    for(let i=e.marks.length-1;i>=0;i--){
      const f=e.marks[i]
      f.t+=dt
      if(f.t<0) continue
      if(!f.fired){
        f.fired=true
        f.fire?.(f)
        if(f.to) G.FX.line(f.x,f.y,f.to.x,f.to.y,e.accent,f.r*2)
        else if(!f.wave) G.FX.ring(f.x,f.y,6,f.r,e.accent,.34,4)
      }
      if(f.drift) {f.x+=f.drift.x*dt;f.y+=f.drift.y*dt}
      if(f.power && !(f.wave && f.hit)){
        const d=dist(f,pl)
        const hit=f.to?G.Combat.segment(f,f.to,pl,f.r*2):
          f.wave?Math.abs(d-f.r*f.t/f.duration)<=pl.r+7:
          d<=f.r+pl.r && d+pl.r>=(f.inner||0)
        if(hit) {strike(e,pl,e.damage*f.power,f.effect);f.hit=true}
      }
      if(f.t>=(f.duration||0)) e.marks.splice(i,1)
    }
  }
  function aura(c,e) {
    const r=e.r+(e.phase===2?17:8)
    G.FXMarker(c,e.x,e.y,r,e.accent)
    if(e.phase===2 || e.regen>0) {
      const a=G.Settings.get('reduceMotion')?0:e.age*1.8
      G.FXMarker(c,e.x,e.y,r+5+3*Math.sin(a*3),e.accent+'88')
      c.fillStyle=e.accent
      for(let i=0;i<8;i++) c.fillRect(e.x+Math.cos(a+i*TAU/8)*r-2,e.y+Math.sin(a+i*TAU/8)*r*.65-2,5,5)
    }
  }
  function draw(c) {
    c.save()
    for(const e of G.EnemyMgr.list){
      if(!e.signature || e.dead) continue
      for(const f of e.marks){
        if(f.t < -f.wind) continue
        const k=1+Math.min(f.t,0)/f.wind, col=f.power||f.to?'#ff6264':e.accent
        c.save()
        c.translate(f.x,f.y)
        if(f.to){
          c.rotate(angle(f,f.to))
          const w=dist(f,f.to)
          c.fillStyle=col+'33'; c.fillRect(0,-f.r,w,f.r*2)
          c.fillStyle=col+'73'; c.fillRect(0,-f.r,w*k,f.r*2)
          c.strokeStyle=col; c.lineWidth=2; c.strokeRect(0,-f.r,w,f.r*2)
          c.fillStyle='#fff1ce'; c.fillRect(0,-1,w*k,2)
        } else {
          const r=f.wave && f.t>=0?f.r*f.t/f.duration:f.r
          c.beginPath()
          if(f.span){
            c.moveTo(0,0);c.arc(0,0,r,f.aim-f.span/2,f.aim+f.span/2);c.closePath()
          } else {
            c.arc(0,0,r,0,TAU)
            if(f.inner){c.moveTo(f.inner,0);c.arc(0,0,f.inner,0,TAU,true)}
          }
          c.lineWidth=f.wave && f.t>=0?10:2
          c.strokeStyle=col; c.stroke()
          if(!f.wave || f.t<0) {
            c.fillStyle=col+(f.t<0?'24':'64');c.fill()
            c.save();c.clip()
            c.fillStyle=col+'3a'; c.beginPath(); c.arc(0,0,r*k,0,TAU); c.fill()
            c.restore()
          }
          if(!f.span) {
            c.beginPath(); c.arc(0,0,r,-TAU/4,TAU*(k-.25))
            c.strokeStyle='#fff1cd'; c.lineWidth=3; c.stroke()
          }
          if(f.fall && f.t<0) {
            c.fillStyle=e.accent
            c.fillRect(-2,-(1-k)*130-20,4,20)
            c.fillRect(-5,-(1-k)*130-8,10,6)
          }
        }
        c.restore()
      }
    }
    c.restore()
  }
  return {init,mitigate,enter,shift,cast,update,speed,strike,draw,aura,reward,patterns}
})()
