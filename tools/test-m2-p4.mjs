import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})

// Real combat with stationary, high-HP targets. Advance enemy clocks explicitly
// when testing immobilization. Boss and card tests use the normal game loop.
function fixture() {
  const {Game:game,EnemyMgr:foes,LevelUp,RunItems,Moves,UI,Projectiles}=G
  const $=selector=>document.querySelector(selector)
  let p,m,st
  const check=(ok,what)=>{if(!ok) throw Error(p.creature.slug+' / '+what)}
  function fresh(i,tier=1) {
    let seed=85
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    game.start(G.STARTERS[i].dex,G.Regions.BY.plains)
    p=game.player
    st=game.st
    st.spawn=999
    m=p.moves[0]
    for(let j=1;j<tier;j++) {
      // Advance offer eligibility without scaling the damage/charge fixture.
      p.level=j===1?2:6
      const card=LevelUp.offer(p).find(r=>r.category==='MILESTONE')
      check(card?.before && card.after,'missing milestone')
      card.apply()
    }
    check(m.lvl===tier,'tier')
    p.S.crit=-.05
  }
  function enemy(x,y,dex=12,hp=5000) {
    const e=new G.Enemy(G.getCreature(dex),x,y,{hp,spd:1,xp:1,dmg:4})
    Object.assign(e,{role:'chase',speed:0,cool:99})
    foes.list.push(e)
    return e
  }
  const hit=e=>e.hp<e.maxHp
  function frames(n) {
    for(let j=0;j<n;j++) {
      st.time+=1/60
      G.Combat.tick(1/60,p,st.time)
      G.FX.tick(1/60)
    }
    check(Number.isFinite(p.dmgDealt+p.x+p.y+p.hp),'nonfinite combat')
    game.draw()
  }
  function build(i) {
    fresh(i,2)
    const pair=p.creature.relics[0].id
    for(const c of G.STARTERS) for(const r of c.relics) if(c.dex!==p.dex)
      check(!RunItems.add(p,r.id) && !RunItems.pool(p,G.DB.save).some(it=>it.id===r.id),'foreign relic')
    for(const id of ['gate-plate','oak-heart','wind-bobbin']) check(RunItems.add(p,id),'passive')
    check(!RunItems.add(p,'hawk-pin') && RunItems.add(p,pair) && !RunItems.add(p,'hawk-pin'),'reserved pair')
    check(Object.keys(p.items).length===4 && RunItems.roll(p,20).every(id=>p.stacks(id)),'four relic types')
    const pool=Moves.poolFor(p.creature)
    for(const slot of Moves.slots) {
      const [def,duplicate]=pool.filter(d=>Moves.slot(d)===slot)
      check(Moves.learn(p,def) && !Moves.learn(p,duplicate||def),'one '+slot)
    }
    check(p.moves.length===4 && p.moves[0]===m && pool.every(d=>!Moves.learn(p,d)),'four weapons')
    check(LevelUp.offer(p).every(c=>!c.id || p.moves.some(x=>x.id===c.id)),'no fifth offer')
    UI.hud()
    check($('.slots').textContent.includes('Skills 3/3 · Relics 4/4') &&
      $('.pair-state').textContent.includes(p.creature.relics[0].name),'full HUD')
    UI.pause()
    const details=$('.loadout').innerText
    check([...p.moves.map(s=>s.name),p.ultimate.name,...Moves.slots].every(s=>details.includes(s)),'pause loadout')
    UI.resume()
    for(const b of [0,1]) {
      fresh(i,2)
      p.choices=4
      p.levelUp();p.levelUp()
      const rows=LevelUp.offer(p).filter(r=>r.category==='BRANCH')
      const before=G.Stats.moveFor(p,m)
      check(rows.length===2 && rows[b].apply() && !rows[1-b].apply(),'mutually exclusive branches')
      const after=G.Stats.moveFor(p,m)
      check(!LevelUp.offer(p).some(r=>r.category==='BRANCH'),'branch removed')
      for(const [key,k] of Object.entries(m.branch.mods))
        check(Math.abs(after[key]-before[key]*k)<1e-6,'effective '+key)
      const changes=Object.entries(p.moves[0].branch.mods).map(([key,k])=>key==='cd'?1/k:k)
      check(changes.some(k=>k>1) && changes.some(k=>k<1) && rows[b].hint.split(' · ').length===2,'trade-off')
    }
    fresh(i,3)
    check(!Moves.levelUp(m) && m.lvl===3 && !m.evolved,'cannot ascend by rank')
    check(RunItems.add(p,pair),'paired relic')
    const u=p.ultimate
    Moves.specialize(m,m.def.branches[0])
    LevelUp.offer(p).find(r=>r.category==='ULTIMATE').apply()
    const cost=G.Signatures.ultCost(p)
    check(u.quick && Math.abs(cost-560*2/3)<1e-8,'faster ultimate')
    enemy(-320,0).die(null,true)
    check(!u.charge,'no kill charge')
    enemy(-320,0).hurt(cost)
    check(u.charge===1 && !u.flare,'damage charge')
    p.hp-=20
    m.t=30
    const e=enemy(105,0),hp=p.hp
    frames(1)
    const earned=Math.min(1,(e.maxHp-e.hp)/G.Signatures.ultCost(p))
    check(hit(e) && u.flare && Math.abs(u.charge-earned)<1e-8,'ultimate fired and earned fresh charge')
    check([e.root>0,e.burn>0,p.hp>hp,p.invuln===0.6,e.freeze>0][i],'ultimate effect')
    const opacity=G.Settings.get('effectOpacity')
    const paint=G.SignatureArt.draw
    let alpha
    try {
      G.SignatureArt.draw=(ctx,...args)=>{alpha=ctx.globalAlpha;paint(ctx,...args)}
      G.Settings.set('effectOpacity',.1)
      game.draw()
      check(Math.abs(alpha-.1)<.001,'ultimate opacity')
    } finally {
      G.SignatureArt.draw=paint
      G.Settings.set('effectOpacity',opacity)
    }
  }
  function milestones(i) {
    for(const tier of [1,2,3]) {
      fresh(i,tier)
      if(i===0) {
        // A reusable split target now charges the rooting ultimate before
        // volley five. Keep a single side hit to isolate the bow's own root.
        const a=enemy(100,0),b=enemy(200,32,12,1)
        frames(19)
        check(hit(a) && Projectiles.all().length===(tier===1?1:2),'pierce or two-way split')
        frames(11)
        check(hit(b)===(tier>1),'side hit')
        frames(98)
        check(!a.root,'no early volley')
        frames(22)
        check(!p.ultimate.flare,'no ultimate during volley test')
        check(!!a.root===(tier===3),'fifth shot roots')
        if(tier===3) {
          a.speed=100
          a.update(.1,p)
          check(a.x===100,'root holds')
        }
      }
      if(i===1) {
        const a=enemy(96,0),wide=enemy(-12,146),far=enemy(219,0)
        frames(14)
        check(hit(a)===(tier<3),'charge delay')
        frames(37)
        check(hit(a) && hit(wide)===(tier>=2) && hit(far)===(tier===3),'cone coverage')
        const late=enemy(114,15)
        frames(17)
        check(hit(late)===(tier>=2),'ground hurts a late arrival')
      }
      if(i===2) {
        const a=enemy(90,0,12,1),rear=enemy(-138,0)
        frames(32)
        check(a.dead && !hit(rear) && p.wisps.length===(tier===1?0:1),'sector kill')
        if(tier>1) {
          const x=p.wisps[0].x
          frames(4)
          check(x!==p.wisps[0].x,'wisp orbits')
        }
        for(let n=0;n<4;n++) enemy(100,0).die(null,true)
        frames(1)
        check(!hit(rear),'no nova at five')
        enemy(100,0).die(null,true)
        frames(1)
        check(hit(rear)===(tier===3) && p.wisps.length===(tier===2?6:0),'six-soul nova')
      }
      if(i===3) {
        const a=enemy(94,0),rear=enemy(-110,0)
        frames(8)
        check(hit(a) && !p.x && !p.y && a.vx>0,'sword impact')
        const late=enemy(100,0),hp=a.hp
        frames(14)
        check((a.hp<hp)===(tier>=2) && hit(late)===(tier>=2),'reverse cut')
        check(!hit(rear),'no early spin')
        frames(36)
        check(hit(rear)===(tier===3) && !p.x && !p.y,'third swing spin')
      }
      if(i===4) {
        const a=enemy(104,0),b=enemy(182,25),c=enemy(-205,0)
        frames(12)
        const d=a.maxHp-a.hp
        frames(10)
        check(d>0 && a.maxHp-a.hp>2*d && hit(b)===(tier>=2) && !hit(c),'ramp and fork')
        frames(42)
        check(!a.freeze,'no early freeze')
        frames(6)
        check(!!a.freeze===(tier===3),'full ramp freeze')
        if(tier===3) {
          a.cool=.02;a.speed=100
          a.update(.1,p)
          check(a.x===104 && a.cool===.02,'freeze suspends attacks')
        }
      }
    }
  }
  function chest(i,tier=3,paired=true) {
    fresh(i,tier)
    // Keep the second boss payout to a single choice in this isolated
    // evolution fixture. Additional branches would change attack geometry.
    while(p.level<14) p.levelUp()
    st.bossChests=1
    if(paired) check(RunItems.add(p,p.creature.relics[0].id),'pair')
    const site=G.Chests.nearest(p)
    Object.assign(p,{x:site.x,y:site.y,gold:50})
    UI.shop(false,site)
    check(UI.screen==='relics' && !$('.evolution'),'ordinary chest')
    $('.relics section > button:last-child').click()
    p.x=p.y=0
    m.t=30
    st.time=G.Enemies.BOSS_SLOTS[0].at+33;st.boss=1;st.nextFormation=st.time+10
    const boss=G.Spawner.boss(G.getCreature(114),243,0,0)
    foes.list.push(boss)
    UI.shop(true)
    UI.level()
    check(game.active && UI.screen==='run' && !m.evolved,'living boss lock')
    boss.die(null,true)
    check(!LevelUp.evolution(p,st),'fall is not a chest')
    for(let j=0;j<130 && game.active;j++) game.tick(1/60,[0,0])
    check(UI.screen==='relics' && !game.active && st.slain===boss.c.name,'boss chest')
    check(!!$('.evolution')===(paired && tier===3),'tier plus relic required')
    game.draw()
  }
  function evolve(i) {
    const b=$('.evolution .grid button')
    check(b.dataset.category==='EVOLUTION' && b.innerText.includes(m.def.evolution.name),'evolution card')
    b.click();b.click()
    check(m.evolved && game.active && m.name===m.def.evolution.name && p.moves.length===1,'evolved in place')
    check(!LevelUp.evolution(p,st),'no repeated evolution')
    game.tick(0,[0,0])
    if(UI.screen==='levelup') {
      check(!!$('[data-category="SKILL"]'),'post-chest XP')
      $('[data-category="SKILL"]').click()
      for(const spell of p.moves.slice(1)) spell.t=30 // Isolate the evolved attack.
    }
    foes.list=[]
    G.FX.clear()
    G.Hazards.clear()
    st.drops=[]
    m.t=0
    if(i===0) {
      const a=enemy(210,0)
      frames(10)
      a.y=55
      frames(7)
      const shot=Projectiles.all()[0]
      check(shot.vy>0 && shot.vine.path.length>=2,'homing turn')
      const walker=enemy(34,0)
      frames(10)
      check(walker.root>0 && !hit(walker),'rooting vine')
    }
    if(i===1) {
      enemy(90,0)
      const left=enemy(15,-175),right=enemy(15,175)
      frames(27)
      check(hit(left) && !hit(right),'sweep start')
      frames(24)
      check(hit(right) && p.trails.filter(f=>f.kind==='magma').length===3,'sweep end')
      const late=enemy(148,0)
      frames(22)
      check(hit(late),'magma persists')
    }
    if(i===2) {
      enemy(95,0)
      const rear=enemy(-115,0)
      frames(46)
      const blade=Projectiles.all().find(s=>s.spectral)
      check(blade?.harvest && !hit(rear),'blade harvest')
      frames(20)
      check(blade.back && blade.vx<0,'return trip')
      m.t=10
      frames(45)
      check(!Projectiles.all().includes(blade) && hit(rear),'return explosion')
    }
    if(i===3) {
      const a=enemy(85,0),b=enemy(244,0)
      frames(28)
      const waves=Projectiles.all().filter(shot=>shot.m?.id===m.id)
      check(waves.length===2 && waves[0].hits.has(a) && waves[0].hits.has(b) &&
        hit(a) && hit(b) && !p.x && !p.y,'two radiant waves and a two-body pierce')
      p.guardTime=5
      p.update(.1,[0,0])
      check(p.x===0 && p.y===0 && p.sunShield>0 && !p.hurt(3) && !p.sunShield,'one-hit sword ward')
      p.update(.15,[0,0])
      check(p.hurt(3),'shield spent')
    }
    if(i===4) {
      const targets=[enemy(-153,-75,13),enemy(169,-110,68),enemy(182,93,70)]
      const other=enemy(305,0,15)
      enemy(-270,119,20); enemy(-362,-63,70); enemy(-84,192,12);enemy(313,148,13)
      for(let n=0;n<61;n++) game.tick(1/60,[0,0])
      game.draw()
      check(targets.every(hit) && !hit(other),'three distinct beams')
      window.checkFreeze=()=>{
        frames(9)
        check(targets.every(e=>e.freeze>0),'refracted frost')
      }
    }
    check($('.weapon-name').textContent.includes(m.name) && $('.pair-state').textContent.includes('Bound'),'HUD evolution')
    game.active=false
  }
  function choices(i,stage) {
    fresh(i)
    p.choices=4
    p.levelUp()
    if(stage>1) {
      Moves.levelUp(m)
      p.levelUp();p.levelUp()
    }
    if(stage===3) {
      Moves.specialize(m,m.def.branches[0])
      Moves.levelUp(m)
      p.levelUp();p.levelUp()
    }
    enemy(-192,-101,13);enemy(248,72,68);enemy(-102,184,20)
    game.draw()
    UI.level()
    const categories=[...document.querySelectorAll('.choice')].map(b=>b.dataset.category)
    check(categories.includes(['','SKILL','BRANCH','ULTIMATE'][stage]),'card selection')
    if(stage===2) check(!categories.includes('MILESTONE') && categories.filter(c=>c==='SKILL').length===2 &&
      categories.filter(c=>c==='BRANCH').length===2,'two branch offers')
    else check(categories.includes('RELIC'),'paired relic offer')
  }
  function queued() {
    fresh(0,2)
    while(p.level<5) p.levelUp()
    const pair=p.creature.relics[0]
    RunItems.add(p,pair.id)
    m.t=30
    const bosses=[220,114].map((dex,j)=>G.Spawner.boss(G.getCreature(dex),350,j*160,j))
    foes.list.push(...bosses)
    bosses[0].die(null,true)
    st.drops=[{x:0,y:0,value:p.need}]
    for(let i=0;i<122;i++) game.tick(1/60,[0,0])
    check(st.rewards.length===1 && st.bankedXp>=p.need && game.active &&
      !LevelUp.evolution(p,st),'second boss holds the first chest')
    bosses[1].die(null,true)
    st.drops=[]
    for(let j=0;j<130 && game.active;j++) game.tick(1/60,[0,0])
    for(const boss of bosses) {
      check(UI.screen==='relics' && st.slain===boss.c.name && !$('.evolution') &&
        !m.evolved && m.lvl===2 && st.bankedXp>=p.need,'loot precedes the queued milestone')
      $('.relics section > button:last-child').click()
      game.tick(0,[0,0])
    }
    check(UI.screen==='levelup' && !m.evolved,'banked level after chests')
    $('[data-category="MILESTONE"]').click()
    // The milestone now qualifies the next kill, never a chest already claimed.
    const next=G.Spawner.boss(G.getCreature(69),350,0,2)
    foes.list.push(next)
    next.die(null,true)
    for(let j=0;j<130 && game.active;j++) game.tick(1/60,[0,0])
    check(UI.screen==='relics' && !!$('.evolution') && !m.evolved,'queued milestone unlocks next chest')
    $('[data-category="EVOLUTION"]').click()
    check(m.evolved,'banked upgrade evolves')
    fresh(0)
    check(!m.evolved && m.lvl===1 && !m.branch && !p.stacks(pair.id) &&
      !p.ultimate.charge && !p.trails.length,'new run resets the build')
    game.active=false
  }
  return {build,milestones,chest,evolve,choices,queued}
}

