// Rehearsals own the battlefield between the picker and Game.start. Each
// scene gets a fresh player so Next is safe even in the middle of a cast.
G.PlaneDemo=(()=>{
  const kits={
    longbow:{
      attack:'Pierce the nearest foe and everyone lined up behind it.',
      trait:'Long reach · 40% less contact damage',
      upgrade:'Briar volley',effect:'Arrows split on impact. Every fifth shot roots a crowd.',
      evolution:'Homing arrows heal on hit and leave rooting vines.'
    },
    breath:{
      attack:'Three pulses aim at the biggest group and burn foes for 3s.',
      trait:'15% more damage · 60% less contact damage',
      upgrade:'Burning ground',effect:'A wider, longer blast leaves fire on the ground.',
      evolution:'Five pulses sweep the pack and leave magma trails.'
    },
    scythe:{
      attack:'Sweep a wide arc and drain life from each foe you hit.',
      trait:'Life drain · Harvest a soul with each kill',
      upgrade:'Soul harvest',effect:'Kills raise orbiting wisps. Six souls trigger a bone nova.',
      evolution:'Throw a spectral blade. Gathered souls burst on its return.'
    },
    sword:{
      attack:'Sweep toward the nearest foe and push the pack back.',
      trait:'Block one hit every 6s · 12% less contact damage',
      upgrade:'Sunwheel Cleave',effect:'Double Slash adds a backhand. Every third swing hits all around.',
      evolution:'Piercing sword waves and blade hits can grant a brief ward.'
    },
    channel:{
      attack:'Lock onto one foe. The beam chills it and hits harder over time.',
      trait:'Chill slows foes · Blink near danger',
      upgrade:'Forked beam',effect:'Chain to a second foe and freeze the first at full charge.',
      evolution:'Reach farther with three beams that freeze at full charge.'
    }
  }
  // The second scene visits the Outer ring. These are actual members of
  // each plane's pool, running their own windups and attack geometry.
  const routes={
    plains:{
      terrain:'Sunken Sands',tip:'Skirt the pillars. Quicksand pulls you in and drains HP.',
      foe:126,warning:'Step off glowing cracks and sidestep the rider’s charge.'
    },
    tides:{
      terrain:'Rising tide',tip:'Deep water slows movement and attacks. Recover air on sandbars or rocks.',
      foe:149,warning:'Currents push or pull. Keep your distance. The Selkie leaps without warning.'
    },
    bog:{
      terrain:'Mire Grasp',tip:'Dodge venomous hands and sidestep the sweep of waking trees.',
      foe:168,warning:'Avoid erupting vents. Webs slow you and drain life at the center.'
    },
    peaks:{
      terrain:'Cinderfall',tip:'Weave past obsidian spires. Leave marked circles before lava lands.',
      foe:185,warning:'Dodge the curved roll and stay off the fissure between vents.'
    },
    wilds:{
      terrain:'Thorn gates',tip:'When trees close in, steer into a thorn gate to cut it open.',
      foe:205,warning:'Dodge root lines and brambles. The slam leaves a second ring.'
    }
  }
  const still=[0,0],right=[1,0]
  const distance=p=>Math.hypot(p.x,p.y)
  // Browser-local, account-scoped flags, independent of the synced save.
  // Consume both on exit (even Skip), never on an interrupted page load.
  const memory=new Map()
  const key=()=>'manatide.demo.v1.'+(G.DevMode.sandbox?'sandbox':G.Auth?.getUser()?.id??'guest')
  function seen() {
    const data=G.DB.read(key())??memory.get(key())
    return new Set(Array.isArray(data)?data.filter(x=>typeof x==='string'):[])
  }
  const tags=(dex,plane)=>['champion:'+dex,'plane:'+plane.id]

  class Dummy extends G.Enemy {
    constructor(dex,x,y,hp=650) {
      super(G.getCreature(dex),x,y,{hp,dmg:0,xp:0})
      this.home={x,y}
      this.opacity=1
      this.speed=0
      this.cool=Infinity
      this.anim.dir=G.Sprites.dirFromAngle(Math.atan2(G.Game.player.y-y,G.Game.player.x-x))
    }
    die(color) {
      if(this.dead) return
      // Keep the hit, faint and soul effects. Never run the reward path.
      super.die(color,false)
      G.Signatures.onKill(G.Game.player,this)
    }
    draw(c) {
      if(this.opacity===1 || G.Settings.get('reduceMotion')) return super.draw(c)
      c.save()
      c.globalAlpha*=this.opacity
      super.draw(c)
      c.restore()
    }
  }
  function target(dex,x,y,hp) {
    const e=new Dummy(dex,x,y,hp)
    G.EnemyMgr.list.push(e)
    return e
  }
  function pack(p,plane,positions,hp) {
    const dex=G.Enemies.enemies[plane.id].rings[0][0]
    for(const [x,y] of positions) target(dex,p.x+x,p.y+y,hp)
  }
  function attack(p,plane,beat) {
    const m=p.signature
    if(beat!=='attack') {
      G.Moves.levelUp(m)
      G.Moves.levelUp(m)
      if(beat==='evolve') {
        G.RunItems.add(p,p.creature.relics[0].id)
        G.LevelUp.evolution(p,{bossChests:2,rewards:['preview']}).apply()
      }
    }
    let group=[[70,0],[106,-38],[116,37]]
    if(m.kind==='longbow') {
      group=beat==='attack'?[[56,0],[105,0],[154,0]]:[[60,0],[138,-23],[138,23]]
    } else if(m.kind==='scythe') {
      p.hp=p.maxHp*.65
      if(beat!=='attack') {
        pack(p,plane,[[49,-55],[50,56],[90,-16],[96,18],[18,-82],[20,85]],4)
        group=[[72,0]]
      }
    } else {
      if(m.kind==='breath') group.push([-53,16])
      if(m.kind==='sword' && beat==='upgrade') group.push([-76,12])
    }
    // Stagger deaths so volleys and chains usually have a live target.
    const dex=G.Enemies.enemies[plane.id].rings[0][0]
    group.forEach(([x,y],i)=>target(dex,p.x+x,p.y+y,108+i*48))
  }
  function replenish(dt) {
    // Keep the formation in reach after knockback. Replace each fainted
    // target in its own slot without interrupting casts or clearing shots.
    const list=G.EnemyMgr.list
    for(const [i,e] of list.entries()) {
      const {x,y}=e.home
      if(e.dead) {
        e.opacity=G.U.clamp((.5-(e.fade||0))/.15,0,1)
        // The first soul harvest has one-hit targets. Give later waves
        // enough health to survive the previous nova's follow-up hits.
        if(e.fade>=.5) {
          list[i]=new Dummy(e.dex,x,y,Math.max(80,e.maxHp))
          list[i].opacity=.2
        }
      } else {
        if(e.opacity<1) e.opacity=Math.min(1,e.opacity+dt/.15)
        e.x=G.U.damp(e.x,x,3,dt)
        e.y=G.U.damp(e.y,y,3,dt)
      }
    }
  }
  function terrain(p,st) {
    const id=st.plane.id
    if(id==='tides') {
      p.x=44
      p.y=40
      pack(p,st.plane,[[79,96]])
    } else if(id==='wilds') {
      p.x=p.y=16
      // Lead into the first growth / lava volley on each replay.
      G.Environment.update(3.8,p,st,still)
    } else if(id==='peaks') {
      p.x=95
      G.Environment.update(2.35,p,st,still)
    } else {
      const cap=G.Routes.nearby(0,0,220).find(b=>b.x>180 && ['corrupt','pillar'].includes(b.kind))
      p.x=cap.x-95
      p.y=cap.y
      G.Hazards.zone(p,p.x-12,p.y,62,10,st.plane.color.toLowerCase())
    }
  }
  function walk(p,id,t) {
    switch(id) {
      case 'tides':return p.y<159?[0,.58]:still
      case 'wilds':return t>.6 && p.x<184?right:still
      case 'peaks':return t>1.04 && p.x>5?[-1,0]:still
      case 'bog':return t>.38 && t<1.08?[0,-1]:still
      case 'plains':return t>2 && p.x>0?[-1,0]:still
    }
  }
  function outer(p,st,route) {
    p.x=(G.Enemies.RINGS[2].from-1)*G.Chests.levelSize+250
    G.World.openArena({x:p.x,y:0,r:145})
    G.EnemyMechanics.fields(st,p,0)
    if(st.plane.id==='tides') G.Shoals.tick(st,p,0)
    const sky=st.plains||st.shoals||st.fen||st.peaks||st.forest
    sky.next=.2
    const foe=target(route.foe,p.x+124,34)
    foe.resize(1.15)
    foe.cool=1.46
  }
  function wilderness(p,st) {
    const boundary=G.Realm.threshold*G.Chests.levelSize
    p.x=boundary-62
    // Frame the wider boss on the left and the smaller chest on the right.
    st.panX=boundary-12-p.x
    G.World.openArena({x:boundary,y:0,r:150})
    const x=boundary+94
    G.Chests.active.push({x,y:28,dist:Math.hypot(x,28),sealed:true,tier:G.Chests.zoneForDistance(x)})
    const dex=G.Enemies.enemies[st.plane.id].bosses[0][0]
    const boss=target(dex,boundary-84,-15)
    boss.anim=new G.Sprites.Animator(G.Sprites.bossKey(dex))
    boss.resize(1.8)
    boss.anim.dir=G.Sprites.dirFromAngle(0)
  }
  return class PlaneDemo {
    static needed(dex,plane) {
      const known=seen()
      return tags(dex,plane).some(tag=>!known.has(tag))
    }
    constructor(dex,plane,launch) {
      this.dex=dex
      this.plane=plane
      this.launch=launch
      const c=this.hero=G.getCreature(dex),m=c.signature
      const kit=kits[m.kind],route=this.route=routes[plane.id]
      // There is no universal dash binding. Preview only a learnable
      // charge, automatic Blink, or ordinary steering as appropriate.
      this.dash=G.Moves.poolFor(c).find(s=>s.kind==='dash')
      const move=this.dash?
        {title:this.dash.name,text:'Learn this dash to charge through a pack and push foes aside.',action:'Dash',key:'Space'}:
        m.kind==='channel'?
        {title:'Blink',text:'Move near a foe to blink in your travel direction every 5s.',action:'Blink',key:'D'}:
        {title:'Dodge',text:'Step out of the circle. Standing still draws more hazards.',action:'Move',key:'D'}
      const depth=G.Enemies.RINGS[2].from
      const abilities=[
        {id:'attack',step:'Attack',label:'Auto attack',title:m.name,text:kit.attack,hint:kit.trait},
        {id:'upgrade',label:'Tier 3',title:kit.upgrade,text:kit.effect,hint:m.name+'  ·  Tier 3'},
        {id:'evolve',headroom:224,label:'Evolution',title:m.evolution.name,text:kit.evolution,
          hint:'Tier 3 + '+c.relics[0].name+' · Boss chest 2+'},
        {id:'move',resetAfter:1.1,step:move.action,label:'Movement',...move},
        {id:'ult',resetAfter:1.45,label:'Ultimate',title:c.ultimate.name,text:c.ultimate.desc,action:'Ultimate',key:'F'}
      ]
      const mechanics=[
        {id:'terrain',resetAfter:3.85,label:'Terrain',title:route.terrain,text:route.tip,hint:plane.blessing.name+' · '+plane.blessing.desc},
        {id:'outer',resetAfter:3.5,step:'Outer',label:'Depth Lv. '+depth,title:G.getCreature(route.foe).name,text:route.warning,
          hint:'Move outward for tougher foes and richer rewards.'},
        {id:'wild',resetAfter:3.8,headroom:196,step:'Depth',label:'Depth & rewards',title:'Wilderness · '+G.Realm.label,
          text:'Spend Soul Orbs at chests. Stop to solve sealed ones. Bosses drop free chests.'}
      ]
      this.beats=[...abilities,...mechanics]
      this.sections=[
        {id:'abilities',label:'Champion Abilities',start:0,end:abilities.length},
        {id:'plane',label:'Plane Mechanics',start:abilities.length,end:this.beats.length}
      ]
      this.confirmed=new Set()
      this.select(0)
    }
    get beat(){return this.beats[this.index]}
    get section(){return this.sections.find(s=>this.index<s.end)}
    viewport() {
      // Allow extra height for the boss and stacked evolution callouts.
      const {top,bottom}=this.stage||{top:0,bottom:innerHeight}
      const above=this.beat.headroom??166,below=114
      const scale=Math.min(innerWidth/380,innerHeight/410,Math.max(innerWidth/690,innerHeight/680),
        Math.max(.5,(bottom-top)/(above+below)))
      const w=Math.round(innerWidth/scale),h=Math.round(innerHeight/scale)
      return {w,h,panY:(innerHeight-top-bottom)/(2*scale)+(below-above)/2}
    }
    finish() {
      if(this.done || G.Game.st.demo!==this) return
      this.done=true
      const data=[...new Set([...seen(),...tags(this.dex,this.plane)])]
      // Dev Mode suppresses disk writes. Remember the lesson for this page.
      memory.set(key(),data)
      G.DB.write(key(),data)
      this.launch()
    }
    next() {
      if(this.done) return
      this.confirmed.add(this.index)
      if(this.index===this.beats.length-1) return this.finish()
      this.select(this.index+1)
    }
    select(index) {
      if(this.done || !this.beats[index] || this.index===index) return
      this.index=index
      // Browsing remembers a position in each section without confirming it.
      this.section.current=index
      this.fired=false
      this.restart()
    }
    restart() {
      this.waiting=!!this.beat.action
      G.Game.preview(this)
      const {player:p,st}=G.Game,{id}=this.beat
      p.hurt=()=>false
      p.sandTick=()=>{}
      st.panX=32
      if(id==='move') {
        p.signature.t=Infinity
        if(this.dash) {
          G.Moves.learn(p,this.dash)
          pack(p,this.plane,[[55,0],[90,23],[106,-24]])
        } else if(p.signature.kind==='channel') pack(p,this.plane,[[-52,0]])
        else G.Hazards.zone(p,0,0,58,0,null,.75)
      } else if(id==='ult') {
        p.signature.t=Infinity
        p.ultimate.charge=1
        if(p.signature.kind==='scythe') p.hp=p.maxHp*.65
        pack(p,this.plane,[[66,0],[112,-35],[116,37],[22,-72],[-84,20]],220)
      } else if(id==='terrain') terrain(p,st)
      else if(id==='outer') outer(p,st,this.route)
      else if(id==='wild') wilderness(p,st)
      else attack(p,this.plane,id)
    }
    fire(axis=right) {
      if(this.done || !this.waiting) return
      this.waiting=false
      this.fired=true
      this.direction=axis
    }
    tick(dt) {
      if(this.done) return
      const {player:p,st}=G.Game,{id,resetAfter}=this.beat
      if(this.waiting) {
        // Keep the actors alive without spending the charge or warning clock.
        if(!G.Settings.get('reduceMotion')) {
          p.anim.update(dt)
          for(const e of G.EnemyMgr.list) e.anim.update(dt)
        }
        return
      }
      const before=st.time
      st.time+=dt
      const t=st.time
      let axis=still
      if(id==='terrain') axis=walk(p,this.plane.id,t)
      if(id==='move' && !this.dash && t<(p.signature.kind==='channel'?.12:.59)) axis=this.direction
      if(id==='wild' && p.x<G.Realm.threshold*G.Chests.levelSize+10) axis=[.46,0]
      const previousX=p.x
      p.update(dt,axis)
      // Keep the Depth camera fixed while the champion crosses the boundary.
      if(id==='wild') st.panX+=previousX-p.x
      if(id==='terrain') {
        G.Environment.update(dt,p,st,axis)
        if(st.plane.id==='plains' || st.plane.id==='bog') G.Hazards.update(dt,p,st)
      } else if(id==='outer') {
        G.EnemyMechanics.fields(st,p,dt)
        if(st.plane.id==='tides') G.Environment.update(dt,p,st,axis)
      } else if(id==='move' && !this.dash) G.Hazards.update(dt,p,st)
      for(const e of G.EnemyMgr.list) {
        if(id==='wild') e.anim.update(dt)
        else e.update(dt,p)
      }
      // Give the auto-caster exactly one opening for the prompted dash
      // and ultimate. Player.update carries a committed charge to its end.
      if(id!=='wild' && id!=='outer' && (id!=='move' || !before)) {
        if(id!=='ult' || before) p.ultimate.charge=0
        if(id==='upgrade' && p.signature.kind==='sword' && before<.6 && t>=.6) G.Signatures.block(p)
        G.Combat.tick(dt,p)
      }
      if(!resetAfter) replenish(dt)
      else G.EnemyMgr.list=G.EnemyMgr.list.filter(e=>!e.dead || (e.fade||0)<.65)
      if(st.shoals) {
        G.Shoals.wade(p,dt)
        for(const e of G.EnemyMgr.list) G.Shoals.wade(e,dt)
      }
      G.FX.tick(dt)
      // Re-arm the prompt or replay the same route. Only input changes steps.
      if(resetAfter && t>=resetAfter) this.restart()
    }
    reading() {
      const p=G.Game.player,{id,hint}=this.beat
      if(id==='move') {
        if(this.waiting) return this.dash?'Try it here · Charges fire automatically in runs':'Steer with WASD, arrows or drag'
        return this.beat.action+' · Try again when ready'
      }
      if(id==='ult') return this.waiting?'Damage charges Ult · Fires automatically in range during runs':this.beat.title+' released'
      if(id==='terrain' && p.water) {
        return p.water+' · Attack speed '+Math.round(p.attackRate*100)+'% · Air '+Math.round(100-p.drowning*100)+'%'
      }
      if(id==='wild') {
        const level=G.Chests.depthLevel(distance(p))
        return 'Depth Lv. '+level+' · '+(G.Realm.isWilderness(level)?'Puzzle chests unlocked':'Move outward')
      }
      return hint
    }
  }
})()
