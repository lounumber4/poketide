// Boss-owned timelines keep delayed strikes, charges and impact geometry together.
// Each mark freezes its aim when announced. Death removes every pending mark.
G.BossCombat = (() => {
  const TAU=Math.PI*2, point=({x,y})=>({x,y})
  const step=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d})
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y)
  const countdown=3, radius=150
  const {crimson,amber,light}=G.Danger
  // Share of maximum HP available to a single burst. Later builds can
  // saturate this budget on every cast, so scale it separately from HP.
  const allowance=[.035,.032,.03,.028,.0205]
  function identity(c,slot) {
    const signature=G.Bosses[c.dex]
    return {c,dex:c.dex,slot,signature,accent:G.U.TYPE_COLOR[signature.color.toLowerCase()]}
  }
  function init(e,slot) {
    const boss=identity(e.c,slot)
    Object.assign(e,boss,{phase:1,index:0,cool:boss.signature.timing?.opening??1.65,age:0,contactAt:0,
      lock:0,marks:[],trail:1,pressure:0})
  }
  function landingSpot(pl) {
    if(pl.hover) return point(pl)
    // World.move tests the feet against 32-unit tiles, one axis at a time.
    // Keep a straight exit with room to spare, even at the end of a cul-de-sac.
    let best=0, exit
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      for(let d=8;d<radius+32;d+=8) {
        if(!G.World.floor(pl.x+dx*d,pl.y+dy*d)) break
        if(d>=radius+24) return point(pl)
        if(d>best) {best=d;exit={dx,dy}}
      }
    }
    // A grounded form stranded on non-floor must not take an unavoidable hit.
    if(!exit) return {x:pl.x+radius+24,y:pl.y}
    const offset=radius-best+Math.min(24,best/2)
    return {x:pl.x-offset*exit.dx,y:pl.y-offset*exit.dy}
  }
  // Count every reserved shape, including delayed volleys and moving bodies.
  // A landing has priority if Dev Mode advances the schedule mid-cast.
  function reserved(b) {
    if(b.encounter) return b.encounter.stage?.zones||0
    const ground=b.exposed && b.figure?b.figure.marks.length:0
    return ground+(b.pools?.length||0)+b.marks.length+Number(!!b.dash)
  }
  function zones(owner) {
    let n=G.Game.st.landing?1:0
    for(const b of G.EnemyMgr.list) if(b!==owner && !b.dead && b.signature)
      n+=reserved(b)
    if(owner) n+=reserved(owner)
    return n
  }
  function warn(c,slot,pl,now) {
    G.Encounters.park(G.Game.st)
    const arrival=G.Encounters.preview(identity(c,slot),pl,now)
    if(arrival) return arrival
    if(zones()>=3) {
      const caster=G.EnemyMgr.list.find(b=>!b.dead && b.marks?.length)
      if(caster) {
        const f=caster.marks.pop()
        if(f.figure) f.figure.marks.pop()
      } else {
        const ground=G.EnemyMgr.list.find(b=>!b.dead && b.exposed && b.figure?.marks.length)
        if(ground) ground.figure.marks.pop()
        else {
          const pool=G.EnemyMgr.list.find(b=>!b.dead && b.pools?.length)
          if(pool) pool.pools.pop()
          else {
            const diver=G.EnemyMgr.list.find(b=>!b.dead && b.dash)
            if(diver) diver.dash=null
          }
        }
      }
    }
    G.Audio.warning()
    return {...identity(c,slot),...landingSpot(pl),at:now+countdown,r:radius,bossLanding:true}
  }
  function land(site,e,pl) {
    if(site.encounter) return site.encounter.enter(e)
    // Environmental kills play the normal death animation without player
    // rewards or on-kill blasts. Other bosses are immune, even in overlaps.
    for(const foe of G.EnemyMgr.list)
      if(!foe.dead && !foe.boss && dist(foe,site)<=site.r) foe.die('#ffae52',false)
    if(dist(pl,site)<=site.r) pl.hurt(pl.maxHp*.6,null,site)
    e.contactAt=.9
    e.crater=point(site)
    e.nextFigure=0
    G.BossLegends.stalk(e)
    G.Game.st.impact=.07
    enter(e)
    G.FX.impact.ring(e.x,e.y,e.r,site.r,light,.32,9)
    G.FX.impact.ring(e.x,e.y,site.r,site.r+36,crimson,.48,6)
    G.FX.hostile.sparks(e.x,e.y,'#ffb251',36,550)
    G.Audio.detonate()
  }
  const remaining=(site,now)=>G.U.clamp(site.at-now,0,site.duration??countdown)
  const seconds=(site,now)=>site.encounter?remaining(site,now).toFixed(1):Math.ceil(remaining(site,now)-1e-9)
  function shadow(c,site,now) {
    if(site.encounter) return
    const k=1-remaining(site,now)/countdown, r=site.r
    c.save()
    c.translate(site.x,site.y)
    c.beginPath();c.arc(0,0,r,0,TAU)
    c.fillStyle=crimson+'52';c.fill()
    const size=r*(.23+.58*k*k)
    c.beginPath();c.ellipse(0,0,size,size*.53,0,0,TAU)
    c.fillStyle='#080312';c.globalAlpha*=.35+.56*k;c.fill()
    c.restore()
  }
  function warning(c,site,now,pl) {
    if(site.encounter) return
    const k=1-remaining(site,now)/countdown, r=site.r
    c.save()
    c.translate(site.x,site.y)
    // The outer line is the hit boundary. The gold arc counts up to impact.
    c.beginPath();c.arc(0,0,r,0,TAU)
    G.Danger.outline(c,amber,6)
    c.beginPath();c.arc(0,0,r-8,-TAU/4,TAU*(k-.25))
    G.Danger.outline(c,light,4)
    for(let i=0;i<24;i++) {
      c.rotate(TAU/24)
      if(i%3) {
        c.fillStyle=amber;c.fillRect(-2,r-17,4,6)
      } else {
        c.beginPath()
        c.moveTo(-11,r+10);c.lineTo(0,r-7);c.lineTo(11,r+10)
        c.lineTo(0,r+6);c.closePath()
        c.strokeStyle='#250d1c';c.lineWidth=4;c.stroke()
        c.fillStyle=crimson;c.fill()
      }
    }
    // Keep the numeral clear of the player's sprite and feet.
    c.translate(0,pl.y>site.y+38?-90:90)
    c.beginPath();c.arc(0,0,30,0,TAU)
    c.fillStyle='#240c20';c.fill()
    c.lineWidth=4;c.strokeStyle=amber;c.stroke()
    c.font='700 46px Pixel';c.textAlign='center'
    c.fillStyle='#fff4cd';c.fillText(seconds(site,now),0,15)
    c.restore()
  }
  // Diminishing returns for clustered hits. One large strike and many pellets
  // of the same total strength spend the same amount of the burst allowance.
  function mitigate(e,n,ultHits=0) {
    // An Ult gets a separate burst allowance so the volley that charged it
    // cannot absorb its impact. Craterfall splits that allowance three ways.
    if(ultHits) {
      const budget=e.maxHp*.08/ultHits
      return -budget*Math.expm1(-n/budget)*(e.exposed?1.5:1)
    }
    // Braskenne needs time to assemble the battery even against burst builds.
    const capacity=e.maxHp*allowance[e.slot]*(e.dex===230 ? .86 : 1)
    const dealt=(capacity-e.pressure)*-Math.expm1(-n/capacity)
    e.pressure+=dealt
    return dealt*(e.exposed?1.5:1)
  }
  function enter(e) {
    G.FX.hostile.ring(e.x,e.y,18,radius,e.accent,.8,5)
    G.FX.shake(6,e.x-G.Game.player.x,e.y-G.Game.player.y)
    G.Audio.bossEntrance(e.slot===4)
  }
  function shift(e,pl) {
    if(e.encounter) return e.encounter.shift()
    if(e.yieldBoss) {if(e.hp<=e.maxHp*.5) e.phase=2;return}
    if(e.phase!==1 || e.hp>e.maxHp*e.signature.threshold) return
    e.phase=2
    e.stalking=false
    e.pendingFan=null
    e.rageAt=e.age
    e.rageAbove=e.y>pl.y+55
    if(!e.exposed) e.figure=null
    e.attacking=false
    e.shotTime=0
    clearShots(e)
    e.nextFigure=1
    e.index=0
    e.marks.length=0
    e.dash=null
    e.lock=0
    e.marching=e.dex===63
    G.FX.hostile.ring(e.x,e.y,15,135,e.accent,.55,6)
    G.FX.shake(7,e.x-pl.x,e.y-pl.y)
    if(!G.Settings.get('reduceMotion')) G.FX.hostile.ring(e.x,e.y,40,270,'#ff9562',.72,4)
    G.Audio.bossPhase()
    if(e.exposed) {
      e.lock=e.cool=e.recovery
      e.frenzyPending=true
    } else cast(e,pl)
  }
  function clearShots(e) {
    // A player projectile can trigger frenzy inside the collision loop.
    // Expire the volley in place so the iterator never skips a friendly shot.
    for(const p of G.Projectiles.all()) if(p.boss===e) p.life=0
  }
  function reward(e) {
    const st=G.Game.st
    G.BossItems.give(G.Game.player,e)
    e.marks.length=0
    e.dash=null
    clearShots(e)
    // The fall owns the Faint sheet beyond the enemy list's .65s cleanup.
    const duration=e.slot===4?2.45:1.95
    e.falling=true
    e.anim.speed=e.slot===4?.30:.34
    st.falls.push({boss:e,age:0,duration})
    if(st.puzzle) G.Wilderness.cancel()
    if(!G.BossEncounter.locked(st)) {
      const pl=G.Game.player
      // An earlier Titan may still have the longer fall.
      for(const f of st.falls) pl.invuln=Math.max(pl.invuln,f.duration-f.age+1/60)
    }
    st.impact=.24
    for(let i=0;i<10;i++) {
      const p=step(e,i*TAU/10,42+i%2*22)
      st.drops.push({...p,bonus:true,value:e.xp*.025,burst:G.Settings.get('reduceMotion')?0:.45,
        vx:Math.cos(i*TAU/10)*850,vy:Math.sin(i*TAU/10)*850})
      if(i%3===0) G.FX.sheet(p.x,p.y-38,'s3-boss-firework')
    }
    G.FX.ring(e.x,e.y,12,144,e.accent,.65,5)
    G.FX.shake(7,e.x-G.Game.player.x,e.y-G.Game.player.y)
    if(e.encounter?.parked || st.encounter) G.Audio.rite(e.dex,'fall')
    else G.Audio.bossDefeat(e.slot===4)
  }
  function strike(e,pl,damage,effect) {
    if(!pl.hurt(damage,null,e)) return
    if(effect==='frost') pl.chill=1.75
    if(effect==='grasp') {pl.chill=1.2;effect='pull'}
    if(effect==='flood') {pl.chill=1;effect='push'}
    if(effect==='pack' || effect==='meteor') effect='push'
    if(effect==='poison') {pl.venom=2.5; pl.venomRate=e.damage*.12; pl.bossVenom=true;pl.venomTypes=G.Wilderness.colorsOf(e)}
    if(effect==='drain') {
      e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.025)
      G.FX.impact.line(pl.x,pl.y,e.x,e.y-e.bodyH*.45,crimson,7)
    }
    if(effect==='push'||effect==='pull') {
      const [u,v]=G.U.norm(pl.x-e.x,pl.y-e.y), force=effect==='push'?690:-410
      pl.vx+=force*u; pl.vy+=force*v
    }
  }
  function mark(e,from,r,opts={}) {
    if(zones(e)>=3) return
    const timing=e.signature.timing
    const wind=Math.max(timing ? .8 : .84,opts.wind??timing?.wind[e.phase-1]??(e.phase===2?.88:1.06))
    const f={...point(from),r,power:.86,...opts,wind,t:-wind-(opts.delay||0)}
    e.marks.push(f)
    return f
  }
  function line(e,from,to,width,opts) {return mark(e,from,width/2,{to,...opts})}
  function burst(e,from,a,n,span,opts={}) {
    e.shotTime=Math.max(e.shotTime||0,Math.min(1.65,opts.life||1.65))
    for(let i=0;i<n;i++){
      const dir=a+(i-(n-1)/2)*span/(span===TAU?n:Math.max(1,n-1))
      const speed=(opts.speed||163)*(e.phase===2?1.15:1)
      G.Projectiles.spawn({...step(from,dir,e.r),boss:e,friendly:false,oa:dir,
        vx:Math.cos(dir)*speed,vy:Math.sin(dir)*speed,r:opts.r||7,life:opts.life||3.25,
        dmg:e.damage*.63,color:crimson,effect:opts.effect,turn:opts.turn,gravity:opts.gravity})
    }
  }
  function volley(e,a,n,span,opts={}) {
    const p=point(e)
    const fire=()=>burst(e,p,a,n,span,opts)
    const warning={delay:opts.delay,wind:opts.wind,fire,power:0}
    if(span===TAU) mark(e,p,e.r+20,warning)
    else mark(e,p,e.r+80,{...warning,aim:a,span:Math.max(.12,span)})
  }
  function beams(e,a,n,spread,width,opts={}) {
    for(let i=0;i<n;i++){
      const dir=a+(i-(n-1)/2)*spread
      line(e,step(e,dir,e.r),step(e,dir,440),width,{...opts,delay:i*(opts.interval||0)})
    }
  }
  function wave(e,r,opts={}) {
    mark(e,e,r,{wave:true,duration:r/208,power:.93,...opts})
  }
  function dive(e,pl,{leap=false,trail=false,chain=1}={}) {
    const a=angle(e,pl), to=step(e,a,Math.min(435,dist(e,pl)+e.r+24))
    // Sweep the full body from its foot anchor. Allow a chilled starter to sidestep it.
    return line(e,e,to,e.r*2,{wind:e.phase===2?.95:1.1,power:0,fire:f=>{
      e.dash={from:f,to,t:0,leap,chain,hit:false}
      if(trail) line(e,f,to,54,{wind:.91,duration:1.45,power:.48,effect:'magma'})
    }})
  }
  function reinforcements(e,wolves) {
    const n=e.phase===2?3:2
    for(let i=0;i<n;i++){
      const pos=step(e,TAU*i/n+e.age,e.r+70)
      mark(e,pos,24,{power:0,delay:i*(e.phase===2?.09:.22),fire:()=>{
        if(G.EnemyMgr.list.filter(o=>!o.dead && o.leader===e).length>=4) return
        const ally=G.Spawner.summon(e,wolves?67+i%2:[38,44,39][i%3],pos.x,pos.y)
        if(ally && wolves && e.phase===2) {ally.speed=Math.min(365,ally.speed*1.3);ally.howled=true}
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
    ...G.BossLegends.patterns({mark,step}),
    ...G.BossTrials.patterns({mark,step}),
    ...G.BossDuels.patterns({mark,line,beams}),
    ...G.BossRites.patterns({mark,line,step,beams}),
    thornSweep(e,pl,a){
      for(let i=-1;i<=1;i++) volley(e,a+i*.38,5,1.1,{delay:(i+1)*.24})
    },
    scales(e){
      const rapid=e.phase===2
      e.shield=e.regen=rapid?1.1:1.35
      mark(e,e,82,{wind:e.shield})
    },
    splitBurst(e,pl,a){
      e.regen=2
      for(let i=-1;i<=1;i++) volley(e,a+i*1.05,6,.77,{turn:i*.22})
    },
    cross(e,pl,a){beams(e,a+Math.PI/4,3,TAU/3,34)},
    bastion(e){
      mark(e,e,148,{power:.55,fire:()=>{
        for(const ally of G.EnemyMgr.queryCircle(e.x,e.y,148)) if(!ally.boss) ally.shield=2.2
      }})
    },
    judgment(e,pl){cluster(e,pl,2,54,84,{inner:26}); wave(e,185)},
    dive(e,pl){dive(e,pl)},
    feathers(e,pl,a){beams(e,a,2,.24,32)},
    vortex(e){wave(e,240,{effect:'push'}); volley(e,0,10,TAU,{turn:.8})},
    twinDive(e,pl){dive(e,pl,{chain:2})},
    runes(e,pl,a){beams(e,a,3,.32,26,{interval:e.signature.timing.interval})},
    frostNova(e){wave(e,235,{effect:'frost'}); volley(e,0,9,TAU,{effect:'frost'})},
    mandala(e,pl,a){
      for(let i=0;i<3;i++) volley(e,a+i*TAU/32,8,TAU,{delay:i*e.signature.timing.volleyInterval,turn:.36,speed:130})
    },
    lightning(e,pl){
      for(let i=0;i<3;i++) mark(e,{x:pl.x+(pl.motion?.x||0)*i*.33,y:pl.y+(pl.motion?.y||0)*i*.33},
        48,{fall:true,delay:i*e.signature.timing.interval})
    },
    cyclone(e,pl,a){
      for(let i=0;i<3;i++) volley(e,a+i*.43,5,TAU,{delay:i*e.signature.timing.volleyInterval,turn:.7})
    },
    tempest(e,pl,a){
      for(const side of [-1,1]) mark(e,step(pl,a+Math.PI/2,side*49),74,{fall:true,duration:1.1})
      mark(e,step(pl,a+.65,166),36,{power:0,fire:f=>{e.x=f.x;e.y=f.y}})
    },
    raise(e){reinforcements(e,false)},
    mire(e,pl){cluster(e,pl,3,58,86,{duration:3.5,effect:'poison',power:.55,fall:false})},
    soulDrain(e){wave(e,270,{effect:'drain'})},
    soulLance(e,pl,a){beams(e,a,1,0,38,{effect:'drain'})},
    lanterns(e,pl,a){
      for(let i=0;i<3;i++) volley(e,a+i*.45,4,TAU,{delay:i*.21,turn:-.65,r:9})
    },
    ambush(e,pl){dive(e,pl)},
    siphon(e){wave(e,225,{effect:'drain'});volley(e,0,12,TAU,{effect:'drain'})},
    breath(e,pl,a){
      for(const i of [-1,1]) volley(e,a+i*.29,5,.55,{delay:(i+1)*.16,speed:215,life:1.4,r:10})
      line(e,step(e,a,e.r),step(e,a,245),55,{wind:1.24,duration:1.55,power:.48,effect:'magma'})
    },
    bombs(e,pl){cluster(e,pl,3,53,63)},
    meteors(e,pl){cluster(e,pl,3,61,82,{power:1.08})},
    scorch(e){mark(e,e,192,{inner:125,duration:2.8,power:.65});wave(e,220)},
    salvo(e,pl,a){
      const fast=e.phase===2
      for(let i=0;i<(fast?3:2);i++) volley(e,a+.12*(i%2),3,.42,{delay:i*(fast?.18:.34),speed:245})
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
          wolf.speed=Math.min(365,wolf.speed*1.3); wolf.howled=true
          G.FX.hostile.ring(wolf.x,wolf.y,4,35,e.accent)
        }
      }})
      reinforcements(e,true)
    },
    leapChain(e,pl){dive(e,pl,{leap:true,chain:3})},
    rails(e,pl,a){
      for(const side of [-1,1]){
        const start=step(e,a+TAU/4,side*e.r*.75)
        line(e,start,step(start,a,480),34)
      }
    },
    gravity(e,pl,a){volley(e,a,6,TAU,{gravity:true,effect:'pull',r:11,life:4})},
    matrix(e,pl,a){beams(e,a+Math.PI/8,3,TAU/3,28)},
    shockwave(e){wave(e,315,{effect:'push'})},
    pillars(e,pl,a){
      for(let i=-1;i<=1;i++) mark(e,step(pl,a+TAU/4,i*78),48,{delay:(i+1)*.19,fall:true})
    },
    cosmic(e,pl,a){
      for(let i=0;i<3;i++) volley(e,a+i*.23,14,TAU,{delay:i*.38,turn:i%2?.25:-.25})
    },
    constellation(e,pl,a){
      for(let i=0;i<3;i++){
        const p=step(pl,a+i*TAU/3,i===2?0:104)
        mark(e,p,49,{drift:step({x:0,y:0},a+i,44),delay:i*.16,fall:true,duration:1.1})
      }
    },
    resonance(e){wave(e,310);wave(e,230,{delay:.83});volley(e,0,12,TAU,{delay:.42})}
  }
  function cast(e,pl) {
    if(e.encounter||e.yieldBoss) return
    if(e.attacking || e.exposed || zones(e)>=3) {
      e.cool=.15
      return
    }
    e.attacking=true
    if(e.nextFigure===0) {
      e.nextFigure=3
      return G.BossEncounter.cast(e,pl,mark)
    }
    if(e.nextFigure>0) e.nextFigure--
    const cycle=e.phase===1?e.signature.phase1:e.signature.phase2
    e.pattern=cycle[e.index++%cycle.length]
    if(e.pattern==='rebirth' && e.index>1) e.pattern=cycle[e.index++%cycle.length]
    e.anim.play('Attack')
    patterns[e.pattern](e,pl,angle(e,pl))
    const wind=Math.max(0,...e.marks.map(f=>-f.t))
    e.lock=e.cool=wind
    for(const f of e.marks) if(f.planted) e.lock=Math.max(e.lock,f.duration-f.t)
  }
  function speed(e,v,d) {
    if(e.dash || e.exposed || e.lock>0 || e.stalking) return 0
    // A runner can cover over 600 units during the warning alone. Close
    // that offscreen gap without accelerating a single in-range attack.
    if(d>390) return Math.max(v*1.55,Math.min(345,d-90))
    if(e.marching) return e.speed*1.42
    return v*(e.phase===2?1.22:1)*(e.signature.pursuitMult??1)
  }
  function recover(e) {
    e.attacking=false
    e.exposed=true
    e.shield=e.regen=e.vx=e.vy=0
    e.lock=e.recovery=1.5
    // Vorskai needs time to close after stalking. Keep the faster second cycle.
    const pursuit=e.signature.timing?.pursuit[e.phase-1]??(e.dex===229 ? (e.phase===2 ? 1 : 1.2) : (e.phase===2 ? .16 : .82))
    e.cool=Math.max(e.cool,e.recovery+pursuit)
    clearShots(e)
    if(e.figure) G.Audio.detonate()
    G.FX.hostile.sparks(e.x,e.y-e.bodyH*.5,'#fff2a3',16,300)
  }
  function update(e,pl,dt) {
    e.age+=dt
    if(e.encounter) {
      e.pressure*=Math.exp(-1.15*dt)
      e.trail=G.U.damp(e.trail,e.hp/e.maxHp,2.3,dt)
      e.encounter.update(dt)
      return
    }
    if(e.exposed) {
      G.BossEncounter.terrain(e,pl,dt)
      if((e.recovery-=dt)<=1e-9) {
        e.exposed=false
        e.figure=null
        if(e.frenzyPending) {e.frenzyPending=false;e.cool=0}
        else if(e.dex===229 && e.pattern==='lowPounce') G.BossLegends.stalk(e)
      }
    }
    if(e.dex>=228) G.BossLegends.tick(e,pl,dt)
    else if(e.dex>=224) G.BossTrials.tick(e,pl,dt)
    else if(e.dex>=219) G.BossDuels.tick(e,pl,dt)
    if(e.dead) return
    if(e.shotTime>0) e.shotTime-=dt
    e.pressure*=Math.exp(-1.15*dt)
    e.trail=G.U.damp(e.trail,e.hp/e.maxHp,2.3,dt)
    e.lock-=dt
    if(e.regen>0){
      e.regen-=dt
      e.hp=Math.min(e.maxHp,e.hp+dt*e.maxHp*(e.phase===2?.012:.006))
    }
    if(e.dash){
      const d=e.dash,k=Math.min(1,(d.t+=dt)/.28)
      e.x=G.U.lerp(d.from.x,d.to.x,k); e.y=G.U.lerp(d.from.y,d.to.y,k)
      if(!d.hit && dist(e,pl)<=pl.r+d.from.r) {strike(e,pl,e.damage); d.hit=true}
      if(k===1){
        e.dash=null
        if(d.chain>1) {
          e.lock=dive(e,pl,{chain:d.chain-1,leap:d.leap})?.wind||0
          e.cool=Math.max(e.cool,2.1)
        }
      }
    }
    for(let i=e.marks.length-1;i>=0;i--){
      const f=e.marks[i]
      f.t+=dt
      if(f.rite) {
        if(e.dex>=228) G.BossLegends.update(e,pl,f,dt)
        else if(e.dex>=224) G.BossTrials.update(e,pl,f,dt)
        else if(e.dex>=219) G.BossDuels.update(e,pl,f)
        else G.BossRites.update(e,pl,f,dt)
        if(e.dead) return // reflected damage can clear the entire attack
        if(f.t>=0) f.fired=true
        if(f.t>=f.duration) e.marks.splice(i,1)
        continue
      }
      if(f.t<0) continue
      if(!f.fired){
        f.fired=true
        f.fire?.(f)
        if(f.effect==='ambush') {e.x=f.x;e.y=f.y}
        if(f.effect==='pack' && G.EnemyMgr.list.filter(o=>!o.dead && o.leader===e).length<4) {
          const ally=G.Spawner.summon(e,67,f.x,f.y)
          if(ally) ally.speed*=.78
        }
        // The moving sprite already shows a dive. Keep its trace thin.
        if(f.to) G.FX.impact.line(f.x,f.y,f.to.x,f.to.y,crimson,f.power?f.r*2:6)
        else if(!f.wave) G.FX.impact.ring(f.x,f.y,6,f.r,crimson,.34,4)
      }
      if(f.drift) {f.x+=f.drift.x*dt;f.y+=f.drift.y*dt}
      if(f.power && !(f.wave && f.hit)){
        const d=dist(f,pl)
        const hit=f.to?G.Combat.segment(f,f.to,pl,f.r*2):
          f.wave?Math.abs(d-f.r*f.t/f.duration)<=pl.r+7:
          d<=f.r+pl.r && d+pl.r>=(f.inner||0)
        if(hit && !f.figure?.hit) {
          if(f.figure) f.figure.hit=true
          strike(e,pl,e.damage*f.power,f.effect);f.hit=true
        }
      }
      if(f.t>=(f.duration||0)) e.marks.splice(i,1)
    }
    if(e.attacking && !e.marks.length && !e.dash && !(e.shotTime>0)) recover(e)
  }
  function aura(c,e) {
    G.BossEffects.aura(c,e)
  }
  function health(c,e) {
    if(e.age<1.85 || e.age-e.rageAt<1.5) return
    const w=Math.round(e.r*2.4), h=Math.round(e.scale*2.5)
    const x=Math.round(e.x-w/2), y=Math.round(e.y+(e.wheel?171:e.r+7))
    c.save()
    c.fillStyle='#140d1c';c.fillRect(x-3,y-3,w+6,h+6)
    c.fillStyle='#592334';c.fillRect(x,y,w,h)
    c.fillStyle='#fff3ce';c.fillRect(x,y,Math.round(w*e.trail),h)
    c.fillStyle=G.BossEffects.hue(e);c.fillRect(x,y,Math.round(w*e.hp/e.maxHp),h)
    c.fillStyle='#140d1c';c.fillRect(x+w/2-1,y,2,h)
    c.font='700 '+Math.round(e.scale*6)+'px Pixel';c.textAlign='center'
    c.lineJoin='round';c.strokeStyle='#140d1c';c.lineWidth=5
    const text=e.exposed?'EXPOSED  +50%':e.figure?.name||e.c.name
    c.strokeText(text,e.x,y+h+21)
    c.fillStyle=e.figure?G.BossEffects.hue(e):'#fff2cc';c.fillText(text,e.x,y+h+21)
    c.restore()
  }
  function draw(c) {
    c.save()
    for(const e of G.EnemyMgr.list){
      if(!e.signature || e.dead || e.encounter) continue
      G.BossEncounter.terrainArt(c,e)
      for(const f of e.marks){
        if(f.t < -f.wind || f.rite) continue
        const k=1+Math.min(f.t,0)/f.wind
        c.save()
        c.translate(f.x,f.y)
        if(f.to){
          c.rotate(angle(f,f.to))
          const w=dist(f,f.to)
          // Include the round end caps of the swept body or beam.
          c.beginPath(); c.roundRect(-f.r,-f.r,w+2*f.r,f.r*2,f.r)
          c.fillStyle=crimson+'38'; c.fill()
          G.Danger.outline(c)
          c.clip()
          c.fillStyle=crimson+'55'; c.fillRect(-f.r,-f.r,(w+2*f.r)*k,f.r*2)
          c.fillStyle=light; c.fillRect(0,-1,w*k,2)
          if(f.figure) G.BossEffects.glyph(c,e,w*k,0,k,0)
        } else {
          const r=f.wave && f.t>=0?f.r*f.t/f.duration:f.r
          c.beginPath()
          if(f.span){
            c.moveTo(0,0);c.arc(0,0,r,f.aim-f.span/2,f.aim+f.span/2);c.closePath()
          } else {
            c.arc(0,0,r,0,TAU)
            if(f.inner){c.moveTo(f.inner,0);c.arc(0,0,f.inner,0,TAU,true)}
          }
          const moving=f.wave && f.t>=0
          G.Danger.outline(c,amber,moving?14:3)
          if(moving) {
            c.strokeStyle=crimson; c.lineWidth=8; c.stroke()
          } else {
            c.fillStyle=crimson+(f.t<0?'26':'54');c.fill()
            c.save();c.clip()
            c.fillStyle=crimson+'36'; c.beginPath(); c.arc(0,0,r*k,0,TAU); c.fill()
            c.restore()
          }
          if(!f.span && f.t<0) {
            c.beginPath(); c.arc(0,0,r-6,-TAU/4,TAU*(k-.25))
            G.Danger.outline(c,light,2)
          }
          if(f.figure) G.BossEffects.glyph(c,e,0,0,k,TAU/4)
          else if(f.fall && f.t<0) {
            c.fillStyle=amber
            c.fillRect(-2,-(1-k)*130-20,4,20)
            c.fillRect(-5,-(1-k)*130-8,10,6)
          }
        }
        c.restore()
      }
    }
    c.restore()
  }
  return {mark,recover,init,zones,warn,land,shadow,warning,seconds,remaining,countdown,mitigate,enter,shift,cast,update,
    speed,strike,draw,aura,health,reward,patterns}
})()
