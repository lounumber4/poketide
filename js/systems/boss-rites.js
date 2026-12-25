// Long casts use the same three telegraph slots, pause clock, phase cancellation
// and exposure window as strikes. Only the run owns remains, never the save.
G.BossRites=(()=>{
  const caps={graves:24,zombies:6,brood:6,mirrors:2,tablets:3,banners:2,sentinels:2,oozes:4,hosts:1,hounds:3,workers:1,machines:2,life:18}
  const tau=2*Math.PI,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const live=e=>!e.dead && !e.retired
  const reach=260
  function record(e,st) {
    if(e.boss || e.miniBoss || e.recruit || e.returned || e.caller || e.leader) return
    const nearby=b=>b.dex===215 && live(b) && dist(e,b)<=420
    if(!(st.landing && nearby(st.landing)) && !G.EnemyMgr.list.some(b=>b.signature && nearby(b)))
      return G.BossTrials.claim(e)
    const ring=(st.remains??=[])
    if(ring.length>=caps.graves) ring.shift()
    // Snapshot small values before the dead body is retired from the crowd.
    ring.push({x:e.x,y:e.y,dex:e.dex,role:e.c.role,tier:e.c.tier??e.c.ring??0,
      at:st.time,elite:e.elite,hp:e.maxHp,speed:e.speed})
    return true
  }
  function expire(st) {
    const ring=(st.remains??=[])
    while(ring.length && st.time-ring[0].at>=caps.life) ring.shift()
  }
  function dismiss(e,st) {
    G.Audio.rite(e.dex,'fall')
    if(e.dex===215 && !G.EnemyMgr.list.some(b=>b!==e && b.signature && b.dex===215 && live(b)))
      st.remains=[]
    for(const ally of e.retinue||[]) if(live(ally)) ally.die(null,false)
    if(e.retinue) e.retinue.length=0
    if(e.dex>=228) G.BossLegends.dismiss(e,st)
    else if(e.dex>=224) G.BossTrials.dismiss(e,st)
    else G.BossDuels.dismiss(e,st)
    e.marks.length=0
  }
  // A bound recruit has one chase AI. The source art must never activate a
  // second plane script, native resurrection, bonus loot or on-kill chains.
  function recruit(e,p,kind,dex,hp,spd,scale) {
    const list=G.EnemyMgr.list
    if(list.length>=120) return
    let count=0
    for(const a of list) if(a.recruit===kind && live(a)) count++
    if(count>=caps[kind]) return
    const c={...G.getCreature(dex),mechanics:null,role:'chase'}
    const a=new G.Enemy(c,p.x,p.y,{hp,spd,dmg:e.damage*.27,xp:0})
    a.goldDrop=0
    a.resize(scale)
    a.leader=e
    a.recruit=kind
    a.rising=.45
    e.retinue=(e.retinue||[]).filter(live)
    e.retinue.push(a)
    list.push(a)
    G.FX.hostile.ring(p.x,p.y,6,42,kind==='zombies'?'#76ffdc':'#eaff8f',.45,4)
    return a
  }
  function raise(e,g) {
    const ring=G.Game.st.remains,i=ring.indexOf(g)
    if(i<0 || dist(g,e)>reach || G.Game.st.time-g.at>=caps.life) return
    const plate=g.elite || ['tank','shielder'].includes(g.role)
    const fleet=!plate && ['charger','jumper','ranged'].includes(g.role)
    const base=G.U.clamp(g.hp*.56,e.maxHp*.012,e.maxHp*.038)*(1+.055*g.tier)
    const speed=G.U.clamp(g.speed,85,170)
    const a=recruit(e,g,'zombies',plate?40:44,base*(plate?1.68:fleet?.76:1),
      speed*(plate?.56:fleet?1.18:.79),plate?1.25:fleet?.94:1.08)
    if(!a) return
    a.source=g
    a.form=plate?'Ironbound':fleet?'Rusher':'Shambler'
    ring.splice(i,1)
    return true
  }
  const hiveRadius=230
  const linked=(e,a)=>live(a) && dist(e,a)<=hiveRadius
  function traits(e) {
    let mask=0
    for(const a of e.retinue||[]) if(linked(e,a)) mask|=a.trait
    return mask
  }
  function shared(a) {
    return a.recruit==='brood' && linked(a.leader,a)?traits(a.leader):0
  }
  function hatch(e,f) {
    const a=recruit(e,f,'brood',[213,72,202][f.index],e.maxHp*.024,105,1.12)
    if(a) a.trait=1<<f.index
  }
  function clockRate(p) {
    // Fields never multiply each other, even if two arrivals overlap.
    for(const e of G.EnemyMgr.list) if(e.dex===216 && e.signature && live(e)) {
      for(const f of e.marks) if(f.rite==='clock' && !f.broken && f.t>=0) {
        if(dist(p,f.slow)<f.r) return .58
        if(dist(p,f.fast)<f.r) return 1.45
      }
    }
    return 1
  }
  function breakCast(e,f) {
    if(f.broken) return
    f.broken=true
    f.duration=0
    f.t=0
    G.FX.callout(e.x,e.y-e.bodyH,'BROKEN','#a8ffdb')
    G.Audio.rite(e.dex,'break')
  }
  function hit(e,dealt) {
    for(const f of e.marks) if(f.rite==='bell' && f.t<0 && (f.loss+=dealt)>=e.maxHp*.028)
      breakCast(e,f)
  }
  // Target a reachable point to the side of the runner, with the boss as
  // the inward bearing. Walking over the mint seal cuts the channel.
  function anchor(p,a) {
    for(const turn of [0,1,-1,2,-2,3]) {
      const x=p.x-Math.cos(a+turn)*98,y=p.y-Math.sin(a+turn)*98
      if(p.hover || G.World.floor(x,y)) return {x,y}
    }
    return {x:p.x,y:p.y}
  }
  const labels={bell:'BREAK THE SEAL',clock:'CUT THE TETHER',coin:'TAKE THE STAR',
    sweep:'FLAME SWEEP',hatch:'BREAK THE HIVE'}
  function cue(e) {
    const f=e.marks?.find(m=>m.rite)
    if(e.dex>=228) return G.BossLegends.cue(e)
    if(e.dex>=224) return G.BossTrials.cue(e)
    if(e.dex>=219) return G.BossDuels.cue(e)
    if(!f) return ''
    if(f.broken) return 'BROKEN'
    if(f.rite==='bell' && f.t>=0) return f.raised.length?'THE DEAD RISE':'SILENT BELL'
    return labels[f.rite]
  }
  function patterns({mark,line,step,beams}) {
    function rite(e,kind,p,r,wind,duration,fields) {
      const f=mark(e,p,r,{power:0,rite:kind,wind,duration,...fields})
      if(f) G.Audio.rite(e.dex,'cast')
      return f
    }
    function bell(e,p,a) {
      const rage=e.phase===2
      const graves=(G.Game.st.remains??[]).filter(g=>dist(e,g)<=reach).slice(rage?-5:-3)
      rite(e,'bell',e,reach,rage?1.65:2.05,1.45,{planted:true,graves,raised:[],seal:anchor(p,a),loss:0,next:0})
    }
    function clock(e,p,a) {
      const slow=step(p,a,-23),fast=step(slow,a+tau/4,160)
      rite(e,'clock',e,e.phase===2?93:74,1.15,2.45,{slow,fast,hp:e.hp,glass:anchor(p,a+1.78)})
    }
    function sweep(e,p,a) {
      rite(e,'sweep',e,320,e.phase===2?1:1.24,1.14,{planted:true,aim:a,span:e.phase===2?2.55:1.94})
    }
    function coins(e,p,a) {
      const prize=(e.index+Math.floor(e.age))%3
      for(let i=0;i<3;i++) {
        const q=step(p,a+tau*i/3,104)
        rite(e,'coin',q,54,e.phase===2?1.55:1.95,.32,{real:i===prize})
      }
    }
    function comb(e,p,a) {
      const n=e.phase===2?3:2
      const first=e.hatchIndex||0
      for(let i=0;i<n;i++) {
        const q=step(e,a+(n===2?[.96,-.54]:[.79,2.96,-.51])[i],188)
        rite(e,'hatch',q,32,1.22,0,{index:(i+first)%3})
      }
      e.hatchIndex=(first+n)%3
    }
    return {
      ashBell:bell,musterDust:bell,
      boneRake(e,p,a) {
        for(const s of [-1,1]) line(e,step(e,a+s*.75,130),step(p,a-s*.55,116),32,{effect:'pull',wind:1.24})
      },
      borrowHour:clock,splitHour:clock,
      minuteHand(e,p,a) {beams(e,a,3,.46,29,{interval:.34,effect:'frost'})},
      tollGold:coins,kilnArc:sweep,doubleToll(e,p,a) {
        sweep(e,p,a)
        for(const side of [-1,1]) rite(e,'coin',step(p,a+side*tau/4,105),48,1.9,.32,{real:side===1})
      },
      hatchComb:comb,royalComb:comb,
      pollenFork(e,p,a) {
        const mask=traits(e)
        beams(e,a,mask?3:2,.45,mask&2?42:28,{wind:mask&1?.98:1.32,effect:'briar'})
      }
    }
  }
  function update(e,p,f,dt) {
    if(f.broken) return
    const firing=f.t>=0 && !f.fired
    if(firing) G.Audio.rite(e.dex,'pulse')
    switch(f.rite) {
      case 'bell':
        if(f.t<0 && dist(p,f.seal)<=p.r+22) return breakCast(e,f)
        while(f.next<f.graves.length && f.t>=.21*f.next) {
          const g=f.graves[f.next++]
          if(raise(e,g)) f.raised.push(g)
        }
        break
      case 'clock':
        if(G.Combat.segment(e,f.glass,p,20)) return breakCast(e,f)
        if(f.t>=f.duration) {
          e.x=f.x;e.y=f.y
          e.hp=Math.max(e.hp,Math.min(f.hp,e.hp+e.maxHp*(e.phase===2?.055:.04)))
          G.FX.hostile.ring(e.x,e.y,125,12,'#91eeff',.45,4)
        }
        break
      case 'hatch':
        if(firing) hatch(e,f)
        break
      case 'coin':
        if(f.t<0 && !f.taken && dist(p,f)<p.r+17) {
          f.taken=true
          p.earnGold(f.real?15:3)
          G.FX.callout(f.x,f.y-40,f.real?'ROYAL GOLD':'FALSE GOLD','#ffda76')
          G.Audio.rite(e.dex,'loot')
        }
        if(firing && !f.real && dist(p,f)<=p.r+f.r) G.BossCombat.strike(e,p,e.damage*.8,'push')
        break
      case 'sweep':
        if(f.t<0) break
        f.ray=f.aim+(Math.min(1,f.t/f.duration)-.5)*f.span
        if(!f.hit && G.Combat.segment(f,{x:f.x+Math.cos(f.ray)*f.r,y:f.y+Math.sin(f.ray)*f.r},p,34)) {
          G.BossCombat.strike(e,p,e.damage*.93,'magma')
          f.hit=true
        }
        break
    }
  }
  return {recruit,patterns,record,expire,dismiss,hit,update,clockRate,cue,caps,traits,shared,hiveRadius,reach}
})()