function fit() {
  const main=document.querySelector('main')
  if(main.scrollWidth>innerWidth || main.scrollHeight>innerHeight)
    throw Error(main.className+' overflow '+main.scrollWidth+'×'+main.scrollHeight)
  for(const tile of main.querySelectorAll('.grid button,.tree-node.choice')) {
    let b=tile
    if(tile.matches('.choice')) {
      if(innerWidth===390) tile.click()
      else tile.focus()
      b=main.querySelector('.offer-detail')
      if(b.dataset.category==='RELIC' && b.querySelector('.trade')?.textContent!=='Pairs with Signature for Evolution')
        throw Error('missing synergy')
      if(b.dataset.category==='BRANCH' && !b.querySelector('.trade')?.textContent.includes('Cost '))
        throw Error('missing branch cost')
    }
    if(!b.dataset.category || !b.querySelector('.before')?.textContent ||
      !b.querySelector('.after')?.textContent || !b.textContent.includes('→') || !b.offsetWidth) throw Error(b.innerText)
    for(const e of [b,...b.querySelectorAll('*')]) {
      const r=e.getBoundingClientRect()
      if(r.top<0 || r.bottom>innerHeight || r.left<0 || r.right>innerWidth ||
        e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1)
        throw Error('Clipped '+e.outerHTML.slice(0,180))
    }
  }
}

