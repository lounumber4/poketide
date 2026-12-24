// node tools/sim-m2-polish-3.mjs baseline|final [--rows] [champion slug]
// Repeat polish-1's 50 starts five times, changing only the random seed.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'

const build=workerData?.build||process.argv[2]||'final',round=n=>+n.toFixed(3)
assert(['baseline','final'].includes(build))
if(isMainThread) {
  const read=file=>build==='baseline'?execFileSync('git',['show','aaf5e732:'+file],
    {encoding:'utf8',maxBuffer:8<<20}):readFileSync(file,'utf8')
  const sources={}
  for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
    if(['js/core/input.js','js/main.js','js/core/auth.js','js/dev-panel.js'].includes(file)) continue
    sources[file]=read(file)
  }
  const roster=JSON.parse(read('content/champions.json'))
  const only=process.argv.slice(3).find(a=>a!=='--rows')
  const rows=(await Promise.all(roster.map(async({slug},ci)=>{
    if(only && only!==slug) return []
    const worker=new Worker(new URL(import.meta.url),{workerData:{ci,sources,build}})
    const [runs]=await once(worker,'message')
    return runs
  }))).flat()
  assert(rows.length)
  const sum=(a,f)=>a.reduce((n,r)=>n+f(r),0)
  const mean=(a,f)=>a.length?round(sum(a,f)/a.length):null
  const group=(a,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,f)).map(([k,v])=>[k,v.length]))
  const summary={}
  for(const [slug,a] of Object.entries(Object.groupBy(rows,r=>r.hero))) {
    summary[slug]={runs:a.length,wins:sum(a,r=>r.won),winPct:mean(a,r=>100*r.won),
      freshWins:sum(a,r=>!r.veteran && r.won),veteranWins:sum(a,r=>r.veteran && r.won),
      timeouts:sum(a,r=>!r.won && !r.dead),
      seconds:mean(a,r=>r.seconds),depth:mean(a,r=>r.depth),maxDepth:Math.max(...a.map(r=>r.depth)),
      drainPerSec:round(sum(a,r=>r.drain)/sum(a,r=>r.seconds)),peak:Math.max(...a.map(r=>r.peak))}
  }
  for(const key of ['t2','t3','landing','chest','evolution']) {
    const a=rows.map(r=>r[key]).filter(Boolean)
    summary[key]={count:a.length,seconds:mean(a,r=>r.at),level:mean(a,r=>r.level),
      levels:group(a,r=>r.level),tiers:group(a,r=>r.tier),boss:group(a,r=>r.boss)}
  }
  console.log(JSON.stringify({build,...summary}))
  if(process.argv.includes('--rows')) for(const r of rows) console.log(JSON.stringify(r))
} else {
  const {sources,ci}=workerData
  const G={},math=Object.create(Math),canvas={getContext:()=>({})}
  const doc={documentElement:{lang:'en'},querySelector:()=>canvas}
  for(let [file,source] of Object.entries(sources)) {
    // Observe only actual HP restored at flat drain hits (no overheal,
    // ultimate, lifesteal, item or boss heals).
    if(file==='js/systems/combat.js') {
      const call=build==='baseline'?'pl.heal(m.drain':'pl.drain(m.drain'
      assert(source.includes(call))
      source=source.replace(call,'G.measure(pl,m.drain')
    }
    compileFunction(source,['G','Math','document'],{filename:file})(G,math,doc)
  }
  assert.deepEqual(G.DevMode.values,G.DevMode.defaults)
  const game=G.Game,hero=G.STARTERS[ci]
  const maxed=Object.fromEntries(G.Upgrades.LIST.map(u=>[u.id,u.max]))
  function run(i) {
    let seed=20001+ci*10+i%10+50*Math.floor(i/10)
    math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
    const plane=G.Regions.ALL[Math.floor(i/2)%5],veteran=!!(i%2)
    const row={seed,hero:hero.slug,plane:plane.id,veteran,drain:0,peak:0}
    G.DB.replace({...G.DB.defaults(),levels:veteran?{...maxed}:{}})
    let chests=0,rolling=0
    const window=[]
    const snapshot=boss=>({at:round(st.time),level:p.level,boss,tier:p.signature.evolved?'E':'T'+p.signature.lvl})
    G.UI={
      resume(){game.active=true},end(win){row.won=win},
      level(){
        G.LevelUp.offer(p)[0].apply()
        if(p.signature.lvl===2) row.t2??=snapshot(chests)
        if(p.signature.lvl===3) row.t3??=snapshot(chests)
      },
      shop(free,chest,evolution){
        if(free && ++chests===1) row.chest=snapshot(chests)
        if(evolution) {
          assert(evolution.apply())
          row.evolution=snapshot(chests)
          return
        }
        const tier=free?{boost:2,minTier:2}:chest.tier
        const [id]=G.RunItems.roll(p,3+p.S.choices+(tier.extraChoices||0),tier)
        if(id && (free || G.Chests.claim(chest,p,st))) G.RunItems.add(p,id)
        else if(chest) chest.cooldown=st.time+2
      }
    }
    game.start(hero.dex,plane)
    const {player:p,st}=game
    G.measure=(pl,n)=>{
      const hp=pl.hp
      if(build==='baseline') pl.heal(n)
      else pl.drain(n)
      const gain=pl.hp-hp
      if(!gain) return
      while(window.length && window[0].time<=st.time-1+1e-8) rolling-=window.shift().gain
      window.push({time:st.time,gain})
      row.drain+=gain
      rolling+=gain
      row.peak=Math.max(row.peak,rolling)
    }
    for(let j=0;j<37000 && !st.over && st.time<600-1e-8;j++) {
      const a=st.time*1.65,axis=G.U.norm(Math.cos(a)+.16,Math.sin(a))
      game.tick(1/60,st.landing?[1,0]:axis)
      if(!row.landing && st.landing) row.landing=snapshot(1)
    }
    assert(st.over||st.time>=600-1e-8)
    return {...row,seconds:round(st.time),level:p.level,kills:p.kills,depth:st.peakDepth,
      won:!!row.won,dead:!!p.dead,chests,drain:round(row.drain),peak:round(row.peak)}
  }
  parentPort.postMessage(Array.from({length:50},(_,i)=>run(i)))
}
