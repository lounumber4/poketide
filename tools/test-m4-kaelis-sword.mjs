import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {resolve} from 'node:path'
import {harness} from './m4-harness.mjs'
import {serve} from './serve.mjs'
import {mockApi} from './mock-api.mjs'

const {G,start}=harness()
const hero=G.getCreature(1004)
const stale=/\blunge|lunging/i
assert.doesNotMatch(JSON.stringify(hero),stale)
for(const f of ['js/move-tree.js','js/systems/levelup.js','js/systems/signatures.js','js/main.js'])
  assert.doesNotMatch(readFileSync(f,'utf8'),stale)
assert.deepEqual([hero.slug,hero.signature.id,hero.signature.kind,hero.hp,hero.spd,hero.atk],
  ['kaelis','kaelis-sword','sword',128,110,1.12])

const dt=1/60
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function build(tier=1,branch=null,evolve=false) {
  const {p,st}=start(0,.5,3,0)
  const m=p.signature
  while(m.lvl<tier) assert(G.Moves.levelUp(m))
  if(branch!=null) assert(G.Moves.specialize(m,m.def.branches[branch]))
  if(evolve) {
    assert(G.RunItems.add(p,'dawn-clasp'))
    st.bossChests=2
    st.rewards.push('boss')
    assert(G.LevelUp.evolution(p,st).apply())
    st.rewards.pop()
  }
  p.S.crit=-.05
  return p
}
function foe(x,y) {
  const e=new G.Enemy(G.getCreature(12),x,y,{hp:100000,spd:1,dmg:1,xp:0})
  G.EnemyMgr.list.push(e)
  return e
}
function frames(p,n,axis=[0,0]) {
  for(let i=0;i<n;i++) {
    G.Game.st.time+=dt
    p.update(dt,axis)
    G.Combat.tick(dt,p)
    G.FX.tick(dt)
  }
}
const damage=e=>e.maxHp-e.hp
const effective=p=>G.Stats.moveFor(p,p.signature)

// Check every frame, including the windup and recovery, so a round trip
// within one attack cannot pass as a stationary cut.
for(const args of [[1],[2],[3],[3,0],[3,1],[3,0,true],[3,1,true]]) {
  const p=build(...args)
  p.x=11.5;p.y=-6.25
  const {x,y}=p,e=foe(90,0)
  let last,swings=0,waves=0
  const cast=G.Audio.cast
  G.Audio.cast=(m,event)=>{if(event==='radiantWave') waves++}
  for(let i=0;i<8000 && swings<120;i++) {
    frames(p,1)
    assert.equal(p.x,x);assert.equal(p.y,y)
    assert.equal(p.anim.cur,'Idle')
    if(p.cast && last!==p.cast.swing) {
      last=p.cast.swing
      swings++
      assert.equal(last.spin,args[0]===3 && swings%3===0)
    }
  }
  G.Audio.cast=cast
  assert.equal(swings,120)
  assert.equal(waves,args[2]?swings:0)
  assert(damage(e)>0 && !e.dead)
}
{
  function walk(enabled) {
    const p=build(3,0,true)
    foe(95,0)
    if(!enabled) p.signature.t=99
    const path=[]
    for(let i=0;i<160;i++) {
      const axis=[[0,1],[-1,0],[0,-1],[1,0]][Math.floor(i/10)%4]
      frames(p,1,axis)
      path.push([p.x,p.y,p.steering])
    }
    return path
  }
  const baseline=walk(false)
  assert(baseline[0][1]>0)
  assert.deepEqual(walk(true),baseline)
  const p=build()
  frames(p,1,[0,-1])
  close(p.cast.a,-Math.PI/2)
  frames(p,53)
  close(p.cast.a,-Math.PI/2)
}
console.log('PASS 840 swings across 7 builds | 0.0 px displacement | steering, facing and one wave per evolved stroke')

