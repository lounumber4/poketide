// Sunlit Plains. Only moving bodies, weapons and projectiles hit.
;(()=>{
  const {register,angle,at,dist}=G.Encounters
  const pi=Math.PI,half=pi/2
  function cage(d) {
    d.cage=d.plan.radius
    G.Encounters.contain(d.p)
  }
  register('nine-locks',{
    pad:184,radius:204,layout:d=>[at(d.anchor,-half,30)],
    enter(d) {cage(d);d.round=0;d.errors=0},
    noRush:()=>true,restore:cage,
    transform(d) {d.round=0},
    a(d) {
      const reverse=d.second && d.round%2===0
      d.order=reverse?[3,2,1]:[1,2,3]
      d.progress=0
      // Two upper plates flank the sprite. A 152-unit circumradius keeps
      // all three chords above 263, including on the smallest practice floor.
      const turn=2*pi/3
      let a=-pi/6+(d.round%2?1:-1)*.08+(d.round++%3)*turn
      if(dist(d.p,at(d.anchor,a+(d.order[0]-1)*turn,152))<90) a+=turn
      d.plates=[1,2,3].map(n=>{
        const q=at(d.anchor,a+(n-1)*turn,152)
        return {...q,n,r:32,over:dist(q,d.p)<=32+d.p.r}
      })
      d.go('keys',d.second?5.8:6.4,'channel',reverse?'REVERSE':'',()=>d.begin('b'),()=>{
        for(const f of d.plates) {
          const over=dist(f,d.p)<=f.r+d.p.r
          if(over&&!f.over) {
            if(f.n!==d.order[d.progress]) {
              f.errorUntil=d.clock+.4
              G.FX.sparks(f.x,f.y,'#ffc659',7,70)
              d.sound('wrong',false,++d.errors)
            } else {
              f.pressed=true
              G.FX.sparks(f.x,f.y,'#fff5ad',9,90)
              if(++d.progress===3) return d.begin('b')
            }
          }
          f.over=over
        }
      })
    },
    b(d) {
      // Engaged locks become actual barriers. Each bolt stops at
      // the first slab it meets, leaving cover behind it.
      const A=G.EncounterActions,o=d.owner,n=d.second?14:11
      const bolts=A.fan(o,angle(o,d.p)+(n-1)*pi/n,n,2*pi/n,250,24,26)
      for(const l of bolts) {
        let reach=dist(l.from,l.to)
        const a=angle(l.from,l.to)
        for(const f of d.plates) {
          if(!f.pressed) continue
          const u=angle(l.from,f)-a,r=dist(f,l.from)
          const x=r*Math.cos(u),y=r*Math.sin(u),w=f.r+l.width/2
          if(x>0&&Math.abs(y)<w) reach=Math.min(reach,x-Math.sqrt(w*w-y*y))
        }
        if(reach<dist(l.from,l.to)) l.stop=reach
      }
      A.attack(d,'blast',.74,bolts,{flight:'deadbolts',duration:1.1})
    }
  })
})()
