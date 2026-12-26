import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {browser} from './browser.mjs'
import {harness} from './m4-harness.mjs'

const release='893971e27c787e12d1f4e0b260e96aee91c75317'
const protectedPaths=['README.md','LICENSE','NOTICE','CREDITS.md','THIRD_PARTY','assets/fonts']
const git=(...args)=>execFileSync('git',['--no-optional-locks',...args],{windowsHide:true,maxBuffer:16*1024**2})
const files=git('ls-tree','-r','--name-only','-z',release,'--',...protectedPaths).toString().split('\0').filter(Boolean)
assert.equal(files.length,43)
for(const path of files) assert(git('show',release+':'+path).equals(readFileSync(path)),path)
console.log('PASS 43/43 protected files byte-identical to ManaTide 4.3.1 ('+release.slice(0,8)+')')

const storage=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
}})
const {G}=harness()
const {Game:game,PlaneDemo:Demo,Regions,DB}=G
let account='first',syncs=0
G.Auth={getUser:()=>({id:account}),scheduleSync(){syncs++}}
const launch=(dex,plane)=>new Demo(dex,plane,()=>game.start(dex,plane))
const [plains,tides]=Regions.ALL
const key='manatide.demo.v1.first'
storage.set(key,'{')
assert(Demo.needed(1004,tides))
const fresh=DB.snapshot()
const first=launch(1004,tides)
assert.deepEqual(DB.save,fresh)
assert.equal(syncs,0)
assert(Demo.needed(1004,tides))
first.finish()
assert(!Demo.needed(1004,tides))
assert(Demo.needed(1002,tides) && Demo.needed(1004,plains))
launch(1002,plains).finish()
assert(!Demo.needed(1002,tides) && !Demo.needed(1004,plains))
assert.deepEqual(JSON.parse(storage.get(key)),['champion:1004','plane:tides','champion:1002','plane:plains'])
account='second'
assert(Demo.needed(1004,tides))
account='first'
const reload=harness().G
reload.Auth=G.Auth
assert(!reload.PlaneDemo.needed(1004,tides))
const writesBefore=[...storage]
reload.DevMode={...reload.DevMode,sandbox:true}
assert(reload.PlaneDemo.needed(1004,tides))
new reload.PlaneDemo(1004,tides,()=>{}).finish()
assert(!reload.PlaneDemo.needed(1004,tides))
assert.deepEqual([...storage],writesBefore)
assert(!('demo' in DB.save))
console.log('PASS demo preferences | corrupt key, first visit, separate accounts, new champion or plane, no save migration')

function clean(dex,plane) {
  const {player:p,st}=game
  assert(game.active && !st.demo && !st.entry && !st.over)
  assert.equal(st.plane,plane)
  assert.equal(p.dex,dex)
  assert.equal(p.hp,p.maxHp)
  assert.equal(p.level,1)
  assert.equal(p.moves.length,1)
  assert.equal(p.signature.lvl,1)
  assert(!p.cast && !p.rush && !p.ultimate.flare && !p.dead)
  assert.deepEqual(p.items,{})
  assert.equal(p.hurt,G.Player.prototype.hurt)
  for(const value of [p.x,p.y,p.vx,p.vy,p.xp,p.gold,p.kills,p.dmgDealt,p.guardTime,p.rushReady,p.invuln,
    p.signature.t,p.ultimate.charge,p.submersion,p.drowning,st.time,st.boss,st.bossChests,st.runScore,st.bankedXp,
    G.Combat.fieldCount,G.FX.count,G.Environment.walls.size,G.Hazards.campTime]) assert.equal(value,0)
  for(const pool of [p.trails,p.wisps,st.drops,st.rewards,st.hearts,st.falls,G.EnemyMgr.list,G.Projectiles.all(),
    G.Hazards.zones,G.Hazards.aftermath,G.Environment.lashes,G.Environment.embers,G.Environment.traps])
    assert.equal(pool.length,0)
}
for(let stop=0;stop<8;stop++) {
  const demo=launch(1002,Regions.BY.peaks)
  for(let i=0;i<stop;i++) demo.next()
  demo.fire()
  for(let i=0;i<10;i++) demo.tick(1/60)
  demo.finish()
  const run=game.st
  demo.next()
  demo.finish()
  assert.equal(game.st,run)
  clean(1002,Regions.BY.peaks)
}
console.log('PASS demo exits | Next bypasses both prompts, skip mid-beat, single clean handoff from all eight beats')

