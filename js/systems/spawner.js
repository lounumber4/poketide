G.Spawner = {
  spawn(x,y,tier,minor=false,boss=null){
    const list=G.EnemyMgr.list
    if(list.length>=120 && !boss) return
    const pool=G.Enemies.tiers[tier]
    const local=pool.filter(c=>c.planes.includes(G.Game.st.plane.id))
    const eligible=boss?G.DEX.filter(c=>c.bst>=boss.bst[0] && c.bst<=boss.bst[1]):[]
    const c=G.U.pick(eligible.length?eligible:local.length && Math.random()<.32?local:pool)
    const e=new G.Enemy(c,x,y,boss||G.Enemies.TIERS[tier],!!boss)
    if(minor || (!boss && list.filter(o=>o.role===c.role).length>=3)) e.role='chase'
    if(e.role==='tank') { e.maxHp*=1.4; e.hp=e.maxHp; e.speed*=.8 }
    list.push(e)
    return e
  },
  update(dt,pl,st) {
    const t=st.time, tier=G.Enemies.TIERS.findLastIndex(k=>k.from<=t)
    if((st.spawn-=dt)<=0) {
      st.spawn=Math.max(.13,.65-t*.0014)
      const a=Math.random()*Math.PI*2
      const distance=t<4?145:360
      this.spawn(pl.x+Math.cos(a)*distance,pl.y+Math.sin(a)*distance,tier)
    }
    const boss=G.Enemies.BOSS_SLOTS[st.boss]
    if(boss && t>=boss.at) {
      this.spawn(pl.x,pl.y-270,Math.min(st.boss+2,G.Enemies.tiers.length-1),false,boss)
      st.boss++
      G.Audio.tone(82,1,.09)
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
        a.x+=dx*k; a.y+=dy*k; b.x-=dx*k; b.y-=dy*k
      }
    }
    G.EnemyMgr.list=list.filter(e=>e.dead ? (e.fade||0)<.65 :
      e.boss || G.U.dist2(pl.x,pl.y,e.x,e.y)<850**2)
  }
}
