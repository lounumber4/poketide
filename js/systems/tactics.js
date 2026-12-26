// Committed attacks use simulation time and a fixed world bearing. Hostile
// cues stay in the danger pass even when friendly effects are dimmed.
G.Tactics=(()=>{
  const tau=2*Math.PI
  const affixes=['Swift','Molten','Rooted','Warded']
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
        if(fields.length>=7 || G.Game.st.landing) break
        const at=snare?p:e
        const wind=windup(snare?.94:.48)
        fields.push({x:at.x,y:at.y,types:e.types,sourceName:e.c.name,snare,r:snare?58:22,age:0,wind,
          life:wind+(snare?.18:1.27),dmg:e.damage*.55})
        break
      }
    }
  }
  function fields(dt,pl,st) {
    if(st.landing) st.enemyFields.length=0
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
    if(['charger','jumper'].includes(e.role)) e.charge=[Math.cos(a)*480,Math.sin(a)*480]
  }
  function release(e) {
    if(e.role==='summoner') {
      const minions=G.EnemyMgr.list.filter(o=>!o.dead && o.caller===e).length
      for(let i=0;i<Math.min(2,4-minions);i++) {
        const a=e.aim+(i?1:-1)*.92
        G.Spawner.minion(e,e.x+Math.cos(a)*32,e.y+Math.sin(a)*32)
      }
    } else if(archers.includes(e.role)) e.shoot(e.aim,e.role==='fan'?3:1)
    else e.rush=.55
  }
  function warning(c,e) {
    const k=1-e.wind/e.windTime
    if(e.role==='summoner') {
      ring(c,e,47,k,true)
      return
    }
    if(e.charge) return G.Hazards.lane(c,e.x,e.y,e.aim,264,e.r*2,k)
    c.save()
    c.translate(e.x,e.y)
    for(const offset of e.role==='fan'?[-.32,0,.32]:[0]) {
      c.save()
      c.rotate(e.aim+offset)
      c.beginPath();c.moveTo(e.r,0);c.lineTo(470,0)
      G.Danger.outline(c,G.Danger.amber,4)
      c.lineWidth=2;c.strokeStyle=G.Danger.crimson;c.stroke()
      const x=18+432*k
      c.beginPath();c.moveTo(x-8,-5);c.lineTo(x,0);c.lineTo(x-8,5)
      G.Danger.outline(c,G.Danger.light,3)
      c.restore()
    }
    c.restore()
  }
  function ring(c,f,r,k,star) {
    c.save();c.translate(f.x,f.y)
    c.beginPath();c.arc(0,0,r,0,tau)
    c.fillStyle=G.Danger.crimson+(k<1?'38':'94');c.fill()
    G.Danger.outline(c,G.Danger.amber,2)
    c.beginPath();c.arc(0,0,r-5,-tau/4,tau*(k-.25))
    G.Danger.outline(c,G.Danger.light,2)
    if(star) for(let i=0;i<6;i++) {
      c.rotate(tau/6)
      c.beginPath();c.moveTo(-5,r-2);c.lineTo(0,r-13);c.lineTo(5,r-2)
      G.Danger.outline(c,G.Danger.amber,2)
    }
    c.restore()
  }
  function ground(c,st) {
    for(const e of G.EnemyMgr.list) if(guarding(e)) {
      c.beginPath();c.arc(e.x,e.y,102,0,tau)
      c.fillStyle='#62caff21';c.fill()
      c.strokeStyle='#a8ecff';c.lineWidth=2;c.stroke()
      for(const ally of G.EnemyMgr.list) {
        if(ally.dead || ally.boss || ally.role==='shielder' || G.U.dist2(e.x,e.y,ally.x,ally.y)>102**2) continue
        c.beginPath();c.moveTo(e.x,e.y);c.lineTo(ally.x,ally.y);c.stroke()
      }
    }
    for(const f of st.enemyFields) ring(c,f,f.r,Math.min(1,f.age/f.wind),f.snare)
  }
  // Small outlined silhouettes identify the weapon before its first windup.
  const icons={
    link:'M-2 -4 L1 -7 Q7 -10 8 -4 L4 0 M-4 0 L-8 4 Q-7 10 -1 7 L2 4 M-4 4 L4 -4',
    flare:'M-5 0 L0 -5 L5 0 L0 5 Z M0 -9 V-6 M0 6 V9 M-9 0 H-6 M6 0 H9',
    plant:'M-5 8 V-8 L7 -5 L-5 0',
    ranged:'M-5 -7 Q6 0 -5 7 Z M-7 0 H8 L4 -3 M8 0 L4 3',
    charger:'M-7 -5 L-2 0 L-7 5 M0 -5 L5 0 L0 5',
    summoner:'M0 -8 L6 0 L0 8 L-6 0 Z M-8 0 H8',
    shielder:'M-6 -6 H6 V0 Q6 5 0 8 Q-6 5 -6 0 Z M0 -6 V6',
    bomber:'M0 -8 V8 M-8 0 H8 M-5 -5 L5 5 M5 -5 L-5 5'
  }
  const paths={}
  function badge(c,e,rise) {
    const first=e.c.mechanics?.[0].kind
    const role=first?({charge:'charger',guard:'shielder',thrust:'shielder',dive:'flare'}[first]||first):
      e.role==='fan'?'ranged':e.role==='jumper'?'charger':e.role
    if(!icons[role] && !e.affix) return
    c.save()
    c.translate(Math.round(e.x),Math.round(e.headY(rise))-13-(e.hp<e.maxHp && !e.elite?14:0))
    const w=e.affix?(icons[role]?82:66):22
    c.beginPath();c.roundRect(-w/2,-11,w,22,6)
    c.fillStyle='#170d20';c.fill()
    const col=e.affix?'#ffda61':role==='shielder'?'#a8ecff':'#ffbe73'
    c.lineWidth=1.5;c.strokeStyle=col;c.stroke()
    if(e.affix) {
      c.textAlign='center';c.font='bold 15px Pixel';c.fillStyle=col
      c.fillText(e.affix.toUpperCase(),icons[role]?10:0,5,58)
    }
    if(icons[role]) {
      c.translate(-w/2+11,0)
      c.lineWidth=2
      c.stroke(paths[role]??=new Path2D(icons[role]))
    }
    c.restore()
  }
  return {windup,affixes,affix,fields,protect,channel,release,warning,ground,badge}
})()
