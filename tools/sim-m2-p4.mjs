import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'
import {evade} from './trial-steering.mjs'

// Headless simulation of the game loop. No rendering, audio device or server.
const read=file=>readFileSync(file,'utf8')
const G={},math=Object.create(Math),canvas={getContext:()=>({})}
const doc={documentElement:{lang:'en'},querySelector:s=>s==='#field'?canvas:null}
for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
  if(['js/core/input.js','js/main.js','js/core/auth.js'].includes(file)) continue
  compileFunction(read(file),['G','Math','document'],{filename:file})(G,math,doc)
}
const game=G.Game,startSeed=317
function trial(c,veteran) {
  let seed=startSeed
  math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  // Replay the original defensive profile separately from the veteran test.
  const perks=veteran?G.Upgrades.LIST.map(u=>u.id):['hp','def','regen']
  const levels=Object.fromEntries(perks.map(k=>[k,G.Upgrades.BY[k].max]))
  G.DB.replace({...G.DB.defaults(),levels})
  const log=[]
  let evolved,atWarning
  G.UI={
    screen:'run',resume(){game.active=true},end(){},
    level(){
      assert(!G.BossEncounter.locked(game.st))
      const card=G.LevelUp.offer(game.player)[0]
      log.push(Math.floor(game.st.time)+'s '+card.title+' · '+card.before+' → '+card.after)
      card.apply()
    },
    shop(free,chest,evolution){
      assert(!G.BossEncounter.locked(game.st))
      if(evolution) {
        assert(free && evolution.apply())
        evolved=Math.floor(game.st.time)
        log.push(evolved+'s '+evolution.title+' · '+evolution.after)
      } else if(!free) chest.cooldown=game.st.time+2
    }
  }
  game.start(c.dex,G.Regions.BY.plains)
  const {player:p,st}=game
  for(let i=0;i<16000 && st.time<240-1e-8 && !st.over;i++) {
    const a=st.time*1.65
    const boss=G.EnemyMgr.list.find(e=>e.boss && !e.dead)
    const aim=c.signature.kind==='breath' && G.Projectiles.nearest(G.EnemyMgr.list,p.x,p.y,120)
    let steer=aim && (p.cast || p.moves[0].t<=.02)?[0,0]:[Math.cos(a),Math.sin(a)]
    if(boss) {
      // Carry the first Keywheel into the repeat encounter.
      if(p.heldBossItem && st.encounter?.stage.name==='blast') G.BossItems.activate()
      const dx=boss.x-p.x,dy=boss.y-p.y
      const breath=c.signature.kind==='breath'
      const range=breath?165:veteran && c.signature.kind==='longbow'?180:110
      const k=(Math.hypot(dx,dy)-range)/32
      // Face the target at release, then strafe out of its attack.
      steer=breath && p.cast && p.cast.time>=.39 && p.cast.time<=.8 ?
        (p.cast.time<.43?G.U.norm(dx,dy):[0,0]) : G.U.norm(k*dx-dy,k*dy+dx)
    }
    // Against a second Bronnekar the melee pilot was running into the
    // perimeter and getting pinned by the crowd. Stay within sword range
    // and keep moving until it is time to take cover from the bolts.
    const d=st.encounter
    if(d?.dex===220 && st.bossChests && c.signature.kind==='sword' &&
        ['enter','keys','ready','exposed'].includes(d.stage.name)) {
      const q=G.Encounters.at(d.anchor,G.Encounters.angle(d.anchor,p)+.55,90)
      steer=G.U.norm(q.x-p.x,q.y-p.y)
    } else steer=evade(G,p,st,steer)
    game.tick(1/60,steer)
    if(st.landing && !atWarning) atWarning=p.kills
    assert([p.x,p.y,p.hp,p.dmgDealt,st.time].every(Number.isFinite))
    assert(p.moves.length<=4 && Object.keys(p.items).length<=4)
  }
  console.log(c.name+'\n  '+log.join('\n  '))
  return {name:c.slug,seconds:Math.round(st.time),level:p.level,atWarning,evolved,kills:p.kills,
    damage:Math.round(p.dmgDealt),hp:Math.ceil(p.hp)}
}
console.log('Legacy defensive save, equal start, orbit and evasive steering, seed '+startSeed)
const defense=G.STARTERS.map(c=>trial(c,false))
console.table(defense)
const red=defense.find(c=>c.name==='rhogar')
assert(red && red.seconds>G.Enemies.BOSS_SLOTS[0].at+3 && red.kills>red.atWarning,
  'Rhogar should keep fighting past the first landing with defensive perks')
console.log('Legacy veteran save, equal start, bow at range, seed '+startSeed)
const runs=G.STARTERS.map(c=>trial(c,true))
console.table(runs)
for(const row of runs) assert(row.seconds===240 && row.hp>0 && row.evolved>=G.Enemies.BOSS_SLOTS[0].at+3 && row.kills>row.atWarning)
const kills=runs.map(r=>r.kills),levels=runs.map(r=>r.level)
assert(Math.max(...kills)/Math.min(...kills)<1.25 && Math.max(...levels)-Math.min(...levels)<=2)
console.log('PASS same seed '+startSeed+' | five post-boss evolutions, 240s each, kill spread <25%, level spread ≤2')
