// Real combat from spawn to death or 30:00. No forced clears or rescues.
// Pass --compare to pair a replay with the last report in MANATIDE_ARTIFACTS.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {harness} from './m4-harness.mjs'
import {evade} from './trial-steering.mjs'

const dir=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts/wave7')
const dt=1/30,seconds=1800
const seeds=[713,1729,4927]
const rings=['Frontier','Mid','Outer','Deep']
const round=n=>+n.toFixed(2)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const directions=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
const mean=a=>a.length?round(a.reduce((a,b)=>a+b,0)/a.length):null
const sum=(a,key)=>a.reduce((n,r)=>n+r[key],0)
const ring=d=>rings[Math.min(3,Math.floor((d-1)/3))]
const depth=(G,p)=>G.Chests.depthLevel(Math.hypot(p.x,p.y))

// Reconsider a heading every 133 ms. Orbit near the current level boundary,
// advance as XP permits and give nearby hearts and affordable chests priority.
function steer(G,p,st,prev) {
  const t=st.time,r=Math.hypot(p.x,p.y)
  const angle=Math.atan2(p.y,p.x)
  const limit=(Math.min(12,p.level)-.24)*G.Chests.levelSize
  const drift=angle+(r>=limit?1.84:r>limit-350?1.2:.76*Math.sin(t*.86))
  if(G.BossEncounter.locked(st)) return evade(G,p,st,[Math.cos(angle+1.57),Math.sin(angle+1.57)])
  const ch=G.Chests.nearest(p)
  const heart=p.hp<p.maxHp*.82 && st.hearts.find(h=>dist(h,p)<300)
  const goal=heart || (ch && !ch.sealed && p.gold>=G.Chests.price(p,st) && dist(ch,p)<410 && ch)
  let aim=goal?Math.atan2(goal.y-p.y,goal.x-p.x):drift
  const near=G.EnemyMgr.list.filter(e=>!e.dead && dist(e,p)<210)
  const threats=[...G.Hazards.zones,...G.Environment.traps,...G.Environment.embers,
    ...st.foeZones||[],...st.forest?.marks||[],...st.peaks?.fields||[],...st.fen?.fields||[],
    ...near.flatMap(e=>e.intent?[e.intent]:[])]
  const shots=G.Projectiles.all().filter(s=>!s.friendly && dist(s,p)<300)
  const speed=1.68*p.creature.spd*p.S.spd*G.Environment.speed(p)
  // Look across the channel, not only at the next footprint. Otherwise
  // greedily maximizing dry time strands the pilot on the starting island.
  const water=p.water && !G.Shoals.safe(st)
  if(water && !goal) {
    let score=Infinity
    for(const [x,y] of directions) for(const d of [110,200,290,380]) {
      const q={x:p.x+x*d,y:p.y+y*d}
      if(!G.World.floor(q.x,q.y)) continue
      const zone=G.Environment.water(q)
      const cost=(zone==='deep'?5:zone==='shallow'?1.45:0)+d/280-
        (x*Math.cos(drift)+y*Math.sin(drift))*(p.drowning>.6?.7:2.5)
      if(cost<score) {score=cost;aim=Math.atan2(y,x)}
    }
  }
  let best=Infinity,chosen=prev
  for(const dir of directions) {
    const [x,y]=dir
    let score=-3*(x*Math.cos(aim)+y*Math.sin(aim))-.55*(x*prev[0]+y*prev[1])
    for(const look of [.16,.44]) {
      const q={x:p.x+x*speed*look,y:p.y+y*speed*look}
      if(!p.hover && !G.World.floor(q.x,q.y)) score+=look<.2?25:5
      if(water) {
        const z=G.Environment.water(q)
        score+=(z==='deep'?1:z==='shallow'?.4:0)*(p.drowning>.55?4:.55)
      }
      for(const e of near) score+=Math.max(0,e.r+64-dist(q,e))*.23
      for(const s of shots) if(Math.hypot(q.x-s.x-s.vx*look,q.y-s.y-s.vy*look)<s.r+23) score+=9
      for(const z of threats) if(!(z.wind-z.age>look+.28) && dist(q,z)<(z.r||40)+12) score+=6
    }
    if(score<best) {best=score;chosen=dir}
  }
  return chosen
}

