// Twenty seconds of ordinary steering per seed. Observe real cast releases,
// returns, summons and vents without bypassing damage or adding test spawns.
import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'

const {G,start}=harness(),dt=1/30
const {caps}=G.Fen,results=[]
function finite(o,keys) {
  for(const k of keys.split(' ')) assert(Number.isFinite(o[k]),k+' = '+o[k])
}
for(const [depth,time,level] of [[2,40,4],[5,60,7],[8,112,11],[12,152,15]]) {
  let alive=0,hunts=0,killed=0,bodies=0,shots=0,casts=0,vents=0,hits=0
  let raised=0,summoned=0,peakReturns=0,peakAdds=0,peakGraves=0,peakCorpses=0
  const byDex={},survivors=[]
  for(let hero=0;hero<5;hero++) {
    let count=0
    for(let run=0;run<5;run++) {
      const {p,st}=start(2,depth,hero,time,801+depth*91+hero*11+run)
      while(p.level<level) {p.levelUp();G.UI.level()}
      st.nextFormation=time+9
      const hunters=new Set(),warnings=new Set(),paths=new Set(),returns=new Set(),adds=new Set()
      for(let n=0;n<640 && !st.over && st.time<time+20;n++) {
        const a=(st.time-time)*(.92+run*.04)+hero+run*.61
        G.Game.tick(dt,[Math.cos(a),Math.sin(a)])
        if(st.puzzle) G.Wilderness.cancel()
        const list=G.EnemyMgr.list,projectiles=G.Projectiles.all(),s=st.fen
        bodies=Math.max(bodies,list.length)
        shots=Math.max(shots,projectiles.length)
        finite(st,'time spawn runScore')
        finite(p,'x y vx vy hp dmgDealt xp gold chill')
        let revived=0,units=0,graves=0
        for(const e of list) {
          finite(e,'x y vx vy hp speed damage cool')
          if(e.miniBoss) hunters.add(e)
          if(e.returned) {returns.add(e);if(!e.dead) revived++}
          else if(e.leader?.miniBoss) adds.add(e)
          if(!e.dead && (e.returned||e.leader?.miniBoss)) units++
          if(!e.dead && e.grave) graves++
          if(e.intent?.fen) {
            finite(e.intent,'x y a age wind')
            warnings.add(e.intent)
          }
        }
        for(const shot of projectiles) finite(shot,'x y vx vy')
        for(const z of st.foeZones||[]) finite(z,'x y r dmg elapsed')
        if(!s) continue
        peakReturns=Math.max(peakReturns,revived)
        peakAdds=Math.max(peakAdds,units)
        peakGraves=Math.max(peakGraves,graves)
        peakCorpses=Math.max(peakCorpses,s.corpses.length)
        assert(s.fields.length<=caps.fields && s.returns.length<=caps.returns)
        for(const z of s.fields) {
          finite(z,'x y age r life')
          if(z.to) finite(z.to,'x y')
        }
        for(const f of s.vents) {
          paths.add(f)
          finite(f,'x y age r wind')
          assert(f.wind>=1.4 && (!f.hit || f.age>=f.wind))
        }
      }
      assert(st.over || st.time>=time+20)
      count+=Number(!st.over)
      hunts+=hunters.size
      killed+=[...hunters].filter(e=>e.dead).length
      for(const f of warnings) if(f.age+1e-8>=f.wind) {
        casts++
        byDex[f.kind]=(byDex[f.kind]||0)+1
      }
      raised+=returns.size
      summoned+=adds.size
      for(const f of paths) {
        if(f.age>=f.wind) vents++
        if(f.hit) hits++
      }
    }
    survivors.push(count)
    alive+=count
  }
  assert(casts>0 && bodies<=128 && shots<=512 && killed<=hunts)
  assert(peakReturns<=caps.returns && peakAdds<=caps.adds && peakGraves<=caps.graves && peakCorpses<=caps.corpses)
  assert(depth===2?!hunts && !vents:hunts>0 && vents>0 && hits<=vents)
  console.log('Lv.',depth,'survivors by champion',survivors,'completed windups',JSON.stringify(byDex))
  results.push({depth,alive:alive+'/25',survival:alive*4+'%',hunts,killed,casts,raised,summoned,
    peakReturns,peakAdds,peakGraves,peakCorpses,vents,hits,bodies,shots})
}
console.table(results)
console.log('PASS 100 Swamp encounters. Vents count openings and hits count first exposures. No early damage, NaNs or crashes.',caps)
