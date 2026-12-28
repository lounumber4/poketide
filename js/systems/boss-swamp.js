// Dreadmire Swamp. All weapons and pickups belong to one stage.
;(()=>{
  const E=G.Encounters,{at,angle,dist,fit,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const line=(a,b,width)=>({from:pos(a),to:pos(b),width})
  const A=G.EncounterActions
  const move=(p,q)=>Object.assign(p,pos(q))
  const sparks=q=>G.FX.sparks(q.x,q.y,'#ffd991',11,90)
  const impact=d=>d.sound(d.cue,true)
  const above=d=>[at(d.anchor,up,86)]
  function register(name,plan) {
    E.register(name,{art:G.SwampArt,framing:{height:946,offset:86},wordless:true,holdOnWarning:true,
      noRush:()=>true,pad:186,restore:plan.enter,...plan})
  }
  function blink(d,body,to,end) {
    d.blink={body,from:pos(body),to,at:d.clock+.16}
    d.go('blink',.16,'teleport_out','',()=>{
      move(body,to)
      body.trailPoints.length=0
      d.blink.at=d.clock
      end()
    })
  }

  // Collect the loose lantern for one charge. A blocked siphon spends it before
  // either damage or healing can be booked to the shared owner.
  function lanterns(d) {
    d.lead=0
    d.left=0
    d.knot=mix(...d.points,.5)
  }
  function light(d) {
    if(!d.lamp&&d.p.walked&&dist(d.p,d.knot)<=30) {
      d.lamp=true
      sparks(d.p)
    }
  }
  function drain(d,hit) {
    impact(d)
    const lit=d.lamp
    d.lamp=false
    if(hit) {
      if(lit) {
        for(const b of d.bodies) sparks(b)
        return d.solve()
      }
      if(d.hit()) {
        const b=d.owner
        b.hp=Math.min(b.maxHp,b.hp+.01*b.maxHp)
        sparks(b)
      }
    }
    d.gap()
  }
  function procession(d) {
    const l=d.ray
    d.bead=l.from
    d.go('procession',dist(l.from,l.to)/(d.second?120:215),'charge','',()=>drain(d,false),k=>{
      const old=d.bead
      d.bead=mix(l.from,l.to,k)
      if(G.Combat.segment(old,d.bead,d.p,l.width))
        drain(d,true)
    })
  }
  register('last-lantern',{
    layout:d=>sides.map(i=>({x:d.anchor.x+120*i,y:d.anchor.y-56})),
    preview:lanterns,approach:light,enter:lanterns,
    dispose(d) {d.lamp=false;d.blink=null},
    transform(d) {d.blink=null},
    tick(d,dt) {
      if(['split','ready'].includes(d.stage.name)) light(d)
      if(['gap','wick','exposed'].includes(d.stage.name)) {
        const a=Math.sin(d.clock*2)*.23
        const center=at(d.anchor,up,56)
        for(const [i,b] of d.bodies.entries()) {
          const q=at(center,a,i===d.left?-150:150)
          move(b,mix(b,q,Math.min(1,dt*5)))
        }
      }
    },
    a(d) {
      const from=pos(d.p),b=d.bodies[d.lead]
      d.lead=1-d.lead
      const a=d.p.steering??(dist(d.p,d.anchor)>72?angle(from,d.anchor):up+(d.lead?-.64:.64))
      const center=fit(from,114)
      const to=d.second?at(center,a,104):fit(at(from,a,92),48)
      if(!d.second&&dist(to,from)<70) move(to,fit(at(from,a+pi,92),46))
      blink(d,b,to,()=>{
        const other=d.bodies[d.lead]
        if(d.second) {
          move(other,at(center,a,-104))
          d.ray=line(b,other,40)
          d.knot=mix(b,other,.5)
        } else {
          // Pull the idle lamp clear of the caster's robe and the beam.
          const side=to.x<d.anchor.x?1:-1
          move(other,fit({x:d.anchor.x+side*150,y:d.anchor.y-74},48))
          d.ray=line(b,at(from,angle(b,from),66),40)
        }
        other.trailPoints.length=0
        d.left=d.bodies[0].x<d.bodies[1].x?0:1
        d.go('siphon',d.second?1.02:1.1,'windup','',()=>procession(d))
      })
    },
    b(d) {
      const a=dist(d.p,d.anchor)>50?angle(d.p,d.anchor):d.p.steering??up
      d.knot=fit(at(d.p,a,62),98)
      d.flanks=sides.map(i=>line(at(d.knot,a+pi/2,36*i),at(d.knot,a+pi/2,90*i),16))
      d.go('wick',1.42,'channel','',()=>d.gap(),k=>{
        light(d)
        for(const l of d.flanks) {
          const old=l.head??l.to
          l.head=mix(l.to,l.from,k)
          if(!l.hit&&G.Combat.segment(old,l.head,d.p,l.width)) {l.hit=true;d.hit(true)}
        }
      })
    }
  })

  function shock(d,origin,inner,outer,seconds,end) {
    d.wave={...pos(origin),inner,outer}
    A.attack(d,'shockwave',seconds,[A.blast(origin,outer,inner)],{pose:'channel',end})
  }
  function punish(d,hit) {
    if(hit) d.gap()
    else d.solve()
  }
  function sweep(d,name,a,width,spacing,seconds,end) {
    const lanes=d.lanes=(d.second?[-1,0,1]:[0,1]).map(i=>{
      const q=at(d.p,a+pi/2,spacing*i)
      return line(at(q,a,-268),at(q,a,268),width)
    })
    A.attack(d,name,seconds,lanes,{end})
  }
  // Grave nodes are targetable, lootless and driven solely by this stage.
  // Only the nova's disk destroys survivors. The others fade on the reset.
  function clearCourt(d) {
    for(const l of d.rushes||[]) l.body.dead=true
    d.rushes=[]
  }
  function nova(d) {
    const q=d.nova={...pos(d.p),r:106}
    d.go('nova',d.second?1.04:1.2,'windup','',()=>{
      impact(d)
      A.burst(d,q,q.r,'nova')
      for(const {body} of d.rushes) if(!body.dead&&dist(q,body)<=q.r+body.r) {
        sparks(body)
        body.die('#67ffdb',false)
      }
      const hit=dist(q,d.p)<=q.r+d.p.r
      if(hit) d.hit()
      punish(d,hit)
    })
  }
  register('drowned-court',{
    wipe:true,layout:above,
    preview(d) {
      const nearby=G.EnemyMgr.list.filter(e=>E.ordinary(e)&&dist(e,d.anchor)<=320)
        .sort((a,b)=>dist(a,d.anchor)-dist(b,d.anchor))
      d.meal=nearby.slice(0,6).map(e=>({e,from:pos(e)}))
    },
    enter(d) {
      d.wiped=E.wipe(e=>d.meal.some(v=>v.e===e))
      d.meal=[]
      d.sound('enter',true)
    },
    restore:clearCourt,dispose:clearCourt,transform:clearCourt,
    a(d) {
      clearCourt(d)
      sweep(d,'lances',angle(d.owner,d.p),42,110,d.second?.76:.92,()=>{
        shock(d,d.owner,76,156,d.second?.84:.98,()=>d.gap())
      })
    },
    b(d) {
      const p=d.p,sign=p.x>=d.anchor.x?1:-1
      const rushes=d.rushes=(d.second?[-1,0,1]:[0,p.y>d.anchor.y?-1:1]).map(i=>{
        const q=at(p,pi/2,i*100)
        const l=line(fit(at(q,0,-sign*222),18),fit(at(q,0,sign*32),18),38)
        const e=l.body=new G.Enemy(G.getCreature(38),l.from.x,l.from.y,
          {hp:d.owner.maxHp*.012,spd:0,dmg:0,xp:0})
        e.grave=true
        e.goldDrop=0
        e.r=16
        G.EnemyMgr.list.push(e)
        return l
      })
      d.go('raise',d.second?.74:.88,'windup','',()=>{
        impact(d)
        d.go('rush',.48,'charge','',()=>nova(d),k=>{
          for(const l of rushes) if(!l.body.dead) {
            const old=pos(l.body)
            move(l.body,mix(l.from,l.to,k))
            if(G.Combat.segment(old,l.body,p,l.width)) d.hit()
          }
        })
      })
    }
  })

  // Orsaveth sends a line of pallbearers, then rings the bell. The
  // apparitions are moving spirits, never targets.
  register('ash-bell',{
    layout:above,
    preview(d) {
      d.ashes=G.EnemyMgr.list.filter(e=>E.ordinary(e)&&dist(e,d.anchor)<300).slice(0,6).map(pos)
    },
    enter(d) {d.ashes=[]},
    transform(d) {d.blink=null},
    dispose(d) {d.blink=null;d.ashes=[]},
    tick(d,dt) {
      if(['ready','pall','recover'].includes(d.stage.name)) {
        const q=at(d.anchor,up,98)
        q.x+=92*Math.sin(d.clock*2)
        move(d.owner,mix(d.owner,q,Math.min(1,dt*4)))
      }
    },
    a(d) {
      const p=d.p,a=d.second?pi/4:0
      const ranks=(d.second?[-1,0,1]:[0,1]).map(i=>{
        const q=at(p,a+pi/2,i*118)
        return line(at(q,a,-218),at(q,a,218),46)
      })
      G.EncounterActions.attack(d,'pall',d.second?.86:1.02,ranks,{flight:'march',duration:.78})
    },
    b(d) {
      const q=fit(at(d.p,up,72),66)
      blink(d,d.owner,q,()=>{
        const A=G.EncounterActions,o=pos(d.p)
        A.attack(d,'toll',d.second?.86:1,[A.blast(o,66)],{end(){
          A.attack(d,'echo',d.second?.82:.96,[A.blast(o,182,88)],{pose:'channel'})
        }})
      })
    }
  })
})()
