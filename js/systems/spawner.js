G.Spawner = {
  ROLE_CAP:{healer:3,shielder:3,summoner:3},
  ring(dist,roll=Math.random) {
    const level=G.Chests.depthLevel(dist),rings=G.Enemies.RINGS
    const i=rings.findLastIndex(r=>level>=r.from)
    if(level+1!==rings[i+1]?.from) return i
    const blend=2*(dist/G.Chests.levelSize+1.5-rings[i+1].from)
    return blend>0 && roll()<blend?i+1:i
  },
  species(x,y) {
    const rings=G.Enemies.enemies[G.Game.st.plane.id].rings
    return G.getCreature(G.U.pick(rings[this.ring(Math.hypot(x,y))]))
  },
  // Keep the tuned opening tiers. Past the scripted finale, elapsed time
  // and wave number contribute independently of the hero's power. Payouts
  // grow sublinearly so a strong build cannot outrun the pressure forever.
  scale(dist,st=G.Game.st,p=G.Game.player,index=st.boss) {
    // Duel stats are independent of position, elapsed time and hero build.
    if(st.arena) return {...G.Chests.scaleForDistance(0),bossSpdMult:1,reward:1}
    const zone=G.Chests.scaleForDistance(dist)
    const seconds=Math.max(0,st.time-G.BossEncounter.lastAt(st))
    const waves=Math.max(0,index-G.Enemies.BOSS_SLOTS.length)
    const growth=Math.max(0,p.level-10)/15+Math.max(0,p.S.dmg*p.S.atkSpd-1)*.35
    const pressure=seconds/480+waves*.065+growth*G.U.clamp((st.time-240)/180,0,1)
    const reward=Math.sqrt(1+pressure)
    const speed=1+.23*pressure/(1+pressure)
    for(const key of ['hpMult','bossHpMult']) zone[key]*=1+pressure*1.1
    for(const key of ['dmgMult','bossDmgMult']) zone[key]*=1+pressure*.23
    for(const key of ['xpMult','bossXpMult','goldMult','bossGoldMult']) zone[key]*=reward
    zone.bossSpdMult=1+(zone.spdMult-.94)*.45
    zone.bossSpdMult*=speed
    zone.spdMult*=speed
    zone.reward=reward
    return zone
  },
  // Lock in a non-boss enemy's stats and payout where it enters the world.
  foe(c,x,y,wave,hunter=false){
    const dist=Math.hypot(x,y),scale=this.scale(dist)
    // Leave the first upgrade within reach. Ease off for slow starts, then
    // let the existing wave and endless Depth curves take over at five minutes.
    const t=G.Game.st.time
    const ramp=G.U.clamp((G.Game.player.level-1-t/22)/3,0,1)
    const bonus=G.Game.st.arena?0:ramp*Math.max(0,1-t/300)
    // Moving outward costs more kills than circling near spawn.
    const payout=bonus*Math.min(1,dist/(4*G.Chests.levelSize))
    const e=new G.Enemy(c,x,y,wave)
    const first=c.mechanics?.[0]
    if(first?.kind==='guard' && !first.formation) {
      const p=G.Game.player
      G.Solar.shield(e,Math.atan2(p.y-y,p.x-x),first.life)
    }
    const ring=G.Enemies.RINGS.findLast(r=>G.Chests.depthLevel(dist)>=r.from)
    // Preserve opening contact geometry. Later silhouettes outgrow their hitboxes.
    e.resize(ring.scale,Math.min(1.02,ring.scale-.05))
    e.elite=!hunter && scale.eliteChance>0 && Math.random()<scale.eliteChance
    if(e.elite) e.affix=G.U.pick(G.Tactics.affixes)
    e.hp=e.maxHp*=scale.hpMult*(e.elite?1.35:1)*(1+2.1*bonus)
    e.hp=e.maxHp*=.7*G.DevMode.values.enemyHp*(c.hpFactor??1)
    e.damage*=scale.dmgMult*(e.elite?1.2:1)
    e.speed=Math.min(365,e.speed*scale.spdMult)
    e.xp*=scale.xpMult*(e.elite?2:1)*(1+.65*payout)
    // Once the first free boss chest arrives, ease the elite Orb premium.
    // Keep the full reward for opening waves and runs still chasing a boss.
    const eliteGold=G.Game.st.slain?1.45:2
    e.goldDrop*=scale.goldMult*(e.elite?eliteGold:1)*(1+.33*payout)
    e.points=Math.round((10+wave.xp*2)*scale.xpMult*(e.elite?3:1))
    return e
  },
  spawn(x,y,tier,minor=false){
    if(G.Game.st.spawnLocks?.size) return
    const list=G.EnemyMgr.list
    if(list.length>=120) return
    const c=this.species(x,y)
    const e=this.foe(c,x,y,this.wave(tier,G.Game.st.time))
    const cap=this.ROLE_CAP[c.role]??3
    if(minor || list.filter(o=>!o.dead&&o.role===c.role).length>=cap) e.role='chase'
    if(e.role==='tank') { e.maxHp*=1.4; e.hp=e.maxHp; e.speed*=.8 }
    list.push(e)
    return e
  },
  drawBoss(pool,roll=Math.random()) {
    const weight=id=>G.Bosses[id].weight??1
    let left=roll*pool.reduce((total,id)=>total+weight(id),0)
    for(const id of pool) if((left-=weight(id))<0) return id
    return pool.at(-1)
  },
  boss(c,x,y,index){
    const slot=Math.min(index,G.Enemies.BOSS_SLOTS.length-1)
    const e=new G.Enemy(c,x,y,G.Enemies.BOSS_SLOTS[slot],true,slot)
    e.wave=index+1
    e.ascended=index>slot
    const scale=this.scale(Math.hypot(x,y),G.Game.st,G.Game.player,e.wave)
    e.hp=e.maxHp*=scale.bossHpMult*(e.signature?.hpMult??1)
    e.damage*=scale.bossDmgMult*(e.signature?.damageMult??1)
    e.speed=Math.min(160,e.speed*scale.bossSpdMult)
    e.xp*=scale.bossXpMult
    e.goldDrop*=scale.bossGoldMult
    e.points=Math.round((1000+slot*500)*scale.bossXpMult)
    return e
  },
  wave(index,time){
    // Interpolate stat growth separately from the discrete local species pools.
    const a=G.Enemies.TIERS[index], b=G.Enemies.TIERS[index+1]
    const k=G.U.clamp((time-a.from)/((b?.from||900)-a.from),0,1)
    const wave={...a}
    for(const stat of ['hp','spd','dmg','xp','cast'])
      wave[stat]=G.U.lerp(a[stat],b?b[stat]:({hp:3217.5,spd:310.5,dmg:32,xp:27,cast:3})[stat],k)
    return wave
  },
  minion(owner,x,y){
    if(G.Game.st.spawnLocks?.size) return
    const list=G.EnemyMgr.list
    if(list.length>=120) return
    const e=new G.Enemy(this.species(x,y),x,y,{
      hp:owner.maxHp*.16,dmg:owner.damage*.42/1.15,spd:owner.speed*1.1,xp:0})
    e.speed=Math.min(365,e.speed)
    e.role='chase'
    e.caller=owner
    e.goldDrop=0
    e.resize(.53)
    list.push(e)
    return e
  },
  summon(owner,dex,x,y){
    if(G.Game.st.spawnLocks?.size) return
    if(G.EnemyMgr.list.length>=120) return
    if(owner.miniBoss && G.Game.st.plane.id==='bog' && !G.Fen.room()) return
    const t=G.Game.st.time
    const tier=this.wave(owner.boss?Math.min(2+owner.slot,5):G.Enemies.TIERS.findLastIndex(w=>w.from<=t),t)
    // Scripted reinforcements may request a species from a visiting boss's home.
    const requested=G.getCreature(dex)
    const local=requested.planes[0]===G.Game.st.plane.id?requested:this.species(x,y)
    const pack=owner.boss && (owner.dex===37 || owner.dex===69)
    const e=this.foe(local,x,y,{...tier,hp:tier.hp*(pack ? .6 : .8),xp:tier.xp*.5,spd:tier.spd*1.35})
    if(pack) e.damage*=.68
    e.role='chase'
    e.leader=owner
    G.EnemyMgr.list.push(e)
    return e
  },
  // One bit per body in each hashed cell, grouped in list order. The normal
  // crowd (120 plus bosses) fits in four blocks. Collisions only add candidates.
  separate:(()=>{
    let grid=new Uint32Array(4*1024)
    const cell=(e,size)=>(Math.floor(e.x/size)+32*Math.floor(e.y/size))&1023
    function neighbors(base,c) {
      return grid[base+((c-33)&1023)] | grid[base+((c-32)&1023)] | grid[base+((c-31)&1023)] |
             grid[base+((c-1)&1023)]  | grid[base+c]             | grid[base+((c+1)&1023)]  |
             grid[base+((c+31)&1023)] | grid[base+((c+32)&1023)] | grid[base+((c+33)&1023)]
    }
    return function separate(list) {
      const length=Math.ceil(list.length/32)*1024
      if(length>grid.length) grid=new Uint32Array(length)
      else grid.fill(0,0,length)
      let radius=1
      for(let i=0;i<list.length;i++) if(!list[i].dead) radius=Math.max(radius,list[i].r)
      const size=2*radius*.83
      for(let i=0;i<list.length;i++) {
        const a=list[i]
        if(a.dead || a.submerged || a.yielding) continue
        let c=cell(a,size)
        // Insert only after resolving earlier bodies. Visit low bits first
        // so each push sees exactly the positions left by the previous pair.
        for(let start=0;start<i;start+=32) {
          const base=(start>>>5)*1024
          let bits=neighbors(base,c)
          while(bits) {
            const bit=bits&-bits
            bits^=bit
            const b=list[start+31-Math.clz32(bit)],dx=a.x-b.x,dy=a.y-b.y
            const gap=(a.r+b.r)*.83
            if(Math.abs(dx)>gap || Math.abs(dy)>gap) continue
            const d=Math.hypot(dx,dy)||1,overlap=gap-d
            if(overlap<=0) continue
            const k=overlap*.45/d
            if(!a.signature && !a.fixture && !a.standard && !a.outrider && !a.grave && !a.intent && !a.wind && !a.rush && !a.march) {
              if(a.chargePush) G.World.move(a,dx*k,dy*k)
              else {a.x+=dx*k; a.y+=dy*k}
              const next=cell(a,size)
              if(next!==c) {
                c=next
                // A push crossed a boundary. Refresh only as-yet unvisited bits.
                bits=neighbors(base,c)&-(bit*2)
              }
            }
            if(!b.signature && !b.fixture && !b.standard && !b.outrider && !b.grave && !b.intent && !b.wind && !b.rush && !b.march) {
              const old=cell(b,size)
              if(b.chargePush) G.World.move(b,-dx*k,-dy*k)
              else {b.x-=dx*k; b.y-=dy*k}
              const next=cell(b,size)
              if(next!==old) {
                grid[base+old]^=bit
                grid[base+next]|=bit
              }
            }
          }
        }
        grid[(i>>>5)*1024+c]|=1<<(i&31)
      }
    }
  })(),
  update(dt,pl,st) {
    const t=st.time, tier=G.Enemies.TIERS.findLastIndex(k=>k.from<=t)
    G.BossRites.expire(st)
    const enemyDt=dt*G.BossItems.enemyRate(pl)
    if(!st.arena && !st.spawnLocks?.size) G.Formations.update(enemyDt,pl,st,tier)
    G.Tactics.fields(enemyDt,pl,st)
    if(!st.arena) this.populate(dt,pl,st,tier)
    this.advance(enemyDt,pl,st)
  },
  populate(dt,pl,st,tier) {
    const t=st.time
    const elapsed=G.BossEncounter.spawnStep(st,dt)
    if(st.spawnPace && (st.spawn-=elapsed)<=0) {
      const rate=t<180?1.8+t/180:t<540?2.8+2*(t-180)/360:4.8+2*Math.min(1,(t-540)/360)
      const scale=G.Chests.scaleForDistance(Math.hypot(pl.x,pl.y))
      st.spawn=1/(rate*scale.spawnRateMult)
      const a=Math.random()*Math.PI*2
      const distance=t<4?145:360
      const dx=Math.cos(a)*distance,dy=Math.sin(a)*distance
      this.spawn(pl.x+dx,pl.y+dy,tier)
      if(G.Hazards.campTime>=3 && t>=(st.nextFlank||0)) {
        this.spawn(pl.x-dx,pl.y-dy,tier)
        st.nextFlank=t+7
      }
    }
    this.schedule(dt,pl,st)
    if(!st.spawnLocks?.size) G.MiniBoss.update(st,pl,tier)
  },
  schedule(dt,pl,st) {
    const t=st.time
    if(!st.landing && st.encounter && !st.encounter.owner) G.Encounters.park(st)
    const due=st.echo?.at??G.BossEncounter.dueAt(st,st.boss)
    if(!st.landing && t+1e-9>=due) {
      const pools=G.Enemies.enemies[st.plane.id].bosses
      const index=st.echo?.index??st.boss, wave=index+1
      const extra=wave-G.Enemies.BOSS_SLOTS.length
      const pool=pools[(index+(st.echo?2:0))%pools.length]
      const start=Math.max(due,t-dt)
      st.landing=G.BossCombat.warn(G.getCreature(this.drawBoss(pool)),Math.min(index,pools.length-1),pl,start)
      st.landing.wave=wave
      if(!st.landing.encounter) G.World.openArena(st.landing)
      if(st.echo) st.echo=null
      else {
        st.boss++
        if(extra>0) {
          st.highestEndlessWave=extra
          if(extra%3===0) st.echo={index,at:st.landing.at+1}
        }
      }
    }
  },
  advance(enemyDt,pl,st) {
    const t=st.time
    G.EnemyMechanics.fields(st,pl,enemyDt)
    const list=G.EnemyMgr.list
    const active=st.encounter?.owner
    if(active) active.update(enemyDt,pl)
    for(const e of list) if(e!==active) e.update(enemyDt,pl)
    // Separate overlapping bodies after movement. Keep the bounded crowd around the player.
    this.separate(list)
    G.EnemyMgr.list=list.filter(e=>{
      if(e.dead) return (e.fade||0)<.65
      if(st.arena || e.boss || e.miniBoss || e.recruit==='tablets' || G.U.dist2(pl.x,pl.y,e.x,e.y)<850**2) return true
      if(e.fixture) e.die(null,false)
      e.retired=true
      if(e.solar || e.c.enemyOnly) G.Solar.leave(e,st)
      return false
    })
    // Resolve against the final positions for this step. The new boss gets
    // its first movement, cast and contact checks on subsequent steps.
    const site=st.landing
    if(site?.encounter) site.encounter.plan.approach?.(site.encounter)
    if(site && t+1e-9>=site.at && !pl.dead) {
      st.landing=null
      // Bound even a no-kill kite. Retire only an earlier endless boss,
      // without triggering loot, score, or a false scripted clear.
      const live=G.EnemyMgr.list.filter(o=>o.boss&&!o.dead)
      if(live.length>=6) {
        const oldest=live.find(o=>o.ascended)
        if(oldest) {
          oldest.dead=true
          if(oldest.encounter) G.Encounters.dispose(oldest)
          else G.BossRites.dismiss(oldest,st)
          G.EnemyMgr.list.splice(G.EnemyMgr.list.indexOf(oldest),1)
        }
      }
      const e=st.arena?.target??this.boss(site.c,site.x,site.y,site.wave?site.wave-1:site.slot)
      G.BossCombat.land(site,e,pl)
      G.EnemyMgr.list.push(e)
    }
    if(st.parked?.length) G.Encounters.resume(st)
    // Check the pre-cull list so the final banner also clears its recipients,
    // even when it leaves view or is crushed by this frame’s landing.
    if(list.some(o=>o.recruit==='banners')) G.BossDuels.gifts()
  }
}
