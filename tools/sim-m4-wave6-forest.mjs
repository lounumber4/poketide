// Same steering and first-card upgrades as Waves 2-5. No injected hunters,
// hazards or invulnerability. Count completed windups and actual eruptions.
import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'

const {G,start}=harness(),dt=1/30
const {caps}=G.Forest,results=[]
function finite(o,keys) {
  for(const k of keys.split(' ')) assert(Number.isFinite(o[k]),k+' = '+o[k])
}
for(const [depth,time,level] of [[2,40,4],[5,60,7],[8,112,11],[12,152,15]]) {
  let alive=0,hunts=0,killed=0,bodies=0,shots=0,casts=0,triggers=0,hits=0
  let packs=0,fields=0,pods=0,zones=0,blooms=0,marks=0,guards=0
  const byKind={},survivors=[]
  for(let hero=0;hero<5;hero++) {
    let count=0
    for(let run=0;run<5;run++) {
      const {p,st}=start(4,depth,hero,time,901+depth*91+hero*11+run)
      while(p.level<level) {p.levelUp();G.UI.level()}
      st.nextFormation=time+9
      const hunters=new Set(),warnings=new Set(),paths=new Set(),seeds=new Set()
      for(let n=0;n<640 && !st.over && st.time<time+20;n++) {
        const a=(st.time-time)*(.92+run*.04)+hero+run*.61
        G.Game.tick(dt,[Math.cos(a),Math.sin(a)])
        if(st.puzzle) G.Wilderness.cancel()
        const list=G.EnemyMgr.list,projectiles=G.Projectiles.all(),s=st.forest
        bodies=Math.max(bodies,list.length)
        shots=Math.max(shots,projectiles.length)
        packs=Math.max(packs,list.filter(e=>e.flank).length)
        guards=Math.max(guards,list.filter(e=>e.bark).length)
        zones=Math.max(zones,st.foeZones?.length||0)
        finite(st,'time spawn runScore')
        finite(p,'x y vx vy hp dmgDealt xp gold chill')
        for(const e of list) {
          finite(e,'x y vx vy hp speed damage cool')
          if(e.miniBoss) hunters.add(e)
          if(e.intent) {
            finite(e.intent,'x y a age wind')
            if(e.intent.progress!=null) finite(e.intent,'progress')
            warnings.add(e.intent)
          }
          if(e.bark) finite(e.bark,'a left fraction cap')
          if(e.flank) finite(e.flank.target,'x y')
        }
        for(const shot of projectiles) finite(shot,'x y vx vy')
        for(const z of st.foeZones||[]) finite(z,'x y r dmg elapsed')
        if(!s) continue
        fields=Math.max(fields,s.fields.length)
        pods=Math.max(pods,s.fields.filter(z=>z.kind==='pod' && z.age<z.wind).length)
        marks=Math.max(marks,s.marks.length)
        for(const z of s.fields) {
          finite(z,'x y age r life dmg wind')
          if(z.kind==='pod') seeds.add(z)
          if(z.kind==='cloud') finite(z,'vx vy')
          if(z.to) finite(z.to,'x y')
          assert(!z.hit || z.age>=z.wind)
        }
        for(const z of s.marks) {
          paths.add(z)
          finite(z,'x y age r wind')
          assert(z.wind>=1.4 && (!z.hit || z.age>=z.wind))
        }
      }
      assert(st.over || st.time>=time+20)
      count+=Number(!st.over)
      hunts+=hunters.size
      killed+=[...hunters].filter(e=>e.dead).length
      for(const f of warnings) if(f.age+1e-8>=f.wind) {
        casts++
        const kind=f.kind
        byKind[kind]=(byKind[kind]||0)+1
      }
      blooms+=[...seeds].filter(z=>z.age>=z.wind).length
      for(const z of paths) {
        if(z.age>=z.wind) triggers++
        if(z.hit) hits++
      }
    }
    survivors.push(count)
    alive+=count
  }
  assert(casts>0 && bodies<=128 && shots<=512 && killed<=hunts)
  assert(fields<=caps.fields && packs<=caps.flankers && pods<=caps.pods && marks<=caps.marks && zones<=12)
  assert(depth===2?!hunts && !triggers:hunts>0 && triggers>0 && hits<=triggers)
  console.log('Lv.',depth,'survivors by champion',survivors,'completed windups',JSON.stringify(byKind))
  results.push({depth,alive:alive+'/25',survival:alive*4+'%',hunts,killed,casts,blooms,triggers,hits,
    fields,pods,packs,marks,guards,zones,bodies,shots})
}
console.table(results)
console.log('PASS 100 Forest encounters. Triggers count activated terrain marks, hits count first exposures. No early hits, NaNs or crashes.',caps)
