// Five independent routes per champion at each depth. Use production movement,
// spawns and damage, with first-card level ups and no invulnerability.
import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
const {G,start}=harness(),dt=1/30
const results=[]
function finite(o,keys) {
  for(const k of keys.split(' ')) assert(Number.isFinite(o[k]),k+' = '+o[k])
}
for(const [depth,time,level] of [[2,40,4],[5,60,7],[8,112,11],[12,152,15]]) {
  let alive=0,hunts=0,killed=0,bodies=0,shots=0,casts=0,eruptions=0,hits=0,damage=0
  const byDex={},survivors=[]
  for(let hero=0;hero<5;hero++) {
    let count=0
    for(let run=0;run<5;run++) {
      const {p,st}=start(0,depth,hero,time,801+depth*91+hero*11+run)
      while(p.level<level) {p.levelUp();G.UI.level()}
      st.nextFormation=time+9
      const hunters=new Set(),paths=new Set(),warnings=new Map(),completed=new WeakSet()
      for(let n=0;n<640 && !st.over && st.time<time+20;n++) {
        const a=(st.time-time)*(.92+run*.04)+hero+run*.61
        G.Game.tick(dt,[Math.cos(a),Math.sin(a)])
        if(st.puzzle) G.Wilderness.cancel()
        const list=G.EnemyMgr.list,projectiles=G.Projectiles.all()
        bodies=Math.max(bodies,list.length)
        shots=Math.max(shots,projectiles.length)
        finite(st,'time spawn runScore')
        finite(p,'x y vx vy hp dmgDealt xp gold')
        for(const e of list) {
          finite(e,'x y vx vy hp speed damage cool')
          if(e.miniBoss) hunters.add(e)
          if(e.dex<116 || e.dex>134 || e.standard) continue
          if(e.intent) {
            finite(e.intent,'x y a age wind')
            if(!completed.has(e.intent)) warnings.set(e,e.intent)
          }
          // Count completed windups. Ignore deaths or landing cancellations.
          const f=warnings.get(e)
          if(f && f.age+1e-8>=f.wind) {
            warnings.delete(e)
            completed.add(f)
            casts++
            byDex[e.dex]=(byDex[e.dex]||0)+1
          }
        }
        for(const s of projectiles) finite(s,'x y vx vy')
        for(const z of st.foeZones||[]) finite(z,'x y r dmg elapsed')
        for(const f of st.plains?.paths||[]) {
          paths.add(f)
          finite(f,'x y age')
          for(const s of f.segments) {
            finite(s,'x y light wind r')
            finite(s.to,'x y')
            assert(s.wind-s.light>=1.1 && (!s.fired || f.age>=s.wind))
          }
        }
      }
      assert(st.over || st.time>=time+20)
      count+=Number(!st.over)
      hunts+=hunters.size
      killed+=[...hunters].filter(e=>e.dead).length
      for(const f of paths) {
        if(f.segments[0].fired) eruptions++
        if(f.hit) hits++
        if(f.damaged) damage++
      }
    }
    survivors.push(count)
    alive+=count
  }
  assert(casts>0 && bodies<=128 && shots<=512 && killed<=hunts)
  assert(depth===2?!hunts && !eruptions:hunts>0 && eruptions>0 && hits<=eruptions)
  console.log('Lv.',depth,'survivors of five per champion',survivors,'completed casts by dex',JSON.stringify(byDex))
  results.push({depth,alive:alive+'/25',survival:alive*4+'%',hunts,killed,casts,eruptions,hits,damage,bodies,shots})
}
console.table(results)
console.log('PASS 100 Plains encounters, 20 seconds each or until defeat. Cracks count paths, hits count overlaps and damage counts unblocked hits. No early damage, NaNs or crashes.')
