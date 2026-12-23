// The preview and the marching enemies share the same fixed entry points.
G.Formations=(()=>{
  const names={plains:'Closing ring',bog:'Bog surge',tides:'Tide wall',peaks:'Ember rain',wilds:'Pack hunt'}
  function plan(id,p,n) {
    const entries=[],angle=n*Math.PI/2
    function add(x,y,u,v,role='chase') {
      const a=Math.cos(angle),b=Math.sin(angle)
      entries.push({x:p.x+x*a-y*b,y:p.y+y*a+x*b,dx:u*a-v*b,dy:u*b+v*a,role})
    }
    if(id==='plains') {
      // Omit the two eastern sentries, then rotate the opening each time.
      for(let i=1;i<=10;i++) {
        const a=(i+.5)*Math.PI/6,x=Math.cos(a),y=Math.sin(a)
        add(x*226,y*226,-x,-y)
      }
    } else if(id==='wilds') {
      for(const s of [-1,1]) for(let i=-1;i<=1;i++) add(s*256,110*i+s*48,-s,-i*.26)
    } else if(id==='peaks') {
      for(let i=-1;i<=1;i++) add(-255,i*106,1,0,'charger')
    } else {
      for(let i=-3;i<=3;i++) {
        if(id==='tides') add(i*78,-234+Math.abs(i)*14,0,1,i===0?'ranged':'chase')
        else add(-238,i*70,1,0,i===0?'summoner':'chase')
      }
    }
    return {id,name:names[id],x:p.x,y:p.y,entries,left:1.4}
  }
  function update(dt,p,st,tier) {
    if(G.BossEncounter.locked(st) || G.BossEncounter.dueAt(st,st.boss)-st.time<6) {
      st.formation=null
      st.nextFormation=Math.max(st.nextFormation,st.time+12)
      return
    }
    if(!st.formation && st.time>=st.nextFormation) {
      const id=st.plane.id
      if(id==='tides' && Math.cos(st.time*Math.PI/12)<0) return
      st.formation=plan(id,p,st.formationCount++)
      st.nextFormation=st.time+46
      G.Audio.warning()
    }
    const f=st.formation
    if(!f || (f.left-=dt)>0) return
    st.formation=null
    const pace={plains:59,bog:108,tides:122,peaks:90,wilds:188}[f.id]
    for(const at of f.entries) {
      const e=G.Spawner.spawn(at.x,at.y,tier,true)
      if(!e) break
      e.role=at.role
      e.march={...at,speed:pace,left:f.id==='plains'?2.75:f.id==='peaks'?.45:f.id==='wilds'?1.55:2.65}
      if(f.id==='peaks') {
        e.cool=.45
        G.Hazards.zone(p,(at.x+f.x*3)/4,(at.y+f.y*3)/4,37,e.damage,'r',1.15)
      }
    }
  }
  function draw(c,f) {
    if(!f) return
    c.save()
    c.font='bold 17px Pixel';c.textAlign='center'
    c.lineWidth=5;c.strokeStyle=G.Danger.ink;c.fillStyle=G.Danger.amber
    c.strokeText(f.name.toUpperCase(),f.x,f.y-105)
    c.fillText(f.name.toUpperCase(),f.x,f.y-105)
    for(const at of f.entries) {
      c.save();c.translate(at.x,at.y);c.rotate(Math.atan2(at.dy,at.dx))
      c.beginPath();c.arc(0,0,16,0,Math.PI*2)
      c.fillStyle=G.Danger.crimson+'88';c.fill()
      G.Danger.outline(c,G.Danger.amber,2)
      for(const x of [0,36-14*f.left]) {
        c.beginPath();c.moveTo(x-6,-8);c.lineTo(x+4,0);c.lineTo(x-6,8)
        G.Danger.outline(c,G.Danger.light,3)
      }
      c.restore()
    }
    c.restore()
  }
  return {plan,update,draw}
})()
