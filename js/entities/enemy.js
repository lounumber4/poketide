// Contact, attacks, shots and boss poison all derive from the same base damage.
const ENEMY_DAMAGE_MULT = 1.15
const ENEMY_XP_MULT = .5

G.EnemyMgr = {
  list:[],
  all(){return this.list},
  queryCircle(x,y,r){return this.list.filter(e=>!e.dead && G.U.dist2(x,y,e.x,e.y)<=(r+e.r)**2)}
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
    this.scale=boss?3:.85
    this.anim=new G.Sprites.Animator(c.dex,this.scale)
    this.r=G.Sprites.bodyRadius(c.dex,this.scale)
    this.bodyH=G.Sprites.bodyHeight(c.dex,this.scale)
    this.cool=G.U.rand(1.3,3.4)
    this.cast=tier.cast||3.8
    this.root=this.freeze=this.burn=this.poison=this.slow=this.stun=this.flash=this.shield=this.dot=0
    this.trailHp=0
    this.vx=this.vy=0
    if(boss && G.Bosses[c.dex]) G.BossCombat.init(this,slot)
  }
  hurt(n,color,dx=0,dy=0,knock=0) {
    if(this.dead) return 0
    const pl=G.Game.player
    const [u,v]=G.U.norm(dx,dy)
    if(this.boss) knock*=this.marching?0:.18
    this.vx+=u*knock
    this.vy+=v*knock
    const incoming=n*(this.shield>0 ? .5 : 1)*(this.poison?pl.S.decay:1)
    const dealt=Math.min(this.hp,this.signature?G.BossCombat.mitigate(this,incoming):incoming)
    // Keep the leading edge across a volley, including same-frame pellets.
    if(!this.boss && dealt>0) this.trailHp=Math.max(this.trailHp,this.hp)
    this.hp-=dealt
    this.flash=.09
    if(this.hp>0) {
      if(this.signature) G.BossCombat.shift(this,pl)
      else this.anim.play('Hurt')
      return dealt
    }
    this.die(color,true)
    return dealt
  }
  die(color,credit) {
    if(this.dead) return
    this.hp=0
    this.dead=true
    G.FX.sparks(this.x,this.y-this.bodyH*.45,color||G.U.TYPE_COLOR[this.types[0]],this.boss?28:10,this.boss?370:185)
    this.anim.play('Faint',{hold:true})
    if(!credit) return
    const pl=G.Game.player
    pl.kills++
    if(pl.signature) G.Signatures.onKill(pl,this)
    pl.earnGold(this.goldDrop)
    G.Eco.count('totalKills')
    G.Game.st.drops.push({x:this.x,y:this.y,value:this.xp,bonus:this.boss})
    if(this.boss) {
      G.Eco.count('bossesTotal')
      G.BossCombat.reward(this)
    }
    G.Environment.death(this)
    G.RunItems.onKill(pl,this)
  }
  shoot(a,n) {
    for(let i=0;i<n;i++) {
      const angle=a+(i-(n-1)/2)*.32
      G.Projectiles.spawn({x:this.x,y:this.y,friendly:false,vx:155*Math.cos(angle),
        vy:155*Math.sin(angle),r:7,life:3,color:G.Danger.crimson,dmg:this.damage*.8})
    }
  }
  special(pl,d,a) {
    const x=this.x,y=this.y
    this.anim.play('Attack')
    if(this.signature) return G.BossCombat.cast(this,pl)
    switch(this.role) {
      case 'ranged': this.shoot(a,1); break
      case 'fan': this.shoot(a,3); break
      case 'healer':
      case 'shielder':
        for(const e of G.EnemyMgr.queryCircle(x,y,110)){
          if(this.role==='shielder') e.shield=2
          else e.hp=Math.min(e.maxHp,e.hp+Math.min(this.maxHp*.16,e.maxHp*.12))
        }
        G.FX.ring(x,y,8,110,'#8bf7c6',.55)
        break
      case 'summoner': G.Spawner.spawn(x+25,y,0,true); break
      case 'tank': this.shield=2; break
      case 'charger':
      case 'jumper':
        this.wind=.75
        this.charge=[Math.cos(a)*350,Math.sin(a)*350]
        break
      case 'beamer': G.Combat.danger(x+Math.cos(a)*345,y+Math.sin(a)*345,22,this.damage,{x,y}); break
      case 'zoner': G.Hazards.zone(pl,pl.x,pl.y,62,this.damage); break
      case 'bomber':
        if(d<90) {G.Combat.danger(x,y,94,this.damage*2); if(!this.boss) this.hurt(this.hp*3)}
        else this.cool=.25
        break
    }
  }
  update(dt,pl) {
    this.anim.update(dt)
    if(this.dead) { this.fade=(this.fade||0)+dt; return }
    for(const key of ['flash','stun','slow','shield','burn','poison','root','freeze']) this[key]=Math.max(0,this[key]-dt)
    // Hold during the hit flash, then drain a full bar in 0.4 seconds.
    if(!this.flash && this.trailHp>this.hp) this.trailHp=Math.max(this.hp,this.trailHp-dt*this.maxHp*2.5)
    if((this.dot-=dt)<=0) {
      this.dot=.5
      const dmg=(this.burn?this.scorch*3*pl.S.burnPower:0)+(this.poison?this.venom*2*pl.S.poisonPower:0)
      if(dmg) pl.dmgDealt+=this.hurt(dmg*Math.sqrt(pl.atk))
      if(this.dead) return
    }
    if(this.freeze) return
    if(this.signature) G.BossCombat.update(this,pl,dt)
    const dx=pl.x-this.x,dy=pl.y-this.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
    this.anim.dir=G.Sprites.dirFromAngle(a)
    const far=['beamer','ranged','fan','zoner'].includes(this.role)
    let speed=this.speed*(this.slow?1-this.chill:1)
    if(far && d<155) speed=d<105?-speed*.6:0
    if(this.signature) speed=G.BossCombat.speed(this,speed,d)
    else if(G.Game.st.landing) speed=G.BossEncounter.retreat(this,G.Game.st.landing,speed)
    // Scale the final steering velocity, including ranged backsteps and boss
    // pursuit. Impulses and timed attacks keep their original paths and clocks.
    speed*=G.DevMode.values.enemySpeed
    if(this.root || this.stun || this.wind>0) speed=0
    const castDt=this.role==='summoner' && !this.boss?dt*(G.Game.st.spawnPace??1):dt
    if((this.cool-=castDt)<=0 && d<(this.signature?390:320)){
      this.cool=this.cast
      if(!this.signature && (this.role==='ranged'||this.role==='fan'))
        this.cool=G.U.clamp(this.cast*.72,2.3,3.2)
      this.special(pl,d,a)
    }
    this.anim.loop(speed?'Walk':'Idle')
    if(this.wind>0 && (this.wind-=dt)<=0) this.rush=.55
    if(this.rush>0 && !this.root) {
      this.rush-=dt
      this.x+=dt*this.charge[0]
      this.y+=dt*this.charge[1]
    } else if(!this.root) {
      const ox=this.x,oy=this.y
      if(!this.signature || (!this.dash && this.lock<=0))
        G.World.move(this,(Math.cos(a)*speed+this.vx)*dt,(Math.sin(a)*speed+this.vy)*dt)
      if(speed && ox===this.x && oy===this.y) this.hover=true
      if(G.World.floor(this.x,this.y)) this.hover=this.c.hovering
    }
    const drag=Math.exp(-6*dt)
    this.vx*=drag
    this.vy*=drag
    if(!this.dead && !this.dash && (!this.signature || this.age>=this.contactAt) && d<pl.r+this.r)
      pl.hurt(this.damage,this)
  }
  rise() {
    return this.dash?.leap?40*Math.sin(Math.PI*this.dash.t/.28):
      this.role==='jumper' && this.rush>0?45*Math.sin(this.rush/.55*Math.PI):0
  }
  barY(rise=this.rise()) {
    return Math.round(this.y-rise-this.bodyH)-(this.elite?36:12)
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
  drawWarning(c) {
    const [vx,vy]=this.charge
    G.Hazards.lane(c,this.x,this.y,Math.atan2(vy,vx),Math.hypot(vx,vy)*.55,this.r*2,1-this.wind/.75)
  }
  draw(c) {
    G.Sprites.drawShadow(c,this.dex,this.x,this.y,this.scale)
    if(this.elite && !this.dead) {
      G.FXMarker(c,this.x,this.y,this.r+5,'#25132b')
      G.FXMarker(c,this.x,this.y,this.r+3,'#ffda68')
    }
    if(this.signature && !this.dead) G.BossCombat.aura(c,this)
    const rise=this.rise()
    this.anim.draw(c,this.x,this.y-rise,{flash:!this.signature && this.flash>0,color:G.U.TYPE_COLOR[this.types[0]]})
    if(this.dead) return
    G.FXMarker(c,this.x,this.y,this.r,G.Danger.crimson)
    if(this.signature && this.age>=.48) G.BossCombat.health(c,this)
    if(this.shield) G.FXMarker(c,this.x,this.y,this.r+7,'#96deff')
    if(this.elite) {
      const x=Math.round(this.x),y=Math.round(this.y-rise-this.bodyH)-12
      c.save()
      c.translate(x,y)
      c.beginPath()
      c.moveTo(-6,0); c.lineTo(-8,-9); c.lineTo(-3,-5); c.lineTo(0,-11)
      c.lineTo(3,-5); c.lineTo(8,-9); c.lineTo(6,0); c.closePath()
      c.lineJoin='round'; c.lineWidth=3; c.strokeStyle='#1c0b20'; c.stroke()
      c.fillStyle='#ffda68'; c.fill()
      c.fillStyle='#fff9d6'; c.fillRect(-5,-2,10,2)
      c.restore()
    }
    if(!this.boss && this.hp<this.maxHp) this.drawHealth(c,rise)
  }
}