for(const tier of [1,2,3]) {
  const p=build(tier),front=foe(70,0),flank=foe(54,90),side=foe(0,120),rear=foe(-100,0)
  frames(p,1)
  const first=damage(front)
  assert(first>0 && front.vx>0 && damage(flank)>0)
  assert(!damage(side) && !damage(rear))
  const late=foe(95,-50)
  frames(p,15)
  close(damage(front),first*(tier===1?1:1.55))
  assert.equal(damage(late)>0,tier>1)
  if(tier>1) assert(p.cast.swing.reverse && !p.cast.swing.spin)
  assert(!damage(side) && !damage(rear))
  frames(p,38)
  assert.equal(damage(side)>0 && damage(rear)>0,tier===3)
  if(tier===3) assert(side.vy>front.vx/3 && rear.vx<0 && p.cast.swing.spin)
}
function mastery(branch) {
  const p=build(2,branch),e=foe(55,0),far=foe(188,0),wide=foe(-20,110),off=foe(165,75)
  frames(p,1)
  assert(!damage(off),'thrust only extends the center line')
  return {m:effective(p),far:damage(far),wide:damage(wide),push:e.vx,damage:damage(e)}
}
const a=mastery(0),b=mastery(1)
assert(a.m.cd<b.m.cd && a.m.range>b.m.range && a.far && !b.far)
assert(b.m.arc>a.m.arc && b.wide && !a.wide && b.push>a.push && b.damage>a.damage)
console.log('PASS slash, backhand and 360° cleave | Keen Edge thrust vs Solar Greatsword sweep')

function area(clasp) {
  const p=build(3)
  // Isolate the footprint modifier from the normal relic gate.
  p.signature.evolved=true
  if(clasp) assert(G.RunItems.add(p,'dawn-clasp'))
  const front=foe(75,0),edge=foe(0,118),tip=foe(164,26),rear=foe(-164,0)
  const lane=foe(235,0),far=foe(320,0),outer=foe(260,0)
  outer.y=outer.r+29
  frames(p,1)
  assert(damage(front) && !damage(lane) && !damage(far))
  assert.equal(!!damage(edge),clasp)
  assert.equal(!!damage(tip),clasp)
  const shot=G.Projectiles.all()[0]
  frames(p,32)
  assert(shot.hits.has(lane) && shot.hits.has(far))
  assert.equal(shot.hits.has(outer),clasp)
  frames(p,21)
  assert.equal(!!damage(rear),clasp)
  return effective(p)
}
const base=area(false),wide=area(true)
for(const k of ['arc','range','sweepRange','waveWidth']) close(wide[k],base[k]*1.2)
console.log('PASS Dawn Clasp | wider fan, longer reach, larger spin and wider piercing Radiant Sword Wave')

{
  const p=build()
  close(p.S.contactLess,.88)
  assert(!p.hurt(10) && p.guardTime===6)
  frames(p,359)
  assert(p.guardTime>0 && !G.Signatures.block(p))
  frames(p,2)
  assert(!p.hurt(10) && p.guardTime===6)
  const target=foe(185,0)
  p.ultimate.charge=1
  frames(p,1)
  assert.equal(p.ultimate.name,'Daybreak Aegis')
  assert(damage(target)>0 && p.ultimate.flare && p.invuln===2 && !p.hurt(10))
}
for(const volley of [false,true]) {
  const p=build(3,null,true)
  if(volley) {
    const support=G.Moves.instance('helio-thread')
    while(!support.ascended) G.Moves.levelUp(support)
    support.t=99
    p.moves.push(support)
  }
  foe(230,0);foe(290,0)
  for(let i=0;i<30 && !p.sunShield;i++) frames(p,1)
  close(p.sunShield,volley?.18:.32)
  assert(!p.hurt(3) && !p.sunShield && !p.guardTime)
  frames(p,27)
  assert(!p.sunShield && !p.hurt(3) && p.guardTime===(volley?21:6))
  frames(p,24)
  assert(p.hurt(3),'ward cannot refresh on successive hits')
}
console.log('PASS passive, contact resistance, Daybreak Aegis, wave-only ward and Volley lockout')

