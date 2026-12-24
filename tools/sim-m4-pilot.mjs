// 20-second encounters. No invulnerability, resets, scripted kills or stat edits.
// Pick the first real card per level and run a curving route through live waves.
import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
const {G,start}=harness(),step=1/30
const peak={bodies:0,shots:0,zones:0,drops:0}
const finite=(o,keys)=>{for(const k of keys) assert(Number.isFinite(o[k]),k+' = '+o[k])}
const results=[]
for(const [depth,time,level] of [[3,40,4],[5,60,7],[8,112,11],[12,152,15]]) {
  let alive=0,kills=0,casts=0,dps=0,seconds=0,hp=0
  for(let hero=0;hero<5;hero++) for(let plane=0;plane<5;plane++) {
    const {p,st}=start(plane,depth,hero,time,801+depth*91+hero*11+plane)
    while(p.level<level) {p.levelUp();G.UI.level()}
    st.nextFormation=time+9
    let hunter,previous
    for(let n=0;n<640&&!st.over&&st.time<time+20;n++) {
      const a=(st.time-time)*.98+hero
      G.Game.tick(step,[Math.cos(a),Math.sin(a)])
      if(st.puzzle) G.Wilderness.cancel()
      const list=G.EnemyMgr.list,shots=G.Projectiles.all()
      hunter??=list.find(e=>e.miniBoss)
      assert(hunter)
      if(hunter.intent && hunter.intent!==previous) casts++
      previous=hunter.intent
      finite(p,['x','y','vx','vy','hp','dmgDealt','xp','gold'])
      finite(st,['time','spawn','runScore'])
      for(const e of list) finite(e,['x','y','vx','vy','hp','damage','speed','cool'])
      for(const s of shots) finite(s,['x','y','vx','vy'])
      for(const z of st.foeZones||[]) finite(z,['x','y','r','dmg','elapsed'])
      peak.bodies=Math.max(peak.bodies,list.length)
      peak.shots=Math.max(peak.shots,shots.length)
      peak.zones=Math.max(peak.zones,st.foeZones?.length||0)
      peak.drops=Math.max(peak.drops,st.drops.length)
    }
    assert(st.over||st.time>=time+20)
    alive+=Number(!st.over)
    kills+=Number(!!hunter.dead)
    hp+=p.hp/p.maxHp
    seconds+=st.time-time
    dps+=p.dmgDealt
  }
  results.push({depth,level,survived:alive+'/25',huntersKilled:kills,warnings:casts,
    meanHP:Math.round(100*hp/25)+'%',heroDPS:Math.round(dps/seconds),meanSeconds:+(seconds/25).toFixed(1)})
}
console.table(results)
console.log('Peaks',peak)
assert(peak.bodies<=128 && peak.shots<=512 && peak.zones<=12 && peak.drops<=512)
assert(results.every(r=>r.heroDPS>0 && r.warnings>0 && r.meanSeconds>5 &&
  r.huntersKilled>=0 && r.huntersKilled<=25 && r.survived!=='0/25'))
console.log('PASS 100 seeded hunts | 5 champions x 5 planes x 4 depths | finite, bounded')