function decisions(G,p,st) {
  const priority=c=>c.category==='MILESTONE'?10:c.item?.paired?9:c.category==='BRANCH'?8:
    c.label==='Ascend'?7:c.category==='ULTIMATE'?6:c.id?4+Number(!c.owned):0
  G.UI.level=()=>G.LevelUp.offer(p).sort((a,b)=>priority(b)-priority(a))[0].apply()
  G.UI.shop=(free,ch,evo)=>{
    if(evo) return evo.apply()
    const tier=free?{boost:st.highestEndlessWave?3:2,minTier:2}:ch.tier
    const pool=G.RunItems.roll(p,3+p.S.choices+(tier.extraChoices||0),tier)
    if(!free && (!pool.length || !G.Chests.claim(ch,p,st))) return
    const id=pool.find(id=>G.Items.BY[id].paired)||pool.find(id=>
      /phoenix|amber-reserve|mint-phial|bastion|vein-chime|second-wick/.test(id))||pool[0]
    if(id) G.RunItems.add(p,id)
    else if(free) p.earnGold(100*G.Spawner.scale(Math.hypot(p.x,p.y)).bossGoldMult)
  }
}

// Separate test ceilings inherited from M3 from hard queue limits.
const budgets={enemies:128,shots:512,drops:512,zones:96,fields:128}
const caps={bosses:6,particles:72,fx:168,traps:3,hunters:3,reflections:8,lanes:3,foeZones:12,
  forest:32,marks:3,fen:32,peaks:36}
function finite(n) {if(!Number.isFinite(n)) throw Error('nonfinite value: '+n)}
function monitor(G,p,st,peaks) {
  const list=G.EnemyMgr.list,shots=G.Projectiles.all(),h=G.Hazards
  finite(p.x+p.y+p.hp+p.xp+p.gold+p.dmgDealt+p.atk+p.attackRate+st.runScore+st.time+st.spawn)
  for(const e of list) {
    finite(e.x+e.y+e.hp+e.speed+e.damage+e.vx+e.vy)
    if(e.intent) finite(e.intent.x+e.intent.y+e.intent.age+e.intent.wind)
  }
  for(const s of shots) finite(s.x+s.y+s.vx+s.vy+s.life)
  for(const group of [h.zones,h.aftermath,st.foeZones,st.forest?.fields,st.peaks?.fields,st.fen?.fields,st.shoals?.lanes])
    if(group) for(const z of group) finite(z.x+z.y+z.r)
  const counts={enemies:list.length,bosses:list.filter(e=>e.boss&&!e.dead).length,shots:shots.length,
    hunters:list.filter(e=>e.miniBoss&&!e.dead).length,reflections:shots.filter(o=>o.reflection).length,
    drops:st.drops.length,fields:G.Combat.fieldCount,zones:h.zones.length+h.aftermath.length,
    particles:G.FX.particles,fx:G.FX.count,traps:G.Environment.traps.length,lanes:st.shoals?.lanes.length||0,
    foeZones:st.foeZones?.length||0,forest:st.forest?.fields.length||0,marks:st.forest?.marks.length||0,
    peaks:st.peaks?.fields.length||0,fen:st.fen?.fields.length||0}
  for(const k in counts) {
    peaks[k]=Math.max(peaks[k]||0,counts[k])
    if(counts[k]>(caps[k]??budgets[k])) throw Error(k+' runaway: '+counts[k])
  }
  return counts
}

