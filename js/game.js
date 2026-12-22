G.FXMarker = function(c,x,y,r,col) {
  c.strokeStyle=col
  c.lineWidth=2
  c.beginPath()
  c.ellipse(x,y,r,r*.65,0,0,Math.PI*2)
  c.stroke()
}

G.Game = (() => {
  const canvas=document.querySelector('#field'), c=canvas.getContext('2d')
  let pl,st,active=false
  function start(dex,plane) {
    G.EnemyMgr.list=[]
    G.Projectiles.clear()
    G.Combat.clear()
    G.FX.clear()
    G.World.reset(plane)
    pl=new G.Player(dex,plane)
    st={plane,time:0,spawn:0,boss:0,drops:[],rewards:[],grants:0,orbs:0}
    canvas.hidden=false
    G.UI.resume()
  }
  function finish(win=false) {
    if(!st || st.over) return
    st.over=true
    active=false
    G.UI.end(win,G.Eco.settle(pl,st,win))
  }
  function collect(dt) {
    for(let i=st.drops.length-1;i>=0;i--){
      const d=st.drops[i],dist=Math.hypot(d.x-pl.x,d.y-pl.y)
      if(dist<22) {
        pl.xp+=d.value*pl.S.xp
        G.FX.sheet(pl.x,pl.y,'popxp')
        st.drops.splice(i,1)
      } else if(d.bonus || dist<215*pl.S.pickup || st.drops.length>140) {
        const k=Math.min(1,dt*(d.bonus?700:480)/dist)
        d.x+=(pl.x-d.x)*k; d.y+=(pl.y-d.y)*k
      }
    }
  }
  function chest() {
    st.slain=st.rewards.shift()
    G.UI.shop(true)
  }
  function advance() {
    if(st.grants>0) st.grants--
    else pl.xp-=pl.need
    pl.levelUp()
  }
  function tick(dt,axis) {
    if(!active) return
    if(st.rewards.length) return chest()
    if(st.victory){
      // Play out the last burst without exposing the winner to stray damage.
      collect(dt)
      G.FX.tick(dt)
      for(const e of G.EnemyMgr.list) if(e.dead) e.anim.update(dt)
      st.victory-=dt
      if(st.victory<=0) {
        while(st.grants>0 || pl.xp>=pl.need) advance()
        finish(true)
      }
      return
    }
    st.time+=dt
    pl.update(dt,axis)
    G.Spawner.update(dt,pl,st)
    if(pl.dead) return finish()
    G.Combat.tick(dt,pl,st.time)
    if(pl.dead) return finish()
    G.FX.tick(dt)
    G.Audio.update(st.plane)
    collect(dt)
    // Lock in a win before pausing for the chest. Never run another hostile
    // attack between choosing the final relic and the victory screen.
    const last=G.Enemies.BOSS_SLOTS.at(-1).at
    if(st.time>=last && !G.EnemyMgr.list.some(e=>e.boss&&!e.dead)) st.victory=1.2
    if(st.rewards.length) return chest()
    if(st.victory) return
    if(st.time>=last+60) return finish()
    if(st.grants>0 || pl.xp>=pl.need) {
      advance()
      G.UI.level()
    }
  }
  function draw() {
    if(canvas.hidden || !pl) return
    const scale=Math.max(.58,Math.min(innerWidth/900,innerHeight/570))
    const w=Math.round(innerWidth/scale),h=Math.round(innerHeight/scale)
    if(canvas.width!==w||canvas.height!==h) {canvas.width=w; canvas.height=h}
    c.imageSmoothingEnabled=false
    const x=Math.round(pl.x-w/2),y=Math.round(pl.y-h/2)
    c.setTransform(1,0,0,1,-x,-y)
    G.World.draw(c,x,y,w,h)
    for(const d of st.drops) G.VFX.draw(c,'shard',d.bonus?'w':'u',d.x,d.y,{scale:d.bonus?1.4:1,angle:Math.PI/2})
    G.BossCombat.draw(c)
    for(const e of G.EnemyMgr.list) e.draw(c)
    G.Combat.draw(c)
    G.FX.draw(c)
    pl.draw(c)
    G.World.ambient(c,w,h,st.time)
    G.UI.hud()
  }
  return {start,finish,tick,draw,get player(){return pl},get st(){return st},
    get active(){return active},set active(v){active=v},grantLevels(n){st.grants+=n}}
})()