const ids=['attack','upgrade','evolve','move','ult','terrain','outer','wild']
assert.equal(G.STARTERS.length,5)
assert.equal(Regions.ALL.length,5)
for(const c of G.STARTERS) for(const plane of Regions.ALL) {
  const before=DB.snapshot(),writes=syncs
  const d=launch(c.dex,plane)
  assert(Regions.BY[plane.id] && G.Enemies.enemies[plane.id].rings[2].includes(d.route.foe))
  assert.equal(d.beat.title,c.signature.name)
  assert.equal(d.beats[2].title,c.signature.evolution.name)
  assert.equal(d.beats[4].title,c.ultimate.name)
  assert.equal(!!d.dash,c.slug==='rhogar')
  assert(d.beats.every(b=>b.title && b.text && b.label))
  game.surrender()
  game.tick(60,[1,0])
  assert(!game.active && !game.st.over && !game.st.time)
  const observed=new Set()
  function tick(id) {
    d.tick(1/60)
    const {player:p,st}=game
    assert.equal(st.demo,d)
    assert.equal(d.beat.id,id)
    assert(!game.active && !p.hurt(Infinity) && !p.dead && p.hp>0)
    assert(!p.kills && !p.xp && !st.entry && !st.drops.length)
    assert(G.FX.particles<=72 && G.FX.count<100 && G.Projectiles.all().length<32 && p.trails.length<32)
    if(p.wisps.length) observed.add('souls')
    if(p.cast?.swing?.spin) observed.add('spin')
    if(p.rush && G.EnemyMgr.list.some(e=>e.chargePush)) observed.add('push')
    if(id==='move' && p.x>65) observed.add('move')
    if(id==='move' && p.guardTime) observed.add('blink')
    if(id==='ult' && p.ultimate.flare && p.dmgDealt) observed.add('ult')
    if(id==='terrain') {
      if(p.sandTime>0) observed.add('plains')
      if(p.water==='shallow' && p.attackRate===.82) observed.add('shallow')
      if(p.submersion===.5 && p.attackRate===.64 && p.drowning>0) observed.add('tides')
      if(G.Environment.lashes.length && G.Hazards.zones.length) observed.add('bog')
      if(G.Environment.embers.some(e=>e.elapsed!=null)) observed.add('peaks')
      if(G.Environment.walls.size && p.x>176) observed.add('wilds')
    }
    if(id==='outer') {
      const foe=G.EnemyMgr.list[0]
      if(foe.dex===149) {
        assert(!foe.intent)
        if(foe.cool>3 && foe.x===p.x && foe.y===p.y) observed.add('foe')
      } else if(foe.intent) observed.add('foe')
      if((st.plains?.paths||st.peaks?.vents||st.shoals?.lanes||st.fen?.vents||st.forest?.marks).length)
        observed.add('outer')
    }
    if(id==='wild') {
      const center=p.x+st.panX,chest=G.Chests.active.at(-1),boss=G.EnemyMgr.list[0]
      // The narrowest demo viewport spans 380 world units.
      assert(boss.x-boss.bodyH/2>=center-190 && chest.x+40<=center+190,'Depth framing')
      if(G.Realm.isWilderness(G.Chests.depthLevel(p.x)) && chest.sealed) observed.add('cross')
    }
  }
  function expect(...events) {
    for(const event of events) assert(observed.has(event),c.slug+' / '+plane.id+' missing '+event)
  }
  for(const [index,id] of ids.entries()) {
    assert.equal(d.beat.id,id)
    assert.equal(d.section.id,index<5?'abilities':'plane')
    if(['attack','upgrade','evolve'].includes(id)) {
      const p=game.player,initial=[...G.EnemyMgr.list]
      assert.equal(!!p.signature.evolved,id==='evolve')
      assert.equal(p.signature.lvl,id==='attack'?1:3)
      let respawned=false
      for(let window=0;window<5;window++) {
        const damage=p.dmgDealt
        for(let i=0;i<180;i++) {
          tick(id)
          assert.equal(G.EnemyMgr.list.length,initial.length)
          assert(!p.ultimate.flare)
          if(initial.some((e,j)=>e.dead && G.EnemyMgr.list[j]!==e && !G.EnemyMgr.list[j].dead)) respawned=true
        }
        assert(p.dmgDealt>damage,c.slug+' / '+plane.id+' stalled on '+id)
      }
      assert(respawned,c.slug+' / '+plane.id+' no respawn on '+id)
      if(id==='upgrade' && c.slug==='kaelis') expect('spin')
      if(id==='upgrade' && c.slug==='vhalrik') expect('souls')
    } else if(id==='move' || id==='ult') {
      for(let i=0;i<900;i++) tick(id)
      assert(d.waiting && !d.fired)
      for(let attempt=0;attempt<2;attempt++) {
        observed.clear()
        assert(d.waiting)
        assert.equal(game.player.ultimate.charge,id==='ult'?1:0)
        d.fire()
        assert(!d.waiting && d.fired)
        for(let i=0;i<120;i++) tick(id)
        expect(id)
        if(id==='move' && d.dash) expect('push')
        if(id==='move' && c.slug==='ilyrien') expect('blink')
        assert(d.waiting && d.fired)
        d.tick(60)
        assert.equal(game.st.time,0)
        assert.equal(d.beat.id,id)
      }
    } else {
      // Check the effect again after a full loop, including the air meter.
      for(let pass=0;pass<3;pass++) {
        observed.clear()
        for(let i=0;i<240;i++) tick(id)
        if(id==='terrain') {
          expect(plane.id)
          if(plane===tides) expect('shallow')
        } else if(id==='outer') expect('outer','foe')
        else expect('cross')
      }
      for(let i=0;i<180;i++) tick(id)
    }
    assert.equal(d.confirmed.size,index)
    d.next()
    assert(d.confirmed.has(index))
  }
  assert(d.done)
  assert.deepEqual(DB.save,before)
  assert.equal(syncs,writes)
  clean(c.dex,plane)
}
console.log('PASS 25 combinations | 15s on every beat, 0 auto-advances, continuous hits and respawns, bounded pools')
console.log('PASS confirmations | movement and ult twice, three plane loops, full HP, zero save or sync changes')

