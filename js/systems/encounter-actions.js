// Wordless strikes. A stage owns its locked footprints, so an interruption
// retires both art and collision. A moving charge consumes its lane as it goes.
G.EncounterActions=(()=>{
  const {pos,at,angle,dist,mix,wipe}=G.Encounters
  const {edge,disk,lane,chevron}=G.PlainsArt
  const red='#ff455a',gold='#ffcf54',white='#fff9dc',tau=2*Math.PI
  const line=(a,b,width,body)=>({from:pos(a),to:pos(b),width,body})
  const blast=(o,r,inner=0)=>({...pos(o),r,inner})
  const arc=(o,a,half,r)=>({...blast(o,r),a,half})
  function covers(m,p) {
    if(m.from) return G.Combat.segment(m.from,m.to,p,m.width)
    const n=dist(m,p)
    if(n>m.r+p.r||n+p.r<m.inner) return false
    if(m.a==null||Math.cos(angle(m,p)-m.a)>=Math.cos(m.half)) return true
    return [-1,1].some(i=>G.Combat.segment(m,at(m,m.a+i*m.half,m.r),p,0))
  }
  function punish(d,caught) {
    if(caught) d.gap()
    else d.solve()
  }
  function resolve(d,marks) {
    const inside=q=>marks.some(m=>covers(m,q))
    if(d.plan.wipe) wipe(inside)
    const caught=inside(d.p)
    if(caught) d.hit()
    return caught
  }
  // For a volley, every projectile traverses its own capsule and all of
  // them share a single contact. A slam instead hits the whole tell once.
  function attack(d,name,seconds,marks,{flight,duration,pose='windup',end}={}) {
    const finish=hit=>end?end(hit):d.cue==='b'?punish(d,hit):d.gap()
    d.go(name,seconds,pose,'',()=>{
      d.sound(d.cue,true)
      if(!flight) {
        for(const m of marks) {
          if(m.from) G.FX.impact.line(m.from.x,m.from.y,m.to.x,m.to.y,red,m.width)
          else if(m.a!=null) {
            for(let i=-4;i<4;i++) {
              const a=at(m,m.a+i*m.half/4,m.r)
              const b=at(m,m.a+(i+1)*m.half/4,m.r)
              G.FX.impact.line(a.x,a.y,b.x,b.y,red,8)
            }
          } else G.FX.impact.ring(m.x,m.y,m.inner||5,m.r,red,.28,4)
        }
        return finish(resolve(d,marks))
      }
      let hit=false
      for(const l of marks) l.head=l.from
      d.go(flight,duration,'charge','',()=>finish(hit),k=>{
        const swept=marks.map(l=>{
          const last=l.head
          l.head=mix(l.from,l.to,k)
          if(l.body) Object.assign(l.body,l.head)
          return line(last,l.head,l.width)
        })
        if(!hit) hit=resolve(d,swept)
        else if(d.plan.wipe) wipe(e=>swept.some(l=>covers(l,e)))
      },marks.length)
      d.stage.marks=marks
    },null,marks.length)
    d.stage.marks=marks
  }
  function draw(c,d,projectile) {
    for(const m of d.stage.marks||[]) {
      if(m.from) {
        const from=m.head||m.from,a=angle(from,m.to)
        lane(c,{...m,from})
        const count=Math.floor(dist(from,m.to)/60)
        for(let i=1;i<=count;i++) chevron(c,mix(from,m.to,i/(count+1)),a,white,8)
        disk(c,m.to,m.width/2+4,gold,m.head?1:d.k)
        if(m.head&&!m.body) projectile?.(c,m.head,a,m)
        continue
      }
      const {x,y,r,inner,a,half}=m
      c.save()
      c.beginPath()
      if(a!=null) {
        c.moveTo(x,y);c.arc(x,y,r,a-half,a+half);c.closePath()
      } else {
        c.arc(x,y,r,0,tau)
        if(inner) {c.moveTo(x+inner,y);c.arc(x,y,inner,0,tau,true)}
      }
      c.fillStyle='#f519396e';c.fill();edge(c,red,4)
      c.clip()
      c.beginPath()
      for(let i=-2*r;i<2*r;i+=19) {
        c.moveTo(x+i-r,y+r);c.lineTo(x+i+r,y-r)
      }
      c.strokeStyle='#ff896885';c.lineWidth=5;c.stroke()
      c.beginPath();c.arc(x,y,inner+(r-inner)*d.k,0,tau);edge(c,gold,3)
      c.restore()
    }
  }
  return {line,blast,arc,attack,covers,draw,punish}
})()
