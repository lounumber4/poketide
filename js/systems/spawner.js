G.Spawner = {
  ROLE_CAP:{healer:3,shielder:3,summoner:3},
  // Lock in a non-boss enemy's stats and payout where it enters the world.
  foe(c,x,y,wave){
    const scale=G.Chests.scaleForDistance(Math.hypot(x,y))
    const e=new G.Enemy(c,x,y,wave)
    e.elite=scale.eliteChance>0 && Math.random()<scale.eliteChance
    e.hp=e.maxHp*=scale.hpMult*(e.elite?1.35:1)
    e.damage*=scale.dmgMult*(e.elite?1.2:1)
    e.speed*=scale.spdMult
    e.xp*=scale.xpMult*(e.elite?2:1)
    e.goldDrop*=scale.goldMult*(e.elite?2:1)
    return e
  },
  spawn(x,y,tier,minor=false,boss=null){
    const list=G.EnemyMgr.list
    if(list.length>=120 && !boss) return
    const local=G.Enemies.enemies[G.Game.st.plane.id]
    const slot=G.Enemies.BOSS_SLOTS.indexOf(boss)
    const pool=boss?local.bosses[slot]:local.tiers[tier]
    const c=G.getCreature(G.U.pick(pool))
    const e=boss?new G.Enemy(c,x,y,boss,true,slot):this.foe(c,x,y,this.wave(tier,G.Game.st.time))
    const cap=boss?Infinity:this.ROLE_CAP[c.role]??3
    if(minor || list.filter(o=>!o.dead&&o.role===c.role).length>=cap) e.role='chase'
    if(!boss && e.role==='tank') { e.maxHp*=1.4; e.hp=e.maxHp; e.speed*=.8 }
    list.push(e)
    if(boss) {
      const scale=G.Chests.scaleForDistance(Math.hypot(x,y))
      e.hp=e.maxHp*=scale.bossHpMult
      e.damage*=scale.bossDmgMult
      e.xp*=scale.bossXpMult
      e.goldDrop*=scale.bossGoldMult
      G.BossCombat.enter(e)
    }
    return e
  },
  wave(index,time){
    // Interpolate stat growth separately from the discrete local species pools.
    const a=G.Enemies.TIERS[index], b=G.Enemies.TIERS[index+1]
    const k=G.U.clamp((time-a.from)/((b?.from||900)-a.from),0,1)
    const wave={...a}
    for(const stat of ['hp','spd','dmg','xp','cast'])
      wave[stat]=G.U.lerp(a[stat],b?b[stat]:({hp:1650,spd:115,dmg:32,xp:27,cast:3})[stat],k)
    return wave
  },
  summon(owner,dex,x,y){
    if(G.EnemyMgr.list.length>=120) return
    const tier=this.wave(Math.min(2+owner.slot,5),G.Game.st.time)
    const e=this.foe(G.getCreature(dex),x,y,{...tier,hp:tier.hp*.8,xp:tier.xp*.5,spd:tier.spd*1.35})
    e.role='chase'
    e.leader=owner
    G.EnemyMgr.list.push(e)
    return e
  },
  update(dt,pl,st) {
    const t=st.time, tier=G.Enemies.TIERS.findLastIndex(k=>k.from<=t)
    if((st.spawn-=dt)<=0) {
      const rate=t<180?1.8+t/180:t<540?2.8+2*(t-180)/360:4.8+2*Math.min(1,(t-540)/360)
      const scale=G.Chests.scaleForDistance(Math.hypot(pl.x,pl.y))
      st.spawn=(G.EnemyMgr.list.some(e=>e.boss&&!e.dead)?1.5:1)/(rate*scale.spawnRateMult)
      const a=Math.random()*Math.PI*2
      const distance=t<4?145:360
      const dx=Math.cos(a)*distance,dy=Math.sin(a)*distance
      this.spawn(pl.x+dx,pl.y+dy,tier)
      if(G.Hazards.campTime>=3 && t>=(st.nextFlank||0)) {
        this.spawn(pl.x-dx,pl.y-dy,tier)
        st.nextFlank=t+7
      }
    }
    const boss=G.Enemies.BOSS_SLOTS[st.boss]
    if(boss && t>=boss.at) {
      this.spawn(pl.x+240,pl.y-75,tier,false,boss)
      st.boss++
    }
    const list=G.EnemyMgr.list
    for(const e of list) e.update(dt,pl)
    // Separate overlapping bodies after movement. Keep the bounded crowd around the player.
    for(let i=0;i<list.length;i++) for(let j=0;j<i;j++) {
      const a=list[i],b=list[j],dx=a.x-b.x,dy=a.y-b.y
      if(a.dead||b.dead||Math.abs(dx)>60||Math.abs(dy)>60) continue
      const d=Math.hypot(dx,dy)||1,overlap=(a.r+b.r)*.83-d
      if(overlap>0) {
        const k=overlap*.45/d
        if(!a.signature){a.x+=dx*k; a.y+=dy*k}
        if(!b.signature){b.x-=dx*k; b.y-=dy*k}
      }
    }
    G.EnemyMgr.list=list.filter(e=>e.dead ? (e.fade||0)<.65 :
      e.boss || G.U.dist2(pl.x,pl.y,e.x,e.y)<850**2)
  }
}
