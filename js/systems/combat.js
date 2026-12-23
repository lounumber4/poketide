G.Combat = (() => {
  const fields=[], TAU=Math.PI*2
  const near=(p,r)=>G.EnemyMgr.queryCircle(p.x,p.y,r)
  const nearest=(p,r=430)=>G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,r)
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
  const color=m=>G.U.TYPE_COLOR[m.type]
  const tint={crit:'#ffed82',deathtouch:'#e6a0ff',frost:'#90f5ff',burn:'#ffae61',poison:'#aff988',stun:'#ffd891'}
  function hit(pl,e,m,k=1) {
    if(e.dead) return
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
    const dealt=e.hurt(n,color(m),e.x-pl.x,e.y-pl.y,m.knock)
    if(m.drain) pl.heal(m.drain*Math.sqrt(pl.atk))
    if(m.guard) pl.guard({amount:m.guard,dur:1.25,stacks:1,id:m.id})
    pl.dmgDealt+=dealt
    const steal=m.kind==='dash'?pl.mods.keywords.lifesteal||0:s.lifesteal
    pl.bank=Math.min(pl.maxHp*.08,pl.bank+steal*dealt)
    const textY=e.boss||e.dead?e.y-e.bodyH:e.barY()-5
    G.FX.dmgText(e.x,textY,Math.ceil(dealt),crit?tint.crit:'#fff5de',e)
    if(!e.dead || crit) G.FX.sparks(e.x,e.y-e.bodyH*.5,color(m),crit?13:5,crit?240:130)
    G.Audio.hit(m.type,crit)
    if(proc) {
      const label=proc==='crit'?'CRIT!':proc.toUpperCase()
      if(G.FX.callout(e.x,textY,label,tint[proc])) G.Audio.keyword(proc)
    } else if(e.dead && pl.creature.keywords.includes('Trample')) {
      G.FX.callout(e.x,e.y-e.bodyH,'TRAMPLE','#a4fa83')
    }
    if((steal || m.drain) && pl.hp<pl.maxHp && dealt>0 &&
       G.FX.callout(pl.x,pl.y-pl.bodyH,'LIFELINK','#ff9db9')) G.Audio.keyword('lifelink')
    if(crit) {
      G.FX.sheet(e.x,e.y-16,'crit')
      if(n>=25) G.FX.shake(1.6,e.x-pl.x,e.y-pl.y)
    }
  }
  function shoot(p,m,a) {
    const n=m.count
    for(let i=0;i<n;i++){
      // Leave one shot on target even with an even number of returning blades.
      const offset=m.kind==='nova'?i*TAU/n:m.kind==='boomerang'?(i-Math.floor(n/2))*m.spread:
        (i-(n-1)/2)*(m.arc?m.arc/Math.max(1,n-1):m.spread||.1)
      const speed=m.speed, boom=m.kind==='boomerang'?m.radius/speed:0
      G.Projectiles.spawn({m,x:p.x,y:p.y,vx:speed*Math.cos(a+offset),vy:speed*Math.sin(a+offset),
        hits:new Set(),boom,bsp:speed*1.1,r:m.size,life:m.life||(m.range?m.range/speed:3),pierce:boom?Infinity:m.pierce||0,color:color(m)})
    }
  }
  function segment(p,q,e,width) {
    const dx=q.x-p.x,dy=q.y-p.y
    const u=G.U.clamp(((e.x-p.x)*dx+(e.y-p.y)*dy)/(dx*dx+dy*dy||1),0,1)
    return Math.hypot(p.x+u*dx-e.x,p.y+u*dy-e.y)<=e.r+width/2
  }
  function cast(pl,m,target) {
    const a=target?angle(pl,target):0,r=m.radius,col=color(m)
    G.FX.castRing(pl.x,pl.y,col)
    G.Audio.cast(m.type)
    switch(m.kind) {
      case 'projectile': case 'boomerang': case 'nova': case 'cone':
        shoot(pl,m,a)
        break
      case 'beam': case 'dash': {
        const q={x:pl.x,y:pl.y}
        for(let i=0;i<r;i+=5){
          const x=pl.x+Math.min(i+5,r)*Math.cos(a),y=pl.y+Math.min(i+5,r)*Math.sin(a)
          if(m.kind==='dash' && !pl.hover && !G.World.floor(x,y)) break
          q.x=x; q.y=y
        }
        G.FX.line(pl.x,pl.y-16,q.x,q.y-16,col,m.width,G.Game.st.spawnPace<1 ? .5 : 1)
        for(const e of near(pl,r+m.width)) if(segment(pl,q,e,m.width)) hit(pl,e,m)
        if(m.kind==='dash') {pl.x=q.x; pl.y=q.y; pl.invuln=Math.max(pl.invuln,.28)}
        break
      }
      case 'chain': {
        const struck=new Set()
        let from=pl,to=target
        while(to && struck.size<m.count) {
          G.FX.line(from.x,from.y-18,to.x,to.y-18,col,8)
          hit(pl,to,m,.85**struck.size)
          struck.add(to)
          from=to
          to=near(from,r).filter(e=>!struck.has(e)).sort((u,v)=>distance(u,from)-distance(v,from))[0]
        }
        break
      }
      case 'melee': case 'aura':
        for(const e of near(pl,r)){
          if(m.kind==='aura'||Math.cos(angle(pl,e)-a)>=Math.cos(Math.min(TAU,m.arc)/2)) hit(pl,e,m)
        }
        G.FX.ring(pl.x,pl.y,8,r,col)
        break
      case 'buff':
        pl.guard(m)
        G.FX.ring(pl.x,pl.y,50,18,col)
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
  }
  function danger(x,y,r,dmg,origin) {fields.push({x,y,r,dmg,origin,life:.85,age:0})}
  function tickFields(pl,dt) {
    for(let i=fields.length-1;i>=0;i--){
      const f=fields[i],m=f.m
      f.age+=dt
      f.life-=dt
      if(!m) {
        if(f.life<=0){
          if(f.origin?segment(f.origin,f,pl,f.r):distance(pl,f)<f.r+pl.r) pl.hurt(f.dmg,null,f.origin||f)
          if(f.origin) G.FX.line(f.origin.x,f.origin.y,f.x,f.y,'#ff654d',f.r)
          else G.FX.ring(f.x,f.y,5,f.r,'#fe6452')
        }
      } else if(m.kind==='turret') {
        const target=nearest(f,m.range)
        if(target && f.age>=f.next) {shoot(f,m,angle(f,target)); f.next=f.age+m.rate}
      } else if(m.kind==='trail') {
        if(f.age>=f.next){ for(const e of near(f,m.radius)) hit(pl,e,m); f.next+=.45 }
      } else if((m.kind==='meteor' && f.life<=0) || (m.kind==='mine' && f.age>.3 && near(f,18).length)) {
        for(const e of near(f,m.radius)) hit(pl,e,m)
        G.FX.ring(f.x,f.y,6,m.radius,color(m))
        f.life=0
      }
      if(f.life<=0) fields.splice(i,1)
    }
  }
  function tick(dt,pl,now) {
    for(const spell of pl.moves) {
      const m=G.Stats.moveFor(pl,spell)
      if(m.kind==='orbit') {
        if(spell.version!==m){
          G.Projectiles.clearOrbs(pl,m.id)
          G.FX.castRing(pl.x,pl.y,color(m),m.radius)
          G.Audio.cast(m.type)
          for(let i=0;i<m.count;i++) G.Projectiles.spawnOrb({owner:pl,m,oa:i*TAU/m.count,
            ospeed:m.speed,orad:m.radius,r:m.size,color:color(m),rehit:m.cd})
          spell.version=m
        }
        continue
      }
      if((spell.t-=dt)>0) continue
      const reach=m.kind==='meteor'?360*pl.S.range:m.life?m.life*m.speed:m.kind==='boomerang'?m.radius:430*pl.S.range
      const target=nearest(pl,reach)
      if(!['buff','aura','mine','turret','trail','nova'].includes(m.kind) && !target) continue
      if(['melee','beam','dash'].includes(m.kind) && distance(pl,target)>m.radius+target.r) continue
      cast(pl,m,target)
      spell.t=m.cd
      if(!pl.anim.busy()) pl.anim.play('Attack')
    }
    tickFields(pl,dt)
    G.Projectiles.update(dt,pl,G.EnemyMgr.list)
    const shots=G.Projectiles.all()
    for(let i=shots.length-1;i>=0;i--){
      const p=shots[i]
      if(!p.friendly) {
        if(distance(p,pl)<p.r+pl.r) {
          if(p.boss) G.BossCombat.strike(p.boss,pl,p.dmg,p.effect)
          else pl.hurt(p.dmg,null,p)
          shots.splice(i,1)
        }
        continue
      }
      for(const e of near(p,p.r)){
        if(p.orb){
          if((p.hitLog.get(e)??-1)>now) continue
          p.hitLog.set(e,now+p.rehit)
        } else if(p.hits.has(e)) continue
        else p.hits.add(e)
        hit(pl,e,p.m)
        if(!p.orb && p.pierce--<=0){ shots.splice(i,1); break }
      }
    }
  }
  function draw(c,friendlyAlpha=1) {
    for(const f of fields){
      if(f.origin) {
        G.Hazards.lane(c,f.origin.x,f.origin.y,angle(f.origin,f),distance(f.origin,f),f.r,f.age/.85)
      } else G.FXMarker(c,f.x,f.y,f.m?.kind==='mine'?12:f.m?.radius||f.r||16,f.m?color(f.m):'#ff5f67')
      if(f.m) G.VFX.draw(c,f.m.kind==='meteor'?'rock':'star',f.m.type,f.x,f.y-(f.m.kind==='meteor'?f.life*180:10))
    }
    for(const p of G.Projectiles.all()) {
      const key=p.m?.type||p.boss?.types[0]||'r'
      G.VFX.draw(c,({w:'star',u:'drop',b:'shadow',r:'fire',g:'leaf',c:'shard'})[key],key,p.x,p.y-14,
        {scale:p.r/8,angle:Math.atan2(p.vy,p.vx),frame:Math.floor(p.t*10),alpha:p.friendly?friendlyAlpha:1})
      if(!p.friendly) G.FXMarker(c,p.x,p.y-14,p.r+3,'#ff6363')
    }
  }
  return {tick,draw,danger,segment,clear:()=>fields.length=0}
})()
