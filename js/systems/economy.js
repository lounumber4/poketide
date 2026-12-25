G.Eco = (() => {
  const s=G.DB.save
  const goals=[
    ['First crossing','runs',1,60],['Clear the path','totalKills',50,100],
    ['Rise anew','ascensions',1,120],['Break the siege','bossesTotal',1,200],
    ['Collector','orbsOpened',10,250],['Reckoning','wins',1,500]
  ]
  function count(stat,n=1) {
    // Status procs (burn, slow) count on impact, even against a dummy.
    const st=G.Game?.st
    if(st?.demo || st?.arena) return
    s.stats[stat]=(s.stats[stat]||0)+n
  }
  function spend(price,apply) {
    if(s.shards<price) return false
    s.shards-=price
    apply()
    G.DB.commit()
    return true
  }
  function settle(pl,st,win) {
    st.peakDepth=Math.max(st.peakDepth||1,G.Chests.depthLevel(Math.hypot(pl.x||0,pl.y||0)))
    G.Regions.recordDepth(st.plane.id,st.peakDepth)
    count('runs')
    if(win) count('wins')
    s.stats.bestLevel=Math.max(s.stats.bestLevel||0,pl.level)
    s.stats.bestTime=Math.max(s.stats.bestTime||0,st.time)
    s.best[st.plane.id]=Math.max(s.best[st.plane.id]||0,pl.level)
    const award=Math.floor(pl.kills/3+pl.level*5+st.time/6+(win?300:0))
    s.shards+=award
    G.DB.commit()
    return award
  }
  return {goals,count,spend,settle}
})()
