// One simulation clock, one damage ledger and one foreground per run.
// Plans only commit a single stage at a time. Replacing it invalidates all
// callbacks belonging to the previous attack, even inside a damage callback.
G.Encounters=(()=>{
  const plans=new Map(), disabled=new Set()
  const profile=dex=>!disabled.has(dex) && G.Bosses[dex]?.encounter && G.EncounterProfiles[dex]
  const pos=({x,y})=>({x,y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const at=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d})
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
  const mix=(p,q,k)=>({x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k})
  const ordinary=e=>!e.dead && !e.submerged && !e.boss && !e.miniBoss && !e.elite &&
    !e.leader && !e.caller && !e.recruit && !e.returned && !e.fixture && !e.standard &&
    !e.carrier && !e.grave && !e.outrider && !e.summon
  function wipe(test=ordinary) {
    const victims=new Set(G.EnemyMgr.list.filter(e=>ordinary(e)&&test(e)))
    for(const e of victims) {
      e.intent=null
      e.die('#fff5ba',false)
    }
    for(const shot of G.Projectiles.all())
      if(!shot.friendly && victims.has(shot.source||shot.owner)) shot.life=0
    return victims.size
  }
  // Actor-local geometry and art, owner-local combat properties. Every write
  // to a status from a weapon, item or proc goes straight to the owner.
  function linked(owner,p) {
    const body={...pos(p),owner,anim:new G.Sprites.Animator(G.Sprites.bossKey(owner.dex),owner.scale),
      roleBadge:'',trailPoints:[],hurt:(...args)=>owner.hurt(...args),die:(...args)=>owner.die(...args)}
    return new Proxy(body,{
      get:(b,k)=>Object.hasOwn(b,k)?b[k]:owner[k],
      set(b,k,v){(Object.hasOwn(b,k)?b:owner)[k]=v;return true}
    })
  }
  function closest(e,x,y,eligible) {
    if(!e.bodies||e.encounter.parked) return !eligible||eligible(e)?e:null
    let best=null,d=Infinity
    for(const b of e.bodies) {
      const n=G.U.dist2(x,y,b.x,b.y)
      if(n<d && (!eligible||eligible(b))) {best=b;d=n}
    }
    return best
  }
  function holdCrowd(d) {
    for(const e of G.EnemyMgr.list) {
      if(e.dead||e.boss||e.fixture||e.recruit||e.standard||e.grave) continue
      if(dist(e,d.anchor)<d.radius+44) Object.assign(e,at(d.anchor,angle(d.anchor,e),d.radius+45))
      e.yielding=d.id
      e.intent=e.rush=e.wind=null
      e.vx=e.vy=0
    }
    for(const q of G.Projectiles.all()) if(!q.friendly && !q.boss) q.life=0
  }
  function acquire(d) {
    const {st,p}=d
    st.encounter=d
    // A displaced legacy caster stays targetable but cannot spend the new
    // foreground's three-zone budget. Start a fresh tell after handoff.
    for(const e of G.EnemyMgr.list) if(e.signature&&!e.dead&&!e.encounter) {
      if(e.dex===222) G.Cairns.dismiss(e)
      e.yieldBoss=d.id
      e.marks.length=0
      if(e.pools) e.pools.length=0
      e.dash=e.figure=e.pendingFan=null
      e.exposed=e.attacking=false
      e.shotTime=e.lock=0
      e.cool=.9
      for(const q of G.Projectiles.all()) if(q.boss===e) q.life=0
    }
    G.World.openArena(d.site)
    G.Hazards.clearCourt(d)
    if(!d.lock) return
    ;(st.spawnLocks??=new Set()).add(d.id)
    st.spawn=Math.max(0,st.spawn)
    st.formation=null
    st.enemyFields.length=0
    p.snag=null
    if(!d.plan.wipe||d.owner) holdCrowd(d)
    G.Combat.clearHostile()
  }
  function release(d) {
    const {st,p}=d
    d.stage=null
    d.generation++
    d.plan.dispose?.(d)
    d.hold=d.protect=0
    d.cage=d.push=null
    G.Audio.cancelBoss(d.id)
    if(st.encounter!==d) return
    st.encounter=null
    p.noRush=false
    for(const e of G.EnemyMgr.list) if(e.yieldBoss===d.id) delete e.yieldBoss
    G.World.closeArena(d.id,p)
    if(st.spawnLocks?.delete(d.id) && !st.spawnLocks.size) {
      for(const e of G.EnemyMgr.list) if(e.yielding===d.id) delete e.yielding
      st.spawnResume=st.time
      st.nextFlank=Math.max(st.nextFlank||0,st.time+5)
      st.nextFormation=Math.max(st.nextFormation,st.time+5)
    }
  }
  function park(st) {
    const d=st.encounter
    if(!d) return
    release(d)
    if(d.owner) {
      d.parked=true
      d.owner.exposed=false
      ;(st.parked??=[]).push(d)
    }
  }
  function resume(st) {
    if(st.encounter||st.landing||st.over) return
    while(st.parked?.length) {
      const d=st.parked.at(-1)
      if(G.EnemyMgr.list.some(e=>e.boss&&!e.dead&&!e.encounter)) return
      st.parked.pop()
      if(d.ended||d.owner.dead) continue
      d.parked=false
      d.relocate()
      return
    }
  }
  function dispose(e) {
    const d=e.encounter
    if(!d||d.ended) return
    d.ended=true
    if(!d.parked) release(d)
    else d.st.parked=d.st.parked.filter(a=>a!==d)
    for(const b of d.bodies) b.anim.dispose()
    e.bodies=null
    d.bodies=[]
  }
  function reset(st) {
    if(!st) return
    if(st.encounter?.owner) dispose(st.encounter.owner)
    else if(st.encounter) release(st.encounter)
    for(const e of G.EnemyMgr.list) if(e.encounter) dispose(e)
    st.parked=[]
    st.spawnLocks?.clear()
  }

  // Clamp every published destination to the usable practice floor.
  function fit(q,pad=32) {
    const b=G.Game.st.arena?.bounds
    if(!b) return pos(q)
    return {x:G.U.clamp(q.x,pad-b.x,b.x-pad),y:G.U.clamp(q.y,pad-b.y,b.y-pad)}
  }
  function contain(p) {
    const d=G.Game.st?.encounter
    if(!d?.cage||p!==d.p) return false
    const r=d.cage-p.r
    if(dist(p,d.anchor)<=r) return false
    Object.assign(p,at(d.anchor,angle(d.anchor,p),r))
    return true
  }
  class Encounter {
    constructor(site,p,profile,plan) {
      const st=G.Game.st
      st.serial=(st.serial||0)+1
      Object.assign(this,{id:st.serial,st,site,p,profile,plan,dex:site.dex,clock:0,index:0,generation:0,
        radius:404,anchor:pos(site),phase:1,bodies:[],lock:profile.tags.includes('spawn-lock')||!!plan.wipe,
        hover:profile.tags.includes('hover'),far:0,protect:0,hold:0})
    }
    // All linked feet share damage equally. Compute the combined meter
    // from their current fractions without granting extra encounter HP.
    health() {
      const n=this.bodies.length
      let hp=0,maxHp=0
      for(const b of this.bodies) if(!b.dead) {
        hp+=b.hp/n
        maxHp+=b.maxHp/n
      }
      return {hp,maxHp}
    }
    get rest(){return this.hover?'hover':'idle'}
    get second(){return this.phase===2}
    get first(){return this.second && this.plan.reverse?'b':'a'}
    get elapsed(){return this.owner?this.stage.elapsed:this.st.time-this.site.start}
    get k(){return G.U.clamp(this.elapsed/this.stage.duration,0,1)}
    get remaining(){return Math.max(0,this.stage.duration-this.elapsed)}
    pose(state) {this.poseState=state}
    sound(cue,impact=false) {
      G.Audio.playBossSfx(this.dex,cue,{owner:this.id,generation:this.generation,eventId:this.index,
        impact,x:this.owner?.x??this.site.x,run:this.st})
    }
    go(name,duration,pose,call,end,tick,zones=0) {
      this.stage={name,duration,elapsed:0,call,end,tick,zones}
      this.pose(pose)
      this.generation++
    }
    place() {
      const points=this.plan.layout(this)
      for(const [i,b] of this.bodies.entries()) Object.assign(b,points[i])
      this.points=points
    }
    enter(e) {
      e.pending=false
      this.owner=e
      e.encounter=this
      e.hover=this.hover
      e.resize(e.scale*([0,1,.74,.62][this.profile.bodyCount]))
      this.bodies=[e,...this.points.slice(1).map(p=>linked(e,p))]
      e.trailPoints=[]
      if(this.bodies.length>1) e.bodies=this.bodies
      this.place()
      this.paid=0;this.hitAt=-Infinity
      this.plan.enter(this)
      if(this.plan.wipe) holdCrowd(this)
      if(!this.stage || this.stage.name==='enter') this.ready()
    }
    ready() {
      const start=()=>this.begin(this.first)
      if(this.bodies.length>1) this.go('split',.32,'split',this.plan.ready,()=>this.go('ready',.58,this.rest,this.plan.ready,start))
      else this.go('ready',.9,this.rest,this.plan.ready,start)
    }
    begin(cue) {
      this.cue=cue
      this.index++
      this.paid=0
      this.hitAt=-Infinity
      this.owner.pattern=this.profile.sfxProfile[cue].action
      this.plan[cue](this)
      this.sound(cue)
    }
    gap(call='',tick) {
      const next=this.cue==='a'?'b':'a'
      this.go('gap',this.profile.gaps[this.cue==='a'?0:1],this.rest,call,()=>this.begin(next),tick)
    }
    solve() {
      this.owner.exposed=true
      this.plan.solve?.(this)
      this.go('exposed',this.profile.exposed,'exposed','EXPOSED +50%',()=>{
        this.owner.exposed=false
        if(this.pending) this.burst()
        else this.go('recover',.5,this.rest,'',()=>this.begin(this.first))
      })
      this.sound('break')
    }
    shift() {
      const e=this.owner
      if(this.second || e.dead || e.hp>e.maxHp*.5) return
      this.phase=e.phase=2
      e.rageAt=e.age
      this.push=null
      if(this.parked||e.exposed) this.pending=true
      else this.burst()
    }
    burst() {
      this.pending=false
      this.hold=0
      this.plan.transform?.(this)
      this.go('phase2_burst',.75,'phase2_burst',this.profile.sfxProfile.phase2.action.toUpperCase(),()=>this.begin(this.first))
      this.sound('phase2')
    }
    hit(light=false,landing=false) {
      if(this.ended||this.clock-this.hitAt<.8-1e-9) return
      this.hitAt=this.clock
      const p=this.p,hp=p.hp,cap=p.maxHp*(landing?(light?.1:.18):(light?.16:.32))
      const loss=landing?Math.min(cap,hp-1):Math.min(cap,p.maxHp*.36-this.paid)
      if(loss<=0) return
      const landed=p.hurt(landing?cap:this.owner.damage*(light?.44:.76),null,landing?this.site:this.owner,loss)
      if(landed && !landing) this.paid+=Math.max(0,hp-p.hp)
      return landed
    }
    relocate() {
      this.far=0
      this.owner.exposed=false
      this.plan.dispose?.(this)
      this.aim=null
      this.anchor=fit(this.p,154)
      Object.assign(this.site,this.anchor)
      acquire(this)
      this.points=this.plan.layout(this)
      this.go('relocate',1.6,'enter','NEW POSITION',()=>{
        this.place()
        this.plan.restore?.(this)
        if(this.pending) this.burst()
        else this.ready()
      })
    }
    update(dt) {
      if(this.parked||this.ended||!this.stage) return
      this.clock+=dt
      this.protect=Math.max(0,this.protect-dt)
      this.hold=this.hold>dt+1e-9?this.hold-dt:0
      if(this.owner) {
        const away=dist(this.p,this.anchor)>350&&this.bodies.every(b=>dist(this.p,b)>350)
        this.far=away?this.far+dt:0
        if(this.far>=1.25&&!this.owner.exposed&&this.stage.name!=='relocate') return this.relocate()
        if(this.push) {
          const delta=Math.min(dt,this.push.left)
          const q=at(this.p,this.push.a,300*delta)
          if(!G.Hazards.zones.some(z=>dist(q,z)<z.r+this.p.r)) G.World.move(this.p,q.x-this.p.x,q.y-this.p.y)
          if((this.push.left-=delta)<=1e-9) this.push=null
        }
        for(const b of this.bodies) {
          if(b!==this.owner) b.anim.update(dt)
          b.anim.dir=G.Sprites.dirFromAngle(this.aim??angle(b,this.p))
          if(this.clock>=(b.nextSample||0)) {
            const samples=b.trailPoints
            const q=samples.length<3?{}:samples.shift()
            q.x=b.x;q.y=b.y;samples.push(q)
          }
        }
        if(this.clock>=(this.owner.nextSample||0)) this.owner.nextSample=this.clock+.05
      }
      this.plan.tick?.(this)
      const s=this.stage
      s.elapsed+=dt
      s.tick?.(this.k,dt)
      if(this.stage===s && s.elapsed+1e-9>=s.duration) s.end?.()
    }
  }
  function preview(site,p,now) {
    const data=profile(site.dex),plan=data&&plans.get(data.plan)
    if(!plan) return
    const duration=data.warning
    const center=fit(p,plan.pad??154)
    Object.assign(site,center,{start:now,at:now+duration,duration,center,clearance:404,r:404,bossLanding:true})
    const d=site.encounter=new Encounter(site,p,data,plan)
    site.encounterId=d.id
    d.points=plan.layout(d)
    site.preview=d.points.map(q=>({...q,anim:new G.Sprites.Animator(G.Sprites.bossKey(site.dex),
      (d.st.arena?2:3)*[0,1,.74,.62][data.bodyCount])}))
    d.go('enter',duration,'enter',plan.call)
    acquire(d)
    d.sound('enter')
    d.announced=G.Game.active
    return site
  }
  // Sample voluntary intent before currents, knockback, auto-rush or roots.
  function input(p,axis,dt) {
    const len=Math.hypot(...axis)
    const moving=len>(p.walking?.16:.24)
    p.switchTime=moving===!!p.walking?0:(p.switchTime||0)+dt
    if(p.switchTime>=.08) p.walking=moving
    if(moving) p.heading=Math.atan2(axis[1],axis[0])
    p.walkX=p.walkY=0
    const d=G.Game.st.encounter
    p.noRush=d && (d.hold>0||d.protect>0||d.plan.noRush?.(d))
    if(p.noRush) {p.rush=null;p.vx=p.vy=0}
    if(d?.hold>0) return [0,0]
    return axis
  }
  function walked(p,x,y,dt) {
    p.walkX=p.x-x;p.walkY=p.y-y
    const t=G.Game.st.time,h=p.footsteps??=[]
    if(!h.length||t-h.at(-1).t>=1/30-1e-8) {
      h.push({t,x:p.walkX/(dt||1),y:p.walkY/(dt||1)})
      if(h.length>61) h.shift()
    }
  }
  function forecast(p) {
    const h=p.footsteps?.filter(q=>G.Game.st.time-q.t<=.25)
    if(!h?.length) return pos(p)
    const x=h.reduce((v,q)=>v+q.x,0)/h.length,y=h.reduce((v,q)=>v+q.y,0)/h.length
    return fit(at(p,Math.atan2(y,x),Math.min(96,Math.hypot(x,y)*.55)),44)
  }
  return {register:(name,plan)=>plans.set(name,plan),profile,disabled,preview,park,resume,dispose,reset,contain,
    closest,ordinary,wipe,input,walked,forecast,pos,at,angle,mix,dist,fit}
})()