// Use an installed Playwright (local or bundled), the real game shell and
// the same loopback account fixture as the other integration suites.
const require=createRequire(import.meta.url)
const runtime=resolve(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),runtime]}))
const output=resolve(process.env.MANATIDE_ARTIFACTS||'../MTG Auto Battler-logs/m4-kaelis-sword','screenshots')
mkdirSync(output,{recursive:true})
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({headless:true,executablePath,args:['--mute-audio','--disable-background-networking']})
const api=mockApi(),server=await serve(0,api)
const origin='http://manatide.localhost:'+server.address().port
const errors=[]
async function scene(mode) {
  const {Game:g,UI,Moves,LevelUp,EnemyMgr}=G
  let seed=85
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  G.DB.save.onboardingSeen=true
  g.start(1004,G.Regions.BY.plains)
  g.active=false
  const p=g.player,m=p.signature,st=g.st
  // Place both compass badges clear of the attack and damage labels.
  G.World.reset(st.plane,14)
  G.Chests.reset(st.plane)
  const tree=mode==='tree',evo=mode==='evo'
  while(p.level<(tree?4:evo?12:1)) p.levelUp()
  if(tree || evo) Moves.levelUp(m)
  if(evo) {
    Moves.specialize(m,m.def.branches[1])
    Moves.levelUp(m)
    G.RunItems.add(p,'dawn-clasp')
    st.bossChests=2
    st.rewards.push('boss')
    LevelUp.evolution(p,st).apply()
    st.rewards.pop()
  }
  G.FX.clear()
  if(tree) {
    p.choices=4
    UI.level(LevelUp.offer(p))
    await document.querySelector('.tree-root img').decode()
    await document.fonts.ready
    return
  }
  p.S.crit=-.05
  st.time=evo?225:9
  // Complete the first combo before surrounding Kaelis on swing three.
  function run(n) {
    for(let i=0;i<n;i++) {
      st.time+=1/60
      p.update(1/60,[0,0])
      G.Combat.tick(1/60,p)
      for(const e of EnemyMgr.list) e.update(1/60,p)
      G.FX.tick(1/60)
    }
  }
  if(evo) run(60)
  const pack=[[12,65,-4],[68,80,-89],[15,-226,-110],[70,-260,68],[13,267,90],[20,228,-122],
    ...(evo?[[68,-86,72],[12,-108,-29],[13,44,114],[20,-49,-123]]:[[68,89,78],[15,-123,92]])]
  for(const [dex,x,y] of pack) {
    const e=new G.Enemy(G.getCreature(dex),x,y,{hp:evo?230:90,spd:1,xp:1,dmg:4})
    Object.assign(e,{role:'chase',speed:0,cool:99})
    e.anim.dir=x<0?2:6
    EnemyMgr.list.push(e)
  }
  run(evo?11:5)
  if(!p.cast?.swing || p.cast.swing.spin!==evo || !p.dmgDealt) throw Error('missing impact '+mode)
  await Promise.all([p,...EnemyMgr.list].map(u=>G.Sprites.sheet(u.anim.dex,u.anim.cur).img.decode()))
  g.active=true;g.draw();g.active=false
}
async function capture(page,name,w,h) {
  const path=resolve(output,'kaelis-sword-'+name+'.png')
  const png=await page.screenshot({path,animations:'disabled'})
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[w,h])
  console.log('PASS '+w+'×'+h+' '+path)
}
function effects() {
  const {Game:g,Audio,Settings,SignatureArt:art}=G
  const p=g.player,alphas={},draw=art.draw,wave=art.wave
  try {
    Settings.set('effectOpacity',.25)
    art.draw=(c,...args)=>{alphas.slash=c.globalAlpha;draw(c,...args)}
    art.wave=(c,...args)=>{alphas.wave=c.globalAlpha;wave(c,...args)}
    g.draw()
  } finally {
    art.draw=draw;art.wave=wave
    Settings.set('effectOpacity',.8)
  }
  if(alphas.slash!==.25 || alphas.wave!==.25) throw Error('weapon opacity')
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=420
  const c=canvas.getContext('2d')
  c.translate(210,210)
  function sample(progress) {
    c.clearRect(-210,-210,420,420)
    draw(c,{...p,cast:{...p.cast,swing:{...p.cast.swing,progress}}},0)
    return canvas.toDataURL()
  }
  if(sample(.2)===sample(.5)) throw Error('missing sweep')
  Settings.set('reduceMotion',true)
  if(sample(.2)!==sample(.5)) throw Error('reduced motion still spins')
  Settings.set('reduceMotion',false)
  Audio.unlock()
  const sounds=['cast','backhand','sunwheel','radiantWave'].map(event=>{
    const m=G.Moves.instance('kaelis-sword')
    if(!Audio.cast(m,event)) throw Error('silent '+event)
    return Audio.inspect().last.hz
  })
  if(new Set(sounds).size!==4 || sounds[2]>=sounds[0]) throw Error('sword timbres')
}
try {
  for(const [width,height,device] of [[1280,800,'desktop'],[390,844,'phone']]) {
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<600,
      hasTouch:width<600,serviceWorkers:'block'})
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',r=>{if(r.url().startsWith('http') && !r.url().startsWith(origin+'/')) errors.push(r.url())})
    await page.addInitScript(()=>{window.__MANATIDE_API_URL=location.origin})
    await page.goto(origin)
    await page.waitForFunction(()=>window.G?.UI?.screen)
    await page.evaluate(async()=>{
      await G.Auth.register({email:'sword'+innerWidth+'@example.test',password:'fixture-only'})
      G.UI.menu()
      await G.Sprites.preload([1004,12,13,15,20,68,70])
      await document.fonts.ready
    })
    if(device==='desktop') {
      for(const mode of ['slash','evo']) {
        await page.evaluate(scene,mode)
        await capture(page,mode+'-desktop',width,height)
      }
      await page.evaluate(effects)
      console.log('PASS attack opacity, reduced motion and four synthesized sword cues')
      const live=await page.evaluate(()=>{
        G.Game.active=true
        document.querySelector('#moves').click()
        return document.querySelector('#move-tree').textContent
      })
      for(const key of ['Dawnbreaker','Solar Greatsword','Wave damage','Ward','360°']) assert(live.includes(key),key)
      assert.doesNotMatch(live,stale)
      await page.click('#close-moves')
      await page.waitForFunction(()=>G.UI.screen==='run')
    }
    await page.evaluate(scene,'tree')
    await page.waitForSelector('.tree-lines path.active',{state:'attached'})
    const html=await page.evaluate(()=>{
      const panel=document.querySelector('.levelup section')
      const all=s=>[...panel.querySelectorAll(s)]
      for(const el of [panel,...all('.choice,.tree-fork,.upgrade-tree')]) {
        const r=el.getBoundingClientRect()
        if(el.scrollWidth>el.clientWidth+1 || r.left<0 || r.right>innerWidth+1) throw Error('overflow '+el.className)
      }
      if(all('.tree-node.mystery').some(e=>e.innerHTML!=='?' || e.attributes.length!==1)) throw Error('locked slot leak')
      if(all('[data-category=BRANCH]').length!==2 || all('.tree-lines path.active').length<4) throw Error('broken fork')
      return panel.outerHTML
    })
    for(const key of ['Dawnblade','Keen Edge','Solar Greatsword','Thrust reach','Knockback','Arc','Cooldown']) assert(html.includes(key),key)
    assert.doesNotMatch(html,stale)
    assert.doesNotMatch(html,/Dawnbreaker|Sunwheel Cleave|Radiant Sword Wave|NaN|undefined/)
    await capture(page,'tree-'+device,width,height)
    const branch=device==='phone'?1:0
    await page.locator('[data-category=BRANCH]').nth(branch).click()
    assert.equal(await page.evaluate(()=>G.Game.player.signature.branch.name),hero.signature.branches[branch].name)
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS muted headless Playwright | both branch picks, live moves, locked slots and horizontal fit')
} finally {
  await browser.close()
  server.close()
  api.close()
}
