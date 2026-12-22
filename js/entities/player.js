G.Player = class {
  constructor(dex) {
    const perks=G.Upgrades.perks(G.DB.save.levels)
    Object.assign(this,{x:0,y:0,r:12,hp:0,maxHp:0,invuln:0,level:1,xp:0,need:7,
      gold:0,earned:0,kills:0,dmgDealt:0,statsVer:0,armorK:1,items:{},buffs:[],bank:0,
      bans:perks.bans,skips:perks.skips,rerolls:perks.rerolls,choices:3+perks.choices,
      banned:new Set(),sanctumRevive:perks.revive,mods:{sanctum:perks.sanctum,cards:{}}})
    this.chain=G.EVOLUTIONS[dex]
    this.form(dex)
    this.moves=[G.Moves.instance(this.creature.starterSpell)]
    const extra=G.Moves.poolFor(this.creature).find(m=>m.id!==this.moves[0].id)
    if(perks.startMoves>1 && extra) this.moves.push(G.Moves.instance(extra.id))
  }
  form(dex) {
    this.dex=dex
    this.creature=G.getCreature(dex)
    this.anim=new G.Sprites.Animator(dex,1,G.DB.save.foil.includes(dex))
    this.hover=this.creature.hovering
    this.bodyH=G.Sprites.bodyHeight(dex)
    G.RunItems.rebuild(this)
  }
  earnGold(n) {
    // Carry fractional bonuses across kills and purchases.
    this.earned+=n*this.S.gold
    const coins=Math.floor(this.earned+1e-8)
    this.gold+=coins
    this.earned-=coins
  }
  stacks(id) { return this.items[id]||0 }
  refreshStats() {
    const s=this.S=G.Stats.total(this.mods)
    s.armor*=this.armorK
    this.statsVer++
    this.luck=s.luck
    const max=Math.round((this.creature.hp+s.hp)*s.hpPct)
    this.hp=G.U.clamp(this.hp+max-this.maxHp,1,max)
    this.maxHp=max
    this.atk=this.creature.atk*s.dmg*(1+.04*(this.level-1))
  }
  levelUp() {
    this.level++
    this.need=Math.ceil(7+4*(this.level-1)**1.22)
    const next=this.chain[this.chain.indexOf(this.dex)+1]
    if(next && this.level>=4*(this.chain.indexOf(this.dex)+1)){
      this.form(next)
      if(!G.DB.save.owned.includes(next)) G.DB.save.owned.push(next)
      G.Eco.count('ascensions')
      G.FX.sheet(this.x,this.y,'evo')
    } else G.FX.sheet(this.x,this.y,'levelup')
    this.refreshStats()
    G.Audio.tone(880,.55)
  }
  heal(n) { this.hp=Math.min(this.maxHp,this.hp+n*this.S.heal) }
  hurt(n,source) {
    if(this.invuln>0 || this.dead || Math.random()<this.S.dodge+(this.hover ? .04 : 0)) return
    this.hp-=n*G.Stats.taken(this.S)*(source?this.S.contactLess:1)
    this.invuln=.55
    this.anim.play('Hurt')
    G.Audio.tone(100,.25)
    G.RunItems.onHurt(this,n)
    if(this.hp<=0 && !G.RunItems.onLethal(this)) this.dead=true
    if(source && this.S.thorns) G.RunItems.itemHit(this,source,this.S.thorns,'thorn-helm','#ffa27b')
  }
  guard(m) {
    const same=this.buffs.filter(b=>b.id===m.id)
    if(same.length>=m.stacks) this.buffs.splice(this.buffs.indexOf(same[0]),1)
    this.buffs.push({id:m.id,left:m.dur,amount:m.amount})
    this.refreshGuard()
  }
  refreshGuard() {
    this.mods.buffs={reduce:this.buffs.reduce((s,b)=>s+b.amount,0)}
    this.refreshStats()
  }
  update(dt,axis) {
    const [dx,dy]=axis,step=dt*this.creature.spd*this.S.spd*1.6
    this.invuln=Math.max(0,this.invuln-dt)
    this.anim.loop(dx||dy?'Walk':'Idle')
    if(dx||dy) this.anim.dir=G.Sprites.dirFromAngle(Math.atan2(dy,dx))
    G.World.move(this,step*dx,step*dy)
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
    G.FXMarker(c,this.x,this.y,22,'#ffe38b')
    const tip=this.y-this.bodyH-12
    c.fillStyle='#fff493'
    c.beginPath()
    c.moveTo(this.x-7,tip-6); c.lineTo(this.x+7,tip-6); c.lineTo(this.x,tip+3)
    c.closePath(); c.fill(); c.strokeStyle='#100c13'; c.stroke()
    this.anim.draw(c,this.x,this.y,{color:G.U.TYPE_COLOR[this.creature.types[0]],flash:this.invuln>.4,softFlash:true})
  }
}