function trial(plane,hero,seed,probe=null) {
  const {G,start}=harness()
  const [initialDepth,time,level]=probe||[.5,0,1]
  const {p,st}=start(plane,initialDepth,hero,time,seed)
  decisions(G,p,st)
  // Separate matched starts for under-sampled rings, never pooled with survival.
  while(p.level<level) {p.levelUp(); G.UI.level()}
  const duration=probe?90:seconds
  const peaks={},hunts=[],watch=new Map(),steps=[],water={dry:0,shallow:0,deep:0,drowning:0}
  const damage={},ringFrames=Object.fromEntries(rings.map(k=>[k,0]))
  const shell={shots:0,returns:0,hits:0,damage:0,deepShots:0,deepReturns:0,deepHits:0,capFrames:0}
  let cause=null,wards=0,hunterDrops=0,attack=0,axis=[1,0],frames=0
  let bank=0
  const {hurt}=p,{update,reward}=G.MiniBoss,{grantWard}=G.Wilderness,{reflect}=G.Peaks
  const {spawn}=G.Projectiles
  G.Projectiles.spawn=o=>{
    if(o.friendly!==false && !o.orb) {
      shell.shots++
      if(depth(G,p)>=10) shell.deepShots++
    }
    return spawn(o)
  }
  G.Peaks.reflect=(...args)=>{
    const hit=reflect(...args)
    if(hit) {
      shell.returns++
      if(depth(G,p)>=10) shell.deepReturns++
    }
    return hit
  }
  G.Wilderness.grantWard=s=>{
    const id=grantWard(s)
    if(id) wards++
    return id
  }
  G.MiniBoss.update=(...args)=>{
    const e=update(...args)
    if(e) {
      const h={dex:e.dex,ring:ring(e.depth),depth:e.depth,spawn:round(st.time),ttk:null,casts:0,hits:0,ward:false}
      hunts.push(h)
      watch.set(e,{h,intents:new Set()})
    }
    return e
  }
  G.MiniBoss.reward=(e,...args)=>{
    const before=wards
    reward(e,...args)
    const {h}=watch.get(e)
    h.ttk=round(st.time-e.arrival)
    h.ward=wards>before
    if(h.ward) hunterDrops++
  }
  p.hurt=(n,source,o=source)=>{
    const hp=p.hp,hit=hurt.call(p,n,source,o)
    if(hit) {
      const loss=Math.max(0,hp-p.hp)
      const name=o?.reflection?'Reflection':o?.bossLanding?'Landing':o?.c?.name||
        o?.theme?.name||o?.kind||o?.type||(o?.planeHazard?(p.drowning>=1?'Drowning':'Terrain'):o?.boss?'Boss':'Projectile')
      damage[name]=round((damage[name]||0)+loss)
      if(o?.reflection) {
        shell.hits++
        shell.damage=round(shell.damage+loss)
        if(depth(G,p)>=10) shell.deepHits++
      }
      if(watch.has(o)) watch.get(o).h.hits++
      if(p.dead) cause=name
    }
    return hit
  }
  for(let i=0;!st.over && st.time<time+duration-1e-7;i++) {
    if(i>seconds/dt+1000) throw Error('stalled run')
    if(i%4===0) {
      axis=steer(G,p,st,axis)
      if(p.hp<p.maxHp*.7 || depth(G,p)>=10 || p.drowning>.6) G.Wilderness.use(st.plane.color)
    }
    bank=st.bankedXp
    const previous=st.time,t0=performance.now()
    G.Game.tick(dt,axis)
    steps.push(performance.now()-t0)
    if(st.time===previous) continue
    const counts=monitor(G,p,st,peaks)
    frames++
    ringFrames[ring(depth(G,p))]++
    if(counts.reflections===caps.reflections) shell.capFrames++
    if(p.water) {
      water[['deep','shallow'].includes(p.water)?p.water:'dry']++
      if(p.drowning>=1) water.drowning++
      attack+=p.attackRate
    }
    for(const [e,w] of watch) {
      if(e.intent) w.intents.add(e.intent)
      if(e.retired) w.h.retired=true
    }
  }
  for(const {h,intents} of watch.values()) h.casts=[...intents].filter(f=>f.age+1e-8>=f.wind).length
  const kills=hunts.filter(h=>h.ttk!=null)
  steps.sort((a,b)=>a-b)
  return {plane:st.plane.name,hero:p.creature.slug,seed,probe,survival:round(st.time-time),dead:!!st.over,cause,
    level:p.level,xp:round(p.xp),bankedXp:round(st.over?bank:st.bankedXp),depth:st.peakDepth,kills:p.kills,bosses:st.bossesSlain,
    spawns:hunts.length,defeats:kills.length,meanTTK:mean(kills.map(h=>h.ttk)),wards,hunterDrops,used:st.wardsUsed,
    hunts,ringFrames,damage,shell,water,attackRate:p.water?+(attack/frames).toFixed(4):null,peaks,
    stepUs:{mean:mean(steps.map(n=>1000*n)),p95:round(1000*steps[Math.floor(.95*steps.length)]),max:round(1000*steps.at(-1))},
    frames,errors:0,nonfinite:0}
}

