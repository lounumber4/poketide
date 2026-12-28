// Contact, attacks, shots and boss poison all derive from the same base damage.
const ENEMY_DAMAGE_MULT = 1.15
const ENEMY_XP_MULT = .25

G.EnemyMgr = {
  list:[],
  all(){return this.list},
  // Resolve the closest eligible foot once per owner, before rolling procs.
  queryCircle(x,y,r,eligible){
    const result=[]
    for(const e of this.list) {
      if(e.dead||e.submerged||e.yielding) continue
      // Independent parts (a twin or breakable wall) each take area hits.
      if(e.targets) {
        for(const b of e.targets) if(!b.dead && !b.ash && G.U.dist2(x,y,b.x,b.y)<=(r+b.r)**2 && (!eligible||eligible(b))) result.push(b)
        continue
      }
      const b=e.bodies?G.Encounters.closest(e,x,y,eligible):e
      if(b && G.U.dist2(x,y,b.x,b.y)<=(r+b.r)**2 && (e.bodies||!eligible||eligible(e))) result.push(b)
    }
    return result
  }
}

G.Enemy = class {
  constructor(c,x,y,tier,boss=false,slot=0) {
    this.c=c
    this.dex=c.dex
    this.x=x
    this.y=y
    this.role=c.role
    this.types=c.types
    this.boss=boss
    this.maxHp=this.hp=tier.hp
    this.damage=tier.dmg*ENEMY_DAMAGE_MULT
    this.speed=tier.spd || 72
    this.xp=tier.xp*(boss?1:ENEMY_XP_MULT)
    this.goldDrop=boss?50+slot*20:2
    this.elite=false
    this.hover=c.hovering
    this.miniBoss=!!c.miniBoss
    if(c.mechanics?.[0].plates) this.plates=c.mechanics[0].plates
    this.submersion=0
    const key=this.miniBoss?'elite-'+c.dex:c.dex
    this.anim=new G.Sprites.Animator(boss?G.Sprites.bossKey(c.dex):key)
    this.resize(boss?3:.85)
    this.cool=G.U.rand(1.3,3.4)
    this.cast=tier.cast||3.8
    this.root=this.freeze=this.burn=this.poison=this.slow=this.stun=this.flash=this.shield=this.dot=0
    this.trailHp=0
    this.vx=this.vy=0
    if(boss && G.Bosses[c.dex]) G.BossCombat.init(this,slot)
  }
  resize(scale,collision=scale) {
    const key=this.miniBoss?this.anim.dex:this.dex
    this.scale=this.anim.scale=scale
    this.r=G.Sprites.bodyRadius(key,collision)
    this.bodyH=G.Sprites.bodyHeight(key,scale)
  }
  hurt(n,color,dx=0,dy=0,knock=0,move={},crit=false) {
    if(this.dead || this.ash || this.sealed || this.submerged || this.pending || this.yielding) return 0
    const {credit=true,ultHits=0}=move
    if(n>0 && (G.BossDuels.block(this) || G.BossDuels.deflect(this))) return 0
    if(this.fixture || this.encounter) knock=0
    if(this.recruit && (G.BossRites.shared(this)&2)) n*=.68
    if(this.openBark) n*=1.35
    if(this.guard) n=G.Solar.mitigate(this,n,dx,dy,move)
    if(this.plates && n>0 && !move.dot) n=G.Peaks.chip(this,n)
    if(this.standard || this.outrider || this.grave) knock=0
    const pl=G.Game.player
    const [u,v]=move.push?G.U.norm(move.push.x,move.push.y):G.U.norm(dx,dy)
    if(this.boss) knock*=this.marching?0:.18
    if(this.miniBoss) knock*=.32
    // A charge cannot use the hunters' stuck recovery to push through a wall.
    if(move.push && knock && G.World.floor(this.x,this.y)) {
      this.chargePush=knock
      this.hover=false
    }
    this.vx+=u*knock
    this.vy+=v*knock
    if(this.signature && !this.encounter && this.dex===231 && credit && n>0) n*=G.BossLegends.weakness(move)
    const incoming=n*(this.shield>0 ? .5 : 1)*(this.poison?pl.S.decay:1)
    const net=move.kind==='sunburst'?n:this.signature?G.BossCombat.mitigate(this,incoming,ultHits):G.Tactics.protect(this,incoming)
    const dealt=Math.min(this.hp,net)
    if(this.c.mechanics?.[0].interrupt) G.Fen.interrupt(this,dealt)
    // Keep the leading edge across a volley, including same-frame pellets.
    if(!this.boss && dealt>0) this.trailHp=Math.max(this.trailHp,this.hp)
    this.hp-=dealt
    if(this.signature && credit && dealt>0 && this.hp>0) {
      G.BossRites.hit(this,dealt)
      G.BossDuels.hit(this,dealt)
      if(this.dex===230) G.BossLegends.shed(this,dealt)
    }
    if(this.bark && dealt>0 && credit && !move.dot) G.Forest.reflect(this,dealt,dx,dy,move)
    // Account here before on-kill chains. Each hit has passed armor, boss
    // pressure and the remaining-HP cap. Uncredited damage grants nothing.
    if(credit && dealt>0) {
      G.FX.damage(this,dealt,crit)
      pl.dmgDealt+=dealt
      if(pl.ultimate) G.Signatures.charge(pl,dealt)
    }
    if(!this.encounter) this.flash=.09
    else if(this.age>=(this.tintAt||0)) {this.flash=.07;this.tintAt=this.age+.25}
    if(this.hp>0) {
      if(this.signature) G.BossCombat.shift(this,pl)
      else this.anim.play('Hurt')
      return dealt
    }
    this.die(color,credit,net-dealt)
    if(this.fixture && credit && !this.crafted) G.BossDuels.broken(this,move)
    return dealt
  }
  die(color,credit,overkill=0) {
    if(this.dead || this.ash || this.sealed || this.encounter?.plan.rebirth?.(this.encounter,this)) return
    this.hp=0
    this.dead=true
    G.FX.sparks(this.x,this.y-this.bodyH*.45,color||G.U.TYPE_COLOR[this.types[0]],this.boss?28:10,this.boss?370:185)
    this.anim.play('Faint',{hold:true})
    if(this.solar || this.standard || this.c.enemyOnly) G.Solar.leave(this,G.Game.st)
    if(this.encounter) G.Encounters.dispose(this)
    else if(this.signature) G.BossRites.dismiss(this,G.Game.st)
    if(this.carrier || this.recruit) return
    if(this.standard || this.outrider || this.grave) return
    if(credit && !this.boss) {
      const claimed=G.BossRites.record(this,G.Game.st)
      if(G.Game.st.plane.id==='bog') G.Fen.death(this,overkill,claimed)
    }
    if(credit && !this.boss && !this.returned) G.BossDuels.kill(this,G.Game.player)
    if(G.Game.st.arena) {
      if(credit) G.Bestiary.kill(G.Game.st.arena,this)
      return
    }
    if(this.returned) return
    if(this.boss) G.Game.player.restoreHealth(.5)
    if(!credit) return
    const pl=G.Game.player
    pl.kills++
    G.BossItems.onKill(pl,this)
    if(G.BossItems.is(pl,'wick')) pl.drain(pl.maxHp*.018)
    const st=G.Game.st
    G.Records.score(st,pl,this.points??(this.boss?1000:1))
    if(this.boss) {
      st.bossesSlain++
      if(!this.ascended && this.slot===G.Enemies.BOSS_SLOTS.length-1) st.titanSlain=true
      G.Records.check(st,true)
    }
    if(!this.boss) G.Hearts.drop(this,pl,G.Game.st)
    if(pl.signature) G.Signatures.onKill(pl,this)
    pl.earnGold(this.goldDrop)
    G.Eco.count('totalKills')
    if(this.miniBoss) G.MiniBoss.reward(this,pl,st)
    else if(this.xp>0) st.drops.push({x:this.x,y:this.y,value:this.xp,bonus:this.boss})
    if(this.boss) {
      G.Eco.count('bossesTotal')
      G.BossCombat.reward(this)
    }
    if(this.c.mechanics?.[0].kind!=='ignite') G.Environment.death(this)
    G.RunItems.onKill(pl,this)
  }
  shoot(a,n) {
    for(let i=0;i<n;i++) {
      const angle=a+(i-(n-1)/2)*.32
      G.Projectiles.spawn({x:this.x,y:this.y,source:this,types:this.types,friendly:false,vx:440*Math.cos(angle),
        vy:440*Math.sin(angle),r:6,life:1.07,color:G.Danger.crimson,dmg:this.damage*.8})
    }
  }
  special(pl,d,a) {
    const x=this.x,y=this.y
    if(this.encounter) return
    this.anim.play('Attack')
    if(this.signature) return G.BossCombat.cast(this,pl)
    switch(this.role) {
      case 'ranged':
      case 'fan':
      case 'summoner':
      case 'charger':
      case 'jumper': G.Tactics.channel(this,a); break
      case 'healer':
        for(const e of G.EnemyMgr.queryCircle(x,y,110))
          if(!e.boss) e.hp=Math.min(e.maxHp,e.hp+Math.min(this.maxHp*.16,e.maxHp*.12))
        G.FX.hostile.ring(x,y,8,110,'#8bf7c6',.55)
        break
      case 'tank': this.shield=2; break
      case 'beamer': G.Combat.danger(x+Math.cos(a)*345,y+Math.sin(a)*345,22,this.damage,{x,y,types:this.types,sourceName:this.c.name}); break
      case 'zoner': G.Hazards.zone(pl,pl.x,pl.y,62,this.damage,null,G.Tactics.windup(1.3),this.types,this.c.name); break
    }
  }
  statuses(dt,pl) {
    for(const key of ['flash','stun','slow','shield','burn','poison','root','freeze']) this[key]=Math.max(0,this[key]-dt)
    // Hold during the hit flash, then drain a full bar in 0.4 seconds.
    if(!this.flash && this.trailHp>this.hp) this.trailHp=Math.max(this.hp,this.trailHp-dt*this.maxHp*2.5)
    if((this.dot-=dt)<=0) {
      this.dot=.5
      const dmg=(this.burn?this.scorch*3*pl.S.burnPower:0)+(this.poison?this.venom*2*pl.S.poisonPower:0)
      if(dmg) this.hurt(dmg*Math.sqrt(pl.atk),null,0,0,0,{dot:true})
    }
  }
  update(dt,pl) {
    if(!this.falling) this.anim.update(dt)
    if(this.dead) { this.fade=(this.fade||0)+dt; return }
    if(this.yielding||this.yieldBoss) return
    if(this.fixture) {
      this.stun=Math.max(0,this.stun-dt)
      this.flash=Math.max(0,this.flash-dt)
      return
    }
    if(this.stoneLife && (this.stoneLife-=dt)<=0) return this.die(null,false)
    if(this.guard || this.solar || this.station || this.reflected || this.lift)
      G.Solar.tick(this,dt,G.Game.st,pl)
    if(this.rally) G.EnemyMechanics.expire(this,dt)
    this.statuses(dt,pl)
    if(this.dead) return
    if(this.rising>0 && (this.rising-=dt)>0) return
    if(this.outrider || this.grave) return
    if(this.standard) {
      if(G.Game.st.landing) this.die(null,false)
      else if(!this.freeze && (this.cool-=dt)<=0) {
        G.EnemyMechanics.rally(this,this.standard)
        this.cool=.45
      }
      return
    }
    if(this.freeze) {
      if(G.Game.st.landing && this.intent) G.EnemyMechanics.update(this,pl,dt,Infinity)
      return
    }
    if(this.affix) G.Tactics.affix(this,dt,pl)
    if(this.broken>0 && (this.broken-=dt)<=0) {this.broken=0;this.ward=null}
    if(this.signature) G.BossCombat.update(this,pl,dt)
    if(this.encounter) return
    const dx=pl.x-this.x,dy=pl.y-this.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
    this.anim.dir=G.Sprites.dirFromAngle(this.shell?.a??this.bark?.a??a)
    if(this.c.mechanics && G.EnemyMechanics.update(this,pl,dt,d)) return
    const far=['beamer','ranged','fan','zoner','summoner'].includes(this.role)
    let speed=this.speed*(this.slow?1-this.chill:1)*(this.sprint?1.65:1)
    if(this.recruit==='brood') {
      const gifts=G.BossRites.shared(this)
      if(gifts&1) speed*=1.35
      if(gifts&4) this.hp=Math.min(this.maxHp,this.hp+this.maxHp*.055*dt)
    }
    if(this.tailwind) speed*=1.25
    if(this.solar) speed=Math.min(365,speed*this.solar.speed)
    if(this.miniBoss && d>320) speed=Math.max(speed,Math.min(420,d*.78))
    if(far && !this.signature && d<(this.role==='summoner'?250:205)) speed=d<144?-speed*.55:0
    const slot=this.brewTarget || this.flank?.target || G.Solar.steer(this,pl)
    const heading=slot?Math.atan2(slot.y-this.y,slot.x-this.x):a
    if(this.brewTarget) speed=Math.min(this.brewSpeed,4*Math.hypot(slot.x-this.x,slot.y-this.y))
    else if(slot) speed=Math.min(Math.abs(speed)+50,4*Math.hypot(slot.x-this.x,slot.y-this.y))
    if(this.flank) speed=Math.min(365,speed*1.28)
    if(this.signature) speed=G.BossCombat.speed(this,speed,d)
    else if(G.Game.st.landing) speed=G.BossEncounter.retreat(this,G.Game.st.landing,speed)
    // Scale the final steering velocity, including ranged backsteps and boss
    // pursuit. Impulses and timed attacks keep their original paths and clocks.
    speed=G.U.clamp(speed,-480,480)*G.DevMode.values.enemySpeed
    const aura=pl.burst?.item
    if(G.BossItems.onSlab(pl,this)) speed*=.55
    if(aura?.snare && d<=aura.radius+this.r) speed*=1-aura.snare
    if(this.root || this.stun || this.wind>0) speed=0
    const castDt=this.role==='summoner' && !this.boss?dt*(G.Game.st.spawnPace??1):dt
    if(!this.c.mechanics && !this.wind && !this.rush && !this.march && (this.cool-=castDt)<=0 && !this.attacking && !this.exposed && d<(this.signature?390:320)){
      this.cool=this.cast
      if(!this.signature && (this.role==='ranged'||this.role==='fan'))
        this.cool=G.U.clamp(this.cast*.72,2.3,3.2)
      this.special(pl,d,a)
    }
    this.anim.loop(speed?'Walk':'Idle')
    if(this.wind>0) {
      if((this.wind-=dt)<=0) {
        this.wind=0
        G.Tactics.release(this)
      }
    } else if(this.rush>0 && !this.root && !this.stun) {
      const step=Math.min(dt,this.rush)
      this.rush-=step
      this.x+=step*this.charge[0]
      this.y+=step*this.charge[1]
    } else if(this.march && !this.root && !this.stun) {
      const m=this.march
      if(!G.Game.st.landing) {
        this.x+=m.dx*m.speed*dt*G.DevMode.values.enemySpeed
        this.y+=m.dy*m.speed*dt*G.DevMode.values.enemySpeed
      }
      if((m.left-=dt)<=0 || G.Game.st.landing) this.march=null
    } else if(!this.root && !this.rush) {
      const ox=this.x,oy=this.y
      let blocked=false
      if(!this.signature || (!this.dash && this.lock<=0))
        blocked=G.World.move(this,(Math.cos(heading)*speed+this.vx)*dt,(Math.sin(heading)*speed+this.vy)*dt)
      if(!this.chargePush) {
        if(speed && ox===this.x && oy===this.y) this.hover=true
        // A glancing collision can slide indefinitely along the same tree line.
        // Hunters step through a blocked tile and ground again on the far side.
        if(this.miniBoss && speed && blocked) this.hover=true
        else if(G.World.floor(this.x,this.y)) this.hover=this.c.hovering
      }
    }
    const drag=Math.exp(-6*dt)
    this.vx*=drag
    this.vy*=drag
    // Other spells can keep adding velocity. Only track the charge's share.
    if(this.chargePush && (this.chargePush*=drag)<1) {
      this.chargePush=0
      this.hover=this.c.hovering
    }
    if(!this.dead && !this.dash && !(this.miniBoss && G.Game.st.landing) &&
       (!this.signature || (this.lock<=0 && !this.exposed && this.age>=this.contactAt)) &&
       G.U.dist2(this.x,this.y,pl.x,pl.y)<(pl.r+this.r)**2 &&
       pl.hurt(this.damage,this) && !this.boss && !this.rush && !this.wind) {
      // A body hit separates both combatants. Slow melee builds need room
      // to turn and fire before the same pursuer can make contact again.
      this.vx-=Math.cos(a)*430
      this.vy-=Math.sin(a)*430
      this.stun=Math.max(this.stun,.45)
    }
  }
  rise() {
    if(this.encounter) return G.BossEffects.lift(this.encounter)
    if(this.intent?.lift) return this.intent.lift
    if(this.lift) return Math.min(16,this.lift*32)
    if(this.intent?.pounce && this.intent.progress) return 34*Math.sin(Math.PI*this.intent.progress)
    if(this.intent?.kind==='shockwave') return 14*this.intent.age/this.intent.wind
    return this.dash?.leap?40*Math.sin(Math.PI*this.dash.t/.28):
      this.role==='jumper' && this.rush>0?45*Math.sin(this.rush/.55*Math.PI):0
  }
  // Airborne sprites clear the waterline. Badges and health bars follow
  // the visible head even when the takeoff tile is still deep.
  sink(rise) {
    return rise?0:this.bodyH*this.submersion
  }
  headY(rise=this.rise()) {
    return this.y-rise-this.bodyH+this.sink(rise)
  }
  barY(rise=this.rise()) {
    return Math.round(this.headY(rise))-(this.elite?36:12)
  }
  drawHealth(c,rise) {
    const w=46,h=8,x=Math.round(this.x)-w/2,y=this.barY(rise)
    const hp=G.U.clamp(Math.round(w*this.hp/this.maxHp),1,w-1)
    const motion=!G.Settings.get('reduceMotion')
    c.fillStyle=motion && this.flash?'#fff9df':'#100b1b'
    c.fillRect(x-2,y-2,w+4,h+4)
    c.fillStyle='#401728'
    c.fillRect(x,y,w,h)
    if(motion && this.trailHp>this.hp) {
      c.fillStyle='#fff3ce'
      c.fillRect(x,y,Math.round(w*this.trailHp/this.maxHp),h)
    }
    c.fillStyle='#f34c65'
    c.fillRect(x,y,hp,h)
    c.fillStyle='#ff9e99'
    c.fillRect(x,y,hp,2)
  }
  drawWarning(c) { G.Tactics.warning(c,this) }
  draw(c) {
    if(this.submerged || this.falling || this.yielding) return
    if(this.encounter && !this.dead) return G.BossEffects.actors(c,this.encounter)
    if(this.recruit==='oozes') {if(!this.dead) G.TrialArt.ooze(c,this);return}
    if(this.crafted) {if(!this.dead) G.LegendArt.prop(c,this);return}
    if(this.fixture) {if(!this.dead) G.DuelArt.prop(c,this);return}
    if(this.grave && (!this.grave.sentry || this.dead)) return
    if(this.outrider && this.dead) return
    if(this.standard) {
      if(!this.dead) G.Solar.drawStandard(c,this)
      return
    }
    G.Sprites.drawShadow(c,this.miniBoss?this.anim.dex:this.dex,this.x,this.y,this.scale)
    if(this.miniBoss && !this.dead) G.MiniBoss.ring(c,this)
    if(this.elite && !this.dead) {
      G.FXMarker(c,this.x,this.y,this.r+5,'#25132b')
      G.FXMarker(c,this.x,this.y,this.r+3,'#ffda68')
    }
    if(this.signature && !this.dead) G.BossCombat.aura(c,this)
    const rise=this.rise()
    const sink=this.sink(rise)
    const emerge=this.recruit==='zombies' && this.rising>0 && !this.dead && !G.Settings.get('reduceMotion')
      ?this.rising*1.8*this.bodyH:0
    this.anim.draw(c,this.x,this.y-rise,{sink:sink+emerge,gold:this.elite && !this.dead,flash:!this.signature && this.flash>0,color:G.U.TYPE_COLOR[this.types[0]]})
    if(sink) G.Shoals.collar(c,this)
    if(this.recruit && !this.dead) G.BossRiteArt.badge(c,this)
    if(!this.dead && (this.sunWard || this.tailwind || this.signature)) G.DuelArt.badge(c,this)
    if(this.dead) return
    c.save()
    c.globalAlpha*=G.Settings.get('dangerOpacity')
    G.FXMarker(c,this.x,this.y,this.r,G.Danger.crimson)
    c.restore()
    if(this.signature && this.dex>=228) G.LegendArt.badge(c,this)
    if(this.signature && this.age>=.48) G.BossCombat.health(c,this)
    if(this.shield) G.FXMarker(c,this.x,this.y,this.r+7,'#96deff')
    if(!this.boss && !this.miniBoss) {
      G.Tactics.badge(c,this,rise)
      if(this.hp<this.maxHp) this.drawHealth(c,rise)
    }
  }
}