await browser(async({evaluate:ev,send,wait})=>{
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600})
  async function capture(name,w=1280,h=800) {
    if(!output) return
    await ev('Promise.all([...document.images].map(img=>img.decode()))')
    await wait(90)
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[w,h])
    writeFileSync(join(output,name+'.png'),png)
  }
  await ev('G.Sprites.preload([...G.STARTERS.map(c=>c.dex),10,12,13,15,20,68,70])')
  await ev('document.fonts.ready.then(()=>true)')
  await ev('window.phase4=('+fixture+')();true')
  await ev('phase4.queued()')
  console.log('PASS overlapping bosses | banked milestone, post-boss evolution and clean restart')
  for(let i=0;i<5;i++){
    await ev('phase4.build('+i+');phase4.milestones('+i+');G.Game.active=false')
    console.log('PASS tiers, branches, slots, relics and ultimate | '+await ev('G.STARTERS['+i+'].name'))
  }
  for(const [w,h] of [[1280,800],[390,844]]) {
    await size(w,h)
    for(let i=0;i<5;i++) for(const stage of [1,2,3]) {
      await ev('phase4.choices('+i+','+stage+');('+fit+')()')
      if(stage===2 && i===0) await capture((w===1280?'desktop':'phone')+'-upgrade-cards',w,h)
    }
    console.log('PASS 15 upgrade trees | '+w+'×'+h)
  }
  await size(1280,800)
  for(let i=0;i<5;i++){
    await ev('phase4.chest('+i+',2);phase4.chest('+i+',3,false);('+fit+')()')
    await ev('phase4.chest('+i+');('+fit+')()')
    if(i===4) await capture('desktop-evolution-chest')
    await size(390,844)
    await ev('('+fit+')()')
    await size(1280,800)
    await ev('phase4.evolve('+i+')')
    if(i===4) {
      await capture('desktop-evolved-combat')
      await ev('checkFreeze()')
    }
    console.log('PASS post-boss gate and evolved attack | '+await ev('G.Game.player.moves[0].name'))
  }
})
