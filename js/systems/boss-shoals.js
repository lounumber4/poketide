// Sapphire Shoals. Wave crests, shards and bodies sweep their own paths.
;(()=>{
  const E=G.Encounters,{pos,angle,at,mix,dist,fit}=E
  const up=-Math.PI/2
  const A=G.EncounterActions
  const move=(b,q)=>Object.assign(b,pos(q))
  const impact=d=>d.sound(d.cue,true)
  const above=d=>[at(d.anchor,up,d.st.arena?92:112)]
  function clear(d) {
    d.blink=d.feather=null
    d.gustUntil=d.streamUntil=0
  }
  function register(name,plan) {
    E.register(name,{art:G.ShoalsArt,wordless:true,noRush:()=>true,dispose:clear,transform:clear,...plan})
  }
  const strip=(d,i)=>at(d.anchor,0,(i-1)*116)
  function frame(d) {
    d.cage={x:174,y:180}
    E.contain(d.p)
  }
  function breaker(d,sign) {
    const p=d.p
    const candidates=[0,1,2].sort((a,b)=>dist(strip(d,a),p)-dist(strip(d,b),p))
    // Pick a break that a chilled walker can still reach before the
    // wave starts moving. The crest itself is the only collision.
    const warning=sign<0?1.25:1.16
    const reach=p.creature.spd*p.S.spd*1.68*.68*G.DevMode.values.playerSpeed*(warning-.4)
    const reachable=j=>Math.abs(strip(d,j).x-p.x)<=reach+42-p.r
    const i=sign<0&&d.passed&&reachable(d.gate)?d.gate:
      candidates.find(j=>j!==candidates[0]&&reachable(j))??candidates[0]
    d.gate=i;d.gapX=strip(d,i).x
    d.wallSign=sign;d.wallY=d.anchor.y-sign*180
    d.passed=false;d.crossed=false
    const home=pos(d.owner),rim=fit({x:d.anchor.x+(i===0?120:-120),y:d.wallY+sign*46},d.owner.r)
    d.go(sign>0?'breaker':'undertow',warning,'windup','',()=>{
      impact(d)
      d.go('wave',1.68,'charge','',()=>{
        if(d.second&&sign>0) breaker(d,-1)
        else d.gap()
      },k=>{
        d.wallY=d.anchor.y+sign*(360*k-180)
        const bank={x:d.gapX+(i===0?72:-72),y:d.anchor.y-sign*64}
        move(d.owner,mix(rim,bank,Math.min(1,k*2)))
        if(!d.crossed && sign*(d.wallY-p.y)>=0) {
          d.crossed=true
          d.passed=Math.abs(p.x-d.gapX)<=42-p.r
          if(!d.passed) d.hit()
        }
      })
    },k=>move(d.owner,mix(home,rim,Math.min(1,k*2))))
  }
  register('whitecaps',{
    layout:above,pad:180,enter:frame,restore:frame,
    contain(d) {
      const {p,cage,anchor}=d,old=pos(p)
      for(const axis of ['x','y']) {
        const r=cage[axis]-p.r
        p[axis]=G.U.clamp(p[axis],anchor[axis]-r,anchor[axis]+r)
      }
      return p.x!==old.x||p.y!==old.y
    },
    a:d=>breaker(d,1),
    b(d) {
      const q=d.breach={...fit(d.p,d.owner.r),r:48}
      const start=pos(d.owner)
      d.go('breach',.56,'windup','',()=>{
        d.go('submerge',.82,'charge','',()=>{
          impact(d)
          A.burst(d,q,q.r,'splash')
          const hit=dist(q,d.p)<=q.r+d.p.r
          if(hit) d.hit()
          A.punish(d,hit)
        },k=>move(d.owner,mix(start,q,k)))
      })
    }
  })
})()
