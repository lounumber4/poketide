import {browser} from './browser.mjs'

// Run synchronously in the production loop. No browser frames can slip
// between the last safe step, the impact step and the first step of recovery.
function scenarios() {
  const {Game:game,Hazards:h,UI,Regions}=G
  const dt=1/60, idle=[0,0], east=[1,0]
  const check=(ok,why)=>{if(!ok) throw Error(why)}
  const close=(a,b)=>check(Math.abs(a-b)<1e-7,a+' != '+b)
  const frames=(n,axis=idle)=>{for(let i=0;i<n;i++) game.tick(dt,axis)}
  const random=Math.random
  let seed=773
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const slowest=G.STARTERS.map(c=>new G.Player(c.dex,Regions.BY.plains))
    .sort((a,b)=>a.creature.spd*a.S.spd-b.creature.spd*b.S.spd)[0]
  function start(plane=Regions.BY.plains) {
    game.start(slowest.dex,plane)
    game.st.spawn=game.st.nextFormation=99e3
    const p=game.player
    p.moves=[]
    p.S.dodge=p.S.regen=0
    check(!p.snag && !p.snagImmune && !p.sandTime && !p.chill &&
      !h.campTime && !h.zones.length && !h.aftermath.length,'dirty restart')
    return p
  }
  function hit(p,key,x=p.x) {
    h.zone(p,x,p.y,65,10,key,0)
    game.tick(0,idle)
  }
  // Inspect the actual transformed Canvas path used by the renderer.
  const canvas=document.createElement('canvas')
  canvas.width=400; canvas.height=480
  const c=canvas.getContext('2d')
  function boundary(z) {
    const arcs=[],arc=c.arc
    c.arc=function(x,y,r,a,b) {
      const m=this.getTransform()
      arcs.push([m.a,m.b,m.c,m.d,x+m.e,y+m.f,r,a,b])
      arc.apply(this,arguments)
    }
    try { h.draw(c) } finally { c.arc=arc }
    if(z.elapsed==null) {
      if(!z.planeHazard) {
        const early=pixels(z,false)
        z.age=z.wind/2
        check(pixels(z,false)!==early,'static zoner projectile')
        z.age=0
      }
      check(!arcs.length,'pre-impact ring '+z.key)
      return
    }
    const expected=[1,0,0,1,Math.fround(z.x),Math.fround(z.y),z.r,0,Math.PI*2]
    check(arcs.length && arcs[0].every((v,i)=>Math.abs(v-expected[i])<1e-7),
      'wrong boundary '+z.key+' '+arcs[0]+' expected '+expected)
  }
  function pixels(z,reduced) {
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,400,480)
    c.translate(200-z.x,340-z.y)
    G.HazardArt.paint(c,z,reduced)
    c.resetTransform()
    return canvas.toDataURL()
  }
  try {
    for(const plane of Regions.ALL) {
      const key=plane.color.toLowerCase()
      for(const [r,steps] of [[65,78],[57,78],[60,81],[56,81]]) for(const outside of [0,.01]) {
        const p=start(plane),hp=p.hp
        h.zone(p,-r-outside,0,r,10,key,steps*dt)
        const z=h.zones[0]
        check(z.planeHazard && z.key===key,'enemy tag on '+key)
        frames(steps-1)
        check(p.hp===hp && !h.aftermath.length && h.zones[0]===z,'early '+key)
        boundary(z)
        frames(1)
        close(hp-p.hp,outside?0:10*G.Stats.taken(p.S))
        check(!h.zones.length && h.aftermath[0]===z && z.elapsed===0,'impact '+key)
        if(key==='w') boundary(z)
        if(outside) check(!p.snag && !p.chill && !p.venom && !p.vx,'outside secondary effect')
        else {
          if(key==='u') close(p.chill,1.1)
          if(key==='r') close(p.vx,170)
          if(key==='b') {close(p.venom,1.6);close(p.venomRate,1.6)}
        }
      }
      const p=start(plane)
      h.zone(p,0,0,65,10,key)
      const z=h.zones[0]
      frames(10)
      const early=pixels(z,false),still=pixels(z,true)
      frames(55)
      check(early!==pixels(z,false) && still===pixels(z,true),'wind motion '+key)
      frames(13)
      const burst=pixels(z,false)
      check(burst!==early && still!==pixels(z,true),'impact artwork '+key)
      const duration={w:180,u:51,b:60,r:72,g:60}[key]
      frames(duration-1)
      check(h.aftermath.includes(z) && pixels(z,false)!==burst,'aftermath '+key)
      frames(1)
      check(!h.aftermath.includes(z),'expired '+key)
    }

    let p=start()
    const speed=p.creature.spd*p.S.spd*1.68
    close(speed,168) // Rhogar remains the slowest starter at 100 base speed.
    for(const [key,length,factor] of [['g',39,.28],['b',27,.65]]) {
      p=start()
      p.chill=2
      hit(p,key,key==='b'?-30:0)
      close(p.snag.left,length*dt)
      frames(1,east)
      close(p.motion.x,speed*factor-(key==='b'?24:0))
      frames(length-2)
      check(p.snag && !p.snagImmune,'short snag')
      frames(1)
      check(!p.snag,'long snag')
      close(p.snagImmune,1.6)
      close(p.chill,2-length*dt)
      const hp=p.hp
      p.invuln=0
      hit(p,key==='b'?'g':'b')
      check(!p.snag && p.hp<hp,'shared immunity must only block the grab')
      frames(1,east)
      close(p.motion.x,speed*.68)
      // Leave the camp anchor so its 2.2 s warning doesn't release the new grab.
      frames(40,east)
      frames(54)
      check(p.snagImmune>0,'immunity ended early')
      frames(1)
      hit(p,key)
      check(p.snag,'immunity failed to expire')
      p=start()
      p.S.dodge=1
      hit(p,key)
      check(!p.snag && !p.venom,'grabbed after dodge')
    }
    p=start()
    hit(p,'g')
    h.zone(p,0,0,65,10,'b',.65)
    frames(1,east)
    close(p.motion.x,speed)
    check(!p.snag && p.snagImmune,'failed to release for a second warning')
    frames(38,east)
    check(p.x>65 && !p.venom,'second hit unavoidable')

    // Exercise the legacy Plains landing, which retains sand and both world
    // bars. The normal-run encounters also retain hazards.
    for(const dex of [220]) G.Encounters.disabled.add(dex)
    // Trigger the real encounter clock mid-grab, then try another grab.
    for(const key of ['g','b']) {
      p=start()
      hit(p,key)
      check(p.snag?.zone.key===key,'missing initial grab '+key)
      game.st.time=G.Enemies.BOSS_SLOTS[0].at-dt
      frames(1)
      check(game.st.landing && game.st.spawnPace===1,'no boss warning')
      frames(1,east)
      close(p.motion.x,speed*(key==='g'?.28:.65))
      check(p.snag && !p.snagImmune,'existing grab during landing '+key)
      frames(138,east)
      check(!p.snagImmune && !p.venom && game.st.landing,'landing must outlast immunity')
      hit(p,'b')
      check(p.snag && p.venom,'poison and grab during landing')
      frames(41,east)
      check(!game.st.landing && p.x>150 && !p.dead,'boss escape')
    }

    // Draw both world bars in the same frame as the portrait HUD.
    frames(120)
    const boss=G.EnemyMgr.list.find(e=>e.signature && !e.dead)
    const foe=G.Spawner.spawn(p.x+110,p.y+110,2,true)
    boss.hurt(boss.maxHp*.1)
    foe.hurt(foe.maxHp*.5)
    const field=document.querySelector('#field').getContext('2d')
    const fill=field.fillRect,bars=[]
    field.fillRect=function(x,y,w,h) {
      if(h===8) bars.push([this.fillStyle,x,y,w])
      fill.apply(this,arguments)
    }
    try { game.draw() } finally { field.fillRect=fill }
    const bar=(color,x,y,w)=>bars.some(([c,u,v,n])=>c===color && u===x && v===y && n===w)
    const x=Math.round(foe.x)-23,y=foe.barY(),w=Math.round(boss.r*2.4)
    check(bar('#fff3ce',x,y,46) && bar('#f34c65',x,y,23),'regular HP and cream trail')
    check(bar(G.BossEffects.hue(boss),Math.round(boss.x-w/2),Math.round(boss.y+(boss.wheel?171:boss.r+7)),
      Math.round(w*boss.hp/boss.maxHp)),'boss world HP')
    const panel=document.querySelector('.boss-hud:not(.countdown)')
    check(panel?.querySelector('.boss-track').offsetWidth>0,'missing boss HUD')
    close(parseFloat(panel.style.getPropertyValue('--life')),100*boss.hp/boss.maxHp)

    p=start()
    hit(p,'w')
    let escape=0
    while(p.x<=65 && escape<60) {frames(1,east);escape++}
    check(escape<45 && !p.sandTime,'slowest starter trapped or ticked')
    frames(1,east)
    close(p.motion.x,speed)
    p=start()
    hit(p,'w',-30)
    hit(p,'w',-30)
    frames(1,east)
    close(p.motion.x,speed*.8-14)
    p.chill=1
    frames(1,east)
    close(p.motion.x,speed*.68-14)
    game.st.time=G.Enemies.BOSS_SLOTS[0].at-dt
    frames(1)
    check(game.st.landing && h.aftermath.length,'no sand under countdown')
    frames(1,east)
    close(p.motion.x,speed*.68-14)
    frames(65)
    frames(1,east)
    check(game.st.landing && p.sandTime>0 && h.aftermath[0].elapsed>1,'left the patch during countdown')
    for(const dex of [220]) G.Encounters.disabled.delete(dex)
    close(p.motion.x,speed*.8-14)
    p=start()
    hit(p,'w')
    hit(p,'w')
    const hp=p.hp
    for(let i=0;i<3;i++) {
      frames(44)
      close(hp-p.hp,i*G.Stats.taken(p.S))
      frames(1)
      close(hp-p.hp,(i+1)*G.Stats.taken(p.S))
      check(!p.invuln,'damage tick shields other attacks')
    }
    frames(45)
    close(hp-p.hp,3*G.Stats.taken(p.S))
    check(!h.aftermath.length && !p.sandTime,'expired patch still active')
    p=start()
    hit(p,'w')
    p.hp=1.1
    frames(45)
    close(p.hp,1)

    p=start()
    const zoner=new G.Enemy(G.getCreature(21),145,0,G.Enemies.TIERS[2])
    zoner.special(p,145,Math.PI)
    const z=h.zones[0]
    check(!z.planeHazard && z.theme.name==='Danger' && z.theme.color==='#ff3b4f' && z.r===62,'zoner')
    boundary(z)
    frames(78)
    check(p.hp<p.maxHp && !p.snag && !h.aftermath.length && !h.zones.length,'zoner aftermath')

    p=start()
    hit(p,'w')
    p.invuln=0
    hit(p,'g')
    h.zone(p,200,0,60,10,'r')
    frames(4)
    const state=()=>JSON.stringify([game.st.time,p.x,p.hp,p.snag,p.snagImmune,p.sandTime,h.zones,h.aftermath])
    const bossChest=()=>{game.st.rewards.push('Sentinel');game.tick(0,[0,0])}
    for(const open of [UI.pause,UI.level,bossChest,UI.menu]) {
      const before=state()
      open()
      check(!game.active,'active in menu')
      frames(240,east)
      check(state()===before,'hazard advanced in '+UI.screen)
      UI.resume()
    }
    frames(1)
    check(p.sandTime>0 && p.snag && h.zones.length,'lost state across resume')
    start()
    return {name:slowest.creature.name,speed,escape}
  } finally {game.active=false;Math.random=random}
}

await browser(async({evaluate})=>{
  const {name,speed,escape}=await evaluate('('+scenarios.toString()+')()')
  console.log('PASS hazards | five planes, four radii, active sand rim, animation, reduced motion, timing and zoners')
  console.log('PASS movement | slow, chill, drag, immunity, landing, consecutive warnings, menus and reset')
  console.log('PASS combined | epic countdown releases roots and hands, suspends sand drag, renders both HP bars and boss HUD')
  console.log('PASS quicksand | ticks, overlap, escape in '+escape+'/60 s by '+name+' at '+speed)
})