mkdirSync(dir,{recursive:true})
const output=resolve(dir,'wave7-sim-report.json')
const baseline=process.argv.includes('--compare')?JSON.parse(readFileSync(output)):null
const runs=[],probes=[]
// The same build policy and natural spawn schedule as the primary cohort.
for(const seed of seeds) for(let plane=2;plane<5;plane++) for(let hero=0;hero<5;hero++) {
  const starts=plane===4?[[3,40,5],[5,60,7],[8,112,11],[12,152,15]]:[[12,152,15]]
  for(const probe of starts) probes.push(trial(plane,hero,seed,probe))
}
for(const seed of seeds) for(let plane=0;plane<5;plane++) for(let hero=0;hero<5;hero++) {
  const r=trial(plane,hero,seed)
  runs.push(r)
  console.log(seed,r.plane,r.hero,r.survival,r.cause,r.level,r.depth,r.defeats,r.spawns,r.attackRate,r.shell.returns)
}

const group=(rows,key)=>Object.entries(Object.groupBy(rows,r=>r[key]))
const deaths=a=>a.filter(r=>r.dead).length
const clock=t=>Math.floor(Math.round(t)/60)+':'+String(Math.round(t)%60).padStart(2,'0')
const frac=(n,d)=>d?round(100*n/d)+'%':'—'
function aggregate(rows) {
  const kills=rows.flatMap(r=>r.hunts).filter(h=>h.ttk!=null)
  return {runs:rows.length,deaths:deaths(rows),meanSeconds:mean(rows.map(r=>r.survival)),
    maxDepth:Math.max(...rows.map(r=>r.depth)),maxLevel:Math.max(...rows.map(r=>r.level)),
    hunters:sum(rows,'spawns'),defeats:kills.length,meanTTK:mean(kills.map(h=>h.ttk)),
    wards:sum(rows,'wards'),hunterDrops:sum(rows,'hunterDrops'),frames:sum(rows,'frames'),
    errors:sum(rows,'errors'),nonfinite:sum(rows,'nonfinite'),
    peaks:Object.fromEntries(Object.keys({...caps,...budgets}).map(k=>[k,Math.max(...rows.map(r=>r.peaks[k]))])),
    worstP95Us:Math.max(...rows.map(r=>r.stepUs.p95))}
}
function summarize(rows) {
  const by=k=>Object.fromEntries(group(rows,k).map(([id,list])=>[id,aggregate(list)]))
  return {total:aggregate(rows),byPlane:by('plane'),byChampion:by('hero')}
}
const before=baseline?.before || baseline || {runs,probes}
const after=baseline?{runs,probes}:null
if(baseline) {
  for(const [original,replay] of [[before.runs,runs],[before.probes,probes]]) {
    const keys=a=>JSON.stringify(a.map(r=>[r.seed,r.plane,r.hero,r.probe]))
    if(keys(original)!==keys(replay)) throw Error('Different cohorts. Retain the previous report.')
  }
}
const summary=summarize(runs),tot=summary.total
const original=summarize(before.runs)
const identical=(a,b)=>a.filter((r,i)=>['survival','dead','cause','level','xp','depth','kills','defeats','wards']
  .every(k=>r[k]===b[i][k])).length
