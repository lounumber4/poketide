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
    st={plane,peakDepth:1,time:0,spawn:0,boss:0,landing:null,drops:[],rewards:[],grants:0,orbs:0}
    G.Hazards.clear()
    G.Chests.reset(plane)
    canvas.hidden=false
    G.UI.resume()
  }
  function trackDepth(depth) {
    st.peakDepth=Math.max(st.peakDepth,depth)
    if(depth<=(G.DB.save.bestDepthByPlane[st.plane.id]||0)) return
    const {unlockedPlane}=G.Regions.recordDepth(st.plane.id,depth)
    if(unlockedPlane) st.unlockedPlane=unlockedPlane
  }
  function finish(win=false) {
    if(!st || st.over) return
    st.over=true
    st.landing=null
    active=false
    G.UI.end(win,G.Eco.settle(pl,st,win))
  }
  function collect(dt) {
    for(let i=st.drops.length-1;i>=0;i--){
      const d=st.drops[i],dist=Math.hypot(d.x-pl.x,d.y-pl.y)
      if(dist<22) {
        pl.xp+=d.value*pl.S.xp
        G.Audio.pickup(d.bonus)
        G.FX.sheet(pl.x,pl.y,'popxp')
        st.drops.splice(i,1)
      } else if(d.bonus || dist<215*pl.S.pickup || st.drops.length>140) {
        const k=Math.min(1,dt*(d.bonus?700:480)/dist)
        d.prevX=G.U.damp(d.prevX??d.x,d.x,13,dt)
        d.prevY=G.U.damp(d.prevY??d.y,d.y,13,dt)
        d.x+=(pl.x-d.x)*k; d.y+=(pl.y-d.y)*k
      } else d.prevX=d.prevY=undefined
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
    trackDepth(G.Chests.depthLevel(Math.hypot(pl.x,pl.y)))
    G.Hazards.update(dt,pl,st)
    if(pl.dead) return finish()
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
    if(st.time>=last && st.boss===G.Enemies.BOSS_SLOTS.length && !st.landing &&
        !G.EnemyMgr.list.some(e=>e.boss&&!e.dead)) st.victory=1.2
    if(st.rewards.length) return chest()
    if(st.victory) return
    if(st.time>=last+60) return finish()
    if(st.grants>0 || pl.xp>=pl.need) {
      advance()
      G.UI.level()
    } else G.Chests.update(pl,st)
  }
  function drop(d) {
    const key=d.bonus?'w':'u'
    if(d.prevX!=null && !G.Settings.get('reduceMotion')) {
      const tint=G.U.TYPE_COLOR[key]
      const trail=c.createLinearGradient(d.prevX,d.prevY,d.x,d.y)
      trail.addColorStop(0,tint+'00')
      trail.addColorStop(.78,tint)
      trail.addColorStop(1,'#fffde4')
      c.save()
      c.beginPath()
      c.moveTo(d.prevX,d.prevY); c.lineTo(d.x,d.y)
      c.strokeStyle=trail
      c.lineWidth=9; c.globalAlpha=.32; c.stroke()
      c.lineWidth=3; c.globalAlpha=1; c.stroke()
      c.restore()
    }
    G.VFX.draw(c,'shard',key,d.x,d.y,{scale:d.bonus?1.4:1,angle:Math.PI/2})
  }
  function draw() {
    if(canvas.hidden || !pl) return
    const scale=Math.max(.58,Math.min(innerWidth/900,innerHeight/570))
    const w=Math.round(innerWidth/scale),h=Math.round(innerHeight/scale)
    if(canvas.width!==w||canvas.height!==h) {canvas.width=w; canvas.height=h}
    c.imageSmoothingEnabled=false
    const [dx,dy]=G.FX.offset()
    const x=Math.round(pl.x-w/2+dx),y=Math.round(pl.y-h/2+dy)
    c.setTransform(1,0,0,1,-x,-y)
    G.World.draw(c,x,y,w,h)
    for(const d of st.drops) drop(d)
    const cost=G.Chests.price(pl,st)
    G.Chests.draw(c,pl,cost,st.time)
    if(st.landing) G.BossCombat.shadow(c,st.landing,st.time)
    G.Hazards.ground(c)
    for(const e of G.EnemyMgr.list) e.draw(c)
    // Tall bosses must never cover an active wind-up.
    G.Hazards.draw(c)
    G.BossCombat.draw(c)
    G.Combat.draw(c)
    G.FX.draw(c)
    pl.draw(c)
    if(pl.snag) G.HazardArt.bind(c,pl)
    G.World.ambient(c,w,h,st.time)
    if(active && G.FX.flash) {
      c.fillStyle='rgba(255,212,97,'+G.FX.flash+')'
      c.fillRect(x,y,w,h)
    }
    G.FX.drawLabels(c)
    G.UI.hud()
    G.Chests.drawCompass(c,x,y,w,h,pl,cost,st.time)
    if(st.landing) G.BossCombat.warning(c,st.landing,st.time,pl)
  }
  return {start,finish,tick,draw,trackDepth,get player(){return pl},get st(){return st},
    get active(){return active},set active(v){active=v;G.Audio.sync()},grantLevels(n){st.grants+=n}}
})()
