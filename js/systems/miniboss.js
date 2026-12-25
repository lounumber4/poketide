// Hunters share the wave list, kill credit and scaling. They never own the
// boss camera, level-up lock, evolution count or scripted reward queue.
G.MiniBoss=(()=>{
  const cap=depth=>depth>=G.Realm.threshold?3:depth>=7?2:depth>=3?1:0
  const live=e=>e.miniBoss&&!e.dead
  function blocked(st) {
    return G.BossEncounter.locked(st) || G.BossEncounter.dueAt(st,st.boss)-st.time<=10 ||
      st.time-(st.lastBossTime??-Infinity)<6
  }
  function spawn(c,x,y,tier,depth) {
    const st=G.Game.st,wave=G.Spawner.wave(tier,st.time)
    const e=G.Spawner.foe(c,x,y,wave,true)
    e.depth=depth
    e.arrival=st.time
    e.resize([0,1.78,1.87,1.98][cap(depth)])
    // Destructible grave summons still inherit the old health budget.
    e.summonHp=e.maxHp*(7.5+.55*cap(depth))
    e.hp=e.maxHp=e.summonHp*1.4
    e.damage*=1.45+.09*cap(depth)
    e.speed=Math.min(285,e.speed*1.1)
    e.cool=.95
    e.xp*=10
    e.goldDrop*=4*(st.slain?1.45:2)
    e.points*=10
    G.EnemyMgr.list.push(e)
    if(!st.arena) G.Audio.warning()
    return e
  }
  function update(st,p,tier) {
    const depth=G.Chests.depthLevel(Math.hypot(p.x,p.y)),limit=cap(depth)
    const list=G.EnemyMgr.list
    // Backtracking can end an extra pursuit. Never grant a kill for retreat.
    const active=list.filter(live)
    for(const e of active.slice(Math.max(1,limit))) {
      e.retired=true
      if(st.fen) G.Fen.dismiss(st.fen,e)
      if(st.peaks) G.Peaks.dismiss(st.peaks,e)
      if(st.forest) G.Forest.dismiss(st.forest,e)
      list.splice(list.indexOf(e),1)
    }
    if(!limit || active.length>=limit || st.time+1e-9<(st.nextHunt??32) || blocked(st)) return
    const pool=G.Enemies.enemies[st.plane.id].hunters.map(G.getCreature).filter(c=>depth>=c.minDepth)
    if(!pool.length || list.length>=120) return
    const {w,h}=G.Game.viewport(),sign=Math.random()<.5?-1:1
    // Enter from the sides on phones. Keep the silhouette outside the camera.
    const side=h>w || Math.random()<.6
    const x=p.x+(st.panX||0)+(side?sign*(w/2+96):G.U.rand(-w*.32,w*.32))
    const y=p.y+(st.panY||0)+(side?G.U.rand(-h*.23,h*.23):sign*(h/2+175))
    st.nextHunt=st.time+[0,35.2,27.2,21.6][limit]
    return spawn(G.U.pick(pool),x,y,tier,depth)
  }
  function reward(e,p,st) {
    // Ordinary XP economics and boss banking, with a small radial burst.
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5
      st.drops.push({x:e.x,y:e.y,value:e.xp/10,burst:G.Settings.get('reduceMotion')?0:.28,
        vx:870*Math.cos(a),vy:870*Math.sin(a)})
    }
    const [id]=G.RunItems.roll(p,1,{boost:1,minTier:1})
    if(id && G.RunItems.add(p,id)) G.Records.notify(st,G.Items.BY[id].name)
    else {
      p.earnGold(e.goldDrop)
      G.FX.callout(e.x,e.y-e.bodyH,'+ ORBS','#ffdc65')
    }
    // Lock the tier to the depth at which the hunt began, even across an edge.
    if(e.depth>=G.Realm.threshold && Math.random()<.5) G.Wilderness.grantWard(st)
  }
  function ring(c,e) {
    c.save()
    c.translate(e.x,e.y)
    c.beginPath()
    c.ellipse(0,0,e.r+9,(e.r+9)*.66,0,0,Math.PI*2)
    c.fillStyle=e.c.tint+'32';c.fill()
    G.Danger.outline(c,e.c.tint,3)
    c.setLineDash([5,8])
    c.beginPath()
    c.ellipse(0,0,e.r+15,(e.r+15)*.66,0,0,Math.PI*2)
    c.stroke()
    c.restore()
  }
  function labels(c,x,y,w,h,st) {
    const phone=w<h,placed=[]
    if(!G.EnemyMgr.list.some(live)) return
    const hud=Math.min(h/2-38,G.UI.hudBottom()*h/innerHeight+23)
    // Test the actual HUD rectangles in camera space. The empty strip between
    // the build panel and the controls is usable, even during a ring attack.
    const obstacles=Array.from(document.querySelectorAll('#hud > *'),el=>el.getBoundingClientRect())
      .filter(b=>b.width && b.height && b.top<innerHeight/2)
    const bottom=Math.min(h/2-38,Math.max(86,h-G.UI.depthBounds().top*h/innerHeight+24))
    const locked=G.BossEncounter.locked(st)
    for(const e of G.EnemyMgr.list) {
      if(!live(e)) continue
      const color=e.c.tint,entering=st.time-e.arrival<2.6
      const dx=e.x-x-w/2,dy=e.y-e.bodyH*.4-y-h/2
      const top=phone || dx<0 || locked?hud:85
      const edge=Math.abs(dx)>w/2-18 || dy<top-h/2 || dy>h/2-bottom
      c.save()
      if(edge || entering) {
        const k=Math.min((w/2-28)/Math.abs(dx||.01),(h/2-(dy<0?top:bottom))/Math.abs(dy||.01))
        c.save()
        c.translate(x+w/2+k*dx,y+h/2+k*dy)
        c.rotate(Math.atan2(dy,dx))
        if(entering) {
          c.beginPath();c.arc(0,0,23,0,Math.PI*2)
          c.fillStyle='#140f21db';c.fill()
          c.strokeStyle=color;c.lineWidth=2;c.stroke()
        }
        c.beginPath()
        c.moveTo(16,0);c.lineTo(-9,-13);c.lineTo(-3,0);c.lineTo(-9,13);c.closePath()
        c.fillStyle=color;c.fill();G.Danger.outline(c,color,2)
        if(entering) {
          c.beginPath();c.moveTo(-21,-11);c.lineTo(-14,0);c.lineTo(-21,11)
          G.Danger.outline(c,G.Danger.light,3)
        }
        c.restore()
      }
      if(!edge && !e.submerged) {
        const title=e.c.short,size=phone?21:14
        c.font='bold '+size+'px Pixel'
        c.textAlign='center'
        const width=Math.ceil(c.measureText(title).width)+20
        const clamp=u=>G.U.clamp(u,x+width/2+8,x+w-width/2-8)
        const above=e.headY()-size-14
        const clear=(u,v)=>v-y>=size/2+8 && !obstacles.some(b=>
          u-x+width/2+4>b.left*w/innerWidth && u-x-width/2-4<b.right*w/innerWidth &&
          v-y-size/2-8<b.bottom*h/innerHeight && v-y+size/2+10>b.top*h/innerHeight)
        let u=clamp(e.x),v=clear(u,above)?above:Math.min(y+h-bottom,e.y+e.r+26)
        // Stack upwards or sidestep an adjacent plate before obscuring a head.
        const free=(u,v)=>clear(u,v) && placed.every(b=>
          Math.abs(u-b.u)>(b.width+width)/2+2 || Math.abs(v-b.v)>=size+16)
        if(!free(u,v)) {
          for(const [a,b] of [[u,v-size-16],[clamp(u-width),v],[clamp(u+width),v],[u,v-2*(size+16)]]) {
            if(free(a,b)) {u=a;v=b;break}
          }
        }
        placed.push({u,v,width})
        c.translate(Math.round(u),Math.round(v))
        c.beginPath();c.roundRect(-width/2,-size/2-5,width,size+13,5)
        c.fillStyle='#140f21';c.fill()
        c.strokeStyle=color;c.lineWidth=1.5;c.stroke()
        c.fillStyle='#fff9de';c.fillText(title,0,size*.33)
        c.fillStyle='#502333';c.fillRect(-width/2+5,size/2+1,width-10,4)
        c.fillStyle=color;c.fillRect(-width/2+5,size/2+1,(width-10)*e.hp/e.maxHp,4)
      }
      c.restore()
    }
  }
  return {cap,blocked,spawn,update,reward,ring,labels}
})()
