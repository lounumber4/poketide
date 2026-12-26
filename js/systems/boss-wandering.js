// The five visitors use the same leased floor on every plane. All props,
// displacements and pending strikes live on the foreground encounter.
;(()=>{
  const E=G.Encounters,{at,angle,dist,mix,pos}=E
  const pi=Math.PI,up=-pi/2,sides=[-1,1]
  const move=(b,q)=>Object.assign(b,pos(q))
  const impact=d=>d.sound(d.cue||'enter',true)
  const radius=(d,r)=>Math.min(r,(d.st.arena?.bounds.y??Infinity)-12)
  function register(name,plan) {
    E.register(name,{art:G.WanderingArt,framing:{height:936,offset:68},wordless:true,
      holdOnWarning:true,pad:186,noRush:()=>true,restore:plan.enter,...plan})
  }
  function drift(p,a,n) {
    if(!G.BossItems.is(p,'keel')) G.World.move(p,n*Math.cos(a),n*Math.sin(a))
  }
  function blink(d,body,to,done) {
    d.blink={body,to,at:d.clock+.16}
    d.go('blink',.16,'teleport_out','',()=>{
      move(body,to)
      body.trailPoints.length=0
      d.blink.at=d.clock
      done()
    })
  }

  const A=G.EncounterActions
  // A fixed banquet table. Twin skewers thrust through the runner's
  // position, then the hosts trade the lead on a sweeping knife cut.
  const seats=d=>sides.map(i=>at(at(d.anchor,up,64),0,i*128))
  function table(d) {
    d.half=190
    d.seat=0
    d.blink=null
  }
  function chairs(d) {
    const {p,anchor:o}=d,x=p.x,y=p.y
    p.x=o.x+G.U.clamp(x-o.x,p.r-d.half,d.half-p.r)
    p.y=o.y+G.U.clamp(y-o.y,p.r-150,150-p.r)
    return p.x!==x||p.y!==y
  }
  register('crooked-feast',{
    layout:seats,preview:table,contain:chairs,
    enter(d) {table(d);d.cage=190;E.contain(d.p)},
    dispose:table,transform(d) {table(d);d.place()},
    tick(d,dt) {
      if(['gap','recover'].includes(d.stage.name))
        for(const [i,b] of d.bodies.entries()) move(b,mix(b,d.points[i],Math.min(1,dt*14)))
    },
    a(d) {
      const marks=d.bodies.map(b=>{
        const to=at(d.p,angle(b,d.p),80)
        to.x=d.anchor.x+G.U.clamp(to.x-d.anchor.x,-166,166)
        to.y=d.anchor.y+G.U.clamp(to.y-d.anchor.y,-126,126)
        return A.line(b,to,42,b)
      })
      A.attack(d,'skewer',d.second?.84:1,marks,{flight:'thrust',duration:.38})
    },
    b(d) {
      const cut=again=>{
        const i=d.seat,b=d.bodies[i]
        d.seat=1-i
        blink(d,b,at(d.anchor,0,sides[i]*114),()=>{
          const blade=A.arc(b,angle(b,d.p),.72,184)
          A.attack(d,'banquet',d.second?1:1.14,[blade],{end:hit=>{
            if(again) cut(false)
            else A.punish(d,hit)
          }})
        })
      }
      cut(d.second)
    }
  })

  // Lightning locks on each beat. The frost cross follows the blink.
  function weather(d) {
    d.blink=null
    d.wind=pi/2
    d.windEnd=d.clock+1.6
  }
  register('broken-sky',{
    layout:d=>[at(d.anchor,up,92)],preview:weather,enter:weather,
    transform:weather,dispose:weather,
    tick(d,dt) {
      if(d.stage.name==='ready'&&d.clock<d.windEnd) drift(d.p,d.wind,36*dt)
    },
    a(d) {
      function bolt(n) {
        A.attack(d,'thunder',d.second?.72:.86,[A.blast(d.p,52)],{
          end:()=>n>1?bolt(n-1):d.gap()
        })
      }
      bolt(d.second?3:2)
    },
    b(d) {
      const side=d.owner.x>d.anchor.x?-1:1
      blink(d,d.owner,at(at(d.anchor,up,70),0,124*side),()=>{
        const p=d.p,a=angle(d.owner,p)
        const frost=sides.map(i=>A.line(at(p,a+i*.69,-228),at(p,a+i*.69,228),40))
        A.attack(d,'splitSky',d.second?.8:.98,frost,{pose:'channel'})
      })
    }
  })

  // Sidereal Titan. The stars rotate with the axis. Their volleys leave
  // a central corridor. Gravity briefly pulls toward a locked collapse.
  function align(d,a) {
    d.axis=a
    d.wells=sides.map(i=>at(d.anchor,a,96*i))
  }
  function binary(d) {
    align(d,d.second?pi/2:0)
    d.pivot=false
  }
  function polar(d) {
    const rails=d.wells.map((q,i)=>{
      const a=d.axis+sides[i]*pi/2
      return A.line(at(q,a,-244),at(q,a,244),48)
    })
    A.attack(d,'rail',d.second?.82:.98,rails,{flight:'sweep',duration:.68})
  }
  register('wandering-axis',{
    layout:d=>[pos(d.anchor)],preview:binary,enter:binary,dispose:binary,
    transform(d) {binary(d);align(d,0);d.pivot=true},
    tick(d,dt) {
      if(d.stage.name!=='mass') return
      const q=d.stage.marks[0]
      drift(d.p,angle(d.p,q),Math.min(dist(d.p,q),32*dt))
    },
    a(d) {
      if(!d.pivot) return polar(d)
      d.pivot=false
      d.go('pivot',.74,'split','',()=>{align(d,pi/2);polar(d)},k=>align(d,k*pi/2))
    },
    b(d) {
      const marks=[A.blast(d.p,82)]
      if(d.second) marks.push(A.blast(d.p,248,174))
      A.attack(d,'mass',1.22,marks,{pose:'channel'})
    }
  })

  // Firmament Titan. Stars strike in a staggered line before a shower of
  // parallel sky pillars. All five colors remain on the titan's crown.
  function prism(d) {d.fence=radius(d,218)}
  function court(d) {
    prism(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  register('last-sky',{
    layout:d=>[at(d.anchor,up,118)],preview:prism,
    enter:court,transform:court,dispose:prism,
    tick(d,dt) {
      if(['ready','rain','gap','recover'].includes(d.stage.name)) {
        const q=at(d.points[0],0,112*Math.sin(d.clock*1.7))
        move(d.owner,mix(d.owner,q,Math.min(1,dt*5)))
      }
    },
    a(d) {
      const p=d.p
      const sign=p.x>d.anchor.x?-1:1
      const drops=(d.second?[-1,0,1]:[0,1]).map(i=>A.blast(at(p,0,i*128*sign),54))
      A.attack(d,'rain',d.second?.88:1.06,drops,{end(){
        A.attack(d,'comet',.85,[A.blast(d.p,60)])
      }})
    },
    b(d) {
      const p=d.p,a=d.second?pi/4:pi/2
      const pillars=(d.second?[-1,0,1]:[0,1]).map(i=>{
        const q=at(p,a+pi/2,i*148)
        return A.line(at(q,a,-330),at(q,a,330),70)
      })
      A.attack(d,'starfall',d.second?.94:1.12,pillars,{pose:'channel'})
    }
  })

  // Othruun. Two lunar gaps are always open. The identical bearings and
  // radii feed art and collision, including a graze on a gap's radial lip.
  function moons(d) {
    d.fence=radius(d,242)
    d.turn=0
    d.belt=null
  }
  function resetSky(d) {
    moons(d)
    d.cage=d.fence
    E.contain(d.p)
  }
  function opening(d,r) {
    d.belt.r=r
    d.belt.half=Math.asin(41/r)
  }
  function touches(o,b,p) {
    if(Math.abs(dist(o,p)-b.r)>16+p.r) return false
    const a=b.gaps.find(a=>Math.cos(angle(o,p)-a)>=Math.cos(b.half))
    if(a==null) return true
    return sides.some(i=>{
      const v=a+i*b.half
      return G.Combat.segment(at(o,v,b.r-16),at(o,v,b.r+16),p,0)
    })
  }
  function belt(d,returning=false) {
    const a=++d.turn*pi/4
    const b=d.belt={gaps:[a,a+pi],returning}
    const outer=Math.min(d.fence-16,212)
    const from=returning?82:outer,to=returning?outer:82
    opening(d,from)
    d.go(returning?'return':'belt',returning?.86:1.04,'windup','',()=>{
      impact(d)
      d.go(returning?'outward':'inward',1.38,'charge','',()=>{
        d.belt=null
        if(returning) A.punish(d,b.spent)
        else d.gap()
      },k=>{
        opening(d,from+(to-from)*k)
        if(!b.spent&&touches(d.anchor,b,d.p)) {
          b.spent=true
          d.hit()
        }
      },1)
    },null,1)
  }
  register('between-suns',{
    wipe:true,layout:d=>[at(d.anchor,up,70)],preview:moons,
    enter(d) {resetSky(d);E.wipe();impact(d)},
    restore:resetSky,transform:resetSky,dispose:moons,
    tick(d) {
      if(d.stage.name!=='relocate'&&!d.owner.exposed)
        d.owner.x=d.anchor.x+Math.sin(d.clock*.65)*48
    },
    a:belt,
    b(d) {
      A.attack(d,'eclipse',d.second?.98:1.16,[A.blast(d.p,82)],{end:hit=>{
        if(d.second) belt(d,true)
        else A.punish(d,hit)
      }})
    }
  })
})()