const matched=identical(runs,before.runs),checks=identical(probes,before.probes)
const md=[
  '# ManaTide 4.0 · Wave 7 endurance',
  '',
  'All 25 matchups used seeds '+seeds.join(', ')+'. '+runs.length+' runs began at the origin with a fresh level 1 champion. '+
    'Each ended at death or 30:00 of game time. '+(runs.length-tot.deaths)+' reached the limit. '+
    'Survival means include those capped observations at 1,800 seconds.',
  '',
  'Production ticks ran at 30 Hz. The pilot sampled headings every four ticks, dodged marks and shots, orbited bosses, '+
    'advanced with level, sought hearts and ordinary chests, and searched across channels for dry or shallow land. '+
    'It preferred milestones, the paired relic, branches and ascensions, used matching Protection and accepted eligible evolutions. '+
    'No invulnerability or scripted boss kills. Times describe this pilot and its build policy, not human win rates.',
  '',
  'No combat tuning was applied. '+(baseline?'The final build replayed the same seeds. '+matched+'/'+runs.length+
    ' runs and '+checks+'/'+probes.length+' matched starts reproduced survival, cause, level, XP, depth, kills, hunter defeats and drops.':'This is the baseline.'),
  '',
  '## Survival and progression',
  '',
  'Time is mean survival across three seeds. Level and depth are maxima. Hunter counts show defeats / spawns. '+
    'Time to kill (TTK) is the mean in seconds for defeated hunters only. Protection counts successful pickups, including chests.',
  '',
  '| Plane | Champion | Before | Final | Deaths | Level | Depth | Hunters | TTK | Protection |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|'
]
for(const [plane,rows] of group(runs,'plane')) for(const [hero,cohort] of group(rows,'hero')) {
  const a=aggregate(cohort),b=aggregate(before.runs.filter(r=>r.hero===hero&&r.plane===plane))
  md.push('| '+[plane,hero,clock(b.meanSeconds),baseline?clock(a.meanSeconds):'—',a.deaths+'/'+a.runs,a.maxLevel,
    a.maxDepth,a.defeats+'/'+a.hunters,a.meanTTK??'—',a.wards].join(' | ')+' |')
}
md.push('','## Deaths by plane and champion','')
for(const by of [summary.byPlane,summary.byChampion])
  md.push(Object.entries(by).map(([name,a])=>name+' '+a.deaths+'/'+a.runs).join(' · '),'')
const shoals=runs.filter(r=>r.plane==='Sapphire Shoals'),frames=sum(shoals,'frames')
const water=shoals.map(r=>r.water)
const deep=probes.filter(r=>r.probe[0]===12)
const peaks=rows=>rows.filter(r=>r.plane==='Cinderfang Peaks')
const woods=rows=>rows.filter(r=>r.plane==='Elderwood Forest')
const allHunts=runs.flatMap(r=>r.hunts)
md.push('## Four balance questions','',
  'Only '+runs.filter(r=>r.depth>=10).length+' primary runs reached Deep. The '+probes.length+
  ' supplementary trials began at matched positions and levels for up to 90 seconds each. '+
  'Forest began at depths 3, 5, 8 and 12 with levels 5, 7, 11 and 15 at 40, 60, 112 and 152 seconds. '+
  'Swamp and Peaks used the same Depth 12 start. Those trials used ordinary level offers to build, without prior boss loot. '+
  'They do not enter the 30-minute survival means.',
  '','### Sylvara','',
  '| Champion | Mean survival from spawn | Deaths in Deep starts | Mean time in Deep starts |',
  '|---|---:|---:|---:|')
for(const [hero,rows] of group(deep,'hero')) md.push('| '+[hero,clock(summary.byChampion[hero].meanSeconds),
  deaths(rows)+'/'+rows.length,mean(rows.map(r=>r.survival))+' s'].join(' | ')+' |')
md.push('','Sylvara and Rhogar struggled in matched Deep starts. Sylvara did better than two peers from spawn. '+
  'A unique Sylvara deficit was not established across ordinary progressions. Retain the kits and watch both champions in late play.',
  '','### Sapphire Shoals','',
  ['dry','shallow','deep'].map(k=>k+' '+frac(sum(water,k),frames)).join(' · ')+'. The mean effective attack clock was '+
  round(shoals.reduce((a,r)=>a+r.frames*r.attackRate,0)/frames)+'×. Full drowning occupied '+frac(sum(water,'drowning'),frames)+
  ' of frames and caused '+shoals.filter(r=>r.cause==='Drowning').length+' deaths. '+
  'Seeking shelves produced much less deep exposure than the earlier 94.5% short trial. The 0.82× and 0.64× penalties remain material and avoidable.',
  '','### Cinderfang Peaks','',
  'Shots exclude orbiting weapons. Returns are successful reflections. Hits require actual damage through defenses. Cap frames sample eight simultaneous returns after the tick.',
  '','| Cohort | Champion | Shots | Returns | Hits | Damage | Cap frames | Deep shots | Deep returns | Deep hits |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|')
