G.Combat = (() => {
  const fields=[], TAU=Math.PI*2
  const rushDuration=1/3, rushGrace=.04, rushRecovery=.1
  const near=(p,r)=>G.EnemyMgr.queryCircle(p.x,p.y,r)
  const nearest=(p,r=430)=>G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,r)
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
  const color=m=>G.U.TYPE_COLOR[m.type]
  const main=m=>m.id===G.Game.player.moves[0]?.id
  // Effective moves are cached. Give each cast a fresh counter shared by
  // its projectiles (including splits), mines or successive sweep frames.
  const activation=m=>m.drain?{...m,drainHits:{count:0}}:m
  const tint={crit:'#88ff53',deathtouch:'#e6a0ff',frost:'#90f5ff',burn:'#ffae61',poison:'#aff988',stun:'#ffd891'}
  function hit(pl,e,m,k=1,shot=null) {
    if(e.dead || e.ash || e.sealed || e.submerged) return
    // A ward or a dark plate also stops status, drain and on-hit procs.
    if(G.BossDuels.block(e) || G.BossDuels.deflect(e)) return
    const s=pl.S, crit=Math.random()<s.crit+.05
    const mult=G.Types.mult(m.type,e.types)
    const base=m.dmg*pl.atk*k*mult*G.RunItems.superK(pl,mult)
    const execute=!e.boss && Math.random()<(m.execute||0)+s.execute
    const n=execute?e.hp*3:base*(crit?1.75*s.critDmg:1)*(m.hex&&(e.slow||e.poison||e.burn)?m.hex:1)
    // Announce the highest-priority effect of a multi-status hit.
    let proc=execute?'deathtouch':crit?'crit':null
    for(const [status,stacks,seconds,counter] of [['burn','scorch',3,'burned'],['poison','venom',4,'poisoned']]){
      if(m[status] || Math.random()<s[status]){
        if(!e[status]) proc??=status
        e[stacks]=Math.min(8,(e[status]?e[stacks]:0)+(m[status]||1))
        e[status]=seconds
        G.Eco.count(counter)
      }
    }
    if(m.slow || Math.random()<s.slow){
      if(!e.slow) proc??='frost'
      e.chill=Math.max(e.slow?e.chill:0,Math.min(.85,(m.slow||.35)*s.slowPower))
      e.slow=Math.max(e.slow,1.2)
      G.Eco.count('slowed')
    }
    if(!e.boss && Math.random()<s.stun) {
      proc??='stun'
      e.stun=Math.max(e.stun,G.Items.BY['still-hammer'].stunDur)
    }
    // The return leg of a blade can catch the back of a fixed guard.
    const move=(e.guard || e.bark) && shot && !shot.orb?{...m,from:Math.atan2(-shot.vy,-shot.vx)}:m
    const dealt=e.hurt(n,color(m),e.x-pl.x,e.y-pl.y,m.knock,
      e.recruit==='mirrors' && shot?{...move,mirrorVolley:shot.mirrorVolley??={}}:move,crit)
    const duel=e.encounter
    if(dealt>0 && duel && duel===G.Game.st.encounter) duel.plan.onHit?.(duel,m,shot)
    if(pl.burst) G.BossItems.onHit(pl,e,dealt,shot,m)
    if(m.kind==='sword' && m.evolved && !m.ultHits && dealt>0) G.Signatures.ward(pl)
    if(m.drain) {
      const scale=e.boss ? (G.Signatures.drainPair(pl)?.bossDrain ?? 1) : 1
      const falloff=m.drainHits && ++m.drainHits.count>2 ? .35 : 1
      pl.drain(m.drain*Math.sqrt(pl.atk)*scale*falloff)
    }
    if(m.guard) pl.guard({amount:m.guard,dur:1.25,stacks:1,id:m.id})
    const steal=m.kind==='dash'?pl.mods.keywords.lifesteal||0:s.lifesteal
    pl.bank=Math.min(pl.maxHp*.08,pl.bank+steal*dealt)
    const textY=e.boss||e.dead?e.y-e.bodyH:e.barY()-5
    if(!e.dead || crit) G.FX.sparks(e.x,e.y-e.bodyH*.5,color(m),crit?13:5,crit?240:130)
    G.Audio.hit(m.type,crit)
    if(proc) {
      const label=proc==='crit'?'CRIT!':proc.toUpperCase()
      if(G.FX.callout(e.x,textY,label,tint[proc])) G.Audio.keyword(proc)
    } else if(e.dead && pl.creature.keywords.includes('Trample')) {
      G.FX.callout(e.x,e.y-e.bodyH,'TRAMPLE','#a4fa83')
    }
    if((steal || m.drain) && pl.hp<pl.maxHp && dealt>0 &&
       G.FX.callout(pl.x,pl.y-pl.bodyH,'LIFELINK','#7cfaff')) G.Audio.keyword('lifelink')
    if(crit) {
      G.FX.sheet(e.x,e.y-16,'crit')
      if(n>=25) G.FX.shake(1.6,e.x-pl.x,e.y-pl.y)
    }
  }
  function shoot(p,m,a) {
    const mirrorVolley={}
    const n=m.count
    for(let i=0;i<n;i++){
      // Leave one shot on target even with an even number of returning blades.
      const offset=m.kind==='nova'?i*TAU/n:m.kind==='boomerang'?(i-Math.floor(n/2))*m.spread:
        (i-(n-1)/2)*(m.arc?m.arc/Math.max(1,n-1):m.spread||.1)
      const speed=m.speed, boom=m.kind==='boomerang'?m.radius/speed:0
      G.Projectiles.spawn({m,mirrorVolley,x:p.x,y:p.y,vx:speed*Math.cos(a+offset),vy:speed*Math.sin(a+offset),
        hits:new Set(),boom,bsp:speed*1.1,r:m.size,life:m.life||(m.range?m.range/speed:3),pierce:boom?Number.MAX_SAFE_INTEGER:m.pierce||0,color:color(m)})
    }
  }
  function segment(p,q,e,width) {
    const dx=q.x-p.x,dy=q.y-p.y
    const u=G.U.clamp(((e.x-p.x)*dx+(e.y-p.y)*dy)/(dx*dx+dy*dy||1),0,1)
    return Math.hypot(p.x+u*dx-e.x,p.y+u*dy-e.y)<=e.r+width/2
  }
  function sweepRush(pl,from) {
    const {m,dx,dy,hits}=pl.rush
    for(const e of G.EnemyMgr.queryCircle(pl.x,pl.y,m.width+8,b=>segment(from,pl,b,m.width))) {
      if(hits.has(e.owner||e)) continue
      hits.add(e.owner||e)
      // Keep the true impact bearing for shields. Only the impulse follows
      // the charge, splitting enemies on the centerline to either side.
      const offset=(e.y-pl.y)*dx-(e.x-pl.x)*dy
      const side=.35*(Math.sign(offset) || (hits.size%2?1:-1))
      const push={x:dx-side*dy,y:dy+side*dx}
      // At the normal exp(-6t) drag this travels about m.knock pixels.
      const knock=m.knock||0
      hit(pl,e,{...m,push,knock:e.boss?Math.min(knock,60):knock*6})
    }
  }
  function stepRush(pl,dt,slow,vx,vy) {
    const rush=pl.rush, time=Math.min(dt,rush.left)
    const speed=rush.m.radius/rushDuration
    const steps=Math.max(1,Math.ceil((speed+Math.hypot(vx,vy))*time/4))
    const slice=time/steps
    pl.invuln=Math.max(pl.invuln,rushGrace)
    for(let i=0;i<steps;i++) {
      const from={x:pl.x,y:pl.y}
      const rate=speed*Math.min(slow,G.Environment.speed(pl))
      const blocked=G.World.move(pl,(rush.dx*rate+vx)*slice,(rush.dy*rate+vy)*slice)
      sweepRush(pl,from)
      if(blocked) {pl.rush=null;return}
    }
    rush.left-=time
    if(rush.left<1e-9) pl.rush=null
  }
  function cast(pl,spell,m,target) {
    m=activation(m)
    const a=target?angle(pl,target):0,r=m.radius,col=color(m)
    const weapon=G.FX.weapon(main(m))
    G.FX.castRing(pl.x,pl.y,col)
    G.Audio.cast(m)
    switch(m.kind) {
      case 'projectile': case 'boomerang': case 'nova': case 'cone':
        shoot(pl,m,a)
        break
      case 'dash':
        pl.rush={m,x:pl.x,y:pl.y,dx:Math.cos(a),dy:Math.sin(a),left:rushDuration,hits:new Set()}
        // Use simulation time for the gap, independent of attack speed.
        pl.rushReady=G.Game.st.time+rushDuration+rushRecovery
        pl.invuln=Math.max(pl.invuln,rushGrace)
        sweepRush(pl,pl)
        break
      case 'beam': {
        const q={x:pl.x+r*Math.cos(a),y:pl.y+r*Math.sin(a)}
        weapon.line(pl.x,pl.y-16,q.x,q.y-16,col,m.width)
        for(const e of G.EnemyMgr.queryCircle(pl.x,pl.y,r+m.width,b=>segment(pl,q,b,m.width))) hit(pl,e,m)
        break
      }
      case 'chain': {
        const struck=new Set()
        let from=pl,to=target
        while(to && struck.size<m.count) {
          weapon.line(from.x,from.y-18,to.x,to.y-18,col,8)
          hit(pl,to,m,.85**struck.size)
          struck.add(to.owner||to)
          from=to
          to=near(from,r).filter(e=>!struck.has(e.owner||e)).sort((u,v)=>distance(u,from)-distance(v,from))[0]
        }
        break
      }
      case 'melee': case 'aura':
        for(const e of G.EnemyMgr.queryCircle(pl.x,pl.y,r,b=>
          m.kind==='aura'||Math.cos(angle(pl,b)-a)>=Math.cos(Math.min(TAU,m.arc)/2))) hit(pl,e,m)
        weapon.ring(pl.x,pl.y,8,r,col)
        break
      case 'buff':
        pl.guard(m)
        weapon.ring(pl.x,pl.y,50,18,col)
        break
      case 'mine': case 'meteor': case 'trail': case 'turret': {
        const meteor=m.kind==='meteor'
        const targets=meteor?near(pl,360*pl.S.range):[]
        for(let i=0;i<(meteor||m.kind==='mine'?m.count:1);i++){
          const p=meteor?targets[i%targets.length]||pl:pl
          const d=m.kind==='mine'?32:0
          fields.push({m,x:p.x+Math.cos(a+i*2.4)*d,y:p.y+Math.sin(a+i*2.4)*d,
            age:0,life:meteor ? .5+i*.1 : m.dur,next:.25})
        }
        break
      }
    }
    spell.t=m.cd
    if(!pl.anim.busy()) pl.anim.play('Attack')
  }
  function danger(x,y,r,dmg,origin) {
    const wind=G.Tactics.windup(.85)
    const beam={x,y,r,dmg,origin,wind,life:wind,age:0}
    fields.push(beam)
    return beam
  }
  function tickFields(pl,dt,attackDt) {
    for(let i=fields.length-1;i>=0;i--){
      const f=fields[i],m=f.m
      const step=m?dt:dt*G.BossItems.enemyRate(pl)
      f.age+=step
      f.life-=step
      if(!m) {
        if(f.life<=0){
          if(f.origin?segment(f.origin,f,pl,f.r):distance(pl,f)<f.r+pl.r) pl.hurt(f.dmg,null,f.origin||f)
          if(f.origin) G.FX.impact.line(f.origin.x,f.origin.y,f.x,f.y,G.Danger.crimson,f.r)
          else G.FX.impact.ring(f.x,f.y,5,f.r,G.Danger.crimson)
        }
      } else if(m.kind==='turret') {
        const target=nearest(f,m.range)
        if((f.next-=attackDt)<=0 && target) {shoot(f,m,angle(f,target)); f.next=m.rate}
      } else if(m.kind==='trail') {
        if(f.age>=f.next){ for(const e of near(f,m.radius)) hit(pl,e,m); f.next+=.45 }
      } else if((m.kind==='meteor' && f.life<=0) || (m.kind==='mine' && f.age>.3 && near(f,18).length)) {
        for(const e of near(f,m.radius)) hit(pl,e,m)
        G.FX.weapon(main(m)).ring(f.x,f.y,6,m.radius,color(m))
        f.life=0
      }
      if(f.life<=0) fields.splice(i,1)
    }
  }
  function tick(dt,pl) {
    // Advance work remaining, never bake water drag into a move or cooldown.
    // Time already spent winding up is preserved on every shoreline crossing.
    const attackDt=dt*(pl.attackRate??1)*G.BossItems.haste(pl)
    const duel=G.Game.st.encounter
    pl.attackClock=(pl.attackClock??0)+attackDt
    let dash
    for(const spell of pl.moves) {
      const m=G.Stats.moveFor(pl,spell)
      if(pl.creature.signature?.id===m.id) {
        G.Signatures.tick(pl,spell,m,dt,hit,attackDt)
        continue
      }
      if(m.kind==='dash' && G.Game.st.puzzle) continue
      if(m.kind==='orbit') {
        if(spell.version!==m){
          G.Projectiles.clearOrbs(pl,m.id)
          G.FX.castRing(pl.x,pl.y,color(m),m.radius)
          G.Audio.cast(m)
          for(let i=0;i<m.count;i++) G.Projectiles.spawnOrb({owner:pl,m,oa:i*TAU/m.count,
            ospeed:m.speed,orad:m.radius,r:m.size,color:color(m),rehit:m.cd})
          spell.version=m
        }
        continue
      }
      if((spell.t-=attackDt)>0) continue
      if(m.kind==='dash' && (pl.noRush || pl.rush || G.Game.st.time<pl.rushReady)) continue
      const reach=m.kind==='meteor'?360*pl.S.range:m.life?m.life*m.speed:m.kind==='boomerang'?m.radius:430*pl.S.range
      const target=nearest(pl,reach)
      if(!['buff','aura','mine','turret','trail','nova'].includes(m.kind) && !target) continue
      if(['melee','beam','dash'].includes(m.kind) && distance(pl,target)>m.radius+target.r) continue
      // Independent cooldowns, one movement slot. The longest-ready charge
      // goes first so a fast spell can't starve the other.
      if(m.kind==='dash') {
        if(!dash || spell.t<dash.spell.t) dash={spell,m,target}
      } else cast(pl,spell,m,target)
    }
    if(dash && !dash.target.dead) cast(pl,dash.spell,dash.m,dash.target)
    tickFields(pl,dt,attackDt)
    G.Projectiles.update(dt,pl,G.EnemyMgr.list,attackDt)
    const shots=G.Projectiles.all()
    for(let i=shots.length-1;i>=0;i--){
      const p=shots[i]
      if(G.Cairns.cover(p) || (!p.friendly && G.BossItems.intercept(pl,p))) {
        shots.splice(i,1)
        continue
      }
      if(!p.friendly) {
        if(p.life>0 && !(p.strip && !p.bounced) && distance(p,pl)<p.r+pl.r) {
          if(p.boss) G.BossCombat.strike(p.boss,pl,p.dmg,p.effect)
          else if(p.brine) G.Brine.hit(p,pl)
          else pl.hurt(p.dmg,null,p)
          shots.splice(i,1)
        }
        continue
      }
      for(const e of near(p,p.r)){
        if(e.recruit==='tablets' && e.darkUntil>e.leader.age) continue
        if(!p.orb && (G.BossDuels.deflect(e) || G.BossLegends.transmute(e,p))) {shots.splice(i,1);break}
        if(p.orb){
          if((p.hitLog.get(e.owner||e)??-1)>pl.attackClock) continue
          p.hitLog.set(e.owner||e,pl.attackClock+p.rehit)
        } else if(p.hits.has(e.owner||e)) continue
        else p.hits.add(e.owner||e)
        if(!p.orb && e.encounter===duel && duel?.plan.parry?.(duel,e)) {
          G.FX.impact.ring(e.x,e.y,8,42,'#fff6df',.2,3)
          shots.splice(i,1)
          break
        }
        // Resolve the incoming velocity before procs, piercing and lifesteal.
        if(e.shell && !p.orb && G.Peaks.reflect(e,p,pl)) break
        if(p.m.kind==='longbow') G.Signatures.arrowHit(pl,p,e)
        if(p.spectral && !p.back) p.harvest++
        hit(pl,e,p.m,1,p)
        if(!p.orb && p.pierce--<=0){ shots.splice(i,1); break }
      }
    }
  }
  function drawTrails(c) {
    for(const f of fields) if(f.m?.kind==='trail') {
      G.FXMarker(c,f.x,f.y,f.m.radius,color(f.m))
      G.VFX.draw(c,'star',f.m.type,f.x,f.y-10)
    }
  }
  function drawRush(c,pl) {
    const r=pl.rush, reduced=G.Settings.get('reduceMotion')
    const length=Math.min(distance(r,pl),reduced?40:104)
    if(length<1) return
    c.save()
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(pl.x,pl.y-pl.bodyH*(.42-pl.submersion))
    c.rotate(angle(r,pl))
    const flame=c.createLinearGradient(-length,0,0,0)
    flame.addColorStop(0,color(r.m)+'00')
    flame.addColorStop(.24,'#ff6226')
    flame.addColorStop(.54,'#ffbf39')
    flame.addColorStop(.8,'#fff8be')
    c.fillStyle=flame
    for(const side of [-1,0,1]) {
      const y=side*r.m.width*.32
      c.beginPath()
      c.moveTo(-length*(side===1?.76:side===-1?.88:1),y*1.2)
      c.lineTo(0,y-5)
      c.lineTo(0,y+5)
      c.fill()
    }
    if(!reduced) for(let i=0;i<12;i++) {
      const k=(i*.37+1-r.left/rushDuration)%1
      c.fillStyle=i%2?'#ff963c':'#fff3aa'
      c.fillRect(-Math.round(k*length),Math.round(((i*7)%13-6)*r.m.width*.07),i%3?4:9,3)
    }
    c.restore()
  }
  function drawWeapon(c,primary) {
    if(primary && G.Game.player.creature.signature)
      G.SignatureArt.draw(c,G.Game.player,G.Game.st.time)
    for(const {m,x,y,life} of fields) {
      if(!m || m.kind==='trail' || main(m)!==primary) continue
      G.FXMarker(c,x,y,m.kind==='mine'?12:m.radius||16,color(m))
      G.VFX.draw(c,m.kind==='meteor'?'rock':'star',m.type,x,y-(m.kind==='meteor'?life*180:10))
    }
    for(const p of G.Projectiles.all()) {
      if(!p.friendly || main(p.m)!==primary) continue
      if(p.m.kind==='longbow') { G.SignatureArt.arrow(c,p); continue }
      if(p.m.kind==='sword') { G.SignatureArt.wave(c,p); continue }
      if(p.spectral) { G.SignatureArt.spectral(c,p); continue }
      const key=p.m.type
      G.VFX.draw(c,({w:'star',u:'drop',b:'shadow',r:'fire',g:'leaf',c:'shard'})[key],key,p.x,p.y-14,
        {scale:p.r/8,angle:Math.atan2(p.vy,p.vx),frame:Math.floor(p.t*10)})
    }
    G.FX.drawWeapon(c,primary)
  }
  function drawDanger(c) {
    for(const f of fields) if(!f.m) {
      if(f.origin) {
        // Charge only the emitter. The beam itself appears on release.
        const k=G.Settings.get('reduceMotion')?.8:f.age/f.wind
        c.save();c.translate(f.origin.x,f.origin.y);c.rotate(angle(f.origin,f))
        c.translate(16,0)
        G.StrikeArt.spark(c,5+10*k,'#ff9c33')
        c.restore()
      } else G.HazardArt.paint(c,f,G.Settings.get('reduceMotion'))
    }
  }
  function drawHostileShots(c) {
    // Keep the bright core at the collision point, even on a curving volley.
    const {ink,crimson,light}=G.Danger
    for(const p of G.Projectiles.all()) if(!p.friendly && p.life>0) {
      c.save()
      c.translate(Math.round(p.x),Math.round(p.y))
      if(p.brine) G.Brine.shot(c,p)
      else if(!p.gravity) {
        c.rotate(Math.atan2(p.vy,p.vx))
        c.beginPath(); c.moveTo(0,-p.r); c.lineTo(-p.r*2.6,0); c.lineTo(0,p.r)
        c.strokeStyle=ink; c.lineWidth=4; c.stroke()
        c.fillStyle=crimson; c.fill()
      }
      c.beginPath(); c.arc(0,0,p.r,0,TAU)
      c.fillStyle=p.brine?(p.bounced?'#6555d8':'#167cb0'):crimson; c.fill()
      G.Danger.outline(c,G.Danger.amber,2)
      c.fillStyle=light; c.fillRect(-2,-2,4,4)
      c.restore()
    }
  }
  return {tick,stepRush,drawRush,drawTrails,drawWeapon,drawDanger,drawHostileShots,danger,segment,activation,clear:()=>fields.length=0,
    get fieldCount(){return fields.length}}
})()
