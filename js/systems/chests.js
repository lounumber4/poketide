G.Chests = (() => {
  // Keep the grid fixed so backtracking always visits the same sectors.
  const levelSize=2500
  const tau=Math.PI*2, size=levelSize/2, reach=44, range=4200
  // Chest tiers change at the rings. Combat and rewards interpolate between them.
  const zones=[
    {from:0,zoneName:'Frontier',roman:'I',color:'#d8a45c',loot:'Modest Common–Uncommon relics',
      hpMult:.85,dmgMult:.85,spdMult:.94,spawnRateMult:.90,eliteChance:0,xpMult:.72,goldMult:.65,
      bossHpMult:1,bossDmgMult:1,bossXpMult:1,bossGoldMult:1,
      maxTier:1,extraChoices:0,bonusHeal:0,bonusXpPct:0,bonusGold:0},
    {from:4.5*levelSize,zoneName:'Deep',roman:'II',color:'#6bd4ff',loot:'Uncommon+ relics',
      hpMult:1.66,dmgMult:1.39,spdMult:1.04,spawnRateMult:1.24,eliteChance:.12,xpMult:1.56,goldMult:1.45,
      bossHpMult:1,bossDmgMult:1,bossXpMult:1,bossGoldMult:1,
      extraChoices:0,bonusHeal:.15,bonusXpPct:.03,bonusGold:0},
    {from:9.5*levelSize,zoneName:'Distant',roman:'III',color:'#ffd866',loot:'Rare+ relics',
      hpMult:2.66,dmgMult:2.09,spdMult:1.12,spawnRateMult:1.54,eliteChance:.25,xpMult:2.50,goldMult:2.35,
      bossHpMult:1.35,bossDmgMult:1.22,bossXpMult:1.8,bossGoldMult:2,
      extraChoices:1,bonusHeal:.25,bonusXpPct:.06,bonusGold:20},
    {from:16*levelSize,zoneName:'Outer Reach',roman:'IV',color:'#e09bff',loot:'Epic or Legendary relics',
      hpMult:4.09,dmgMult:3.13,spdMult:1.20,spawnRateMult:1.80,eliteChance:.40,xpMult:3.66,goldMult:3.50,
      bossHpMult:1.85,bossDmgMult:1.50,bossXpMult:2.84,bossGoldMult:3.30,
      extraChoices:2,bonusHeal:.35,bonusXpPct:.10,bonusGold:40}
  ].map((zone,rank)=>({...zone,name:zone.zoneName+' Reliquary',boost:rank,minTier:rank}))
  const zoneForDistance=d=>zones.findLast(zone=>d>=zone.from)
  const depthSteps=d=>Math.max(0,d)/levelSize
  const depthLevel=d=>Math.floor(depthSteps(d))+1
  // Encounter bands follow whole levels. Reliquary loot interpolates separately.
  const bands=['Frontier','Mid','Outer','Deep'].map((name,i)=>({name,roman:['I','II','III','IV'][i]}))
  const ringForLevel=level=>bands[G.Enemies.RINGS.findLastIndex(r=>level>=r.from)]
  // Chance per sector at its center. Half at spawn, a quarter at Depth 30,
  // approaching one eighth so even the deepest regions have nearby sites.
  const densityForDistance=d=>.125+.375/(1+2*depthSteps(d)/29)
  // Match the visible whole level at impact, including on retreat.
  function underlevelMult(dist,level) {
    const gap=Math.max(0,depthLevel(dist)-level)
    return 1+.35*gap**2*(.8*G.DevMode.values.gapDamage)
  }
  const growth={hpMult:.24,dmgMult:.18,xpMult:.232,goldMult:.20,
    bossHpMult:.08,bossDmgMult:.044,bossXpMult:.16,bossGoldMult:.20}
  const limits={spdMult:1.40,spawnRateMult:2.10,eliteChance:.75}
  // Apply the preset to gains over the center, after interpolation. Keep the
  // same slopes for the panel, including fractional steps past the last ring.
  const statSlope=.95,xpSlope=1.3,spawnSlope=.4
  const stats=['hpMult','dmgMult','bossDmgMult']
  function growthPerLevel(dist) {
    const zone=zoneForDistance(Math.max(0,dist)),next=zones[zone.boost+1]
    const rates={}
    for(const key in growth)
      rates[key]=next?(next[key]-zone[key])*levelSize/(next.from-zone.from):growth[key]
    for(const key of stats) rates[key]*=statSlope
    rates.xpMult*=xpSlope
    return rates
  }
  function scaleForDistance(dist) {
    const d=Math.max(0,dist),zone=zoneForDistance(d),next=zones[zone.boost+1]
    const scale={zone}
    // Past the final ring count fractional levels so even a single step matters.
    const t=(d-zone.from)/(next?next.from-zone.from:levelSize)
    for(const key in growth)
      scale[key]=zone[key]+t*(next?next[key]-zone[key]:growth[key])
    // Boss HP, boss XP and loot are independent.
    const {depthStats,depthXp,spawnGrowth}=G.DevMode.values
    for(const key of stats)
      scale[key]=zones[0][key]+(scale[key]-zones[0][key])*(statSlope*depthStats)
    scale.xpMult=zones[0].xpMult+(scale.xpMult-zones[0].xpMult)*(xpSlope*depthXp)
    // Ease just the crowd pressure toward playable limits over the next dozen levels.
    const pressure=next?t:1-Math.exp(-t/12)
    for(const key in limits)
      scale[key]=G.U.lerp(zone[key],(next||limits)[key],pressure)
    scale.spawnRateMult=zones[0].spawnRateMult+(scale.spawnRateMult-zones[0].spawnRateMult)*(spawnSlope*spawnGrowth)
    return scale
  }
  const lootLabel=scale=>(Math.round(scale.goldMult*10)/10).toFixed(1)+'×'
  const distance=(ch,pl)=>Math.hypot(ch.x-pl.x,ch.y-pl.y)
  const units=d=>d>=1000?(d/1000).toFixed(1)+'km':Math.round(d)+'m'
  const sectors=new Map(), placements=new Map(), pending=new Map(), frontier=[]
  let active=[],seed,center,pingUntil,notice,currentZone,nextCallout
  function price(pl=G.Game.player,st=G.Game.st) {
    const n=st.orbs
    return Math.ceil((12+8*n+1.35*n*n)*pl.S.orbCost)
  }
  function room(x,y) {
    for(const dx of [0,-28,28]) for(const dy of [0,-28,28])
      if(!G.World.floor(x+dx,y+dy)) return false
    return true
  }
  function reserved(x,y) {
    const ch=sectors.get(Math.round(x/size)+','+Math.round(y/size))
    const close=ch=>ch && !ch.opened && G.U.dist2(ch.x,ch.y,x,y)<64**2
    return close(ch) || frontier.some(close)
  }
  function chest(x,y,i,j) {
    const dist=Math.hypot(x,y)
    const sealed=G.Realm.isWilderness(depthLevel(dist)) && G.U.hash(x,y,seed+71)<.4
    const kind=Math.floor(G.U.hash(x,y,seed+72)*3)
    return {x,y,i,j,dist,tier:zoneForDistance(dist),sealed,kind,opened:false,cooldown:0,remind:0}
  }
  // Keep one byte per sector in sparse 16x16 pages. Zero is unseen, 1..24
  // replay the original candidate, and 255 means blocked or already spent.
  // The player and temporary walls can move between visits.
  const unavailable=255
  function page(i,j) {
    const key=Math.floor(i/16)+','+Math.floor(j/16)
    if(!placements.has(key)) placements.set(key,new Uint8Array(256))
    return placements.get(key)
  }
  const offset=(i,j)=>(i&15)+16*(j&15)
  function site(i,j,pl) {
    const id=i+','+j
    if(sectors.has(id)) return sectors.get(id)
    // A density miss is a pure function of sector and seed. Never cache it.
    if(G.U.hash(i,j,seed+48)>=densityForDistance(Math.hypot(i,j)*size)) return null
    const cells=page(i,j),index=offset(i,j),roll=cells[index]
    if(roll===unavailable) return null
    for(let k=roll?roll-1:0;k<24;k++) {
      const x=i*size+Math.round((G.U.hash(i,j,seed+2*k)-.5)*700)
      const y=j*size+Math.round((G.U.hash(i,j,seed+2*k+1)-.5)*700)
      if(!roll && (Math.hypot(x,y)<size || G.U.dist2(pl.x,pl.y,x,y)<320**2 || !room(x,y))) continue
      const found=pending.get(id)??chest(x,y,i,j)
      pending.delete(id)
      cells[index]=k+1
      sectors.set(id,found)
      return found
    }
    cells[index]=unavailable
    return null
  }
  function populate(pl) {
    center={x:pl.x,y:pl.y}
    const cx=Math.round(pl.x/size),cy=Math.round(pl.y/size)
    // Only a viewed, unclaimed offer needs more than its placement byte
    // outside the local scan. Restore the same choices and cooldown on return.
    for(const [id,ch] of sectors) {
      if(Math.abs(ch.i-cx)>5 || Math.abs(ch.j-cy)>5) {
        if(ch.choices || ch.cipher) pending.set(id,ch)
        sectors.delete(id)
      }
    }
    const sites=frontier.filter(ch=>!ch.opened)
    function scan(radius,inner=0) {
      for(let i=cx-radius;i<=cx+radius;i++) for(let j=cy-radius;j<=cy+radius;j++) {
        if(i===0 && j===0) continue
        if(inner && Math.abs(i-cx)<=inner && Math.abs(j-cy)<=inner) continue
        const ch=site(i,j,pl)
        if(ch && !ch.opened) sites.push(ch)
      }
    }
    scan(5)
    const nearby=sites.filter(ch=>distance(ch,pl)<=range)
      .sort((a,b)=>distance(a,pl)-distance(b,pl))
    // In a gap, guide the player to one real, unopened site beyond normal
    // compass range. Bound the extra work even on completely blocked terrain.
    if(!nearby.length) {
      scan(10,5)
      const target=nearest(pl,sites)
      active=target?[target]:[]
      return
    }
    // Keep the closest twelve and a high-tier destination in each quadrant.
    active=nearby.slice(0,12)
    const far=[]
    for(const ch of nearby.slice(12)) {
      const q=Number(ch.x>pl.x)+2*Number(ch.y>pl.y)
      if(!far[q] || ch.tier.boost>far[q].tier.boost) far[q]=ch
    }
    active.push(...far.filter(Boolean))
  }
  function reset(plane) {
    seed=G.World.seed+plane.color.charCodeAt(0)*137
    sectors.clear()
    placements.clear()
    pending.clear()
    frontier.length=0
    pingUntil=0
    currentZone=zones[0]
    nextCallout=0
    if(G.Game.st?.arena) {active=[];return}
    // Search opposite arcs of the starting ring for two walkable sites.
    const bearing=Math.floor(G.U.hash(0,0,seed)*4)*tau/4
    for(const offset of [0,Math.PI]) {
      for(let i=0;i<=24;i++) {
        // The last candidate is a guaranteed clearing. Both approaches
        // cross a broken wall, but the perimeter remains open on either side.
        // Offset the destination from the cardinal boss escape lanes.
        const sign=G.U.hash(i,2,seed)<.5?-1:1
        const a=bearing+offset+sign*(.12+(i===24?0:.08*G.U.hash(i,3,seed)))
        const d=i===24?512:levelSize*(.16+.084*G.U.hash(i,1,seed))
        const x=Math.round(d*Math.cos(a)),y=Math.round(d*Math.sin(a))
        if(!room(x,y) || frontier.some(ch=>G.U.dist2(x,y,ch.x,ch.y)<550**2)) continue
        frontier.push(chest(x,y))
        break
      }
    }
    populate(G.Game.player)
  }
  function nearest(pl,sites=active) {
    return sites.reduce((best,ch)=>!best||distance(ch,pl)<distance(best,pl)?ch:best,null)
  }
  function ping(pl,cost) {
    const ch=nearest(pl)
    if(!ch) return
    pingUntil=G.Game.st.time+2.5
    notice=G.BossEncounter.locked(G.Game.st)?'Chests locked · Defeat the boss':
      pl.gold>=cost?'Nearest Reliquary · '+units(distance(ch,pl)):'Need '+cost+' Soul Orbs · Explore for Chests'
    G.Audio.compass()
  }
  function canOpen(ch,pl,st) {
    return !G.BossEncounter.locked(st) && active.includes(ch) && !ch.opened && st.time>=ch.cooldown &&
      (!ch.sealed || G.Realm.isWilderness(depthLevel(Math.hypot(pl.x,pl.y)))) &&
      distance(ch,pl)<=reach && pl.gold>=costOf(ch,pl,st)
  }
  // Honor the displayed price if the relic removed was a discount.
  const costOf=(ch,pl,st)=>ch.quote??price(pl,st)
  function choices(ch,pl) {
    const {tier}=ch
    ch.choices??=G.RunItems.roll(pl,3+pl.S.choices+tier.extraChoices,tier)
    // Inventory can change between visits. Never refill a lost slot.
    return ch.choices.filter(id=>G.RunItems.canAdd(pl,G.Items.BY[id]))
  }
  function update(pl,st,moving=false) {
    const dist=Math.hypot(pl.x,pl.y),zone=zoneForDistance(dist)
    if(!st.encounter?.plan.wordless && zone.from>currentZone.from && st.time>=nextCallout) {
      const loot=lootLabel(scaleForDistance(dist))
      G.FX.callout(pl.x,pl.y-pl.bodyH-12,(zone.name+' · '+loot+' Loot').toUpperCase(),zone.color)
      nextCallout=st.time+3
    }
    currentZone=zone
    if(distance(center,pl)>240) populate(pl)
    const ch=nearest(pl)
    if(!ch || distance(ch,pl)>reach) return
    if(G.BossEncounter.locked(st)) {
      if(!ch.lockUntil || st.time>=ch.lockUntil+1) {
        ch.lockUntil=st.time+1.4
        if(!st.encounter?.plan.wordless) G.Audio.locked()
      }
      return
    }
    if(st.time<ch.cooldown) return
    const cost=costOf(ch,pl,st)
    if(pl.gold<cost) {
      if(st.time>=ch.remind) {
        G.FX.callout(ch.x,ch.y-65,'Need '+cost+' Soul Orbs','#ffdf9e')
        G.Audio.locked()
        ch.remind=st.time+2.4
      }
      return
    }
    pingUntil=0
    if(ch.sealed) {
      if(!moving) G.Wilderness.open(ch,pl,st)
      return
    }
    G.FX.sparks(ch.x,ch.y-18,ch.tier.color,22,260)
    G.FX.ring(ch.x,ch.y,12,85,ch.tier.color,.55,4)
    G.UI.shop(false,ch)
  }
  function consume(ch,pl) {
    ch.opened=true
    delete ch.choices
    delete ch.cipher
    // Frontier chests live for the whole run. Mark a sector's original
    // placement spent before granting any rewards or rebuilding the scan.
    if(ch.i!=null) {
      const {i,j}=ch,id=i+','+j
      page(i,j)[offset(i,j)]=unavailable
      sectors.delete(id)
      pending.delete(id)
    }
    populate(pl)
  }
  function burn(ch) {
    if(!active.includes(ch) || ch.opened || ch.sealed) return false
    consume(ch,G.Game.player)
    return true
  }
  function claim(ch,pl,st) {
    if(!canOpen(ch,pl,st) || (ch.sealed &&
       (st.puzzle?.ch!==ch || st.puzzle.step!==st.puzzle.code.length))) return false
    pl.gold-=costOf(ch,pl,st)
    st.orbs++
    G.Eco.count('orbsOpened')
    consume(ch,pl)
    G.Wilderness.drop(ch,st)
    const {bonusHeal,bonusXpPct,bonusGold}=ch.tier
    if(bonusHeal) pl.heal(pl.maxHp*bonusHeal)
    pl.xp+=pl.need*bonusXpPct
    // Fixed rebates share the income rate and carry, but ignore gold bonuses.
    if(bonusGold) pl.earnGold(bonusGold*G.Spawner.scale(ch.dist).reward,1)
    return true
  }

  // Draw in whole pixels. Bronze, silver, gold and violet all share the same lock.
  function sprite(c,tier) {
    const trim=tier.color,light=tier===zones[3]?'#ffe38a':'#fff6d9'
    const ink='#140e20'
    function rect(x,y,w,h,col) {
      c.fillStyle=col
      c.fillRect(x,y,w,h)
    }
    rect(-22,-28,44,28,ink)
    rect(-18,-32,36,34,ink)
    rect(-14,-36,28,4,ink)
    rect(-14,-33,28,4,light)
    rect(-18,-29,36,5,trim)
    rect(-19,-24,38,7,'#673145')
    rect(-14,-29,28,7,'#a2523b')
    rect(-18,-14,36,11,'#693046')
    rect(-18,-13,36,4,'#9a4932')
    rect(-19,-5,38,4,trim)
    for(const x of [-16,10]) {
      rect(x,-29,6,27,ink)
      rect(x,-30,5,26,trim)
      rect(x,-29,3,6,light)
      rect(x+1,-10,2,3,light)
    }
    rect(-20,-19,40,5,ink)
    rect(-19,-19,38,2,light)
    rect(-6,-22,12,13,ink)
    rect(-5,-21,10,10,trim)
    rect(-4,-21,8,2,light)
    rect(-2,-18,4,4,ink)
    rect(-1,-14,2,2,ink)
  }
  function label(c,text,y,col,scale) {
    c.save()
    c.translate(0,y); c.scale(scale,scale)
    c.font='700 14px Pixel'
    c.textAlign='center'
    const w=Math.ceil(c.measureText(text).width/2)+9
    const {e:x,f:baseline}=c.getTransform(),margin=(w+6)*scale
    if(baseline<15*scale) {c.restore();return}
    c.translate(Math.round((G.U.clamp(x,margin,c.canvas.width-margin)-x)/scale),0)
    c.fillStyle='#100d19'; c.fillRect(-w,-12,w*2,24)
    c.strokeStyle=col; c.lineWidth=1.5; c.strokeRect(-w,-12,w*2,24)
    c.fillStyle='#fff5d7'; c.fillText(text,0,5)
    c.restore()
  }
  function visible(x,y,w,h) {
    return x>22 && x<w-22 && y>52 && y<h-6
  }
  function draw(c,pl,cost,time) {
    if(G.Game.st.encounter?.plan.wordless) return
    const t=G.Settings.get('reduceMotion')?0:time
    const locked=G.BossEncounter.locked(G.Game.st)
    const ready=!locked && pl.gold>=cost,pinged=time<pingUntil?nearest(pl):null
    const scale=Math.max(1,c.canvas.width/innerWidth*.86)
    const camera=c.getTransform()
    for(const ch of active) {
      if(Math.abs(ch.x-pl.x)>c.canvas.width/2+110 || Math.abs(ch.y-pl.y)>c.canvas.height/2+110) continue
      const {tier}=ch,col=ch.sealed?'#7cfff5':tier.color,rank=tier.boost
      const pulse=Math.sin(t*(ch===pinged?9:3.5)),radius=51+rank*6+pulse*3
      c.save()
      c.translate(ch.x,ch.y)
      const glow=c.createRadialGradient(0,-16,6,0,-16,radius)
      glow.addColorStop(0,col+(ready?'ee':'aa')); glow.addColorStop(1,col+'00')
      c.fillStyle=glow; c.fillRect(-radius,-16-radius,radius*2,radius*2)
      c.save()
      c.scale(1,.57)
      c.beginPath(); c.arc(0,0,33,0,tau)
      c.fillStyle='#0c081acc'; c.fill()
      c.strokeStyle=col; c.lineWidth=3; c.stroke()
      if(ready || ch===pinged) {
        c.beginPath(); c.arc(0,0,43+pulse*3,0,tau)
        c.strokeStyle=ch===pinged?'#ffffff':col; c.lineWidth=ch===pinged?5:2; c.stroke()
      }
      c.rotate(t*.45)
      c.fillStyle=rank===3?'#ffe38a':'#fff1c0'
      for(let i=0;i<8;i++) {
        c.rotate(tau/8)
        c.fillRect(-2,31,4,6)
        if(rank) c.fillRect(-4,37,8,2)
      }
      c.restore()
      if(rank>=2 || ch===pinged) {
        for(let i=0;i<8;i++) {
          const x=Math.round(Math.cos(2.4*i)*36),y=-Math.round(61*((t*.5+i*.39)%1))
          c.fillStyle=i%2?col:'#ffe38a'
          c.fillRect(x-1,y-2,3,4)
          if(rank===3) {c.fillRect(x-3,y,7,1); c.fillRect(x,y-4,1,9)}
        }
      }
      c.translate(0,-4+Math.round(2*pulse))
      sprite(c,tier)
      if(ch.sealed) {
        c.save()
        c.translate(0,-18)
        c.rotate(Math.PI/4)
        c.shadowBlur=10;c.shadowColor=c.strokeStyle=col
        c.lineWidth=3;c.strokeRect(-22,-22,44,44)
        c.fillStyle='#171428';c.fillRect(-10,-10,20,20)
        c.strokeRect(-10,-10,20,20)
        c.fillStyle=col;c.fillRect(-4,-4,8,8)
        c.restore()
      }
      if(locked && ch.lockUntil>time)
        label(c,'Locked · Defeat boss',24+15*scale,'#ffb37a',scale)
      else if(!G.Game.st.puzzle && (ready || ch===pinged || distance(ch,pl)<260) &&
          visible(ch.x+camera.e,ch.y+camera.f,c.canvas.width,c.canvas.height))
        label(c,(ch.sealed?'Puzzle':'Tier '+tier.roman)+' · '+(locked?'Locked':ready?(ch.sealed?'Stop to solve':'Open'):cost),
          (ch.sealed?-57:-45)-13*scale,ready?col:'#aba3af',scale)
      c.restore()
    }
  }

  function indicator(c,ch,a,d,bright,pulse) {
    const col=ch.sealed?'#7cfff5':ch.tier.color
    c.save()
    c.rotate(a)
    c.translate(37,0)
    c.lineJoin='round'
    c.beginPath(); c.moveTo(-3,-9); c.lineTo(8,0); c.lineTo(-3,9)
    c.strokeStyle='#0d0a15'; c.lineWidth=10; c.stroke()
    c.strokeStyle=col; c.lineWidth=6; c.stroke()
    c.shadowBlur=0
    if(bright) {
      c.strokeStyle='#fffde1'; c.lineWidth=2+pulse; c.stroke()
    }
    c.restore()
    c.fillStyle='#100e19'
    c.beginPath(); c.roundRect(-30,-22,60,44,6); c.fill()
    c.strokeStyle=col; c.lineWidth=bright?2.5:1.5; c.stroke()
    c.shadowBlur=0
    c.save()
    c.translate(-10,-1); c.scale(.41,.41); sprite(c,ch.tier)
    c.restore()
    c.textAlign='center'; c.font='700 16px Pixel'
    c.fillStyle=col; c.fillText(ch.sealed?'◈':ch.tier.roman,11,-3)
    c.fillStyle='#fff6da'; c.font='700 14px Pixel'; c.fillText(units(d),0,15)
  }
  function drawCompass(c,camX,camY,w,h,pl,cost,time) {
    const near=nearest(pl)
    if(!near) return
    let far
    for(const ch of active) {
      const d=distance(ch,pl)
      if(ch===near || d<850 || d>range) continue
      if(!far || ch.tier.boost>far.tier.boost ||
         (ch.tier===far.tier && d<distance(far,pl))) far=ch
    }
    const ping=time<pingUntil,reduced=G.Settings.get('reduceMotion')
    const scale=Math.max(1,.9*w/innerWidth),mx=62*scale,my=61*scale
    const hud=G.UI.hudBottom()*h/innerHeight
    const top=Math.min(h/2,hud+my)
    // Convert the live badge bounds (including safe area and pulse) to canvas pixels.
    // Reserve the full chevron and glow, whichever way the arrow points.
    const badge=G.UI.depthBounds()
    const dock=G.UI.dockBounds()
    const badgeLeft=badge.width?badge.left*w/innerWidth:w
    const badgeTop=badge.height?badge.top*h/innerHeight:h
    const beside=badgeLeft-mx,above=badgeTop-my
    const dockTop=dock.top*h/innerHeight-my
    const clear=(x,y)=>(x<=beside || y<=above) &&
      (y<=dockTop || x<dock.left*w/innerWidth-mx || x>dock.right*w/innerWidth+mx)
    const px=pl.x-camX,py=pl.y-camY
    // The compass can share an edge with a boss, especially in portrait.
    // Slide along that edge to leave the world health bar and title clear.
    const bosses=G.EnemyMgr.list.filter(e=>e.signature && !e.dead)
    const hunters=G.EnemyMgr.list.filter(e=>e.miniBoss && !e.dead)
    // On short screens the HUD can reach below the camera's center.
    // Keep the full arrow clear of Moves and the held item even there.
    const actions=G.UI.actionBounds?.()
    const crowded=(x,y)=>actions && x<actions.right*w/innerWidth+mx && y<actions.bottom*h/innerHeight+my || hunters.some(e=>
      e.intent && G.EnemyMechanics.covers(e.intent,{x:x+camX,y:y+camY,r:50*scale}) ||
      Math.abs(x+camX-e.x)<e.r*2+57*scale &&
      Math.abs(y+camY-e.y+e.bodyH/2)<e.bodyH/2+72*scale) ||
      G.Environment.embers.some(z=>z.elapsed==null &&
      Math.hypot(x+camX-z.x,y+camY-z.y)<z.r+58*scale) ||
      G.Environment.lashes.some(l=>l.age<l.wind+.18 &&
        Math.hypot(x+camX-l.x,y+camY-l.y)<l.r+42*scale) || bosses.some(e=>
      e.marks.some(f=>G.BossEncounter.covers(f,{x:x+camX,y:y+camY,r:50*scale})) ||
      Math.abs(x+camX-e.x)<Math.max(110,e.r*1.2)+48*scale &&
      (Math.abs(y+camY-e.y-e.r-22)<24+48*scale ||
       innerWidth<=580 && Math.abs(y+camY-e.y+e.bodyH/2)<e.bodyH/2+48*scale))
    c.save()
    c.resetTransform()
    const placed=[]
    for(const ch of [near,far]) {
      if(!ch) continue
      const tx=ch.x-camX,ty=ch.y-camY
      if(visible(tx,ty,w,h) && ty>hud && (tx+22<badgeLeft || ty<badgeTop)) continue
      const dx=ch.x-pl.x,dy=ch.y-pl.y
      const k=Math.min(dx?(dx>0?w-mx-px:mx-px)/dx:Infinity,
        dy?(dy>0?h-my-py:top-py)/dy:Infinity)
      let x=G.U.clamp(px+dx*k,mx,w-mx)
      let y=G.U.clamp(py+dy*k,top,h-my)
      // A short landscape viewport can leave very little space above the player.
      if(py-y<pl.bodyH+38*scale && y<=py+30*scale && Math.abs(x-px)<80*scale) {
        const side=dx<0?-1:1
        x=px+side*80*scale
        if(crowded(x,y)) x=px-side*80*scale
      }
      if(x>beside && y>above) {
        if(beside>=mx && (above<top || x-beside<y-above)) x=beside
        else y=above
      }
      if(!clear(x,y)) y=dockTop
      const first=placed[0]
      const stacked=(u,v)=>first && Math.abs(first.x-u)<94*scale && Math.abs(first.y-v)<85*scale
      if(stacked(x,y) || crowded(x,y)) {
        const base=stacked(x,y)?first:{x,y}
        const vertical=[[x,base.y+95*scale],[x,base.y-95*scale]]
        const step=(base.x>w/2?-100:100)*scale
        const horizontal=[[base.x+step,y],[base.x-step,y]]
        const options=x===mx || x===w-mx?vertical.concat(horizontal):horizontal.concat(vertical)
        const free=options.find(([u,v])=>u>=mx && u<=w-mx && v>=top && v<=h-my &&
          clear(u,v) && !stacked(u,v) && !crowded(u,v) &&
          (Math.abs(u-px)>72*scale || Math.abs(v-py)>pl.bodyH+40*scale))
        if(!free) continue
        x=free[0]; y=free[1]
      }
      // A pointer can move inward on narrow screens. Give the landing
      // boundary priority until the warning clears.
      const site=G.Game.st.landing
      if(site && Math.hypot(x+camX-site.x,y+camY-site.y)<site.r+52*scale) continue
      placed.push({x,y})
      const lit=ping && ch===near,bright=lit || (pl.gold>=cost && !G.BossEncounter.locked(G.Game.st))
      const pulse=reduced?0:Math.sin(time*(lit?10:4))
      c.save()
      c.translate(Math.round(x),Math.round(y)); c.scale(scale,scale)
      if(bright) {
        c.shadowColor=lit?'#fffad7':ch.tier.color
        c.shadowBlur=(lit?14:7)+pulse*4
      }
      indicator(c,ch,Math.atan2(dy,dx),distance(ch,pl),bright,pulse)
      c.restore()
    }
    if(pingUntil-time>.85) {
      // Leave space for the chevrons even on narrow portrait screens.
      const head=py-pl.bodyH-53*scale
      const y=[head,head-77*scale,hud+22*scale].find(y=>y>hud+15*scale &&
        placed.every(p=>Math.abs(p.y-y)>60*scale || Math.abs(p.x-px)>200*scale))
      c.translate(px,0)
      label(c,notice,y??py+70*scale,'#ffe092',scale)
    }
    c.restore()
  }
  return {reset,reserved,update,price,costOf,canOpen,choices,claim,burn,ping,nearest,units,zoneForDistance,tierForDistance:zoneForDistance,
    levelSize,depthLevel,ringForLevel,densityForDistance,underlevelMult,scaleForDistance,growthPerLevel,lootLabel,draw,drawCompass,
    get active(){return active},get pingUntil(){return pingUntil}}
})()
