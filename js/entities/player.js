const SOUL_ORB_RATE = 1 / 1.5
const CONTACT_DAMAGE = 1.45
const CONTACT_PUSH = 175
const bossDamage=()=>.9*G.DevMode.values.bossDamage

G.Player = class {
  constructor(dex,plane) {
    const perks=G.Upgrades.perks({})
    Object.assign(this,{x:0,y:0,r:12,hp:0,maxHp:0,invuln:0,hitFlash:0,level:1,xp:0,need:7,
      gold:0,earned:0,kills:0,dmgDealt:0,statsVer:0,armorK:1,items:{},buffs:[],bank:0,
      bans:perks.bans,skips:perks.skips,rerolls:perks.rerolls,choices:3+perks.choices,
      banned:new Set(),sanctumRevive:perks.revive,mods:{sanctum:perks.sanctum,cards:{},plane:plane?.blessing.stats},
      drowning:0,submersion:0,armorBreak:0,water:plane?.id==='tides'?'sandbar':null,chill:0,venom:0,snag:null,snagImmune:0,sandTime:0,vx:0,vy:0})
    this.rush=null
    this.heldBossItem=this.burst=null
    this.rushReady=0
    this.drainWindow=[]
    this.bumpTime=0
    this.guardTime=this.sunShield=this.wardCooldown=this.souls=0
    this.chain=G.EVOLUTIONS[dex]??[dex]
    this.form(dex)
    this.moves=[G.Moves.instance(this.creature.starterSpell)]
    if(this.creature.signature) {
      this.ultimate={...this.creature.ultimate,charge:0,quick:false}
      this.wisps=[]
      this.trails=[]
      this.strikes=0
    }
    const extra=G.Moves.poolFor(this.creature).find(m=>m.id!==this.moves[0].id)
    if(perks.startMoves>1 && extra) G.Moves.learn(this,extra)
  }
  form(dex) {
    this.dex=dex
    this.creature=G.getCreature(dex)
    this.anim=new G.Sprites.Animator(dex,1,G.DB.save.foil.includes(dex))
    this.mods.keywords=this.creature.bonuses??G.Keywords.bonuses(this.creature)
    this.hover=this.creature.hovering || !!this.mods.keywords.flight
    this.bodyH=G.Sprites.bodyHeight(dex)
    G.RunItems.rebuild(this)
  }
  // Preview the exact whole-orb payout without consuming the fractional carry.
  goldPayout(n,mult=this.S.gold) {
    const total=this.earned+n*mult*SOUL_ORB_RATE
    const coins=Math.floor(total+1e-8)
    return {coins,carry:total-coins}
  }
  earnGold(n,mult) {
    const {coins,carry}=this.goldPayout(n,mult)
    this.gold+=coins
    this.earned=carry
  }
  stacks(id) { return this.items[id]||0 }
  get signature() {
    const first=this.moves[0]
    return first?.def.tiers?first:null
  }
  get attackRate() {
    if(!this.water || G.Shoals.safe(G.Game.st) || G.BossItems.is(this,'tide')) return 1
    const zone=G.Environment.water(this)
    return zone==='deep'?.64:zone==='shallow'?.82:1
  }
  stripArmor(seconds) {
    if(!!this.armorBreak===!!seconds) {
      this.armorBreak=Math.max(this.armorBreak,seconds)
      return
    }
    this.armorBreak=seconds
    this.refreshStats()
    if(seconds) G.FX.callout(this.x,this.y-this.bodyH,'ARMOR BREAK','#fff1a9')
  }
  refreshStats() {
    const s=this.S=G.Stats.total(this.mods)
    s.armor*=this.armorK*(this.armorBreak?.35:1)
    this.statsVer++
    this.luck=s.luck
    // The original forms gain HP on ascension. The five signatures instead
    // grow steadily through the first two boss cycles.
    const growthLevels=this.creature.hpGrowthLevels??8
    const growth=this.creature.signature?Math.min(growthLevels,this.level-1)*16:0
    const max=Math.round((this.creature.hp+s.hp+growth)*s.hpPct)
    if(!this.maxHp || this.hp>0) this.hp=G.U.clamp(this.hp+max-this.maxHp,1,max)
    this.maxHp=max
    this.atk=this.creature.atk*s.dmg*(1+.032*(this.level-1))
  }
  static xpNeeded(level) {
    return Math.ceil(7+3.1*(level-1)**1.95+.125*Math.max(0,level-7)**4)
  }
  // Preview grants first, exactly as the reward queue spends them.
  queuedLevels(bankedXp,grants) {
    let xp=this.xp+bankedXp,levels=grants
    let need=grants?G.Player.xpNeeded(this.level+levels):this.need
    while(xp>=need) {
      xp-=need
      levels++
      need=G.Player.xpNeeded(this.level+levels)
    }
    return levels
  }
  levelUp() {
    this.level++
    this.need=G.Player.xpNeeded(this.level)
    const next=this.chain[this.chain.indexOf(this.dex)+1]
    if(next && this.level>=4*(this.chain.indexOf(this.dex)+1)){
      this.form(next)
      if(!G.DB.save.owned.includes(next)) G.DB.save.owned.push(next)
      G.Eco.count('ascensions')
      G.DB.commit()
      G.FX.sheet(this.x,this.y,'evo')
      G.FX.ascend(this.x,this.y)
      G.Audio.ascend()
    } else {
      G.FX.sheet(this.x,this.y,'levelup')
      G.Audio.levelUp()
    }
    this.refreshStats()
  }
  healFactor(fromItem=false) {
    // Mercy Cup affects relic heals only. Form and plane bonuses also affect drains.
    return fromItem?this.S.heal:this.S.heal/(1+(this.mods.items.heal||0))
  }
  heal(n,fromItem=false,limit=Infinity) {
    if(this.dead || this.hp<=0) return
    this.hp=Math.min(this.maxHp,this.hp+Math.min(limit,n*this.healFactor(fromItem)))
  }
  get drainLimit() {return this.maxHp*.045}
  drain(n) {
    // Count effective healing in the last second of game time, after bonuses.
    const recent=this.drainWindow,now=G.Game.st.time
    while(recent.length && recent[0].time<=now-1+1e-9) recent.shift()
    const left=this.drainLimit-recent.reduce((sum,h)=>sum+h.gain,0)
    if(left<=0 || this.hp>=this.maxHp) return
    const hp=this.hp
    this.heal(n,false,left)
    if(this.hp>hp) recent.push({time:now,gain:this.hp-hp})
  }
  // Fixed max-HP rewards bypass heal modifiers and the lifesteal bank.
  restoreHealth(fraction,size) {
    if(this.dead || this.hp<=0 || this.hp>=this.maxHp) return 0
    const gain=Math.min(this.maxHp-this.hp,this.maxHp*fraction)
    this.hp+=gain
    G.FX.heal(this,gain,size==null)
    G.Audio.heal(size==null)
    return gain
  }
  hurt(n,source,origin=source,cap=Infinity) {
    const d=G.Game.st.encounter
    if(d && origin!==d.owner && origin!==d.site && (d.hold>0||d.protect>0||d.stage?.name==='hand'||
      (d.lock&&G.Encounters.dist(this,d.anchor)<=d.radius))) return false
    if(G.Wilderness.protected(this,origin)) return false
    if(this.invuln>0 || this.dead) return false
    if(G.BossItems.absorb(this)) return false
    if(G.Signatures.block(this)) return false
    if(Math.random()<this.S.dodge) {
      if(G.FX.callout(this.x,this.y-this.bodyH,'DODGE','#beffc1')) G.Audio.keyword('dodge')
      return false
    }
    // Enemy attacks include projectiles, boss strikes and unthemed danger zones.
    if(origin && !origin.planeHazard)
      n*=origin.boss || origin.bossLanding ? bossDamage() : G.DevMode.values.enemyDamage
    if(origin && !origin.planeHazard && !origin.bossLanding)
      n*=G.Chests.underlevelMult(Math.hypot(this.x,this.y),this.level)
    // Only body collisions supply a source. All attackers share the same guard.
    let loss=n*G.Stats.taken(this.S)
    if(source) {
      loss=Math.min(this.maxHp*.45,loss*(source.boss?1:CONTACT_DAMAGE)*(.85*G.DevMode.values.contactDamage)*this.S.contactLess)
      const [dx,dy]=G.U.norm(this.x-source.x,this.y-source.y)
      this.vx+=CONTACT_PUSH*dx
      this.vy+=CONTACT_PUSH*(dx||dy?dy:1)
    }
    // Catch exceptional scripted strikes after mitigation. Body hits already
    // have a tighter limit, and endless waves retain their damage scaling.
    if(origin?.boss && !origin.ascended) loss=Math.min(loss,this.maxHp*.62)
    loss=Math.min(loss,cap)
    this.hp-=loss
    G.FX.damage(this,loss)
    this.invuln=.55*(source?G.DevMode.values.contactGrace:1)+this.S.ward
    this.hitFlash=.12
    if(this.S.ward) {
      G.FX.ring(this.x,this.y,16,48,'#9deaff',this.S.ward)
      if(G.FX.callout(this.x,this.y-this.bodyH,'WARD','#9deaff')) G.Audio.keyword('ward')
    }
    this.anim.play('Hurt')
    G.FX.shake(3.5,origin?this.x-origin.x:0,origin?this.y-origin.y:1)
    G.Audio.hurt()
    G.RunItems.onHurt(this,n)
    if(this.hp<=0 && !G.RunItems.onLethal(this)) this.dead=true
    if(source && this.S.thorns) G.RunItems.itemHit(this,source,this.S.thorns,'thorn-helm','#ffa27b')
    return true
  }
  // Like venom, attrition cannot kill or grant protection against a real hit.
  sandTick(n) {
    if(G.Wilderness.protected(this,{key:'w'})) return
    if(this.invuln>0 || this.dead || this.hp<=1) return
    const before=this.hp
    this.hp=Math.max(1,this.hp-n*G.Stats.taken(this.S))
    G.FX.damage(this,before-this.hp)
    G.FX.dmgText(this.x,this.y-this.bodyH,'SINKING','#ffdb78')
  }
  guard(m) {
    const same=this.buffs.filter(b=>b.id===m.id)
    if(same.length>=m.stacks) this.buffs.splice(this.buffs.indexOf(same[0]),1)
    this.buffs.push({id:m.id,left:m.dur,amount:m.amount,stat:m.stat||'def'})
    this.refreshGuard()
  }
  refreshGuard() {
    const reduce=1-this.buffs.reduce((k,b)=>b.stat==='def'?k*(1-b.amount):k,1)
    if(this.mods.buffs?.reduce===reduce) return
    this.mods.buffs={reduce}
    this.refreshStats()
  }
  update(dt,axis) {
    if(this.armorBreak) {
      if(this.armorBreak<=dt || G.Shoals.safe(G.Game.st)) this.stripArmor(0)
      else this.armorBreak-=dt
    }
    const d=G.Game.st.encounter
    const [dx,dy]=G.Encounters.input(this,axis,dt), terrain=G.Hazards.movement(this,dt)
    const slow=Math.min(this.chill>0?.68:1,terrain?.speed??1)
    const vx=this.vx+(terrain?.x??0),vy=this.vy+(terrain?.y??0)
    this.chill=Math.max(0,this.chill-dt)
    if(this.venom>0){
      this.venom=Math.max(0,this.venom-dt)
      const before=this.hp
      if(!G.Wilderness.protected(this,{types:this.venomTypes}))
        this.hp=Math.max(1,this.hp-this.venomRate*dt*(this.bossVenom?bossDamage():1))
      G.FX.damage(this,before-this.hp)
    }
    this.invuln=Math.max(0,this.invuln-dt)
    this.hitFlash=Math.max(0,this.hitFlash-dt)
    this.anim.loop(dx||dy||this.rush?'Walk':'Idle')
    if(this.rush) this.anim.dir=G.Sprites.dirFromAngle(Math.atan2(this.rush.dy,this.rush.dx))
    else if(dx||dy) this.anim.dir=G.Sprites.dirFromAngle(Math.atan2(dy,dx))
    const x=this.x,y=this.y
    if(this.creature.signature) G.Signatures.step(this,dt,dx,dy)
    else this.steering=dx||dy?Math.atan2(dy,dx):null
    this.bumpTime=Math.max(0,this.bumpTime-dt)
    if(G.Game.st.puzzle) this.rush=null
    else if(this.rush) G.Combat.stepRush(this,dt,slow,vx,vy)
    else {
      const speed=Math.min(slow,G.Environment.speed(this))*G.BossRites.clockRate(this)
      let step=this.creature.spd*this.S.spd*1.68*speed*G.DevMode.values.playerSpeed*(this.burst?.boost>0?1.4:1)
      let blocked
      if(d) {
        if(d.patch && G.Encounters.dist(this,d.patch)<=42+this.r) step*=.75
        if(d.stage.name==='runway') {
          const onPath=G.Combat.segment(d.runway.from,d.runway.to,this,44)
          const along=dx*Math.cos(d.heading)+dy*Math.sin(d.heading)
          if(onPath&&along>.84&&!d.spent) {
            d.boost=true
            step*=2
          } else if(d.boost) d.spent=true
        }
        const start=G.Encounters.pos(this)
        blocked=G.World.move(this,step*dx*dt,step*dy*dt,dx||dy)
        G.Encounters.walked(this,start.x,start.y,dt)
        if(!d.hold && (vx||vy)) G.World.move(this,vx*dt,vy*dt)
      } else blocked=G.World.move(this,(step*dx+vx)*dt,(step*dy+vy)*dt,dx||dy)
      if(blocked && !this.bumpTime && (dx||dy) && (this.x-x)*dx+(this.y-y)*dy<step*dt*.15) {
        this.bumpTime=.42
        this.bumpAngle=Math.atan2(dy,dx)
      }
    }
    if(d) G.Encounters.contain(this)
    this.motion={x:(this.x-x)/(dt||1),y:(this.y-y)/(dt||1)}
    this.vx*=Math.exp(-7*dt); this.vy*=Math.exp(-7*dt)
    this.anim.update(dt)
    const n=this.buffs.length
    this.buffs=this.buffs.filter(b=>(b.left-=dt)>0)
    if(n!==this.buffs.length) this.refreshGuard()
    const pay=Math.min(this.bank,this.maxHp*.04*dt)
    this.bank-=pay
    this.hp=Math.min(this.maxHp,this.hp+dt*this.S.regen+pay)
    G.RunItems.tick(this,dt)
  }
  draw(c) {
    G.Sprites.drawShadow(c,this.dex,this.x,this.y)
    G.FXMarker(c,this.x,this.y,24,'#080810')
    G.FXMarker(c,this.x,this.y,22,this.chill?'#75e6ff':this.venom?'#cc82f6':'#ffeb83')
    if(this.bumpTime>.28) {
      c.save()
      c.globalAlpha*=(this.bumpTime-.28)/.14
      c.strokeStyle='#fff1c0';c.lineWidth=3
      c.beginPath()
      c.ellipse(this.x,this.y,26,17,0,this.bumpAngle-.65,this.bumpAngle+.65)
      c.stroke()
      c.restore()
    }
    if(this.invuln>0 && this.S.ward) G.FXMarker(c,this.x,this.y,28,'#9deaff')
    const sink=this.bodyH*this.submersion
    const tip=this.y-this.bodyH+sink-12
    c.fillStyle='#fff493'
    c.beginPath()
    c.moveTo(this.x-7,tip-6); c.lineTo(this.x+7,tip-6); c.lineTo(this.x,tip+3)
    c.closePath(); c.fill(); c.strokeStyle='#100c13'; c.stroke()
    this.anim.draw(c,this.x,this.y,{sink,color:G.U.TYPE_COLOR[this.creature.types[0]],flash:this.hitFlash>0,softFlash:true})
    if(sink) G.Shoals.collar(c,this)
  }
}
