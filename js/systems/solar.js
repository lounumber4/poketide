// Solar formations own temporary state on the recipient. Never change the
// species record or its role. A single broken shield can drop a whole line.
G.Solar=(()=>{
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
  const guard=o=>!!o.guard || o.c.mechanics?.[0].kind==='guard' || ['tank','shielder'].includes(o.role)
  function allies(e,r,prefer=false) {
    return G.EnemyMgr.list.filter(o=>o!==e && !o.dead && !o.retired && !o.boss && !o.miniBoss &&
      !o.standard && !o.outrider && dist(o,e)<=r)
      .sort((a,b)=>(prefer && Number(guard(b))-Number(guard(a))) || dist(a,e)-dist(b,e))
  }
  function shield(o,facing,left,owner=o,line=null) {
    o.guard={owner,facing,arc:2.52,reduction:.5,left,line}
  }
  function mitigate(e,n,dx,dy,m) {
    const g=e.guard
    if(!g || m.dot) return n
    const area=m.area || m.ultHits || ['aura','meteor','mine','trail','melee','breath','scythe','nova','cone'].includes(m.kind)
    const from=m.from??(dx||dy?Math.atan2(-dy,-dx):angle(e,G.Game.player))
    if(G.EnemyMechanics.hooks.guard(g,from,area)===1) {
      for(const o of g.line||[e]) {
        if(o.guard===g || g.line && o.guard?.line===g.line) {
          o.guard=null
          G.FX.sparks(o.x,o.y-14,'#8adfff',5,80)
        }
      }
      return n
    }
    return n*(1-g.reduction)
  }
  function row(e,f,group) {
    const line=f.formation==='line'?[e,...group]:null
    const lift=f.formation==='lift',wedge=f.formation==='wedge'
    if(!lift) shield(e,f.a,f.life,e,line)
    for(const [i,o] of group.entries()) {
      shield(o,f.a,f.life,e,line)
      if(lift) o.lift=f.life
      else {
        const rank=1+Math.floor(i/2),side=i%2?1:-1
        o.station={owner:e,a:f.a,forward:wedge?-rank*43:0,across:rank*side*(wedge?47:54),left:Math.min(f.life,2.7)}
      }
    }
    if(f.formation==='mason') {
      e.rest=1.65
      G.Plains.split(G.Game.st,e,f.a+Math.PI/2,true)
    }
  }
  function steer(e,p) {
    const s=e.station
    if(s) {
      const x=s.owner.x+Math.cos(s.a)*s.forward-Math.sin(s.a)*s.across
      const y=s.owner.y+Math.sin(s.a)*s.forward+Math.cos(s.a)*s.across
      return {x,y}
    }
    if(e.c.mechanics?.[0].brace && e.cool>.4) {
      const front=allies(e,145,true).find(o=>o.guard && dist(o,p)<dist(e,p))
      if(front) {
        const a=angle(front,p)
        return {x:front.x-36*Math.cos(a)-30*Math.sin(a),y:front.y-36*Math.sin(a)+30*Math.cos(a)}
      }
    }
  }
  function connect(e,f) {
    const group=allies(e,f.r,!!f.renew).filter(o=>!o.solar).slice(0,f.limit)
    for(const o of group) {
      o.solar={owner:e,left:f.life,speed:f.speed||1,range:f.range,renew:f.renew,next:f.renew,redirect:f.redirect}
      if(f.renew) shield(o,f.a,f.renew+.1,e)
    }
  }
  function breakLink(o,st) {
    const link=o.solar
    o.solar=null
    if(o.guard?.owner===link.owner && link.renew) o.guard=null
    if(st.landing || st.echo) return
    // A mirror can redirect its own tether or intercept a severed neighbour.
    const mirror=link.redirect && !link.owner.dead?link.owner:
      allies(o,180).find(a=>a.c.mechanics?.[0].redirect && !a.reflected)
    if(!mirror || mirror.reflected || mirror.retired) return
    mirror.reflected=2
    const r=mirror.c.mechanics[0].redirect
    const flashes=st.reflections??=[]
    if(flashes.length<3) flashes.push({x:o.x,y:o.y,r,shape:'circle',age:0,wind:G.Tactics.windup(1),
      kind:'reflection',sourceName:mirror.c.name,tint:'#fff497',types:mirror.types,damage:mirror.damage*.77,life:1.35,a:angle(o,mirror)})
  }
  function tick(o,dt,st,p) {
    if(o.reflected) o.reflected=Math.max(0,o.reflected-dt)
    if(o.lift) o.lift=st.landing?0:Math.max(0,o.lift-dt)
    for(const key of ['guard','station']) {
      const b=o[key]
      if(b && ((b.left-=dt)<=0 || b.owner.dead || b.owner.retired || st.landing)) o[key]=null
    }
    const l=o.solar
    if(!l) return
    if((l.left-=dt)<=0 || l.owner.dead || l.owner.retired || dist(l.owner,o)>l.range || st.landing) breakLink(o,st)
    else if(l.renew && (l.next-=dt)<=0) {
      shield(o,angle(o,p),l.renew+.1,l.owner)
      l.next=l.renew
    }
  }
  function leave(e,st) {
    if(e.outrider) {
      // Destroying the tethered rider cancels its lane instantly.
      e.outrider.tracks.length=1
      return
    }
    if(e.intent?.partner) e.intent.partner.dead=true
    if(e.solar) breakLink(e,st)
    for(const o of G.EnemyMgr.list) {
      if(o.solar?.owner===e) breakLink(o,st)
      if(o.guard?.owner===e) o.guard=null
      if(o.station?.owner===e) o.station=null
      if(o.rally?.owner===e) G.EnemyMechanics.expire(o,Infinity)
    }
  }
  function pair(e,f) {
    if(G.EnemyMgr.list.length>=120) { f.tracks.length=1;return }
    const [lane]=f.tracks[1]
    const b=new G.Enemy(e.c,lane.x,lane.y,{hp:e.maxHp*.45,dmg:0,xp:0})
    b.outrider=f
    b.resize(e.scale,Math.min(1.02,e.scale-.05))
    b.anim.dir=G.Sprites.dirFromAngle(lane.a)
    b.speed=b.goldDrop=b.points=0
    f.partner=b
    G.EnemyMgr.list.push(b)
  }
  function plant(e,f) {
    if(G.EnemyMgr.list.length>=120 || e.banner && !e.banner.dead && !e.banner.retired) return
    const b=new G.Enemy(e.c,f.x,f.y,{hp:e.maxHp*.62,dmg:0,xp:0})
    b.standard=f
    b.bodyH=66
    b.r=15
    b.speed=b.goldDrop=b.points=b.cool=0
    e.banner=b
    G.EnemyMgr.list.push(b)
  }
  function drawStandard(c,e) {
    const img=G.Sprites.sheet(e.dex,'Idle').img
    c.save()
    c.translate(e.x,e.y)
    c.beginPath();c.ellipse(0,0,17,7,0,0,2*Math.PI)
    c.fillStyle='#251725';c.fill()
    c.fillStyle='#311a2a';c.fillRect(-4,-61,8,62)
    c.fillStyle='#ffcb5c';c.fillRect(-2,-61,3,61)
    // The upper pennant is part of the authored Standard idle frame.
    if(img.complete) c.drawImage(img,7,5,26,15,-48,-70,52,30)
    c.restore()
    if(!e.dead) e.drawHealth(c,0)
  }
  return {allies,shield,mitigate,row,steer,connect,tick,leave,pair,plant,drawStandard}
})()