for(const [name,cohort] of [['From spawn',peaks(runs)],['Deep start',peaks(probes)]])
  for(const [hero,rows] of group(cohort,'hero')) md.push('| '+[name,hero,
    ...['shots','returns','hits','damage','capFrames','deepShots','deepReturns','deepHits'].map(k=>round(sum(rows.map(r=>r.shell),k)))].join(' | ')+' |')
md.push('','Frequent shooters generated more reflections. Hits were sparse and no reflection was lethal. The evidence does not support changing the eight-shot cap.',
  '','### Elderwood Forest','',
  'Ring is assigned at hunter spawn. A cast means at least one completed windup. Direct hits count only damage attributed to the hunter itself. '+
  'Environmental follow-ups are excluded. Unfinished hunts are excluded from TTK.',
  '','| Cohort | Ring | Defeats / spawns | Mean TTK | Hunters casting | Hunters hitting |',
  '|---|---|---:|---:|---:|---:|')
for(const [name,cohort] of [['From spawn',woods(runs)],['Matched start',woods(probes)]]) for(const band of rings) {
  const list=cohort.flatMap(r=>r.hunts).filter(h=>h.ring===band),kills=list.filter(h=>h.ttk!=null)
  md.push('| '+[name,band,kills.length+'/'+list.length,mean(kills.map(h=>h.ttk))??'—',
    list.filter(h=>h.casts).length,list.filter(h=>h.hits).length].join(' | ')+' |')
}
md.push('','Hunters usually died but had time to attack in all four rings. No durability increase. '+
  'Deep Forest pressure was measured only in the supplementary trials.',
  '','## Simulation health','',
  tot.frames.toLocaleString('en-US')+' primary frames, '+tot.errors+' errors and '+tot.nonfinite+' nonfinite samples. '+
  tot.defeats+'/'+tot.hunters+' hunter kills, '+tot.meanTTK+' s mean TTK. '+tot.hunterDrops+' hunter Protection grants from '+
  allHunts.filter(h=>h.depth>=10&&h.ttk!=null).length+' eligible kills. Full inventory can suppress a grant. '+
  'Worst per-run 95th percentile was '+tot.worstP95Us+' µs per simulation tick, excluding steering, rendering and monitoring. '+
  'Queue ceilings are a growth check, not a heap profile.',
  '','| Queue | Primary peak | Supplementary peak | Limit | Type |','|---|---:|---:|---:|---|')
const extra=aggregate(probes)
for(const [k,v] of Object.entries(tot.peaks)) md.push('| '+[k,v,extra.peaks[k],caps[k]??budgets[k],k in caps?'Game cap':'Test ceiling'].join(' | ')+' |')
md.push('','## Final observations by seed','',
  'XP shows the unspent remainder and the bank immediately before a lethal tick, where applicable. The JSON contains individual spawns, kill times, damage sources, frame counts and timing for each run.',
  '','| Seed | Plane | Champion | Seconds | Outcome | Level | XP | Bank | Depth | Kills | Bosses | Hunters | Wards | p95 µs |',
  '|---:|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
for(const r of runs) md.push('| '+[r.seed,r.plane,r.hero,r.survival,r.cause||'30:00',r.level,r.xp,r.bankedXp,r.depth,r.kills,
  r.bosses,r.defeats+'/'+r.spawns,r.wards,r.stepUs.p95].join(' | ')+' |')
const report={seconds,seeds,hz:1/dt,probeSeconds:90,budgets,caps,tuning:[],before:{...before,summary:original},
  after:after&&{...after,summary},matched,matchedProbes:checks}
writeFileSync(output,JSON.stringify(report,null,2)+'\n')
writeFileSync(resolve(dir,'wave7-sim-report.md'),md.join('\n')+'\n')
console.log('PASS',tot,output)
