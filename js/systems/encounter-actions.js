// A stage owns both its trajectories and its live weapons. Changing stages
// retires them in one operation, even on a mid-swing phase change.
G.EncounterActions=(()=>{
  const {pos,at,angle,dist,mix,wipe}=G.Encounters
  const line=(a,b,width,body)=>({from:pos(a),to:pos(b),width,body})
  const blast=(o,r,inner=0)=>({...pos(o),r,inner})
  const arc=(o,a,half,r)=>({...blast(o,r),a,half})
  // Conservative path query for steering. Never used to deal damage.
  function covers(m,p) {
    if(m.from) return G.Combat.segment(m.from,m.to,p,m.width)
    if(m.a!=null) p={...pos(p),r:p.r+9}
    const n=dist(m,p)
    if(n>m.r+p.r||n+p.r<m.inner) return false
    if(m.a==null||Math.cos(angle(m,p)-m.a)>=Math.cos(m.half)) return true
    return [-1,1].some(i=>G.Combat.segment(m,at(m,m.a+i*m.half,m.r),p,0))
  }
  function punish(d,caught) {
    if(caught) d.gap()
    else d.solve()
  }
  function burst(d,q,r,kind) {
    ;(d.debris??=[]).push({...pos(q),r,kind,at:d.clock})
  }
  function fan(o,a,count,step,range,width,start=0) {
    return Array.from({length:count},(_,i)=>{
      const v=a+(i-(count-1)/2)*step
      return line(at(o,v,start),at(o,v,range),width)
    })
  }
  // Shrapnel travels outwards in individual pieces. Even within the
  // swept range a runner can weave between two pieces.
  function fragments(m) {
    const n=Math.round(m.r/15)
    return fan(m,(n-1)*Math.PI/n,n,2*Math.PI/n,m.r-12,24,m.inner+12)
  }
  function arm(m,k) {
    const a=m.a+(2*k-1)*m.half
    return line(at(m,a,14),at(m,a,m.r-9),18)
  }
  function attack(d,name,seconds,marks,{flight,duration,pose='windup',end,kind=name,light=false}={}) {
    const finish=hit=>end?end(hit):d.cue==='b'?punish(d,hit):d.gap()
    let hit=false
    function contact(test) {
      if(d.plan.wipe) wipe(test)
      if(!hit && test(d.p)) {
        hit=true
        d.hit(light)
      }
    }
    const shots=marks.flatMap(m=>m.from?[m]:m.inner?fragments(m):[])
    const blades=marks.filter(m=>m.a!=null)
    const drops=marks.filter(m=>!m.from&&!m.inner&&m.a==null)
    const weapons={kind,shots,drops,blades:blades.map(m=>arm(m,0)),travel:0}
    function advance(k) {
      const old=weapons.travel
      weapons.travel=k
      for(const l of shots) {
        if(l.spent) continue
        const prev=l.head??l.from
        l.head=mix(l.from,l.to,k)
        if(l.stop!=null && dist(l.from,l.head)>=l.stop) {
          l.head=at(l.from,angle(l.from,l.to),l.stop)
          l.spent=true
          burst(d,l.head,14,kind)
        }
        if(l.body) Object.assign(l.body,l.head)
        contact(q=>G.Combat.segment(prev,l.head,q,l.width))
      }
      for(const [i,m] of blades.entries()) {
        const steps=Math.max(1,Math.ceil((k-old)*2*m.half*m.r/7))
        for(let j=1;j<=steps;j++) {
          const b=weapons.blades[i]=arm(m,old+(k-old)*j/steps)
          contact(q=>G.Combat.segment(b.from,b.to,q,b.width))
        }
      }
    }
    function land() {
      for(const m of drops) {
        burst(d,m,m.r,kind)
        contact(q=>dist(m,q)<=m.r+q.r)
      }
      finish(hit)
    }
    // When there is no separate charge phase, spend the opening portion
    // of the beat bracing the weapon, then move it through the swing.
    const brace=blades.length||marks.some(m=>m.inner) ? .52 : .29
    function launch() {
      d.sound(d.cue,true)
      if(!flight) return land()
      d.go(flight,duration,'charge','',land,advance)
      Object.assign(d.stage,{marks,weapons})
    }
    d.go(name,seconds,pose,'',launch,flight?null:k=>{
      if(k<=brace) return
      if(shots.length||blades.length) d.pose('cast')
      advance((k-brace)/(1-brace))
    })
    Object.assign(d.stage,{marks,weapons})
  }
  return {line,blast,arc,attack,covers,fan,punish,burst}
})()
