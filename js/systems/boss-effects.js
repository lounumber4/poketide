// Presentation only. No gameplay RNG, wall clock or particles carried across runs.
G.BossEffects = (() => {
  const tau=Math.PI*2,gold='#ffcf69',light='#fff5c5',ink='#100c20'
  const reduced=()=>G.Settings.get('reduceMotion')
  const clamp=k=>G.U.clamp(k,0,1)
  const hue=e=>e.exposed?'#8fffe7':e.phase===2?'#ff745a':e.slot===4?'#b499ff':e.accent
  function focus(st,pl) {
    if(st.landing) return st.landing
    if(st.encounter?.owner) return st.encounter.owner
    let best,score=Infinity
    for(const e of G.EnemyMgr.list) if(e.signature && !e.dead) {
      const d=e.age<2.6?e.age-3:G.U.dist(e.x,e.y,pl.x,pl.y)
      if(d<score) {score=d;best=e}
    }
    return best
  }
  function rect(c,x,y,w,h,col) {
    c.fillStyle=col
    c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  function gem(c,x,y,r,col) {
    rect(c,x-r,y-r*.32,2*r,r*.64,col)
    rect(c,x-r*.32,y-r,r*.64,2*r,col)
    rect(c,x-r*.5,y-r*.5,r,r,col)
    rect(c,x-r*.24,y-r*.24,r*.48,r*.48,light)
  }
  function glow(c,x,y,r,col) {
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    rect(c,x-r,y-r,r*2,r*2,g)
  }
  function arc(c,r,col,width=2,start=0,end=tau) {
    c.beginPath();c.arc(0,0,r,start,end)
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  // An astrolabe of nested, counter-rotating stars.
  function seal(c,r,t,col,n) {
    c.save()
    c.rotate(t)
    arc(c,r,col)
    arc(c,r-6,col,1)
    c.beginPath()
    for(let i=0;i<n;i++) {
      c.rotate(tau/n)
      c.moveTo(0,-r+6)
      c.lineTo(Math.sin(tau*2/n)*(r-6),-Math.cos(tau*2/n)*(r-6))
      rect(c,-2,-r-4,4,11,light)
    }
    c.strokeStyle=col;c.lineWidth=1.5;c.stroke()
    c.rotate(-2*t)
    for(let i=0;i<n;i++) {
      c.rotate(tau/n)
      arc(c,r+9,col,3,.07,tau/n-.07)
      gem(c,r+10,0,6,col)
    }
    c.restore()
  }
  function tremor(st) {
    if(!st.landing || reduced()) return 0
    return (1-G.BossCombat.remaining(st.landing,st.time)/(st.landing.duration??3))*(st.encounter?.75:2.6)
  }
  // Frame the upper half of the sprite, while keeping movement centred
  // on the player. Never chase a boss that has left the immediate fight.
  function track(st,pl,dt) {
    // Keep the court stationary while dodging. Reserve headroom under the
    // boss meter for hovering sprites and stop following a distant court.
    const duel=st.encounter
    if(duel?.plan.framing) {
      st.panX=G.U.clamp(duel.anchor.x-pl.x,-128,128)
      st.panY=G.U.clamp(duel.anchor.y-pl.y-duel.plan.framing.offset,-218,136)
      return
    }
    if(reduced()) {
      st.panX=st.panY=0
      return
    }
    const e=focus(st,pl)||st.falls[0]?.boss
    if(st.encounter) {
      const q=st.encounter.anchor
      st.panX=G.U.damp(st.panX||0,G.U.clamp((q.x-pl.x)*.52,-124,124),7,dt)
      st.panY=G.U.damp(st.panY||0,G.U.clamp((q.y-pl.y)*.52-56,-132,98),7,dt)
      return
    }
    let x=0,y=0
    if(e) {
      const dx=e.x-pl.x,dy=e.y-pl.y
      if(st.landing) {
        x=G.U.clamp(dx*.65,-125,125)
        y=G.U.clamp(dy*.85,-130,115)
      } else {
        const k=clamp((560-Math.hypot(dx,dy))/200)
        x=G.U.clamp(dx*.35,-95,95)*k
        y=G.U.clamp((dy-e.bodyH*.55)*.52,-100,68)*k
      }
    }
    const rate=st.landing?11:5
    st.panX=G.U.damp(st.panX||0,x,rate,dt)
    st.panY=G.U.damp(st.panY||0,y,rate,dt)
  }
  function ground(c,st,pl,x,y,w,h) {
    const e=focus(st,pl)||st.falls[0]?.boss
    if(!e) return
    const site=st.landing,k=site?1-G.BossCombat.remaining(site,st.time)/(site.duration??3):0
    const t=reduced()?0:st.time,col=site?G.Danger.crimson:hue(e),final=e.slot===4
    c.save()
    const shade=c.createRadialGradient(pl.x,pl.y,55,pl.x,pl.y,Math.hypot(w,h)*.53)
    shade.addColorStop(0,'#0c07242b')
    shade.addColorStop(.58,col+'19')
    shade.addColorStop(1,'#060417de')
    rect(c,x,y,w,h,shade)
    rect(c,x,y,w,h,G.Colors.find(a=>a.id===st.plane.color).palette.dark+(site?'88':'48'))
    c.globalAlpha=site ? .15+.5*k : final ? .32 : .18
    rect(c,x,y,w,h,'#080318')
    c.globalAlpha=G.Settings.get('dangerOpacity')
    for(const b of G.EnemyMgr.list) if(!b.dead && b.crater) {
      const {x:u,y:v}=b.crater
      if(u<x-240 || u>x+w+240 || v<y-240 || v>y+h+240) continue
      c.save()
      c.translate(u,v)
      c.scale(1,.74)
      glow(c,0,0,205,'#0c041bee')
      c.beginPath()
      for(let i=0;i<15;i++) {
        c.rotate(2.41)
        c.moveTo(0,26)
        for(let j=1;j<=5;j++) {
          const a=(i*37+j*53)%31-15,d=35+j*(21+i%4*6)
          c.lineTo(a,d)
          if(j===3) {c.lineTo(a+35,d+22);c.moveTo(a,d)}
        }
      }
      c.strokeStyle=ink;c.lineWidth=7;c.stroke()
      c.strokeStyle=hue(b)+(b.age<1?'ee':'85');c.lineWidth=2;c.stroke()
      c.restore()
    }
    for(const b of G.EnemyMgr.list) if(b.exposed && b.figure && !b.dead) impact(c,b)
    if(site || final || e.phase===2) {
      c.save()
      c.globalAlpha*=.36
      for(let i=0;i<(final?32:20);i++) {
        const u=x+(i*173.6)%w,v=y+h-((i*361+t*(23+i%7*10))%h)
        if(i%8===0) gem(c,u,v,4,col)
        else rect(c,u,v,3,3+i%6,col+'99')
      }
      c.restore()
    }
    if(site&&!site.encounter) {
      c.translate(site.x,site.y)
      glow(c,0,0,238,col+'70')
      seal(c,168,t*.45,col,12)
      if(final) seal(c,214,-t*.33,gold,8)
      for(let i=0;i<24;i++) {
        const a=tau*i/24+t*.5,u=Math.cos(a)*137,v=Math.sin(a)*137
        const length=(35+92*k)*(1+.32*Math.sin(2*t+i))*(final?1.6:1)
        rect(c,u,v-length,4,length,col+'44')
        gem(c,u,v-length,5,col)
      }
    }
    c.restore()
  }
  function aura(c,e) {
    const rage=e.phase===2,col=hue(e),r=e.r,t=reduced()?0:e.age
    const opacity=G.Settings.get('dangerOpacity')
    c.save()
    c.globalAlpha=opacity
    c.translate(e.x,e.y)
    const surge=rage?clamp(1-(e.age-e.rageAt)/1.2):clamp(1-e.age/1.15)
    const casting=e.figure && !e.exposed
    if(rage || surge || casting || e.slot===4) {
      c.save()
      c.translate(0,-e.bodyH*.53)
      const size=e.slot===4?155:122
      glow(c,0,0,size*1.6,col+(rage?'b0':'73'))
      c.globalAlpha*=surge || casting ? .69 : .45
      seal(c,size,t*.36,col,e.slot===4?12:8)
      if(e.slot===4) seal(c,size+24,-t*.23,light,6)
      if(surge && !reduced()) {
        c.globalAlpha=opacity*surge*.65
        for(let i=0;i<16;i++) {
          c.rotate(tau/16)
          rect(c,-2,48,4,size*(2-surge),col)
        }
      }
      c.restore()
    }
    if(e.flash>0 && !reduced()) glow(c,0,-40,96,'#ffeba852')
    c.scale(1,.6)
    arc(c,r+9,ink,6);arc(c,r+9,col,3)
    if(rage || casting || e.exposed) {
      arc(c,r+17,col,2)
      for(let i=0;i<12;i++) {
        const a=t+i*tau/12
        gem(c,Math.cos(a)*(r+17),Math.sin(a)*(r+17),7,col)
      }
    }
    c.restore()
  }
  const glyphs={10:'leaf',11:'star',17:'claw',24:'shard',30:'bolt',37:'shadow',43:'crescent',
    50:'fire',56:'wind',63:'rock',69:'jaws',113:'streak',114:'star',215:'shadow',216:'shard',217:'fire',218:'leaf',
    219:'shard',220:'star',221:'bolt',222:'rock',223:'wind',224:'drop',225:'crescent',226:'wind',227:'star',
    228:'leaf',229:'jaws',230:'fire',231:'rock'}
  function glyph(c,e,x,y,k,angle) {
    G.VFX.draw(c,glyphs[e.dex],'hostile',x,y,
      {scale:1+k*.48,angle,frame:reduced()?0:Math.floor(k*6)})
  }
  function impact(c,e) {
    const k=(e.age-e.figure.at)/.48
    if(k<0 || k>=1 || reduced()) return
    c.save()
    c.globalAlpha*=1-k
    const col=G.Danger.crimson
    for(const m of e.figure.marks) {
      const dx=m.to?m.to.x-m.x:0,dy=m.to?m.to.y-m.y:0
      const count=m.to?Math.ceil(Math.hypot(dx,dy)/65):1
      for(let i=0;i<count;i++) {
        const x=m.x+dx*(i+.5)/count,y=m.y+dy*(i+.5)/count
        const h=32+60*Math.sin(k*Math.PI)
        rect(c,x-7,y-h,14,h,col+'70')
        rect(c,x-2,y-h,4,h,light)
        glyph(c,e,x,y-h,1,-tau/4)
      }
    }
    c.restore()
  }
  function fall(c,f) {
    const e=f.boss,col=hue(e),final=e.slot===4
    const t=f.age,k=clamp(t/(final?1.8:1.55)),still=reduced()
    if(k>=1) return
    c.save()
    c.translate(e.x,e.y)
    const fade=clamp((1-k)/.35),opacity=G.Settings.get('effectOpacity')
    c.globalAlpha=opacity*fade
    const radius=final?235:160
    const center=-e.bodyH*.46
    glow(c,0,center,radius,light+(still?'55':'ac'))
    if(!still) {
      // The first pulse breaks the seal, the second lands with the body.
      for(const start of [0,.48]) {
        const wave=clamp((k-start)*2)
        if(!wave || wave===1) continue
        c.save()
        c.globalAlpha*=1-wave
        c.scale(1,.48)
        const r=32+radius*1.5*wave*(2-wave)
        arc(c,r,gold,7)
        arc(c,r-9,light,3)
        c.restore()
      }
      const beams=final?11:5
      for(let i=0;i<beams;i++) {
        const x=(i-(beams-1)/2)*24,w=i%2?6:13
        const h=radius*(2+Math.cos(i*2.6))*(1-k)
        rect(c,x-w,center-h,2*w,h-center,col+'76')
        rect(c,x-2,center-h,4,h-center,light)
      }
    }
    c.globalAlpha=fade
    G.Sprites.drawShadow(c,e.dex,0,0,e.scale)
    e.anim.draw(c,0,0,{gold:!still && k<.14 && opacity>0,
      sink:e.dex===226 && !still?e.bodyH*k:0})
    if(!still) {
      c.globalAlpha=opacity*fade
      G.BossRiteArt.collapse(c,e,k,center)
      for(let i=0;i<(final?36:22);i++) {
        const a=i*2.4,r=radius*(.3+1.5*k)*(.45+i%9/12)
        gem(c,Math.cos(a)*r,center+Math.sin(a)*r-90*k,4+i%8,i%3?gold:col)
      }
    }
    c.restore()
  }
  // Shared pixel chest. Lift the lid during the in-world victory beat,
  // then keep the opened chest above the choices while the world is paused.
  function chest(c,k) {
    c.save()
    glow(c,0,-3,26,'#ffd6579c')
    for(const s of [-1,1]) {
      c.save();c.scale(s,1)
      for(let i=0;i<4;i++) {
        rect(c,14+i*2,-4-i*3,11-i,4,ink)
        rect(c,14+i*2,-4-i*3,10-i,2,i%2?gold:light)
      }
      gem(c,24,-18,2,gold)
      c.restore()
    }
    rect(c,-16,-4,32,16,ink)
    rect(c,-14,-3,28,13,'#b35335')
    rect(c,-14,1,28,6,'#642443')
    for(const x of [-14,-9,6,11]) {
      rect(c,x,-3,3,13,gold);rect(c,x,0,1,8,light)
    }
    rect(c,-14,-4,28,2,light)
    rect(c,-14,8,28,2,gold)
    const lid=-13-7*k
    rect(c,-14,lid,28,4,ink);rect(c,-16,lid+3,32,7,ink)
    rect(c,-13,lid+1,26,2,light);rect(c,-14,lid+3,28,5,'#c06137')
    for(const x of [-13,-9,6,10]) rect(c,x,lid+2,3,6,gold)
    rect(c,-13,lid+7,26,2,gold)
    if(k>.1) {
      rect(c,-13,-4-k*6,26,k*6,light)
      glow(c,0,-7,16,'#fff9d5')
      gem(c,0,-4-k*9,5,'#65dfff')
    }
    rect(c,-5,-4,10,9,ink)
    rect(c,-4,-4,8,8,gold)
    gem(c,0,0,3,'#2a8cc7')
    c.restore()
  }
  function banner(c,st,pl,w,h) {
    const fall=st.falls[0],e=fall?.boss||focus(st,pl)
    if(!e || st.landing || st.encounter) return
    const rage=!fall && e.phase===2
    const age=fall?fall.age:rage?e.age-e.rageAt:e.age
    const duration=fall?fall.duration:rage?1.5:1.85
    if(age>=duration) return
    // A boss below the player can fill the entire lower third with a wave.
    // In that case the HUD announces rage in the attack ribbon instead.
    // The new duels use both sides of the runner from the first frame.
    // Let the HUD carry the phase announcement while those marks are live.
    if(rage && (e.rageAbove || e.dex>=219)) return
    const small=innerHeight<520
    const line=fall?'DEFEATED':rage?'PHASE II   •   FRENZY':e.signature.name
    const accent=fall?gold:hue(e)
    c.save();c.resetTransform()
    const scale=Math.min(w/564,small?1.02:1.22)
    const bottom=innerWidth<580?158:small?68:98
    const y=h-bottom*h/innerHeight-53*scale
    c.translate(Math.round(w/2),Math.round(y))
    c.scale(scale,scale)
    c.globalAlpha=clamp(Math.min((duration-age)*4,fall?(age-.2)*6:age*8+.2))
    const bg=c.createLinearGradient(-280,0,280,0)
    for(const [pos,color] of [[0,ink+'00'],[.14,ink+'d9'],[.5,ink+'fa'],[.86,ink+'d9'],[1,ink+'00']])
      bg.addColorStop(pos,color)
    rect(c,-280,-42,560,87,bg)
    const width=reduced()?224:116+108*clamp(age*3.4)
    for(const side of [-1,1]) {
      c.save();c.scale(side,1)
      for(const y of [-42,44]) {
        rect(c,0,y,width,2,gold)
        rect(c,width-60,y+4,58,1,accent)
        gem(c,width+6,y+1,6,light)
        gem(c,width+20,y+1,3,gold)
      }
      for(let i=0;i<4;i++) rect(c,9+i*6,-48-i*2,38-i*6,3,i%2?gold:light)
      c.restore()
    }
    if(fall) {
      c.save()
      c.translate(0,-57)
      c.scale(1.36,1.36)
      chest(c,reduced()?1:clamp((age-.54)*3.2))
      c.restore()
    } else {
      glow(c,0,-45,32,accent+'77')
      gem(c,0,-45,13,gold)
      gem(c,0,-45,7,accent)
    }
    c.textAlign='center'
    c.lineJoin='round';c.strokeStyle=ink;c.lineWidth=5
    function label(text,y,font,color) {
      c.font=font
      c.strokeText(text,0,y,502);c.fillStyle=color;c.fillText(text,0,y,502)
    }
    label(e.c.name.toUpperCase(),1,'700 36px Pixel',light)
    label(line,31,fall||rage?'700 25px Pixel':'800 21px Text',accent)
    c.restore()
  }
  function lift(d) {
    if(!d.hover||d.owner?.exposed) return 0
    return reduced()?12:12+4*Math.sin(d.clock*4)
  }
  function pose(d,b) {
    let state=d.poseState,k=d.k
    const s=d.stage
    if(d.blink?.body===b) {
      const t=d.clock-d.blink.at
      if(t<0) {state='teleport_out';k=clamp(1+t/.16)}
      else if(t<.2) {state='teleport_in';k=t/.2}
    }
    if(d.dex===223 && state==='charge' &&
        (b===d.bodies[d.leader])!==(s.name==='charge')) state='idle'
    if(['charge','channel'].includes(state)&&s.elapsed<.12 && s.name!=='keys') state='cast'
    const p={sx:1,sy:1,lean:0,recoil:0,state}
    const dir=b.anim.lastFlip?-1:1
    switch(state) {
      case 'enter':p.sx=p.sy=.72+.28*k;break
      case 'idle':p.sy+=Math.sin(d.clock*3)*.02;break
      case 'windup':p.sx+=.12*k;p.sy-=.14*k;p.sample=.45*k;break
      case 'cast':p.sy=1.12;p.recoil=-6*dir;p.sample=.45+.35*clamp(s.elapsed/.12);break
      case 'charge':p.lean=dir*.21;p.sample=.8+.19*k;break
      case 'teleport_out':p.sx=1-.8*k;break
      case 'teleport_in':p.sx=.2+.8*k;break
      case 'channel':p.sy=1.04+.02*Math.sin(d.clock*8);break
      case 'exposed':p.sy=1-.22*clamp(d.remaining/.18);p.lean=-.13;break
      case 'phase2_burst':p.sx=p.sy=1+.14*Math.sin(k*Math.PI);break
      case 'split':p.sx=.68+.32*k;break
    }
    if(reduced()) {p.lean=p.recoil=0;p.sx=1;p.sy=state==='exposed'?.78:1}
    return p
  }
  function actors(c,d) {
    if(d.ended) return
    const list=d.parked?[d.owner]:d.bodies
    const rise=lift(d)
    c.save()
    if(d.parked) c.globalAlpha*=.5
    else if(list.length>1 && d.dex!==17 && !d.plan.art) {
      c.beginPath()
      for(const b of list) c.lineTo(b.x,b.y)
      c.closePath()
      c.setLineDash([3,7]);c.strokeStyle='#ffe9a9';c.lineWidth=2;c.stroke();c.setLineDash([])
    }
    for(const b of list) {
      const p=d.parked?null:pose(d,b)
      const col=hue(b)
      G.Sprites.drawShadow(c,b.dex,b.x,b.y,b.scale*(rise?.75:1))
      if(!d.parked) {
        c.save()
        c.globalAlpha*=G.Settings.get('effectOpacity')
        if(!reduced() && p.state==='charge') for(const [i,q] of b.trailPoints.entries())
          b.anim.draw(c,q.x,q.y-rise,{pose:p,alpha:(i+1)*.11})
        if(!reduced() && p.state==='split') {
          const q=G.Encounters.mix(d.anchor,b,d.k)
          b.anim.draw(c,q.x,q.y-rise,{alpha:.46,silhouette:true})
        }
        c.translate(b.x,b.y)
        if(d.second || b.exposed) arc(c,b.r+9,col,4,.1,tau-.45)
        if(p.state==='phase2_burst') arc(c,b.r+78*(reduced()?1:d.k),gold,6)
        if(['windup','cast','channel'].includes(p.state)) {
          c.translate(0,-b.bodyH*.48-rise)
          const k=p.state==='windup'?d.k:1
          arc(c,b.r+12,col,p.state==='cast'?9:4,-tau/4,tau*(k-.25))
          gem(c,(b.r+12)*Math.sin(tau*k),-(b.r+12)*Math.cos(tau*k),7,light)
        }
        c.restore()
      }
      b.anim.draw(c,b.x,b.y-rise,{pose:p,flash:b.flash>0||p?.state==='cast'&&d.stage.elapsed<.09,softFlash:true})
      if(!d.parked) (d.plan.art??G.PlainsArt).attachment(c,d,b,p,rise)
      if(b.roleBadge) G.PlainsArt.badge(c,b.roleBadge,b.x,b.y+26,b===list[d.leader]?gold:light)
    }
    c.restore()
  }
  return {actors,lift,pose,ground,aura,banner,fall,focus,hue,chest,tremor,track,glyph}
})()
