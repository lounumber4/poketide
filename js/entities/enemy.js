G.EnemyMgr = {
  list:[],
  all(){return this.list},
  queryCircle(x,y,r){return this.list.filter(e=>!e.dead && G.U.dist2(x,y,e.x,e.y)<=(r+e.r)**2)}
}

G.Enemy = class {
  constructor(c,x,y,tier,boss=false) {
    this.c=c
    this.dex=c.dex
    this.x=x
    this.y=y
    this.role=c.role
    this.types=c.types
    this.boss=boss
    this.maxHp=this.hp=tier.hp
    this.damage=tier.dmg
    this.speed=tier.spd || 72
    this.xp=tier.xp
    this.hover=c.hovering
    this.scale=boss?1.65:.85
    this.anim=new G.Sprites.Animator(c.dex,this.scale)
    this.r=G.Sprites.bodyRadius(c.dex,this.scale)
    this.bodyH=G.Sprites.bodyHeight(c.dex,this.scale)
    this.cool=G.U.rand(1.3,3.4)
    this.burn=this.poison=this.slow=this.stun=this.flash=this.shield=this.dot=0
    this.vx=this.vy=0
  }
  hurt(n,color,dx=0,dy=0,knock=0) {
    if(this.dead) return
    const [u,v]=G.U.norm(dx,dy)
    this.vx+=u*knock
    this.vy+=v*knock
    this.hp-=n*(this.shield>0 ? .5 : 1)
    this.flash=.09
    if(this.hp>0) { this.anim.play('Hurt'); return }
    this.dead=true
    this.anim.play('Faint',{hold:true})
    const pl=G.Game.player
    pl.kills++
    pl.earnGold(this.boss?40:2)
    G.Eco.count('totalKills')
    G.Game.st.drops.push({x:this.x,y:this.y,value:this.xp})
    if(this.boss) {
      G.Eco.count('bossesTotal')
      G.Game.st.rewards++
      G.FX.sheet(this.x,this.y,'s3-boss-firework')
    }
    G.RunItems.onKill(pl,this)
  }
  shoot(a,n) {
    for(let i=0;i<n;i++) {
      const angle=a+(i-(n-1)/2)*.32
      G.Projectiles.spawn({x:this.x,y:this.y,friendly:false,vx:155*Math.cos(angle),
        vy:155*Math.sin(angle),r:7,life:3,color:'#ff6064',dmg:this.damage*.8})
    }
  }
  special(pl,d,a) {
    const x=this.x,y=this.y
    this.anim.play('Attack')
    if(this.boss) this.shoot(a,7)
    switch(this.role) {
      case 'ranged': this.shoot(a,1); break
      case 'fan': this.shoot(a,4); break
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
        this.wind=.5
        this.charge=[Math.cos(a)*350,Math.sin(a)*350]
        G.FX.line(x,y,x+this.charge[0]*.55,y+this.charge[1]*.55,'#ff9555',14)
        break
      case 'beamer': G.Combat.danger(x+Math.cos(a)*180,y+Math.sin(a)*180,22,this.damage,{x,y}); break
      case 'zoner': G.Combat.danger(pl.x,pl.y,62,this.damage); break
      case 'bomber':
        if(d<90) {G.Combat.danger(x,y,94,this.damage*2); if(!this.boss) this.hurt(this.hp*3)}
        else this.cool=.25
        break
    }
  }
  update(dt,pl) {
    this.anim.update(dt)
    if(this.dead) { this.fade=(this.fade||0)+dt; return }
    for(const key of ['flash','stun','slow','shield','burn','poison']) this[key]=Math.max(0,this[key]-dt)
    if((this.dot-=dt)<=0) {
      this.dot=.5
      const dmg=(this.burn?this.scorch*3:0)+(this.poison?this.venom*2:0)
      if(dmg) this.hurt(dmg)
      if(this.dead) return
    }
    const dx=pl.x-this.x,dy=pl.y-this.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
    this.anim.dir=G.Sprites.dirFromAngle(a)
    const far=['beamer','ranged','fan','zoner'].includes(this.role)
    let speed=this.speed*(this.slow?1-this.chill:1)
    if(far && d<155) speed=d<105?-speed*.6:0
    if(this.stun || this.wind>0) speed=0
    if((this.cool-=dt)<=0 && d<320 && !this.stun){
      this.cool=this.boss?2.3:3.8
      this.special(pl,d,a)
    }
    this.anim.loop(speed?'Walk':'Idle')
    if(this.wind>0 && (this.wind-=dt)<=0) this.rush=.55
    if(this.rush>0) {
      this.rush-=dt
      this.x+=dt*this.charge[0]
      this.y+=dt*this.charge[1]
    } else {
      const ox=this.x,oy=this.y
      G.World.move(this,(Math.cos(a)*speed+this.vx)*dt,(Math.sin(a)*speed+this.vy)*dt)
      if(speed && ox===this.x && oy===this.y) this.hover=true
      if(G.World.floor(this.x,this.y)) this.hover=this.c.hovering
    }
    this.vx*=.85
    this.vy*=.85
    if(!this.dead && d<pl.r+this.r) pl.hurt(this.damage,this)
  }
  draw(c) {
    G.Sprites.drawShadow(c,this.dex,this.x,this.y,this.scale)
    const rise=this.role==='jumper' && this.rush>0?45*Math.sin(this.rush/.55*Math.PI):0
    this.anim.draw(c,this.x,this.y-rise,{flash:this.flash>0,color:G.U.TYPE_COLOR[this.types[0]]})
    if(this.dead) return
    G.FXMarker(c,this.x,this.y,this.r,'#ea5566aa')
    if(this.shield) G.FXMarker(c,this.x,this.y,this.r+7,'#96deff')
    if(this.hp<this.maxHp || this.boss) {
      const w=this.boss?90:30,y=this.y-this.bodyH-5
      c.fillStyle='#0b0711'
      c.fillRect(this.x-w/2-1,y-1,w+2,6)
      c.fillStyle=this.boss?'#ffd477':'#fc7384'
      c.fillRect(this.x-w/2,y,w*this.hp/this.maxHp,4)
    }
  }
}
