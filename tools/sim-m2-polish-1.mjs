// Same 50 starts, steering, upgrades and time step as sim-m2-p6.
// Pass stock or preset followed by the path to a clean detached 4b5b6032.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {compileFunction} from 'node:vm'
import preset from '../docs/LOUIE-DEV-PRESET-2.json' with {type:'json'}

const build=process.argv[2]||'final'
assert(['stock','preset','final'].includes(build))
const root=build==='final'?'.':process.argv[3]
if(build!=='final') {
  assert(root,'Specify a detached baseline checkout')
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
  assert.equal(git('rev-parse','HEAD'),'4b5b60322c9d4ec0d7473cc88a46c04bf442eb91')
  assert.equal(git('status','--porcelain'),'')
}
const read=file=>readFileSync(join(root,file),'utf8')
const G={},math=Object.create(Math),canvas={getContext:()=>({})}
const doc={documentElement:{lang:'en'},querySelector:()=>canvas}
for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
  if(['js/core/input.js','js/main.js','js/core/auth.js','js/dev-panel.js'].includes(file)) continue
  const loc=build==='preset' && file==='js/core/dev-mode.js'?{hostname:'test',search:'?dev=1'}:undefined
  let source=read(file)
  // Wrap only the direct hits inside ultimate(). This also catches all three
  // Craterfall bursts, but leaves status ticks and triggered relics separate.
  if(file==='js/systems/signatures.js') {
    const call='    ultimate(p,m,dt,hit)'
    assert(source.includes(call))
    source=source.replace(call,'    ultimate(p,m,dt,G.measure(hit))')
  }
  compileFunction(source,['G','Math','document','location'],{filename:file})(G,math,doc,loc)
}
if(build==='preset') G.DevMode.set(preset)
assert.deepEqual(G.DevMode.values,build==='preset'?preset:G.DevMode.defaults)
const game=G.Game,dt=1/60
const maxed=Object.fromEntries(G.Upgrades.LIST.map(u=>[u.id,u.max]))
const round=n=>+n.toFixed(2)
function run(i) {
  let seed=20001+i
  math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const ci=Math.floor(i/10),plane=G.Regions.ALL[Math.floor(i/2)%5],veteran=!!(i%2)
  const dex=G.STARTERS[ci].dex
  const row={seed,plane:plane.id,dex,veteran,levels:{},fires:[],fills:[],bossSeconds:0,bossFires:0,
    bossHp:0,bossKills:0,hearts:[0,0,0],ultDamage:0}
  G.DB.replace({...G.DB.defaults(),levels:veteran?{...maxed}:{}})
  G.UI={
    resume(){game.active=true},end(win){row.won=win},
    level(){G.LevelUp.offer(game.player)[0].apply()},
    shop(free,chest,evolution){
      if(evolution) return evolution.apply()
      const p=game.player,tier=free?{boost:2,minTier:2}:chest.tier
      const [id]=G.RunItems.roll(p,3+p.S.choices+(tier.extraChoices||0),tier)
      if(id && (free || G.Chests.claim(chest,p,game.st))) G.RunItems.add(p,id)
      else if(chest) chest.cooldown=game.st.time+2
    }
  }
  game.start(dex,plane)
  const {player:p,st}=game
  // Sample each completed fill at the write itself. A single tick may
  // finish charging, cast, and begin the next fill before returning.
  const u=p.ultimate
  let charge=u.charge,begin=0,full=false
  Object.defineProperty(u,'charge',{
    get(){return charge},
    set(value){
      charge=value
      if(!value) {begin=st.time;full=false}
      if(!full && value>=(u.cost??1)) {
        row.fills.push({at:round(st.time),seconds:st.time-begin})
        full=true
      }
    }
  })
  G.measure=hit=>(owner,target,...args)=>{
    const hp=target.hp
    hit(owner,target,...args)
    row.ultDamage+=hp-target.hp
  }
  const restore=p.restoreHealth
  if(restore) p.restoreHealth=function(fraction,size) {
    const hp=p.hp
    const healed=restore.call(p,fraction,size)
    if(size==null) row.bossHp+=p.hp-hp
    else if(healed) row.hearts[size]++
    return healed
  }
  const reward=G.BossCombat.reward
  G.BossCombat.reward=e=>{row.bossKills++;reward(e)}
  let next=180
  for(let j=0;j<37000 && !st.over && st.time<600-1e-8;j++) {
    const a=st.time*1.65,axis=G.U.norm(Math.cos(a)+.16,Math.sin(a))
    const time=st.time,flare=p.ultimate.flare,boss=G.EnemyMgr.list.some(e=>e.boss&&!e.dead)
    game.tick(dt,st.landing?[1,0]:axis)
    if(boss) row.bossSeconds+=st.time-time
    if(p.ultimate.flare && p.ultimate.flare!==flare) {
      row.fires.push(round(st.time))
      if(boss) row.bossFires++
    }
    if(st.time+1e-8>=next && !p.dead) {row.levels[next]=p.level;next+=180}
  }
  G.BossCombat.reward=reward
  assert(st.over||st.time>=600-1e-8)
  return {...row,seconds:round(st.time),level:p.level,kills:p.kills,damage:p.dmgDealt,
    dead:!!p.dead,won:!!row.won,timeout:!!st.over&&!row.won&&!p.dead}
}
const runs=Array.from({length:50},(_,i)=>run(i))
const sum=f=>runs.reduce((n,r)=>n+f(r),0)
const ratio=(a,b)=>b?round(a/b):null
function mean(f) {
  const a=runs.map(f).filter(Number.isFinite)
  return [ratio(a.reduce((a,b)=>a+b,0),a.length),a.length]
}
const cadence=[0,180,360].map(t=>{
  const end=t===360?Infinity:t+180
  const seconds=sum(r=>Math.max(0,Math.min(end,r.seconds)-t))
  const fires=sum(r=>r.fires.filter(x=>x>=t&&x<end).length)
  const fills=runs.flatMap(r=>r.fills).filter(f=>f.at>=t && f.at<end)
  return {seconds:round(seconds),fires,secondsPerCast:ratio(seconds,fires),
    fills:fills.length,meanFill:ratio(fills.reduce((s,f)=>s+f.seconds,0),fills.length)}
})
console.log(JSON.stringify({build,levels:[180,360].map(t=>mean(r=>r.levels[t])),seconds:mean(r=>r.seconds),
  dead:sum(r=>r.dead),won:sum(r=>r.won),timeouts:sum(r=>r.timeout),bossKills:sum(r=>r.bossKills),
  bossHpPerRun:mean(r=>r.bossHp),bossHpPerKill:ratio(sum(r=>r.bossHp),sum(r=>r.bossKills)),
  hearts:[0,1,2].map(i=>sum(r=>r.hearts[i])),casts:mean(r=>r.fires.length),
  ultShare:ratio(100*sum(r=>r.ultDamage),sum(r=>r.damage)),cadence,
  bossSecondsPerCast:ratio(sum(r=>r.bossSeconds),sum(r=>r.bossFires)),bossFires:sum(r=>r.bossFires)}))
if(process.argv.includes('--rows')) for(const r of runs) console.log(JSON.stringify(r))
