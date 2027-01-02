import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})
assert.match(readFileSync('tools/browser.mjs','utf8'),/spawn\(exe,\['--headless=new','--mute-audio'/)
assert.deepEqual(JSON.parse(readFileSync('docs/LOUIE-DEV-PRESET.json')),{
  enemyXp:.25,enemyHp:1.95,enemyDamage:1.4,enemySpeed:2.7,bossRate:1.85,bossXp:3,
  bossDamage:2.75,playerSpeed:1.05,depthStats:3,depthXp:1.45
})

// Run synchronously with real combat and simulated time. The page's animation
// loop never gets a turn between setting up and evaluating a scenario.
function fixture() {
  const {Game:game,EnemyMgr:foes,Spawner,Environment:env,BossCombat:boss,Projectiles:shots}=G
  const dt=1/60
  let st,p
  function check(ok,label) {if(!ok) throw Error(label)}
  const close=(x,y)=>check(Math.abs(x-y)<1e-6,x+' != '+y)
  function start(id='plains',hero=0) {
    let seed=317
    Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
    game.start(G.STARTERS[hero].dex,G.Regions.BY[id])
    p=game.player;st=game.st
    st.spawn=999
    p.S.dodge=p.S.regen=0
    G.World.reset(st.plane,722)
    G.Chests.reset(st.plane)
  }
  function foe(dex,x,y=0) {
    const e=Spawner.foe(G.getCreature(dex),x,y,G.Enemies.TIERS[1])
    e.elite=false;e.affix=null
    e.anim.dir=x>0?6:2
    foes.list.push(e)
    return e
  }
  function kill(dex,x,y,elite=false) {
    // Find a real qualifying death without patching gameplay RNG.
    while(G.U.hash(x,y,722+dex)>.06) x++
    const e=foe(dex,x,y)
    e.elite=elite
    e.aim=0
    e.die(null,true)
    return env.traps.at(-1)
  }
  function roles() {
    start()
    const dev=G.DevMode
    check(Object.keys(dev.values).length===14 && Object.values(dev.values).every(x=>x===1),'1x defaults')
    close(G.BossEncounter.dueAt(st,0),97.3)
    close(G.BossEncounter.lastAt(st),486.5)
    const archer=foe(25,-185)
    archer.cool=0
    archer.update(dt,p)
    close(archer.wind,.74/6-dt)
    check(shots.all().length===0,'archer aim')
    p.y=95
    for(let i=0;i<6;i++) archer.update(dt,p)
    check(!shots.all().length && archer.x===-185,'stop at range')
    archer.update(dt,p)
    const [shot]=shots.all()
    check(shot && shot.vx>400 && !shot.friendly && shot.vy===0,'strafe the locked aim')
    start()
    const charger=foe(7,-180)
    charger.cool=0
    charger.update(dt,p)
    close(charger.wind,.82/6-dt)
    p.y=100
    for(let i=0;i<41;i++) charger.update(dt,p)
    close(charger.y,0)
    check(charger.x>60 && p.hp===p.maxHp,'sidestep rush')
    start()
    const caster=foe(5,216)
    caster.cool=0
    for(let i=0;i<10;i++) caster.update(dt,p)
    close(caster.wind,1.05/6-10*dt)
    check(caster.wind>0 && caster.x===216 && foes.list.length===1,'summon windup')
    caster.update(dt,p)
    const adds=foes.list.filter(e=>e.caller===caster)
    check(adds.length===2 && adds.every(e=>e.hp<caster.hp*.25 && e.scale<caster.scale),'fragile summons')
    caster.die(null,true)
    for(let i=0;i<400;i++) caster.update(dt,p)
    check(foes.list.length===3,'kill stops summons')
    start()
    const guard=foe(34,90),ally=foe(12,130)
    close(ally.hurt(8),4)
    ally.x=220
    close(ally.hurt(8),8)
    ally.x=130
    guard.ward=1
    close(ally.hurt(8),7)
    close(ally.hurt(8),8)
    check(guard.broken>0,'broken ally ward')
    start()
    const burst=kill(8,0,0)
    p.x=burst.x
    env.update(.8,p,st,[0,0])
    check(!burst.armed && p.hp===p.maxHp,'delayed death burst')
    env.update(.15,p,st,[0,0])
    check(burst.armed && p.hp<p.maxHp,'burst hits after warning')
    game.active=false
  }
  async function elites() {
    start()
    const rolled=new Map()
    for(let i=0;i<300;i++) {
      const e=Spawner.foe(G.getCreature(12),40000,0,G.Enemies.TIERS[0])
      if(e.elite) rolled.set(e.affix,e)
      else check(!e.affix,'affix on common')
    }
    check([...rolled.keys()].sort().join()==='Molten,Rooted,Swift,Warded','elite pool')
    for(const [key,e] of rolled) {
      e.x=-208;e.y=0;e.hover=true;e.cool=50;e.pulse=.01
      e.update(.02,p)
      if(key==='Swift') check(e.x+208>e.speed*.03,'speed burst')
      if(key==='Warded') {close(e.hurt(10),5);e.update(1.7,p);close(e.hurt(10),10)}
    }
    const [root,ember]=[true,false].map(snare=>st.enemyFields.find(f=>f.snare===snare))
    close(root.wind,.94/6)
    close(ember.wind,.48/6)
    close(root.life-root.wind,.18)
    close(ember.life-ember.wind,1.27)
    check(root.x===0 && ember.x<0,'affix fields')
    G.Tactics.fields(.4/6,p,st)
    check(!p.chill && p.hp===p.maxHp,'affix warning')
    G.Tactics.fields(.55/6,p,st)
    check(p.chill>0,'root snare')
    p.x=ember.x
    G.Tactics.fields(.1,p,st)
    check(p.hp<p.maxHp,'ember burn')
    G.Tactics.fields(1.1,p,st)
    check(!st.enemyFields.length,'ember expiry')
    const e=rolled.get('Swift')
    game.active=false
    await G.Sprites.sheet(e.dex,'Idle').img.decode()
    const c=document.createElement('canvas').getContext('2d')
    e.anim.loop('Idle')
    e.anim.draw(c,80,90,{gold:true})
    const data=c.getImageData(0,0,150,120).data
    let gold=0
    for(let i=0;i<data.length;i+=4) if(data[i]===255 && data[i+1]===218 && data[i+2]===82) gold++
    check(gold>40,'actual gold silhouette')
  }
  function planes() {
    const kinds=new Set(),traps=new Set()
    for(const id of ['plains','bog','tides','peaks','wilds']) {
      start(id)
      st.time=46
      G.Formations.update(dt,p,st,0)
      const f=st.formation
      check(f && f.left>1 && !foes.list.length,'formation preview '+id)
      kinds.add(f.name)
      G.Formations.draw(document.querySelector('#field').getContext('2d'),f)
      G.Formations.update(1.4,p,st,0)
      check(foes.list.length===f.entries.length && st.nextFormation>st.time,'wave '+id)
      const a=foes.list[0],m=a.march,x=a.x,y=a.y
      a.update(.1,p)
      check((a.x-x)*m.dx+(a.y-y)*m.dy>0,'formation motion')
      if(id==='plains') check(f.entries.every(q=>q.x<208),'escape gap')
      if(id==='bog') check(f.entries.every(q=>q.dx===1),'surge front')
      if(id==='tides') check(f.entries.every(q=>q.dy===1),'tide front')
      if(id==='peaks') check(G.Hazards.zones.length===3 && a.role==='charger','rain pack')
      if(id==='wilds') check(f.entries.some(q=>q.dx<0) && f.entries.some(q=>q.dx>0),'pincer')
      for(const [i,dex] of [32,25,12,7,12,8].entries()) {
        start(id)
        const t=kill(dex,-14,0,i===4)
        check(t && t.role===i && t.key===st.plane.color.toLowerCase() && t.wind>=.8,'trap '+id+'/'+i)
        traps.add(t.type)
        p.x=t.x+(i===3?74:0)
        env.update(t.wind-.05,p,st,[0,0])
        check(!t.armed && p.hp===p.maxHp,'early trap '+id+'/'+i)
        env.update(.06,p,st,[0,0])
        check(t.armed && (i!==3 || (t.to && (env.speed(p)<1 || p.hp<p.maxHp))),'armed lane '+id)
        check(i!==5 || p.hp<p.maxHp,'burst '+id)
        env.update(4,p,st,[0,0])
        check(!env.traps.length,'expiry')
      }
      start(id)
      for(let i=0;i<10;i++) kill(8,112,i*21)
      check(env.traps.length===3,'death trap cap '+id)
      G.World.openArena({x:0,y:0,r:150})
      check(!env.traps.length,'arena cleanup')
    }
    check(kinds.size===5 && traps.size===30,'plane variants')
    game.active=false
  }
  function bosses() {
    const names=new Set(),attacks=new Set()
    const make=dex=>{
      start()
      const e=Spawner.boss(G.getCreature(dex),172,0,0)
      foes.list.push(e)
      p.invuln=99
      e.age=4
      return e
    }
    for(const c of G.DEX.filter(c=>c.boss)) {
      let e=make(c.dex)
      e.hp=e.maxHp*.501;e.hurt(.01)
      check(e.phase===1,'early frenzy')
      e.hp=e.maxHp*.5;e.hurt(.01)
      G.UI.hud()
      check(e.phase===2 && e.marks.length && document.querySelector('.boss-hud.enraged')?.innerText.includes('FRENZY'),'half HP '+c.dex)
      let first,firstCooldown
      for(const phase of [1,2]) {
        const cycle=e.signature['phase'+phase]
        for(let i=-1;i<cycle.length;i++) {
          e=make(c.dex)
          e.phase=phase
          if(i<0) e.nextFigure=0
          else e.index=i
          boss.cast(e,p)
          if(i<0) {
            names.add(e.figure.name)
            check(!e.marks.some(f=>G.BossEncounter.covers(f,e.figure.exit)),'signature exit')
            if(phase===1) first=e.figure.wind
            else check(e.figure.wind<first && e.marks.length===3,'enhanced figure '+c.dex)
          } else attacks.add(e.pattern)
          check(e.marks.length,'missing '+e.pattern)
          for(let j=0;j<360 && !e.exposed;j++) {
            check(boss.zones()<=3 && e.marks.every(f=>f.wind>=.8),'wind or cap '+e.pattern)
            if(j<48) check(!e.dash && !shots.all().length && !e.marks.some(f=>f.fired),'early strike')
            e.update(dt,p)
          }
          check(e.exposed && !e.dash && !e.marks.length && !shots.all().some(s=>s.life>0),'recovery '+e.pattern)
          if(i<0) {
            if(phase===1) firstCooldown=e.cool
            else check(e.cool<firstCooldown,'frenzy cooldown '+c.dex)
          }
          const x=e.x,y=e.y,hp=p.hp
          p.invuln=0;p.x=x;p.y=y
          for(let j=0;j<89;j++) e.update(dt,p)
          check(e.exposed && x===e.x && y===e.y && hp===p.hp && !e.marks.length,'punish window '+e.pattern)
          e.update(dt,p)
          check(!e.exposed,'recovery end')
        }
      }
    }
    check(names.size===6 && attacks.size===new Set(Object.values(G.Bosses).flatMap(b=>[...b.phase1,...b.phase2])).size,'all boss patterns')
    // Crossing half health must preserve the rest of a committed recovery.
    const mid=make(226)
    mid.nextFigure=0
    boss.cast(mid,p)
    for(let i=0;i<150 && !mid.exposed;i++) mid.update(dt,p)
    check(mid.exposed,'first recovery')
    for(let i=0;i<30;i++) mid.update(dt,p)
    const before=mid.recovery
    mid.hp=mid.maxHp*.5
    mid.hurt(1)
    check(mid.phase===2 && mid.exposed && !mid.marks.length,'defer frenzy cast')
    close(mid.recovery,before)
    for(let i=0;i<59;i++) mid.update(dt,p)
    check(mid.exposed && !mid.marks.length,'full cross-phase window')
    mid.update(dt,p)
    check(!mid.exposed && mid.marks.length && mid.marks.every(f=>f.wind>=.8),'frenzy after recovery')
    const a=make(226),b=Spawner.boss(G.getCreature(114),-130,0,4)
    foes.list.push(b)
    boss.cast(a,p);boss.cast(b,p)
    st.landing=boss.warn(G.getCreature(226),1,p,0)
    check(boss.zones()<=3,'shared landing cap')
    for(let i=0;i<660;i++) {
      a.update(dt,p);b.update(dt,p)
      check(boss.zones()<=3,'shared overlap cap')
    }
    const e=make(220)
    e.hp=e.maxHp*.501
    shots.spawn({boss:e,friendly:false,x:90,y:0})
    shots.spawn({x:e.x,y:e.y,m:p.moves[0],hits:new Set()})
    p.moves=[]
    G.Combat.tick(dt,p,0)
    check(e.phase===2 && !shots.all().some(s=>s.boss===e && s.life>0),'cancel volley during collisions')
    game.active=false
    return {figures:names.size,patterns:attacks.size}
  }
  async function scene(name) {
    const duel=name.includes('boss'),phone=name.startsWith('phone'),traps=name.includes('traps')
    start(duel?'peaks':traps?'wilds':'plains',duel?4:traps?1:0)
    for(let i=1;i<7;i++) p.levelUp()
    G.Moves.levelUp(p.moves[0])
    G.Moves.levelUp(p.moves[0])
    G.RunItems.add(p,p.creature.relics[0].id)
    G.FX.clear()
    Object.assign(p,{gold:36,kills:duel?228:157,xp:68,hp:p.maxHp-27})
    st.time=duel?318:84
    st.nextFormation=140
    if(duel) {
      const e=Spawner.boss(G.getCreature(56),phone?156:220,46,2)
      foes.list.push(e)
      Object.assign(e,{age:15,hp:e.maxHp/2,trail:.57})
      e.anim.dir=6
      e.hurt(.1)
      boss.update(e,p,.44)
      e.anim.update(.18)
      p.x-=phone?95:119;p.y+=phone?-124:61
      st.boss=3
      st.bankedXp=115
      foe(44,-236,-43)
      foe(58,phone?109:-215,phone?222:136)
      foe(54,phone?-274:-330,phone?118:35)
      if(!phone) foe(51,-90,-112)
    } else if(traps) {
      kill(25,-176,36)
      env.update(.66,p,st,[0,0])
      kill(7,60,-107)
      env.update(.24,p,st,[0,0])
      kill(8,134,65)
      env.update(.46,p,st,[0,0])
      foes.list=[]
      foe(68,-248,-58);foe(67,246,110);foe(70,265,-85);foe(51,-101,161)
    } else {
      const archer=foe(25,-267,-62),charger=foe(13,216,90)
      archer.special(p,280,.17);archer.wind=.29/6
      charger.special(p,225,Math.PI+.32);charger.wind=.48/6
      const elite=foe(68,198,-88)
      Object.assign(elite,{elite:true,affix:'Swift',hp:elite.hp*.69})
      const caller=foe(29,-78,160)
      caller.special(p,160,0);caller.wind=.46/6
      foe(34,-277,135);foe(12,-223,150);foe(8,328,18);foe(12,86,-116)
    }
    game.active=false
    await Promise.all([p,...foes.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
    await document.fonts.ready
    game.active=true
    game.draw()
    game.active=false
    await Promise.all([...document.querySelectorAll('#hud img')].map(img=>img.decode()))
    if(duel) {
      check(document.querySelector('.xp-bank').innerText.includes('Banked XP'),'bank HUD')
      check(document.querySelector('.boss-hud.enraged'),'frenzy HUD')
    }
    for(const el of document.querySelectorAll('#hud>*,.boss-title,.vitals>*')) {
      const b=el.getBoundingClientRect()
      check(b.left>=-1 && b.right<=innerWidth+1 && b.bottom<=innerHeight && el.scrollWidth<=el.clientWidth+1,'HUD overflow '+el.className)
    }
  }
  return {roles,elites,planes,bosses,scene}
}

await browser(async({evaluate,send,wait})=>{
  await evaluate('window.p6=('+fixture+')();true')
  await evaluate('p6.roles()')
  console.log('PASS five roles, locked aim and rush, channel, breakable aura, burst, defaults and cadence')
  await evaluate('p6.elites()')
  console.log('PASS gold sprite pixels and four affixes')
  await evaluate('p6.planes()')
  console.log('PASS five formations and 30 death traps, arming, cap, expiry and cleanup')
  console.log('PASS boss phases, shared cap, windups and punish windows',await evaluate('p6.bosses()'))
  for(const name of ['desktop-enemy-roles-elites','desktop-death-traps','desktop-boss-phase2','phone-boss-combat']) {
    const mobile=name.startsWith('phone'),width=mobile?390:1280,height=mobile?844:800
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile})
    await evaluate('p6.scene('+JSON.stringify(name)+')')
    await wait(110)
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height])
    if(output) writeFileSync(join(output,name+'.png'),png)
    console.log('PASS '+name+' '+width+'x'+height)
  }
})
