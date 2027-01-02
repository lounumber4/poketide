// Committed attacks use simulation time and a fixed world bearing. Hostile
// cues stay in the danger pass even when friendly effects are dimmed.
G.Tactics=(()=>{
  const affixes=['Swift','Molten','Rooted','Warded']
  const rushSpeed=480,rushTime=.55
  const archers=['ranged','fan']
  // Only enemy telegraphs use this clock. Recovery, active effects, terrain
  // and boss encounters keep their own durations.
  const windup=seconds=>seconds/6
  function affix(e,dt,p) {
    e.pulse=(e.pulse??.65)-dt
    e.sprint=Math.max(0,(e.sprint||0)-dt)
    if(e.pulse>0) return
    const fields=G.Game.st.enemyFields
    switch(e.affix) {
      case 'Swift': e.sprint=.58;e.pulse=2.6;break
      case 'Warded': e.shield=1.6;e.pulse=4.2;break
      case 'Rooted':
      case 'Molten': {
        const snare=e.affix==='Rooted'
        e.pulse=snare?4.6:.48
        if(fields.length>=7) break
        const at=snare?p:e
        const wind=windup(snare?.94:.48)
        fields.push({x:at.x,y:at.y,types:e.types,sourceName:e.c.name,snare,r:snare?58:22,age:0,wind,
          life:wind+(snare?.18:1.27),dmg:e.damage*.55})
        break
      }
    }
  }
  function fields(dt,pl,st) {
    for(let i=st.enemyFields.length-1;i>=0;i--) {
      const f=st.enemyFields[i]
      f.age+=dt
      if(f.age>=f.life) {st.enemyFields.splice(i,1);continue}
      if(f.age<f.wind || f.hit || G.U.dist2(f.x,f.y,pl.x,pl.y)>f.r**2) continue
      if(f.snare) {
        if(!G.Wilderness.protected(pl,f)) pl.chill=Math.max(pl.chill,1.35)
      }
      else pl.hurt(f.dmg,null,f)
      f.hit=true
    }
  }
  const guarding=e=>!e.dead && !e.boss && e.role==='shielder' && !e.broken && !e.freeze
  function protect(e,n) {
    if(e.boss || e.role==='shielder') return n
    const guard=G.EnemyMgr.list.find(g=>guarding(g) && G.U.dist2(e.x,e.y,g.x,g.y)<=102**2)
    if(!guard) return n
    guard.ward??=guard.maxHp*.65
    const saved=Math.min(guard.ward,n*.5)
    guard.ward-=saved
    if(guard.ward<=0) guard.broken=5
    return n-saved
  }
  function channel(e,a) {
    e.aim=archers.includes(e.role)?G.BossItems.lure(e,a):a
    e.wind=e.windTime=windup(e.role==='summoner'?1.05:archers.includes(e.role)?.74:.82)
    if(['charger','jumper'].includes(e.role)) e.charge=[Math.cos(a)*rushSpeed,Math.sin(a)*rushSpeed]
  }
  function release(e) {
    if(e.role==='summoner') {
      const minions=G.EnemyMgr.list.filter(o=>!o.dead && o.caller===e).length
      for(let i=0;i<Math.min(2,4-minions);i++) {
        const a=e.aim+(i?1:-1)*.92
        G.Spawner.minion(e,e.x+Math.cos(a)*32,e.y+Math.sin(a)*32)
      }
    } else if(archers.includes(e.role)) e.shoot(e.aim,e.role==='fan'?3:1)
    else e.rush=rushTime
  }
  // Read the attack's existing clock. No extra anticipation, timers or RNG.
  function coil(a,k,dive,cold=false) {
    const t=G.Settings.get('reduceMotion')?.78:Math.sqrt(k)
    const pull=Math.cos(a)*t
    return {state:'windup',k,dir:G.Sprites.dirFromAngle(a),cold,
      sx:1+(dive?.24:-.09)*t,sy:1+(dive?-.39:.18)*t,
      lean:-.15*pull,recoil:-5*pull,sample:.38*t,heat:.1+.38*t*t}
  }
  function charge(a,travel) {
    const still=G.Settings.get('reduceMotion')
    return {state:'charge',dir:G.Sprites.dirFromAngle(a),sample:.76,
      sx:1.1,sy:.93,lean:still?0:.22*Math.cos(a),recoil:0,
      trail:still?0:Math.min(32,travel),a}
  }
  function pose(e) {
    if(e.dead) return
    if(e.rush>0) return charge(e.aim,rushSpeed*(rushTime-e.rush))
    if(e.wind>0) return coil(e.aim,1-e.wind/e.windTime,!!e.charge)
    const f=e.intent||e.outrider||e.fuse||e.payload
    if(!f || f.progress==null && !(f.age+1e-9<f.wind)) return
    const legs=e.outrider?f.tracks[1]:f.route||f.tracks?.[0]
    let travel=f.progress?f.progress*f.length:0
    let a=f.a??(f===e.fuse?Math.PI/2-e.anim.dir*Math.PI/4:Math.atan2(f.y-e.y,f.x-e.x))
    // Start a fresh trail at each bend. A second rider owns its own path.
    if(legs) for(const l of legs) {
      a=l.a
      if(travel<=l.length) break
      travel-=l.length
    }
    if(f.progress!=null) return f.kind==='wall'?null:charge(a,travel)
    const dive=!!legs || ['charge','thrust','leap','hop','burrow'].includes(f.kind)
    return coil(a,G.U.clamp(f.age/f.wind,0,1),dive,!!f.tidal)
  }
  function dust(c,x,y,r,p) {
    if(G.Settings.get('reduceMotion')) return
    c.save()
    c.globalAlpha*=G.Settings.get('dangerOpacity')
    for(let i=0;i<10;i++) {
      const t=(p.k*1.4+i*.37)%1
      const u=(i%2?1:-1)*r*(.36+.84*t)
      const v=-Math.sin(t*Math.PI)*r*(.32+i%4*.13)
      c.fillStyle=p.cold?(i%3?'#95edff':'#ebfffe'):(i%3?'#ffb34f':'#fff1a5')
      c.fillRect(Math.round(x+u),Math.round(y+v),i%3+3,2+i%2)
    }
    c.restore()
  }
  function actor(c,e,y,opts) {
    const p=pose(e)
    if(p?.state==='windup') dust(c,e.x,y,e.r*1.55,p)
    else if(e.miniBoss && !e.dead) {
      const k=(G.Game.st.time-e.arrival)/2.6
      if(k<1) dust(c,e.x,y,e.r*1.2,{k})
    }
    if(p?.trail && !e.freeze && !(e.rush && (e.root || e.stun))) for(const k of [1,.5]) {
      const n=k*p.trail
      e.anim.draw(c,e.x-n*Math.cos(p.a),y-n*Math.sin(p.a),
        {pose:p,sink:opts.sink,alpha:(.47-.31*k)*G.Settings.get('dangerOpacity')})
    }
    opts.pose=p
    e.anim.draw(c,e.x,y,opts)
    if(e.dex===13 && p?.state==='windup') {
      // Sunfield Knight: the lance tip is 19 pixels ahead of the anchor.
      const side=e.anim.lastFlip?-1:1
      const px=G.Sprites.PX*e.anim.drawScale
      const shine=G.Settings.get('reduceMotion')?7:4+7*p.k
      c.save()
      c.globalAlpha*=G.Settings.get('dangerOpacity')
      c.translate(e.x+p.recoil,y+opts.sink);c.rotate(p.lean)
      c.translate(side*19*px*p.sx,-15*px*p.sy)
      c.rotate(-.32*side)
      c.fillStyle='#fff9ac'
      for(let i=0;i<4;i++) {
        c.rotate(Math.PI/2)
        c.beginPath();c.moveTo(-2,0);c.lineTo(0,-shine);c.lineTo(2,0);c.fill()
      }
      c.fillStyle='#fff';c.fillRect(-2,-2,4,4)
      c.restore()
    }
  }
  function ground(c,st) {
    for(const e of G.EnemyMgr.list) if(guarding(e)) {
      // Show the actual bonds to protected allies, without a floor disc.
      c.strokeStyle='#a8ecff';c.lineWidth=2
      for(const ally of G.EnemyMgr.list) {
        if(ally.dead || ally.boss || ally.role==='shielder' || G.U.dist2(e.x,e.y,ally.x,ally.y)>102**2) continue
        c.beginPath();c.moveTo(e.x,e.y);c.lineTo(ally.x,ally.y);c.stroke()
      }
    }
    for(const f of st.enemyFields) {
      const k=Math.min(1,f.age/f.wind)
      if(f.snare) G.Grove.thicket(c,f,k)
      else G.Caldera.pool(c,f,k,k===1)
    }
  }
  function affixName(c,e,rise) {
    c.save()
    c.textAlign='center';c.font='bold 15px Pixel';c.fillStyle='#ffda61'
    c.lineWidth=4;c.strokeStyle='#170d20'
    const name=e.affix.toUpperCase(),y=Math.round(e.headY(rise))-8
    c.strokeText(name,e.x,y,62);c.fillText(name,e.x,y,62)
    c.restore()
  }
  return {windup,affixes,affix,fields,protect,channel,release,ground,affixName,actor,pose,coil,charge,dust}
})()
