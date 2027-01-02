import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

// Pass a directory to keep the same five frames checked by the regression.
const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})

// Observe the real canvas calls, including nested save/restore and sprite
// alpha. Exercise each warning against all five actual terrain renderers.
async function layers() {
  const {Game:game,Combat,FX,Hazards,BossCombat,EnemyMgr,Spawner}=G
  const c=document.querySelector('#field').getContext('2d')
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  for(const plane of G.Regions.ALL) {
    game.start(3,plane)
    game.active=false
    const p=game.player,st=game.st
    const foe=Spawner.foe(G.getCreature(13),-190,44,G.Enemies.TIERS[4])
    const boss=Spawner.boss(G.getCreature(220),238,62,2)
    EnemyMgr.list.push(foe,boss)
    boss.age=4
    boss.hp*=.75
    foe.hurt(foe.hp/2)
    foe.special(p,190,0)
    foe.shoot(0,1)
    BossCombat.cast(boss,p)
    BossCombat.update(boss,p,.5)
    Hazards.zone(p,130,140,60,10,plane.color.toLowerCase())
    Hazards.zone(p,-130,140,60,10)
    // Only active sand keeps its violet rim after ground art replaced the plane telegraphs.
    Hazards.aftermath.push({x:0,y:180,r:60,planeHazard:true,key:'w',elapsed:.25,theme:Hazards.themes.w})
    Combat.danger(-230,-80,42,10)
    Combat.danger(200,-100,22,10,{x:-100,y:-100})
    // Even a forced legacy arrival must not paint a warning over the
    // ordinary foe and plane hazard passes.
    G.Encounters.disabled.add(114)
    try {st.landing=BossCombat.warn(G.getCreature(114),3,{x:-300,y:0,hover:true},st.time-1)}
    finally {G.Encounters.disabled.delete(114)}
    st.bankedXp=40
    p.moves.push(G.Moves.instance('skyshells'),G.Moves.instance('inkfoot'))
    Combat.tick(0,p,st.time)
    FX.clear()
    FX.ring(30,20,20,60,'#73cfa1')
    FX.sparks(35,24,'#61cafe')
    FX.weapon(true).line(0,0,136,0,'#77bedf',12)
    FX.dmgText(200,150,77,'#fff',boss)
    await Promise.all([p,foe,boss].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
    const frames=[]
    for(const opacity of [1,.1]) {
      G.Settings.set('effectOpacity',opacity)
      const log=[],restore=[]
      let pose
      let pass=''
      function observe(obj,key,fn) {
        const old=obj[key]
        restore.push(()=>obj[key]=old)
        obj[key]=function(...args) {return fn(old.bind(this),args)}
      }
      observe(foe.anim,'draw',(draw,args)=>{
        pose=args[3].pose
        draw(...args)
      })
      for(const [obj,key,tag] of [
        [FX,'draw','proc'],[Combat,'drawTrails','trail'],[Combat,'drawWeapon','weapon'],
        [foe,'draw','foe'],[boss,'draw','boss'],[p,'draw','player'],
        [Combat,'drawDanger','area'],[Hazards,'draw','hazard'],
        [Combat,'drawHostileShots','shot'],[FX,'drawLabels','feedback']
      ]) observe(obj,key,(draw,args)=>{
        pass=tag==='weapon'?(args[1]?'main':'extra'):tag
        draw(...args)
        pass=''
      })
      for(const key of ['drawImage','stroke','fillRect','fill','fillText']) observe(c,key,(draw,args)=>{
        if(pass) log.push([pass,key,c.globalAlpha,key==='stroke'?c.strokeStyle:c.fillStyle])
        draw(...args)
      })
      game.active=true
      try {game.draw()} finally {game.active=false;for(const undo of restore) undo()}
      const has=(tag,op,alpha,color)=>log.some(([t,k,a,s])=>
        t===tag && k===op && Math.abs(a-alpha)<1e-6 && (!color || s===color))
      const order=[...new Set(log.map(row=>row[0]))].join()
      check(!BossCombat.draw&&!BossCombat.warning&&!G.PlainsArt.ground,'boss floor overlay')
      check(order==='trail,proc,extra,main,foe,boss,player,area,hazard,shot,feedback',order)
      check(has('proc','stroke',opacity*.45,'#73cfa1') && has('proc','fillRect',opacity*.45,'#61cafe'),'procs')
      check(has('trail','drawImage',opacity*.45) && has('extra','drawImage',opacity*.7),'trail and orbit')
      check(has('main','stroke',opacity,'#77bedf'),'main attack')
      for(const actor of ['foe','boss','player']) check(has(actor,'drawImage',1),actor+' opacity')
      check(has('foe','fillRect',1,'#fff3ce') && has('foe','fillRect',1,'#f34c65'),'wound and trail')
      check(pose?.state==='windup' && pose.sample!=null && pose.heat>0,'missing creature windup')
      check(has('area','drawImage',1) && has('area','fill',1,'#ff9c33'),'falling payload and beam emitter')
      check(has('hazard','drawImage',1) && has('hazard','stroke',1,'#c84bff'),'meteor and active sand')
      check(has('shot','stroke',1,'#ffb020') && has('shot','stroke',1,'#180b21') &&
        has('shot','fill',1,'#ff3b4f'),'hostile projectile')
      check(has('feedback','fillText',1) && document.querySelector('.xp-bank').innerText.includes('40'),'feedback')
      frames.push(JSON.stringify(log.slice(log.findIndex(row=>row[0]==='foe'))))
    }
    check(frames[0]===frames[1],plane.id+' changed actor, telegraph or feedback paint')
  }
}

function density() {
  const {Game:game,FX,Combat,EnemyMgr,Spawner}=G
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  game.start(3,G.Regions.BY.plains)
  game.active=false
  const p=game.player
  p.moves=[G.Moves.instance('pack-chorus')]
  const c=document.createElement('canvas').getContext('2d')
  function count() {
    let bursts=0,particles=0
    const text=[],save=c.save,rect=c.fillRect,fill=c.fillText
    c.save=()=>{bursts++;save.call(c)}
    c.fillRect=(x,y,w,h)=>{if(w===5 && h===5) particles++;rect.call(c,x,y,w,h)}
    FX.draw(c)
    c.save=save
    c.fillRect=rect
    c.fillText=value=>text.push([value,c.fillStyle,c.font])
    FX.drawLabels(c)
    c.fillText=fill
    return {bursts,particles,numbers:text.filter(([n])=>typeof n==='number'),text}
  }
  // Every target must take damage, even when the visual budget runs out.
  for(let i=0;i<100;i++)
    EnemyMgr.list.push(Spawner.foe(G.getCreature(12),i%10*8,Math.floor(i/10)*4,G.Enemies.TIERS[5]))
  Combat.tick(0,p,0)
  check(EnemyMgr.list.every(e=>e.hp<e.maxHp),'visual cap suppressed damage')
  const crowd=count()
  check(crowd.particles===72 && crowd.bursts<=24 && crowd.numbers.length<=10,'crowd limits')
  FX.clear()
  const target={}
  for(let i=0;i<200;i++) {
    FX.sparks(i,0,'#abc',10)
    FX.ring(i,10,3,24,'#fff')
    FX.dmgText(0,0,1,'#fff',target)
    FX.dmgText(60*i+60,0,3,'#fff',{})
    FX.dmgText(i*120,140,'Status '+i,'#fff')
  }
  FX.dmgText(0,0,9,'#ffed82',target,true)
  FX.dmgText(0,60,125,'#fff',{})
  FX.dmgText(60,0,44,'#ffed82',{},true)
  const full=count()
  check(full.particles===72 && full.bursts===24,'particle and burst caps')
  check(full.numbers.length===10 && full.text.length===16,'damage and status caps')
  check(full.numbers.some(([v,col,font])=>v===209 && col==='#ffed82' && font.includes('26px')) &&
    [125,44].every(value=>full.numbers.some(([v])=>v===value)),'merged crit or big hit lost')
  FX.tick(1)
  FX.sparks(0,0,'#fff',1000)
  const fresh=count()
  check(fresh.particles===16 && fresh.bursts===1 && !fresh.text.length,'expired effects or per-burst limit')
}

function steering() {
  const {Game:game,DevMode:dev,Spawner}=G
  const x=game.player.x+250,y=game.player.y
  const foe=()=>Spawner.foe(G.getCreature(12),x,y,G.Enemies.TIERS[2])
  const boss=Spawner.boss(G.getCreature(114),x,y,2)
  const elite=foe()
  elite.elite=true
  for(const e of [foe(),elite,boss]) {
    e.slow=1
    e.chill=.25
    e.cool=10
    for(const speed of [.1,1,3,20,1]) {
      dev.set({enemySpeed:speed})
      Object.assign(e,{x,y,hover:true,vx:17})
      const before=e.cool
      e.update(.01,game.player)
      const expected=x+.01*(17-e.speed*.75*speed)
      if(Math.abs(e.x-expected)>1e-8 || e.cool!==before-.01) throw Error('steering or cooldown '+speed)
    }
  }
}

// Freeze a seeded late fight. Only the slider changes between desktop frames.
async function encounter() {
  const {Game:game,EnemyMgr,Spawner,BossCombat,Chests,FX,Moves}=G
  const plane=G.Regions.BY.tides
  let seed=313
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  G.Regions.recordDepth(plane.id,15)
  game.start(3,plane)
  const p=game.player,st=game.st
  G.World.reset(plane,722)
  for(let i=1;i<14;i++) p.levelUp()
  // Resume into the fourth encounter, before the final grace period expires.
  Object.assign(st,{time:G.Enemies.BOSS_SLOTS[3].at+18,spawn:99,boss:4,orbs:5,bankedXp:492,panX:40,panY:-18})
  Object.assign(p,{x:30240,y:0,kills:1468,gold:143,xp:215,hp:p.maxHp*.79})
  Chests.reset(plane)
  Chests.update(p,st)
  G.Hazards.clear()
  FX.clear()
  p.moves=['rimewake','foam-spiral','skyshells','glass-shoal'].map((id,index)=>{
    const m=Moves.instance(id)
    for(let k=0;k<[5,4,3,2][index];k++) Moves.levelUp(m)
    return m
  })
  for(const id of ['scholar-coil','thorn-helm','still-hammer']) G.RunItems.add(p,id)
  const boss=Spawner.boss(G.getCreature(114),p.x+229,p.y+26,3)
  Object.assign(boss,{age:15,trail:.69,hp:boss.maxHp*.64})
  EnemyMgr.list.push(boss)
  const foes=[]
  for(const [dex,x,y] of [[32,-122,0],[27,-284,142],[25,-240,-88],[31,-70,156],
    [26,8,-132],[28,367,124],[29,58,212],[35,313,-102],[33,-328,-54],[34,-266,42],
    [25,-179,209],[36,397,-14],[31,85,-156],[27,-57,-155]]) {
    const e=Spawner.foe(G.getCreature(dex),p.x+x,p.y+y,G.Enemies.TIERS[5])
    e.elite=dex===32
    e.affix=e.elite?'Swift':null
    e.anim.dir=x<0?2:6
    EnemyMgr.list.push(e)
    foes.push(e)
  }
  for(const [x,y] of [[-278,87],[-130,189],[-230,-64],[20,135],[40,-94],[326,53],[-74,-110]])
    st.drops.push({x:p.x+x,y:p.y+y,value:3})
  // Stagger ordinary casts so the beam, nova, orbit and volley are in flight.
  p.moves[0].t=.58
  p.moves[3].t=.35
  for(let i=0;i<39;i++) {
    G.Combat.tick(1/60,p,st.time+i/60)
    FX.tick(1/60)
  }
  for(const e of [foes[1],foes[7]]) {
    const a=Math.atan2(p.y-e.y,p.x-e.x)
    e.shoot(a,3)
  }
  for(const shot of G.Projectiles.all()) if(!shot.friendly) {
    shot.x+=shot.vx*.78
    shot.y+=shot.vy*.78
  }
  G.Hazards.zone(p,p.x-155,p.y+96,60,28,'u')
  G.Hazards.update(.73,p,st)
  BossCombat.patterns.pillars(boss,{x:p.x+102,y:p.y+69},0)
  BossCombat.update(boss,p,.51)
  boss.anim.play('Attack')
  p.anim.dir=6
  game.active=false
  await Promise.all([p,...EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
  game.active=true
  game.draw()
  game.active=false
  await document.fonts.ready
  await Promise.all([...document.querySelectorAll('#hud img')].map(img=>img.decode()))
  await Promise.all(document.querySelector('#depth-badge').getAnimations().map(a=>a.finished))
}

await browser(async({evaluate:ev,send,wait,api})=>{
  const run=fn=>ev('('+fn+')()')
  const click=id=>ev("document.getElementById('"+id+"').click()")
  const input=(id,n)=>ev(`{
    const el=document.getElementById('${id}')
    el.value=${n}
    el.dispatchEvent(new Event('input',{bubbles:true}))
  }`)
  async function capture(name,width=1280,height=800) {
    await wait(200)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const png=Buffer.from(data,'base64')
    assert.equal(png.readUInt32BE(16),width)
    assert.equal(png.readUInt32BE(20),height)
    if(output) writeFileSync(join(output,name+'.png'),png)
    return png
  }
  const render=async n=>{
    await ev(`G.Settings.set('effectOpacity',${n})
      G.Game.active=true;G.Game.draw();G.Game.active=false`)
    assert(await ev(`!document.querySelector('.xp-bank').hidden &&
      document.querySelector('.xp-bank').innerText.includes('492') &&
      document.querySelector('.boss-track').offsetWidth>0`))
  }
  await click('settings')
  assert.deepEqual(await ev(`['min','max','value'].map(k=>document.querySelector('#effectOpacity')[k])`),['10','100','80'])
  await input('effectOpacity',25)
  assert.equal(await ev("JSON.parse(localStorage.getItem('manatide.save')).settings.effectOpacity"),.25)
  await ev('window.oldPage=true;G.Auth.syncNow()')
  await send('Page.reload')
  for(let i=0;i<100;i++) {
    if(await ev("!window.oldPage && window.G?.UI?.screen==='menu'")) break
    await wait(50)
  }
  assert.equal(await ev("G.Settings.get('effectOpacity')"),.25)
  await ev('G.Game.start(3,G.Regions.BY.plains);G.UI.pause()')
  assert.equal(await ev("document.querySelector('#effectOpacity').value"),'25')
  await input('effectOpacity',10)
  assert.equal(await ev("G.Settings.get('effectOpacity')"),.1)
  await ev(`G.UI.resume();window.dispatchEvent(new KeyboardEvent('keydown',{key:']'}))
    G.Game.active=false`)
  assert.equal(await ev("document.querySelector('.effect-toast').value"),'Effect Opacity · 15%')
  await run(layers)
  await run(density)
  console.log('PASS Phase 2 | persisted slider, hotkey, 100% vs 10% canvas layers, five planes and full-strength danger')
  console.log('PASS Phase 2 | 100 targets, 24 bursts, 72 sparks, 10 numbers, 6 statuses, merged hits and crit priority')

  await run(encounter)
  await render(1)
  const bright=await capture('desktop-effects-100')
  await render(.25)
  assert(!bright.equals(await capture('desktop-effects-25')))
  await ev('G.UI.pause()')
  assert(await ev(`document.querySelector('#effectOpacity').value==='25' &&
    document.querySelector('#effectOpacity').getBoundingClientRect().bottom<innerHeight`))
  await capture('desktop-pause-opacity')
  await ev('G.UI.resume();G.Game.active=false')
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await render(.25)
  await capture('phone-readability',390,844)
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
  await render(.8)
  await ev('G.Auth.syncNow()')
  const save=()=>ev("localStorage.getItem('manatide.save')")
  const before=await save(),calls=api.calls.length
  await ev(`history.pushState(null,'','/?dev=1');window.dispatchEvent(new PopStateEvent('popstate'))
    G.Game.active=true;document.querySelector('#dev-toggle').click();G.Game.draw()`)
  assert.deepEqual(await ev(`['#dev-enemySpeed-slider','#dev-enemySpeed'].map(s=>{
    const el=document.querySelector(s);return [el.min,el.max,el.value]
  })`),[['0.1','5','1'],['0.1','20','1']])
  await input('dev-enemySpeed-slider',1.75)
  assert.equal(await ev('G.DevMode.values.enemySpeed'),1.75)
  assert(await ev(`['dev-close','dev-exit','dev-enemySpeed-slider'].every(id=>{
    const el=document.getElementById(id),r=el.getBoundingClientRect()
    return el===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
  })`))
  await capture('desktop-dev-mode-v2')
  await input('dev-enemySpeed',12.5)
  await ev(`Object.defineProperty(navigator,'clipboard',{value:{writeText:async json=>{window.preset=JSON.parse(json)}}})`)
  await click('dev-copy')
  assert.equal(await ev('window.preset.enemySpeed'),12.5)
  assert.equal(await ev('JSON.parse(localStorage.manatide_dev_tuning_v2).enemySpeed'),12.5)
  await click('dev-reset')
  assert.equal(await ev('G.DevMode.values.enemySpeed'),1)
  await run(steering)
  await click('dev-exit')
  assert(await ev("G.DevMode.paused && document.querySelector('#dev-exit').textContent==='Confirm Exit?'"))
  await wait(3700)
  assert.equal(await ev("document.querySelector('#dev-exit').textContent"),'Exit Dev Mode')
  await click('dev-exit')
  await click('dev-close')
  assert(await ev(`G.Game.active && G.DevMode.enabled && document.querySelector('#dev-panel').hidden &&
    document.querySelector('#dev-toggle').offsetWidth && document.querySelector('#dev-close').textContent==='Hide'`),'hide resumes the same encounter')
  await click('dev-toggle')
  await click('dev-exit')
  assert(await ev("G.DevMode.enabled && document.querySelector('#dev-exit').textContent==='Confirm Exit?'"))
  await click('dev-exit')
  assert(await ev(`G.Game.active && G.Game.st.devSandbox && G.DevMode.sandbox && !G.DevMode.enabled &&
    !document.querySelector('#dev-toggle') && !location.search`),'exit resumes the sandboxed encounter')
  await ev("G.Settings.set('effectOpacity',.15);G.Game.surrender();G.Auth.syncNow()")
  assert.equal(await save(),before)
  assert.equal(api.calls.length,calls)
  console.log('PASS Phase 2 | steering, limits, export, reset, Hide, timeout, double exit and sandbox')
  console.log('PASS Phase 2 | four 1280x800 frames and one 390x844 frame')
})
