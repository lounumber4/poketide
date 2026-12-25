G.ChestBoons=(()=>{
  // XP is a percentage of the current level's cost, just like chest perks.
  const ranks=[
    {hp:4, heal:30,xp:35, power:1,radius:160},
    {hp:6, heal:45,xp:65, power:2,radius:200},
    {hp:8, heal:60,xp:100,power:4,radius:240},
    {hp:10,heal:65,xp:125,power:7,radius:280},
    {hp:12,heal:70,xp:150,power:8,radius:320}
  ]
  function vitality(p,rank) {
    const {hp,heal}=ranks[rank],oldMax=p.maxHp
    // This base stat group belongs to this run. Keep training counts and relic slots intact.
    p.mods.sanctum.hp+=hp
    p.refreshStats()
    p.restoreHealth(heal/100)
    G.FX.callout(p.x,p.y-p.bodyH-22,'+'+(p.maxHp-oldMax)+' MAX HP','#80edab')
  }
  function nova(p,radius,damage) {
    const {x,y}=p,col='#ff945c'
    G.FX.ring(x,y,12,radius,col,.42,9)
    G.FX.ring(x,y,8,radius,'#fff2b4',.55,3)
    G.FX.sparks(x,y,col,16,480)
    G.FX.shake(4)
    G.Audio.detonate()
    let hit=false
    for(const e of G.EnemyMgr.queryCircle(x,y,radius)) {
      // Earlier kills can remove other targets in this same burst.
      if(e.dead || e.retired || !(e.hp>0) || typeof e.hurt!=='function') continue
      const dx=e.x-x,dy=e.y-y
      e.hurt(damage,col,dx,dx||dy?dy:1,320,{area:true,kind:'nova'})
      hit=true
    }
    if(!hit) {
      p.invuln+=1
      G.FX.callout(x,y-p.bodyH,'+1s PROTECTION',col)
    }
  }
  function offer(p,tier,free,slots,count) {
    if(count>=slots) return []
    const rank=free?4:tier.boost
    const {hp,heal,xp,power,radius}=ranks[rank]
    const damage=(42+12*p.level)*power
    // Fixed order. Even one Epic plus the extra choice stat can leave five gaps.
    const rows=[
      {title:'Vitality Surge',color:'G',icon:'summon',before:'Heal now',after:heal+'% of max HP',
        hint:'+'+hp+' base max HP this run',apply:()=>vitality(p,rank)},
      {title:'Leyline Tome',color:'U',icon:'best',before:'Read once',after:'+'+xp+'% level XP',
        hint:'Excess XP carries over',apply:()=>{p.xp+=p.need*xp/100}},
      {title:'Wrath Nova',color:'R',icon:'channel',before:radius+'m burst',after:damage+' damage + knockback',
        hint:'1s protection if no foes are hit',apply:()=>nova(p,radius,damage)},
      {title:'Radiant Aegis',color:'W',icon:'credits',before:'Shield yourself',after:'+'+rank+'s hit protection',
        apply:()=>{p.invuln+=rank}},
      {title:'Second Sight',color:'U',icon:'branch',before:'Level choices',after:'+1 reroll this run',
        apply:()=>{p.rerolls++}}
    ].slice(0,count?slots-count:3)
    if(free && !count) {
      const reward=100*G.Spawner.scale(Math.hypot(p.x,p.y)).bossGoldMult
      rows.unshift({title:'Soul Orb Cache',color:'W',icon:'relic',before:'Open cache',
        after:'Take '+p.goldPayout(reward).coins+' Soul Orbs',apply:()=>p.earnGold(reward)})
    }
    return rows.map(row=>({...row,category:'BOON',label:free?'Boss':'Tier '+tier.roman}))
  }
  return {offer,vitality}
})()
