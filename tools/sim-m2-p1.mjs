// Run once with --baseline and once without. Each row pairs by seed.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'

const ref=process.argv.includes('--baseline')?'3ad5da5d':null
const read=file=>ref?execFileSync('git',['show',ref+':'+file],{encoding:'utf8',maxBuffer:8<<20}):readFileSync(file,'utf8')
const G={},math=Object.create(Math),canvas={getContext:()=>({})}
const doc={documentElement:{lang:'en'},querySelector:()=>canvas}
for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
  if(['js/core/input.js','js/main.js','js/core/auth.js'].includes(file)) continue
  compileFunction(read(file),['G','Math','document'],{filename:file})(G,math,doc)
}
const game=G.Game,checkpoints=[180,360,600]
const maxed=Object.fromEntries(G.Upgrades.LIST.map(u=>[u.id,u.max]))
const live=()=>!!game.st.landing || G.EnemyMgr.list.some(e=>e.boss&&!e.dead)
function run(i) {
  const startSeed=20001+i, veteran=i%4>=2, push=!!(i%2)
  const dex=(G.LEGACY_STARTERS??G.STARTERS)[Math.floor(i/4)].dex,plane=G.Regions.ALL[i%5]
  let seed=startSeed
  math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  G.DB.replace({...G.DB.defaults(),levels:veteran?{...maxed}:{}})
  const row={seed,plane:plane.id,dex,veteran,push,levels:{},times:{},damage:0,contact:0,
    encounters:0,lockouts:0,interruptions:0}
  G.UI={
    resume(){game.active=true},
    end(){},
    level(){
      if(live()) row.interruptions++
      row.times[game.player.level]=+game.st.time.toFixed(2)
      G.LevelUp.offer(game.player)[0].apply()
    },
    shop(free,chest){
      if(live()) row.interruptions++
      const p=game.player,tier=free?{boost:2,minTier:2}:chest.tier
      const [id]=G.RunItems.roll(p,3+p.S.choices+(tier.extraChoices||0),tier)
      if(id && (free || G.Chests.claim(chest,p,game.st))) G.RunItems.add(p,id)
    }
  }
  game.start(dex,plane)
  const p=game.player,st=game.st,hurt=p.hurt
  // Count net HP lost to direct hits, excluding attrition and overkill.
  p.hurt=function(n,source,origin) {
    const hp=p.hp,hit=hurt.call(p,n,source,origin)
    const loss=Math.max(0,hp-Math.max(0,p.hp))
    row.damage+=loss
    if(source) row.contact+=loss
    return hit
  }
  let fighting=false,locked=false
  while(!st.over && st.time<600-1e-8) {
    // Circle while drifting east, and run straight out of landing markers.
    const a=st.time*1.7,dx=Math.cos(a)+(push?.58:.16),dy=Math.sin(a)
    const length=Math.hypot(dx,dy)
    game.tick(1/60,st.landing?[1,0]:[dx/length,dy/length])
    const now=live()
    if(now && !fighting) {row.encounters++;locked=false}
    if(now && !locked && st.bankedXp>0) {locked=true;row.lockouts++}
    fighting=now
    for(const t of checkpoints) if(!row.levels[t] && !p.dead && st.time>=t-1e-8) row.levels[t]=p.level
  }
  return {...row,depth:st.peakDepth,dead:!!p.dead,seconds:+st.time.toFixed(2)}
}
const runs=Array.from({length:60},(_,i)=>run(i))
const sum=k=>runs.reduce((s,r)=>s+r[k],0)
function mean(values) {
  return {n:values.length,mean:values.length?+(values.reduce((a,b)=>a+b)/values.length).toFixed(2):null}
}
function stats(key) {
  const keys=new Set(runs.flatMap(r=>Object.keys(r[key])))
  return Object.fromEntries([...keys].map(k=>[k,mean(runs.map(r=>r[key][k]).filter(Number.isFinite))]))
}
console.log(JSON.stringify({build:ref||'phase1',levels:stats('levels'),secondsToLevel:stats('times'),
  contactPercent:+(100*sum('contact')/sum('damage')).toFixed(2),deaths:sum('dead'),
  peakDepth:mean(runs.map(r=>r.depth)),encounters:sum('encounters'),lockouts:sum('lockouts'),
  interruptions:sum('interruptions'),runs},null,2))
