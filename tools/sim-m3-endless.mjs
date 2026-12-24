// Seeded real game ticks. The endurance harness keeps the hero alive and
// clears each boss after 12 s to exercise every landing, reward and next wave.
// Separate unassisted runs measure survival without the harness.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'

const G={},math=Object.create(Math),read=f=>readFileSync(f,'utf8')
const doc={documentElement:{lang:'en'},querySelector:()=>({getContext:()=>({})})}
let seed=1203
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
  if(['js/core/input.js','js/main.js','js/core/auth.js','js/dev-panel.js','js/records-ui.js'].includes(file)) continue
  compileFunction(read(file),['G','Math','document'],{filename:file})(G,math,doc)
}
const game=G.Game,step=1/30,idle=[0,0]
const finite=(obj,keys)=>{for(const k of keys) assert(Number.isFinite(obj[k]),k+' = '+obj[k])}
const enemyKeys='x y hp maxHp damage speed xp goldDrop cool'.split(' ')
const shotKeys='x y vx vy life t pierce'.split(' ')
const maxima={enemies:0,bosses:0,shots:0,falls:0,fields:0,fx:0,particles:0,drops:0,zones:0}
const limits={enemies:128,bosses:6,shots:512,falls:8,fields:128,fx:168,particles:72,drops:512,zones:96}
G.UI={
  resume(){game.active=true},
  level(){G.LevelUp.offer(game.player)[0].apply()},
  shop(free,ch,evo){
    if(evo) return evo.apply()
    if(!free && !G.Chests.claim(ch,game.player,game.st)) return
    const [pick]=G.RunItems.roll(game.player,1,free?{boost:2,minTier:2}:ch.tier)
    if(pick) G.RunItems.add(game.player,pick)
  },
  end(win){assert(!win && game.player.dead && game.player.hp===0)}
}
function monitor(p,st) {
  const list=G.EnemyMgr.list,shots=G.Projectiles.all()
  finite(p,['x','y','hp','xp','level','gold','atk'])
  finite(st,['time','boss','runScore','spawn','timeAboveThreshold','longestReignSec'])
  if(st.landing) finite(st.landing,['at','x','y','slot','wave'])
  for(const e of list) {
    finite(e,enemyKeys)
    assert(e.speed<=365)
    if(e.boss) finite(e,['pressure','age','lock','wave'])
  }
  for(const s of shots) finite(s,shotKeys)
  const counts={enemies:list.length,bosses:list.filter(e=>e.boss&&!e.dead).length,shots:shots.length,
    falls:st.falls.length,fields:G.Combat.fieldCount,fx:G.FX.count,particles:G.FX.particles,
    drops:st.drops.length,zones:G.Hazards.zones.length+G.Hazards.aftermath.length}
  for(const k in counts) {
    maxima[k]=Math.max(maxima[k],counts[k])
    assert(counts[k]<=limits[k],k+' runaway '+counts[k])
  }
}
function start(c,plane) {
  G.DB.replace({})
  game.start(c.dex,plane)
  return [game.player,game.st]
}
for(const [i,c] of G.STARTERS.entries()) {
  const plane=G.Regions.ALL[i], [p,st]=start(c,plane)
  const checkpoints=[300,600,900,1200,1800],samples=[]
  let frame=0
  while(checkpoints.length) {
    assert(!st.over && game.active && frame++<60000)
    p.invuln=2
    // Walk a reproducible radial route through all five biome systems.
    p.x=st.time*G.Chests.levelSize/60
    p.y=0
    game.tick(step,idle)
    for(const e of G.EnemyMgr.list)
      if(e.boss && !e.dead && e.age>=12) e.die(null,true)
    if(st.puzzle) G.Wilderness.cancel()
    if(frame%5===0) monitor(p,st)
    if(st.time+1e-7<checkpoints[0]) continue
    const minutes=checkpoints.shift()/60
    const wave=st.boss,pool=G.Enemies.enemies[plane.id].bosses[(wave-1)%5]
    // Sample a new spawn at this exact position, level and time, independent
    // of how long the last landed boss has been alive.
    const e=G.Spawner.boss(G.getCreature(pool[0]),p.x,p.y,wave-1)
    finite(e,enemyKeys)
    assert(e.speed<=160 && (!samples.length || e.maxHp>samples.at(-1).hp && e.damage>samples.at(-1).dmg))
    samples.push({minutes,wave,level:p.level,depth:st.deepestDepth,hp:Math.round(e.maxHp),dmg:+e.damage.toFixed(1)})
  }
  assert(st.firstClear && st.boss>=10 && st.bossesSlain>st.boss && st.timeAboveThreshold>1100)
  game.finish(true)
  assert(!st.over)
  p.invuln=p.guardTime=p.sunShield=p.S.dodge=0
  for(let n=0;n<5 && !p.dead;n++) {p.invuln=0;p.guardTime=2;p.hurt(1e9)}
  game.tick(step,idle)
  assert(st.over && p.dead && !game.active)
  const survival=[]
  for(const depth of [G.Realm.threshold,G.Realm.threshold+1,G.Realm.threshold+10]) {
    const [hero,run]=start(c,plane)
    for(let n=1;n<11;n++) hero.levelUp()
    hero.x=(depth-.5)*G.Chests.levelSize
    for(let n=0;n<30*300 && !run.over;n++) game.tick(step,idle)
    assert(run.over && hero.dead)
    survival.push(+run.time.toFixed(1))
  }
  console.log('PASS',c.slug,plane.id,JSON.stringify({samples,survival,bosses:st.bossesSlain}))
}
// Leave all bosses alive for a second 30-minute run. Exercise sustained
// overlap and retirement even if the player never takes a single shot.
const [kite,run]=start(G.STARTERS[0],G.Regions.ALL[0])
kite.moves=[]
kite.invuln=2000
for(let i=0;i<54000;i++) {
  game.tick(step,idle)
  if(i%5===0) monitor(kite,run)
}
assert(run.boss>=19 && !run.firstClear && !run.over && maxima.bosses===6)
console.log('PASS no-kill overlap, death-only, finite stats, bounded maxima',JSON.stringify(maxima))