// Exercise the real picker, button handlers, keyboard and run launch in a
// signed-in browser. Keep the first-frame checks in one JS task, before RAF.
function fixture(ids) {
  const $=s=>document.querySelector(s)
  const all=s=>[...document.querySelectorAll(s)]
  const check=(ok,msg)=>{if(!ok) throw Error(msg+' at '+innerWidth+'×'+innerHeight)}
  const {Game:game,UI,DB}=G
  for(const plane of G.Regions.ALL) DB.save.bestDepthByPlane[plane.id]=20
  function open(hero=1,plane=0) {
    UI.menu()
    $('#play').click()
    $('.pick [data-dex="'+G.STARTERS[hero].dex+'"]').click()
    $('#choose-champion').click()
    $('#plane-demo').click()
    document.querySelectorAll('.planes .grid button')[plane].click()
    check(UI.screen==='demo' && game.st.time===0,'frame one')
  }
  function cleanRun() {
    const {player:p,st}=game
    check(UI.screen==='run' && game.active && !st.demo && !$('.demo-steps') && !st.time &&
      p.hp===p.maxHp && p.level===1 && p.moves.length===1 && !p.dmgDealt && !p.cast && !p.rush &&
      !G.EnemyMgr.list.length && !G.Projectiles.all().length && !G.FX.count,'clean launch')
  }
  function exits() {
    open()
    $('#demo-skip').click()
    cleanRun()
    open()
    for(const type of ['keydown','keyup'])
      window.dispatchEvent(new KeyboardEvent(type,{key:'Escape',code:'Escape'}))
    cleanRun()
  }
  function matrix(hero) {
    const {slug}=G.STARTERS[hero]
    const movement=slug==='rhogar'?'Dash':slug==='ilyrien'?'Blink':'Move'
    const labels=['Attack','Tier 3','Evolution',movement,'Ultimate','Terrain','Outer','Depth']
    for(let plane=0;plane<5;plane++) {
      open(hero,plane)
      const before=JSON.stringify(DB.save)
      const tabs=all('.demo-sections button')
      check(tabs.length===2 && tabs[0].textContent.includes('Champion Abilities') &&
        tabs[1].textContent.includes('Plane Mechanics') && !$('.demo progress'),'section controls')
      const tabWidth=tabs[0].getBoundingClientRect().width
      const confirmed=new Set()
      function selected(id) {
        const kit=ids.indexOf(id)<5,offset=kit?0:5
        const steps=all('.demo-steps button')
        check(tabs[0].ariaPressed===String(kit) && tabs[1].ariaPressed===String(!kit),'active section '+id)
        check(tabs[0].getBoundingClientRect().width===tabWidth,'tabs moved on '+id)
        check(steps.length===(kit?5:3) && steps.every((b,i)=>b.dataset.step===ids[offset+i] &&
          b.textContent===labels[offset+i] && b.classList.contains('confirmed')===confirmed.has(b.dataset.step)),
          'labels and confirmations on '+id)
        const active=all('.demo-steps [aria-current=step]')
        check(game.st.demo?.beat.id===id && active.length===1 && active[0].dataset.step===id,'select '+id)
        const next=$('#demo-next')
        const label=id==='ult'?'Plane Mechanics':id==='wild'?'Start Run':kit?'Next Ability':'Next Mechanic'
        check(!next.disabled && next.textContent===label,'advance from '+id)
        for(const row of [tabs,steps]) {
          const boxes=row.map(b=>b.getBoundingClientRect())
          check(boxes.every((r,i)=>r.top===boxes[0].top && (!i || boxes[i-1].right<=r.left)),
            'single row without overlap on '+id)
        }
        const bar=$('.demo-bar').getBoundingClientRect(),card=$('.demo-card').getBoundingClientRect()
        check(card.top-bar.bottom>=Math.min(140,innerHeight*.35),'battlefield covered on '+id)
        for(const b of all('.demo button:not([hidden])')) {
          const r=b.getBoundingClientRect()
          check(r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
            r.width>=44 && r.height>=36 && b.scrollWidth<=b.clientWidth+1 && b.scrollHeight<=b.clientHeight+1 &&
            b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),id+' control '+b.textContent)
        }
      }
      // Browsing either section preserves its place but never confirms a step.
      function jump(button,id) {
        button.click()
        selected(id)
      }
      selected('attack')
      for(const id of ids.slice(1,5)) jump($('[data-step='+id+']'),id)
      jump(tabs[1],'terrain')
      jump($('[data-step=outer]'),'outer')
      jump($('[data-step=wild]'),'wild')
      jump(tabs[0],'ult')
      jump(tabs[1],'wild')
      jump(tabs[0],'ult')
      jump($('[data-step=attack]'),'attack')
      for(const id of ids) {
        selected(id)
        if(id==='terrain') {
          jump(tabs[0],'ult')
          jump(tabs[1],'terrain')
        }
        if(id==='move' || id==='ult') {
          for(let attempt=0;attempt<2;attempt++) {
            $('#demo-fire').click()
            check($('#demo-fire').disabled && $('#demo-next').classList.contains('ready'),'prompt fired')
            UI.demoFrame(2,[0,0])
            check(!$('#demo-fire').disabled && game.st.demo.waiting,'prompt rearmed')
            selected(id)
          }
        }
        if(id==='wild') check(JSON.stringify(DB.save)===before,'demo changed the save')
        $('#demo-next').click()
        confirmed.add(id)
      }
      cleanRun()
    }
  }
  return {open,exits,matrix}
}
await browser(async({evaluate:ev,send,api,wait})=>{
  await ev('window.demoTest=('+fixture+')('+JSON.stringify(ids)+');document.fonts.ready.then(()=>true)')
  for(const [width,height] of [[1280,800],[390,844],[375,667],[844,390]]) {
    const mobile=width<1000
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    await send('Emulation.setTouchEmulationEnabled',{enabled:mobile})
    await ev('demoTest.exits()')
    for(let hero=0;hero<5;hero++) await ev('demoTest.matrix('+hero+')')
    // Flush the normal ownership save from starting the real run. Only
    // requests made while rehearsing count against the demo.
    assert(await ev('G.Auth.syncNow()'))
    const start=api.calls.length
    await ev('demoTest.open()')
    async function press(selector) {
      const point=await ev(`(()=>{
        const r=document.querySelector('${selector}').getBoundingClientRect()
        return {x:r.x+r.width/2,y:r.y+r.height/2}
      })()`)
      if(mobile) {
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
        await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      } else for(const type of ['mousePressed','mouseReleased'])
        await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1})
    }
    await wait(mobile?900:15000)
    assert(await ev('G.Game.st.demo.beat.id==="attack" && G.Game.player.dmgDealt>0'))
    await press('[data-step=evolve]')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'evolve')
    await press('button[data-section=plane]')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'terrain')
    await press('button[data-section=abilities]')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'evolve')
    await press('[data-step=attack]')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'attack')
    await press('#demo-next')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'upgrade')
    await press('[data-step=move]')
    if(mobile) await press('#demo-fire')
    else {
      await ev('document.querySelector("#demo-next").focus()')
      for(let i=0;i<2;i++) for(const type of ['keyDown','keyUp'])
        await send('Input.dispatchKeyEvent',{type,code:'Space',key:' ',windowsVirtualKeyCode:32})
      assert.equal(await ev('G.Game.st.demo.beat.id'),'move')
    }
    assert(await ev('G.Game.st.demo.fired'))
    await press('#demo-next')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'ult')
    for(const code of ['KeyF','KeyN']) {
      for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,code,key:code.at(-1).toLowerCase()})
      if(code==='KeyF') assert(await ev('G.Game.st.demo.fired'))
    }
    assert.equal(await ev('G.Game.st.demo.beat.id'),'terrain')
    await wait(mobile?900:15000)
    assert.equal(await ev('G.Game.st.demo.beat.id'),'terrain')
    await press('#demo-next')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'outer')
    await press('#demo-next')
    assert.equal(await ev('G.Game.st.demo.beat.id'),'wild')
    assert.deepEqual(api.calls.slice(start).filter(c=>c.method!=='GET'),[])
    await press('#demo-skip')
    assert(await ev('G.UI.screen==="run" && G.Game.player.hp===G.Game.player.maxHp'))
    console.log('PASS',width+'x'+height,'| 25 combos, single rows of 5 / 3, tabs, confirmations, full-HP Start Run, frame-one Skip/Esc, 0 demo API writes')
  }
})
