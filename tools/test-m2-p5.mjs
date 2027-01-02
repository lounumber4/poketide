import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})
assert.match(readFileSync('tools/browser.mjs','utf8'),/spawn\(exe,\['--headless=new','--mute-audio'/)

function fixture() {
  const {Game:game,Regions,World,Environment:env,Routes,Chests,Hazards,Audio,EnemyMgr}=G
  const check=(ok,msg)=>{if(!ok) throw Error(game.st.plane.id+' / '+msg)}
  const dt=1/60,idle=[0,0]
  let p,st
  function start(id,seed=722,hero=0) {
    const plane=Regions.BY[id]
    game.start(G.STARTERS[hero].dex,plane)
    p=game.player
    st=game.st
    st.spawn=999
    p.S.regen=p.S.dodge=0
    World.reset(plane,seed)
    Chests.reset(plane)
    check(!env.walls.size && !env.lashes.length && !env.embers.length &&
      !env.traps.length && !p.drowning,'clean restart')
  }
  const frames=(n,axis=idle)=>{for(let i=0;i<n;i++) game.tick(dt,axis)}
  function environment(n) {
    for(let i=0;i<n;i++) {
      st.time+=dt
      env.update(dt,p,st,idle)
    }
  }
  // Traverse actual collision samples, independent of the terrain generator.
  function paths(id) {
    const kinds={plains:['pillar','ruin'],tides:['reef','coral'],bog:['corrupt','roots'],
      peaks:['fissure','obsidian'],wilds:['trunk','hedge']}
    let count=0,near=0,far=0
    for(const seed of [1,17,722,19241,98917]) {
      start(id,seed)
      const blocked=Routes.nearby(0,0,235)
      for(const kind of kinds[id]) check(blocked.some(b=>b.kind===kind),'missing '+kind)
      check(blocked.every(b=>!World.floor(b.x,b.y) && Math.hypot(b.x,b.y)>170),'blocked spawn')
      const pair=Chests.active.filter(ch=>ch.dist<1000)
      check(pair.length===2,'starter pair')
      for(const ch of pair) {
        const walker={x:0,y:0}
        for(let i=0;i<100;i++) World.move(walker,ch.x/100,ch.y/100)
        check(Math.hypot(ch.x-walker.x,ch.y-walker.y)>80,'unobstructed starter '+JSON.stringify({seed,ch,walker}))
      }
      const n=304,half=n/2,seen=new Uint8Array(n*n),queue=new Int32Array(n*n)
      const origin=half*n+half
      let end=1
      queue[0]=origin;seen[origin]=1
      for(let k=0;k<end;k++) {
        const a=queue[k]
        for(const b of [a-1,a+1,a-n,a+n]) {
          if(b<0 || b>=seen.length || seen[b] || b%n===0 || b%n===n-1) continue
          const x=(b%n-half)*32+16,y=((b/n|0)-half)*32+16
          if(!World.floor(x,y)) {seen[b]=2;continue}
          seen[b]=1;queue[end++]=b
        }
      }
      for(const ch of Chests.active) {
        for(const x of [-26,0,26]) for(const y of [-26,0,26]) check(World.floor(ch.x+x,ch.y+y),'chest footprint')
        check(seen[origin+Math.floor(ch.x/32)+n*Math.floor(ch.y/32)]===1,'unreachable '+seed)
        count++
      }
      near+=Routes.nearby(3000,0,900).length
      far+=Routes.nearby(52000,0,900).length
      // Place the player beside a real wall before committing a boss landing.
      Object.assign(p,{x:179,y:0})
      const walls=Routes.nearby(p.x,p.y,300)
      st.time=G.Enemies.BOSS_SLOTS[0].at-dt
      frames(1)
      const site=st.landing
      check(site && World.floor(site.x,site.y) && !env.walls.size,'blocked landing')
      check(walls.every(w=>!World.floor(w.x,w.y)),'landing erased obstacles')
      game.active=false
    }
    check(far>near,'deep terrain')
    return {count,near,far}
  }
  function hostile(pass) {
    const c=document.querySelector('#field').getContext('2d')
    const samples=[]
    for(const opacity of [1,.1]) {
      G.Settings.set('effectOpacity',opacity)
      const events=[],draw=G.Scenery[pass]
      G.Scenery[pass]=ctx=>{
        check(ctx===c && ctx.globalAlpha===1,'hostile alpha')
        const save={}
        for(const key of ['drawImage','fillRect','stroke','roundRect','arc']) {
          save[key]=ctx[key]
          ctx[key]=function(...args) {
            events.push([key,ctx.globalAlpha])
            save[key].apply(ctx,args)
          }
        }
        try {draw(ctx)} finally {Object.assign(ctx,save)}
      }
      try {game.draw()} finally {G.Scenery[pass]=draw}
      check(events.length && events.every(([op])=>op!=='roundRect'&&op!=='arc'),'missing art or extra marker')
      samples.push(JSON.stringify(events))
    }
    check(samples[0]===samples[1],'opacity altered hostile art')
    G.Settings.set('effectOpacity',.8)
  }
  function placeTree() {
    const tree=Routes.nearby(0,0,230).find(b=>b.kind==='corrupt' && b.x===-208)
    Object.assign(p,{x:tree.x+86,y:tree.y+8})
    return tree
  }
  function findWater(zone) {
    for(let y=-600;y<720;y+=8) for(let x=-500;x<500;x+=8) {
      if(!World.floor(x,y) || !World.floor(x+5,y)) continue
      if([-16,0,16].every(t=>Routes.water(x,y,t)===zone)) return {x,y}
    }
    throw Error('No '+zone)
  }
  function mechanics() {
    start('plains')
    frames(212)
    check(Hazards.aftermath.some(z=>z.key==='w') && p.hp<p.maxHp,'quicksand')
    start('bog')
    placeTree()
    frames(43)
    check(env.lashes.length===1 && p.hp===p.maxHp,'wake and windup')
    hostile('danger')
    frames(10)
    check(p.hp<p.maxHp && env.lashes[0].hit,'branch damage')
    start('bog')
    placeTree();frames(5);frames(52,[1,0])
    check(p.hp===p.maxHp,'fixed arc escape')
    start('tides')
    let shifted=false
    for(let x=0;x<400;x++) if(Routes.water(x,45,Routes.tide(6))!==Routes.water(x,45,Routes.tide(18))) shifted=true
    check(shifted,'tide cycle')
    for(const [zone,k] of [['shallow',.8],['deep',.56]]) {
      Object.assign(p,findWater(zone))
      p.update(dt,[1,0])
      check(Math.abs(p.motion.x-p.creature.spd*p.S.spd*1.68*k)<1e-6,zone+' speed')
    }
    const deep=findWater('deep')
    Object.assign(p,deep)
    environment(180)
    G.UI.hud()
    const meter=document.querySelector('.breath')
    check(p.drowning>.59 && meter.innerText.includes('Breath') && meter.offsetHeight>0,'meter')
    environment(130)
    G.UI.hud()
    check(p.drowning===1 && meter.innerText.includes('Drowning') && p.hp<p.maxHp,'drowning')
    p.invuln=0
    const hp=p.hp
    environment(65)
    check(p.hp<hp,'continued damage')
    for(const zone of ['outcrop','sandbar']) {
      Object.assign(p,findWater(zone))
      p.drowning=1
      environment(80)
      check(!p.drowning && p.water===zone && env.speed(p)===1,'recovery '+zone)
    }
    start('peaks')
    environment(190)
    check(env.embers.length===3 && p.hp===p.maxHp,'first barrage')
    // Barrage warnings now consist solely of the animated meteor artwork.
    const c=document.createElement('canvas').getContext('2d')
    let meteors=0
    c.drawImage=()=>{check(c.globalAlpha===1,'meteor opacity');meteors++}
    c.arc=()=>{throw Error('barrage ring')}
    G.Scenery.ground(c)
    G.Scenery.danger(c)
    check(meteors===3,'missing barrage art')
    environment(55)
    check(p.hp<p.maxHp && env.embers[0].elapsed!=null,'lava impact')
    Object.assign(p,{x:40000,y:0})
    environment(120)
    check(env.embers.filter(z=>z.elapsed==null).length===5,'depth barrage')
    start('wilds')
    environment(245)
    const first=[...env.walls.values()]
    check(first.length>=36 && first.every(w=>!World.floor(w.x,w.y) && !Chests.reserved(w.x,w.y)),'grove collision')
    const gate=first.find(w=>w.hp && w.x>0)
    check(gate && !World.floor(gate.x,gate.y),'closed brambles')
    Object.assign(p,{x:gate.x-36,y:gate.y})
    frames(3,[1,0])
    check(gate.hp===2 && !World.floor(gate.x,gate.y),'first cut')
    frames(68,[1,0])
    check(!gate.hp && World.floor(gate.x,gate.y) && p.x>gate.x,'gate escape')
    environment(460)
    check(!env.walls.size,'corridor reopens')
    environment(340)
    check([...env.walls.values()].some(w=>w.hp && w.x===Math.floor(p.x/32)*32+16),'rotating gates')
    st.time=G.Enemies.BOSS_SLOTS[0].at-dt
    frames(1)
    check(env.walls.size && st.landing,'grove walls stay active')
    for(const [hero,c] of G.STARTERS.entries()) {
      start('wilds',722,hero)
      environment(245)
      const door=[...env.walls.values()].find(w=>w.hp && w.x>0)
      Object.assign(p,{x:door.x-88,y:door.y})
      frames(1)
      check(door.hp===2 && !p.ultimate.charge && !p.dmgDealt,c.name+' idle cut')
      const foe=new G.Enemy(G.getCreature(12),p.x-80,p.y,{...G.Enemies.TIERS[0],hp:5000})
      foe.stun=10
      EnemyMgr.list.push(foe)
      frames(45)
      check(foe.hp<foe.maxHp && door.hp===2,c.name+' enemy takes priority')
      EnemyMgr.list=[]
      frames(150)
      check(!door.hp && World.floor(door.x,door.y),c.name+' idle gate escape')
    }
    for(const plane of Regions.ALL) {
      start(plane.id)
      for(let k=0;k<4;k++) {
        const e=G.Spawner.foe(G.getCreature(12),90+k*110,90,G.Enemies.TIERS[0])
        e.elite=true
        e.die(null,true)
      }
      const t=env.traps[0]
      check(env.traps.length===1 && t.type===env.effects[plane.id][4],'elite trap throttle')
      environment(30)
      check(!t.armed && p.hp===p.maxHp,'trap warning')
      hostile('ground')
      environment(42)
      check(t.armed,'armed')
      environment(170)
      check(!env.traps.length,'expired')
    }
    game.active=false
  }

  // Observe the live Web Audio nodes while the browser output stays muted.
  async function graph() {
    Audio.unlock()
    const frame=game.frameStep
    game.frameStep=()=>{}
    async function scheduled(count) {
      for(let i=0;i<60&&notes.length<count;i++) await new Promise(resolve=>setTimeout(resolve,50))
      check(notes.length>=count,'music clock stalled')
    }
    const proto=AudioContext.prototype,osc=proto.createOscillator,buffer=proto.createBufferSource
    const notes=[],rows=[]
    proto.createOscillator=function(){const o=osc.call(this);notes.push(o);return o}
    proto.createBufferSource=function(){const b=buffer.call(this);notes.push(b);return b}
    try {
      for(const plane of Regions.ALL) {
        start(plane.id)
        const theme=Audio.themes[plane.music]
        check(theme && plane.music!=='field','track key')
        const begin=notes.length
        Audio.update(plane,st)
        await scheduled(begin+7)
        check(st.score===theme && notes.length>begin+6,'scheduled music')
        const voices=notes.length-begin
        for(const sound of [plane.sound,plane.ambientSound]) {
          const n=notes.length
          check(Audio.environment(sound)===sound && notes.length>n,'silent '+sound)
        }
        st.landing={}
        Audio.update(plane,st)
        check(st.score==='omen','omen')
        st.landing=null
        const boss=G.Spawner.boss(G.getCreature(114),0,0,0)
        EnemyMgr.list.push(boss)
        Audio.update(plane,st)
        check(st.score==='march1','march')
        boss.phase=2
        Audio.update(plane,st)
        check(st.score==='march2','rage')
        boss.dead=true
        st.falls=[{}]
        Audio.update(plane,st)
        check(st.score==='coda','coda')
        st.falls=[]
        const n=notes.length
        Audio.update(plane,st)
        await scheduled(n+1)
        check(st.score===theme && notes.length>n,'return to plane')
        rows.push({key:plane.music,mode:theme.mode.join(),step:theme.step,bass:theme.bass.join(),
          tune:theme.tune.join(),sound:plane.sound,ambient:plane.ambientSound,voices})
      }
    } finally {
      proto.createOscillator=osc;proto.createBufferSource=buffer;game.active=false;game.frameStep=frame
    }
    return rows
  }

  async function scene(id) {
    const index={plains:3,bog:2,tides:4,peaks:1,wilds:0}[id]
    start(id,722,index)
    if(id==='plains') {
      Hazards.zone(p,117,67,65,10,'w',.8)
      frames(72)
    }
    if(id==='bog') {
      placeTree()
      frames(39)
      Hazards.zone(p,61,64,55,10,'b')
      Hazards.update(.9,p,st)
    }
    if(id==='tides') {
      Object.assign(p,{x:164,y:87})
      environment(175)
      G.UI.hud()
      check(p.water==='deep' && p.drowning>.2,'deep water scene')
    }
    if(id==='peaks') {
      environment(182)
      frames(38,[-1,0])
    }
    if(id==='wilds') {
      environment(264)
      Hazards.zone(p,-78,87,43,10,'g')
      Hazards.update(.78,p,st)
    }
    const tier=G.Enemies.enemies[id].rings[0]
    for(const [i,[x,y]] of [[-280,114],[232,-83],[292,155],[-128,-109]].entries()) {
      if(!World.floor(p.x+x,p.y+y)) continue
      const e=G.Spawner.foe(G.getCreature(tier[i%tier.length]),p.x+x,p.y+y,G.Enemies.TIERS[1])
      e.anim.dir=x>0?6:2
      EnemyMgr.list.push(e)
    }
    game.active=false
    await Promise.all([p,...EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
    await document.fonts.ready
    game.active=true
    game.draw()
    game.active=false
    for(const el of document.querySelectorAll('#hud,#hud>*,.vitals>*,.breath i')) {
      const b=el.getBoundingClientRect()
      check(b.left>=0 && b.right<=innerWidth+1 && b.bottom<=innerHeight && el.scrollWidth<=el.clientWidth+1,
        'HUD fit '+el.className)
    }
  }
  return {paths,mechanics,graph,scene}
}

await browser(async({evaluate:ev,send,wait})=>{
  await ev('window.p5=('+fixture+')();true')
  const ids=['plains','bog','tides','peaks','wilds']
  let count=0
  for(const id of ids) {
    const stats=await ev('p5.paths('+JSON.stringify(id)+')')
    count+=stats.count
    console.log('PASS '+id+' |',stats)
  }
  console.log('PASS navigation | 25 maps, '+count+' connected chests, spawn and persistent terrain')
  for(const [device,width,height] of [['desktop',1280,800],['phone',390,844]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:device==='phone'})
    const rows=await ev('p5.graph()')
    for(const k of ['key','mode','step','bass','tune','sound','ambient'])
      assert.equal(new Set(rows.map(row=>row[k])).size,5,k)
    console.log('PASS muted '+device+' graph | '+rows.map(r=>r.key+' / '+r.sound+' ('+r.voices+')').join(', '))
    if(device==='desktop') {
      await ev('p5.mechanics()')
      console.log('PASS quicksand, lash hit and dodge, tide cycle, breath, lava, gates, traps, hostile opacity')
    }
    for(const id of device==='desktop'?ids:['tides']) {
      await ev('p5.scene('+JSON.stringify(id)+')')
      await wait(90)
      const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height])
      if(output) writeFileSync(join(output,device+'-plane-'+id+'.png'),png)
    }
    console.log('PASS '+device+' frames and HUD | '+width+'x'+height)
  }
})
