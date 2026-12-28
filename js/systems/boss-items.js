// One use per credited boss kill. Inventory and timers belong to the champion,
// never the persistent save, relic pool, or boss chest queue.
G.BossItems=(()=>{
  const items={
    228:{key:'mask',name:'Guestleaf Mask',label:'Lure a volley',seconds:8,period:1.5,color:'#76ffcf',hz:785},
    229:{key:'spur',name:'Cindertrail Spur',label:'Turn to blaze',seconds:6,color:'#ff8958',hz:145},
    230:{key:'rivet',name:'Last Rivet',label:'Forge a bolt',seconds:10,color:'#ff6957',hz:332},
    231:{key:'kernel',name:'Kernel of Noonless Sky',label:'Moons & vacuum',seconds:8,color:'#fff4d2',hz:658,stats:{pickup:2.5}},
    224:{key:'cork',name:'Cork of Last Spring',label:'Purge & mend',seconds:7,period:1,color:'#95ff9b',hz:614},
    225:{key:'notch',name:"Ferryman's Notch",label:'Reap & heal',seconds:6,period:.8,color:'#dfafff',hz:203},
    226:{key:'keel',name:'Whitecap Keel',label:'Resist & repel',seconds:8,period:.4,color:'#99faff',hz:153},
    227:{key:'seal',name:'Seal of Reprieve',label:'Turn to block',seconds:7,color:'#ffdf88',hz:484},
    219:{key:'foil',name:'Shoreglass Foil',label:'Echo a strike',seconds:7,color:'#80f5ff',hz:924},
    220:{key:'keywheel',name:'Ninth Keywheel',label:'3 shield teeth',seconds:8,color:'#ffce65',hz:282},
    221:{key:'cuff',name:'Squallweft Cuff',label:'Every third hit',seconds:6,color:'#92caff',hz:639},
    222:{key:'heel',name:'Cairnrunner Heel',label:'Leave stone cover',seconds:8,color:'#abf477',hz:103},
    223:{key:'vane',name:'Vane of the Dawnroad',label:'Haste & one ward',seconds:9,color:'#ffdf81',hz:449},
    215:{key:'clapper',name:'Ashbell Clapper',label:'Echo slain foes',seconds:7,color:'#8dffce',period:.35,radius:110,hz:174},
    216:{key:'minute',name:'Minute Feather',label:'Return shots',seconds:6,color:'#70eeff',period:.23,radius:174,hz:812,haste:1.35},
    217:{key:'toll',name:'Tollfire Ruby',label:'Gold at the rim',seconds:8,color:'#ffac4a',period:.6,radius:152,hz:126},
    218:{key:'orchard',name:'Orchard Diadem',label:'Speed, ward & mend',seconds:9,color:'#cafa7e',period:1,hz:366,stats:{spd:.28,reduce:.24}},
    10:{key:'briar',name:'Briarheart Ward',label:'Snare & repel',seconds:7,color:'#8af7a0',period:.5,radius:155,snare:.52,hz:181},
    11:{key:'halo',name:'Shattered Halo',label:'3 blocks & rays',seconds:6,color:'#ffda74',period:.6,hz:515},
    17:{key:'gale',name:'Galewing Plume',label:'Speed & vacuum',seconds:8,color:'#a4ffe9',period:.22,radius:66,hz:387,stats:{spd:.55,pickup:2.5}},
    24:{key:'prism',name:'Mirrortide Prism',label:'Mirror volleys',seconds:7,color:'#8fe5ff',period:.65,hz:685,stats:{proj:1}},
    30:{key:'storm',name:'Stormcaller Bell',label:'Chain lightning',seconds:6,color:'#bac2ff',period:.4,hz:236},
    37:{key:'tide',name:'Sunken Signet',label:'Tidal snare',seconds:8,color:'#62d5ff',period:.8,radius:195,snare:.78,hz:112},
    43:{key:'wick',name:'Wick of Dusk',label:'Crit & drain',seconds:7,color:'#eaadff',hz:414,stats:{crit:.35,critDmg:.5}},
    50:{key:'cinder',name:'Cinder Crucible',label:'Molten rain',seconds:6,color:'#ff9652',period:.52,radius:118,hz:141},
    56:{key:'solar',name:'Solar Core',label:'Haste & flares',seconds:6,color:'#ffcd51',hz:330,haste:1.6},
    63:{key:'quake',name:'Tremor Idol',label:'Stomp & shatter',seconds:7,color:'#ffb973',period:.46,radius:225,hz:84},
    69:{key:'fang',name:'Alpha Fang',label:'Hunt & leech',seconds:8,color:'#c2fa72',hz:195,stats:{spd:.45,dmg:.45}},
    113:{key:'axis',name:'Compass of Shifting Ley',label:'Time warp',seconds:8,color:'#9af7f5',hz:274,haste:2,stats:{spd:.3,pickup:1}},
    114:{key:'crown',name:'Astral Crown',label:'Starfall & ward',seconds:8,color:'#e9c5ff',period:.42,hz:567,stats:{reduce:.35}}
  }
  for(const item of Object.values(items)) item.rarity='rare'
  function give(p,boss) {
    const item=items[boss.dex]
    if(!item || p.dead || p.hp<=0) return
    p.heldBossItem=item
    p.bossItemNotice=true
  }
  // Fight-local priority over the ordinary inventory, even during a buff.
  const sunburst={key:'solar',name:'Sunburst',label:'Scorch nearby · once',color:'#ffce4d',radius:302}
  function special() {
    return G.Game.st?.encounter?.sunburst?sunburst:null
  }
  function ignite(p,d) {
    if(d.stage.name==='ashes' || d.stage.name==='relocate') return false
    d.sunburst=false
    const {radius:r,color}=sunburst
    for(const e of near(p,r)) {
      const n=Math.max(285*p.atk,d.baseHp*.14)
      e.hurt(n,color,0,0,0,{area:true,kind:'sunburst',type:'r'})
      G.FX.sparks(e.x,e.y,'#ff8037',14,206)
    }
    G.Audio.unleash(494)
    G.FX.callout(p.x,p.y-p.bodyH,'SUNBURST',color)
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6
      G.FX.impact.line(p.x,p.y,p.x+r*Math.cos(a),p.y+r*Math.sin(a),color,10)
    }
    G.FX.sparks(p.x,p.y,'#ffcb4a',32,315)
    return true
  }
  function activate() {
    const {player:p,st,active}=G.Game
    if(!active || !['run','arena'].includes(G.UI.screen) || st.over || st.puzzle ||
       p.dead || p.hp<=0 || document.querySelector('dialog[open],#dev-panel:not([hidden])')) return false
    if(special()) return ignite(p,st.encounter)
    if(!p.heldBossItem || p.burst) return false
    const item=p.heldBossItem
    p.heldBossItem=null
    p.bossItemNotice=false
    if(st.toast===st.heldNotice) st.toastUntil=0
    p.burst={item,left:item.seconds,next:0,pulse:0,blocks:3,art:[],burns:new Set(),echoAt:0}
    const b=p.burst
    if(item.key==='mask' || item.key==='spur') {
      b.corner=b.prev={x:p.x,y:p.y}
      b.angle=p.steering
      b.travel=b.boost=0
      if(item.key==='spur') b.prints=[]
      else b.next=1.5
    }
    if(item.key==='rivet') b.hits=b.plates=0
    if(item.key==='kernel') {b.teeth=[0,1,2];b.targets=new Set()}
    if(item.key==='notch') {b.notches=0;b.next=.8}
    if(item.key==='seal') {b.blocks=0;b.refill=0;b.angle=p.steering}
    if(item.key==='foil') b.next=1
    if(item.key==='keywheel') b.teeth=[0,1,2]
    if(item.key==='cuff') b.hits=0
    if(item.key==='heel' || item.key==='vane') {
      b.last={x:p.x,y:p.y}
      b.travel=0
      if(item.key==='heel') b.slabs=[]
      else {b.flag=b.last;b.blocks=1}
    }
    if(item.stats) {
      p.mods.bossItem=item.stats
      p.refreshStats()
    }
    G.Audio.unleash(item.hz)
    return true
  }
  function clear(p,ending=true) {
    if(ending) {
      p.heldBossItem=null
      p.bossItemNotice=false
    }
    p.burst=null
    if(p.mods.bossItem) {
      delete p.mods.bossItem
      p.refreshStats()
    }
  }
  const is=(p,key)=>p.burst?.item.key===key
  const enemyRate=p=>is(p,'axis')?.5:1
  const distance=(e,p)=>Math.hypot(e.x-p.x,e.y-p.y)
  const valid=e=>!e.yielding && !e.dead && !e.retired && !e.submerged && e.hp>0
  const near=(p,r)=>G.EnemyMgr.queryCircle(p.x,p.y,r).filter(valid)
  function visible(p) {
    const {w,h}=G.Game.viewport(),st=G.Game.st
    return G.EnemyMgr.queryCircle(p.x,p.y,Infinity,e=>valid(e) && Math.abs(e.x-p.x-(st.panX||0))<=w/2+e.r &&
      Math.abs(e.y-p.y-(st.panY||0))<=h/2+e.r)
  }
  // Resolve through the normal mitigation and credit path. Secondary hits
  // never re-enter Combat.hit, so flares and echoes can't chain themselves.
  function strike(p,e,k,knock=0) {
    if(!valid(e)) return
    const base=(16+2*p.level)*Math.sqrt(p.atk)
    e.hurt(base*k,p.burst.item.color,e.x-p.x,e.y-p.y,knock,{area:true,kind:'burst'})
  }
  function trace(b,kind,from,to,r=0) {
    if(b.art.length>=36) return
    b.art.push({kind,x:from.x,y:from.y,u:to.x,v:to.y,r,age:0})
  }
  function absorb(p) {
    if(is(p,'seal') && p.burst.blocks) {
      const b=p.burst
      b.blocks=0
      b.refill=1.6
      trace(b,'seal',p,p)
      G.Audio.rite(227,'gavel')
      return true
    }
    if(is(p,'vane') && p.burst.blocks && distance(p,p.burst.flag)<=110) {
      p.burst.blocks=0
      trace(p.burst,'wave',p,p,72)
      G.Audio.rite(223,'sun')
      return true
    }
    if(!is(p,'halo')) return false
    if(G.Game.st.time<p.burst.blockUntil) return true
    if(!p.burst.blocks) return false
    p.burst.blocks--
    p.burst.blockUntil=G.Game.st.time+.36
    trace(p.burst,'wave',p,p,82)
    G.FX.callout(p.x,p.y-p.bodyH,'ABSORBED',p.burst.item.color)
    return true
  }
  function onHit(p,e,dealt,shot,move={}) {
    const b=p.burst
    if(!b || !dealt) return
    const key=b.item.key
    if(key==='rivet' && ++b.hits%4===0 && G.Game.st.time+1e-9>=b.echoAt) {
      b.echoAt=G.Game.st.time+.4
      b.plates=Math.min(3,b.plates+1)
      G.Audio.rite(230,'clank')
      trace(b,'wave',p,p,38)
    }
    if(key==='foil' || key==='cuff') {
      if(move.dot || move.indirect || move.area || ['trail','aura','mine','meteor','orbit'].includes(move.kind)) return
      if(key==='foil') b.lastHit={e,dealt,x:e.x,y:e.y}
      else if(++b.hits%3===0 && G.Game.st.time>=b.echoAt) {
        b.echoAt=G.Game.st.time+.4
        const link=b.pulse++%3
        G.Audio.rite(221,['bolt','ice','ember'][link])
        if(link===0) {
          const used=new Set([e])
          let q=e
          trace(b,'storm',p,e)
          strike(p,e,.8)
          for(let i=0;i<2;i++) {
            const target=G.Projectiles.nearest(G.EnemyMgr.list,q.x,q.y,148,used)
            if(!target) break
            used.add(target)
            trace(b,'storm',q,target)
            strike(p,target,.8)
            q=target
          }
        } else if(link===1) {
          trace(b,'ice',p,e,45)
          e.chill=Math.max(e.slow?e.chill:0,.52)
          e.slow=Math.max(e.slow,1.25)
          strike(p,e,1.35)
        } else {
          trace(b,'ember',p,e,88)
          for(const o of near(e,88)) strike(p,o,1.12)
        }
      }
      return
    }
    if(key==='solar') {
      trace(b,'wave',e,e,53)
      for(const foe of near(e,53)) if((foe.owner||foe)!==(e.owner||e)) strike(p,foe,.32)
    } else if(key==='fang' || (key==='prism' && shot && !shot.orb)) {
      if(key==='fang') p.drain(dealt*.06)
      const now=G.Game.st.time
      if(now<b.echoAt) return
      b.echoAt=now+(key==='fang'?.24:.14)
      const target=G.Projectiles.nearest(G.EnemyMgr.list,e.x,e.y,325,new Set([e])) || (valid(e) && e)
      if(!target) return
      const from=key==='fang'?p:{x:e.x+36,y:e.y-55}
      trace(b,key,from,target)
      strike(p,target,key==='fang'?1.3:.85)
    }
  }
  function volley(p,b,key) {
    const targets=visible(p)
    if(key==='storm') {
      // Open on a distant threat, then jump to the closest unstruck foe.
      const priority=e=>(e.boss?3:e.miniBoss?2:e.elite?1:0)*2000+distance(e,p)
      targets.sort((a,b)=>priority(a)-priority(b))
      let from=p
      for(let n=0;n<6 && targets.length;n++) {
        const e=targets.pop()
        trace(b,key,from,e)
        strike(p,e,1.35-n*.1)
        from=e
        targets.sort((a,b)=>distance(b,from)-distance(a,from))
      }
    } else if(key==='halo' || key==='prism') {
      targets.sort((a,b)=>distance(a,p)-distance(b,p))
      for(const [i,e] of targets.slice(0,key==='halo'?2:4).entries()) {
        const a=b.pulse+i*Math.PI/2
        trace(b,key,{x:p.x+Math.cos(a)*52,y:p.y-25+Math.sin(a)*38},e)
        strike(p,e,key==='halo'?1.65:1)
      }
    } else {
      const stars=key==='crown',r=stars?78:95
      const {w,h}=G.Game.viewport()
      // Rotate among targets and scatter the remaining impacts over open
      // ground. A single foe can't draw an entire wave of meteors.
      for(let i=0;i<(stars?5:2);i++) {
        const angle=(b.pulse*3+i)*2.4
        const at=i<targets.length?targets[(b.pulse+i)%targets.length]:
          {x:p.x+w*.41*Math.cos(angle),y:p.y+h*.42*Math.sin(angle)}
        trace(b,key,{x:at.x+64,y:at.y-185},at,r)
        for(const e of near(at,r)) {
          strike(p,e,stars?1.85:2.2)
          if(!stars) b.burns.add(e)
        }
      }
    }
  }
  function onKill(p,e) {
    if(is(p,'notch') && !e.caller && !e.leader && !p.burst.cutting)
      p.burst.notches=Math.min(4,p.burst.notches+1)
    if(!is(p,'clapper')) return
    const queue=p.burst.echoes??=[]
    if(queue.length<4) queue.push({x:e.x,y:e.y})
  }
  function recall(p,b) {
    const shots=G.Projectiles.all()
    for(let i=shots.length-1;i>=0;i--) {
      const s=shots[i]
      if(s.friendly || s.life<=0 || distance(p,s)>b.item.radius) continue
      shots.splice(i,1)
      const target=G.Projectiles.nearest(G.EnemyMgr.list,s.x,s.y,480,new Set())
      trace(b,'minute',s,target||p,28)
      if(target) strike(p,target,2.8)
      break
    }
  }
  function purge(p,b) {
    p.venom=p.venomRate=0
    p.bossVenom=false
    p.venomTypes=null
    const st=G.Game.st
    let list,index,range=166
    function check(fields,test) {
      for(let i=0;i<(fields?.length||0);i++) {
        const z=fields[i]
        if(test(z) && distance(z,p)<=range) {
          list=fields;index=i;range=distance(z,p)
        }
      }
    }
    for(const e of G.EnemyMgr.list) if(e.signature && !e.dead) {
      if(e.pools) check(e.pools,()=>true)
      check(e.marks,f=>f.effect==='poison' && f.t>=0 && !f.figure)
    }
    check(st.fen?.fields,z=>z.poison)
    check(st.foeZones,z=>z.kind==='mire')
    check(G.Projectiles.all(),s=>!s.friendly && s.life>0 && s.effect==='poison')
    check(G.Environment.traps,z=>z.type==='mire'||z.type==='spores')
    check(G.Hazards.zones,z=>z.key==='b')
    check(G.Hazards.aftermath,z=>z.key==='b')
    if(list) {
      const z=list.splice(index,1)[0]
      if(p.snag?.zone===z) p.snag=null
      trace(b,'cork',z,z)
      p.restoreHealth(.02)
    } else trace(b,'cork',p,p)
    G.Audio.rite(224,'pop')
  }
  function reap(p,b) {
    if(!b.notches) return
    const target=G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,212)
    if(!target) return
    b.notches--
    b.cutting=true
    trace(b,'notch',p,target)
    let hit=false
    const a=Math.atan2(target.y-p.y,target.x-p.x)
    for(const e of near(p,212)) {
      if(Math.cos(Math.atan2(e.y-p.y,e.x-p.x)-a)<.5) continue
      const before=e.hp
      strike(p,e,2.1)
      if(e.hp<before) hit=true
    }
    b.cutting=false
    if(hit) p.restoreHealth(.01)
    G.Audio.rite(225,'scrape')
  }
  function wake(p,b) {
    const a=p.steering??0
    trace(b,'keel',p,{x:p.x+Math.cos(a),y:p.y+Math.sin(a)})
    for(const e of near(p,111)) {
      if(e.boss || e.miniBoss || e.elite || e.recruit || e.standard || e.outrider || e.grave || e.carrier) continue
      const [x,y]=G.U.norm(e.x-p.x,e.y-p.y)
      e.vx+=(x||(!y?1:0))*290;e.vy+=y*290
    }
    G.Audio.rite(226,'surf')
  }
  function pulse(p,b) {
    const {key,radius}=b.item
    b.pulse++
    if(key==='mask') {
      b.decoy={...b.corner,left:2}
      return trace(b,'wave',b.corner,b.corner,32)
    }
    if(key==='cork') return purge(p,b)
    if(key==='notch') return reap(p,b)
    if(key==='keel') return wake(p,b)
    if(key==='clapper') {
      const source=b.echoes?.shift()
      if(!source) return
      trace(b,'wave',source,source,radius)
      for(const e of near(source,radius)) strike(p,e,2.65,140)
    } else if(key==='minute') {
      recall(p,b)
    } else if(key==='toll') {
      let paid=false
      trace(b,'wave',p,p,radius)
      for(const e of near(p,radius)) {
        const edge=distance(e,p)>=radius-42
        strike(p,e,edge?2.8:.7)
        if(edge && !paid) {p.earnGold(3);paid=true}
      }
    } else if(key==='orchard') {
      trace(b,'wave',p,p,64)
      p.drain(p.maxHp*.025)
    } else if(key==='briar' || key==='tide') {
      const deep=key==='tide'
      trace(b,'wave',p,p,radius)
      for(const e of near(p,radius)) {
        strike(p,e,deep?2:.86,deep?80:205)
      }
    } else if(key==='gale') {
      for(const e of near(p,radius)) {
        trace(b,'fang',p,e)
        strike(p,e,1.2,65)
      }
    } else if(key==='quake') {
      trace(b,'wave',p,p,radius)
      for(const e of near(p,radius)) {
        if(!e.boss) e.stun=Math.max(e.stun,Math.min(b.left,.19))
        strike(p,e,1,310)
      }
      const shots=G.Projectiles.all()
      for(let i=shots.length-1;i>=0;i--) {
        const s=shots[i]
        if(!s.friendly && distance(p,s)<=radius) {
          trace(b,'wave',s,s,23)
          shots.splice(i,1)
        }
      }
    } else {
      if(key==='cinder') {
        for(const e of b.burns) strike(p,e,.68)
        b.burns.clear()
        for(const e of near(p,radius)) {
          strike(p,e,1.6)
          b.burns.add(e)
        }
      }
      volley(p,b,key)
    }
  }
  function tooth(p,i) {
    const a=i*Math.PI*2/3-(8-p.burst.left)*2.3
    return {x:p.x+Math.cos(a)*62,y:p.y+Math.sin(a)*62}
  }
  function intercept(p,s) {
    const b=p.burst
    if(!b || s.life<=0 || s.friendly) return false
    if(b.teeth) {
      const i=b.teeth.findIndex(n=>distance(s,tooth(p,n))<=s.r+23)
      if(i<0) return false
      const q=tooth(p,b.teeth.splice(i,1)[0])
      const target=G.Projectiles.nearest(G.EnemyMgr.list,s.x,s.y,520,b.targets)
      trace(b,b.item.key,q,target||s,22)
      if(target) {
        b.targets?.add(target)
        strike(p,target,2.4)
      }
      if(b.targets) G.Audio.rite(231,'moon'+b.teeth.length)
      else G.Audio.rite(220,'key'+(3-b.teeth.length))
      return true
    }
    const slab=b.slabs?.find(q=>!q.spent && distance(s,q)<=s.r+46)
    if(!slab) return false
    slab.spent=true
    trace(b,'wave',slab,slab,46)
    G.Audio.rite(222,'stone')
    return true
  }
  const haste=p=>is(p,'vane')?(distance(p,p.burst.flag)<=110?1.3:1):(p.burst?.item.haste??1)
  const onSlab=(p,e)=>p.burst?.slabs?.some(q=>distance(q,e)<=46+e.r)
  function travel(p,b,dt) {
    if(b.slabs) b.slabs=b.slabs.filter(q=>(q.left-=dt)>1e-8)
    const stride=b.slabs?110:160,d=distance(p,b.last)
    b.travel+=d
    // Only the last two footfalls can survive even a very large displacement.
    if(b.travel>=stride) {
      const n=Math.min(Math.floor(b.travel/stride),b.slabs?2:1)
      b.travel%=stride
      for(let i=n-1;i>=0;i--) {
        const k=(b.travel+i*stride)/d
        const q={x:G.U.lerp(p.x,b.last.x,k),y:G.U.lerp(p.y,b.last.y,k)}
        if(b.slabs) {
          if(b.slabs.length>=2) b.slabs.shift()
          b.slabs.push({...q,left:1.5})
          trace(b,'wave',q,q,46)
          G.Audio.rite(222,'stone')
        } else {
          trace(b,'vane',b.flag,q)
          b.flag=q
          G.Audio.rite(223,'cloth')
        }
      }
    }
    b.last={x:p.x,y:p.y}
  }
  // Consume at aim lock so the warning and all pellets agree.
  function lure(e,a) {
    const b=G.Game.player.burst,q=b?.decoy
    if(!q) return a
    b.decoy=null
    trace(b,'mask',q,q,48)
    G.Audio.rite(228,'wood')
    return Math.atan2(q.y-e.y,q.x-e.x)
  }
  function trail(p,b,dt) {
    if(b.decoy && (b.decoy.left-=dt)<=0) b.decoy=null
    b.boost=Math.max(0,b.boost-dt)
    b.travel+=distance(p,b.prev)
    const a=p.steering
    if(a!=null && b.angle!=null && Math.cos(a-b.angle)<=(b.prints?1e-8:.8)) {
      b.corner=b.prev
      if(b.prints && b.travel>=70) {
        if(b.prints.length===2) b.prints.shift()
        b.prints.push({...b.corner,a:b.angle,left:1.5,next:0})
        b.boost=1;b.travel=0
        G.Audio.rite(229,'bark')
      }
    }
    if(a!=null) b.angle=a
    b.prev={x:p.x,y:p.y}
    if(!b.prints) return
    for(let i=b.prints.length-1;i>=0;i--) {
      const q=b.prints[i]
      if((q.left-=dt)<=1e-8) {b.prints.splice(i,1);continue}
      if((q.next-=dt)>0) continue
      q.next=.35
      for(const o of near(q,41)) strike(p,o,1.1)
    }
  }
  function pierce(p,b,dt) {
    if(!b.bolt && b.plates===3) {
      const target=G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,520)
      if(!target) return
      const a=Math.atan2(target.y-p.y,target.x-p.x)
      b.bolt={x:p.x,y:p.y,dx:Math.cos(a),dy:Math.sin(a),left:.56,hit:new Set()}
      b.plates=0
      G.Audio.rite(230,'forge')
    }
    const q=b.bolt
    if(!q) return
    const start={x:q.x,y:q.y},d=1040*Math.min(q.left,dt)
    q.x+=q.dx*d;q.y+=q.dy*d
    for(const o of G.EnemyMgr.queryCircle(q.x,q.y,d+18,e=>valid(e)&&G.Combat.segment(start,q,e,18))) {
      if(q.hit.has(o.owner||o)) continue
      q.hit.add(o.owner||o)
      strike(p,o,3.2)
      G.FX.sparks(o.x,o.y-20,b.item.color,5,125)
    }
    if((q.left-=dt)<=0) b.bolt=null
  }
  function tick(p,dt) {
    const b=p.burst
    if(!b) return
    if(b.item.key==='seal') {
      b.refill=Math.max(0,b.refill-dt)
      const a=p.steering
      if(a!=null) {
        if(b.angle==null) b.angle=a
        else if(G.BossTrials.turn(b.angle,a)) {
          b.angle=a
          if(!b.blocks && b.refill<1e-8) {
            b.blocks=1
            trace(b,'wave',p,p,60)
            G.Audio.rite(227,'quarter0')
          }
        }
      }
    }
    if(b.prev) trail(p,b,dt)
    if(b.item.key==='rivet') pierce(p,b,dt)
    if(b.last) travel(p,b,dt)
    b.art=b.art.filter(f=>(f.age+=dt)<.4)
    if(!b.item.period || b.next>1e-8) return
    if(b.item.key==='quake' && !p.motion.x && !p.motion.y) {b.next=0;return}
    b.next+=b.item.period
    pulse(p,b)
  }
  function advance(p,dt) {
    if(!p.burst) return
    const b=p.burst
    b.next-=dt
    if(b.item.key==='foil' && b.next<1e-8) {
      b.next+=1
      const h=b.lastHit
      b.lastHit=null
      const target=h && G.Projectiles.nearest(G.EnemyMgr.list,h.x,h.y,275,new Set([h.e]))
      if(target) {
        trace(b,'foil',h,target)
        target.hurt(h.dealt*.7,b.item.color,0,0,0,{kind:'burst',area:true})
        G.Audio.rite(219,'glass')
      }
    }
    if((p.burst.left-=dt)<1e-8) clear(p,false)
  }
  return {lure,intercept,tooth,haste,onSlab,items,give,special,activate,clear,is,enemyRate,visible,absorb,onHit,onKill,tick,advance}
})()
