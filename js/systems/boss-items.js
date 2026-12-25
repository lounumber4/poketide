// One use per credited boss kill. Inventory and timers belong to the champion,
// never the persistent save, relic pool, or boss chest queue.
G.BossItems=(()=>{
  const items={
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
  function activate() {
    const {player:p,st,active}=G.Game
    if(!active || G.UI.screen!=='run' || !p?.heldBossItem || p.burst || st.over || st.puzzle ||
       p.dead || p.hp<=0 || document.querySelector('dialog[open],#dev-panel:not([hidden])')) return false
    const item=p.heldBossItem
    p.heldBossItem=null
    p.bossItemNotice=false
    if(st.toast===st.heldNotice) st.toastUntil=0
    p.burst={item,left:item.seconds,next:0,pulse:0,blocks:3,art:[],burns:new Set(),echoAt:0}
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
  const valid=e=>!e.dead && !e.retired && !e.submerged && e.hp>0
  const near=(p,r)=>G.EnemyMgr.queryCircle(p.x,p.y,r).filter(valid)
  function visible(p) {
    const {w,h}=G.Game.viewport(),st=G.Game.st
    return G.EnemyMgr.list.filter(e=>valid(e) && Math.abs(e.x-p.x-(st.panX||0))<=w/2+e.r &&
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
    if(!is(p,'halo')) return false
    if(G.Game.st.time<p.burst.blockUntil) return true
    if(!p.burst.blocks) return false
    p.burst.blocks--
    p.burst.blockUntil=G.Game.st.time+.36
    trace(p.burst,'wave',p,p,82)
    G.FX.callout(p.x,p.y-p.bodyH,'ABSORBED',p.burst.item.color)
    return true
  }
  function onHit(p,e,dealt,shot) {
    const b=p.burst
    if(!b || !dealt) return
    const key=b.item.key
    if(key==='solar') {
      trace(b,'wave',e,e,53)
      for(const foe of near(e,53)) if(foe!==e) strike(p,foe,.32)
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
  function pulse(p,b) {
    const {key,radius}=b.item
    b.pulse++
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
  function tick(p,dt) {
    const b=p.burst
    if(!b) return
    b.art=b.art.filter(f=>(f.age+=dt)<.4)
    if(!b.item.period || b.next>1e-8) return
    if(b.item.key==='quake' && !p.motion.x && !p.motion.y) {b.next=0;return}
    b.next+=b.item.period
    pulse(p,b)
  }
  function advance(p,dt) {
    if(!p.burst) return
    p.burst.next-=dt
    if((p.burst.left-=dt)<1e-8) clear(p,false)
  }
  return {items,give,activate,clear,is,enemyRate,visible,absorb,onHit,onKill,tick,advance}
})()
