// Offline, fixed-step comparison. Use "stock", "louie" or "final" as argument.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'
import assert from 'node:assert/strict'

const build=process.argv[2]||'final', live=build!=='final'
assert(['stock','louie','final'].includes(build))
const read=file=>live?execFileSync('git',['show','ec37a369:'+file],{encoding:'utf8',maxBuffer:8<<20}):readFileSync(file,'utf8')
const G={},math=Object.create(Math),canvas={getContext:()=>({})}
const doc={documentElement:{lang:'en'},querySelector:()=>canvas}
const preset=JSON.parse(readFileSync('docs/LOUIE-DEV-PRESET.json','utf8'))
for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
  if(['js/core/input.js','js/main.js','js/core/auth.js','js/dev-panel.js'].includes(file)) continue
  const loc=build==='louie' && file==='js/core/dev-mode.js'?{hostname:'test',search:'?dev=1'}:undefined
  compileFunction(read(file),['G','Math','document','location'],{filename:file})(G,math,doc,loc)
}
if(build==='louie') G.DevMode.set(preset)
assert.deepEqual(G.DevMode.values,build==='louie'?preset:G.DevMode.defaults)
const game=G.Game,dt=1/60
const maxed=Object.fromEntries(G.Upgrades.LIST.map(u=>[u.id,u.max]))
const round=n=>+n.toFixed(2)
function run(i) {
  let seed=20001+i
  math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const ci=Math.floor(i/10),plane=G.Regions.ALL[Math.floor(i/2)%5],veteran=!!(i%2)
  const dex=live?[9,7,5,1,3][ci]:G.STARTERS[ci].dex
  const row={seed,plane:plane.id,dex,veteran,times:{},levels:{},near:0,samples:0,hits:0}
  G.DB.replace({...G.DB.defaults(),levels:veteran?{...maxed}:{}})
  G.UI={
    resume(){game.active=true},end(win){row.won=win},
    level(){
      row.times[game.player.level]=round(game.st.time)
      G.LevelUp.offer(game.player)[0].apply()
    },
    shop(free,chest,evolution){
      if(evolution) return evolution.apply()
      const p=game.player,tier=free?{boost:2,minTier:2}:chest.tier
      const [id]=G.RunItems.roll(p,3+p.S.choices+(tier.extraChoices||0),tier)
      if(id && (free || G.Chests.claim(chest,p,game.st))) G.RunItems.add(p,id)
      else if(chest) chest.cooldown=game.st.time+2
    }
  }
  game.start(dex,plane)
  const {player:p,st}=game,hurt=p.hurt
  p.hurt=function(...args) {
    const hit=hurt.apply(this,args)
    if(hit) row.hits++
    return hit
  }
  let next=1
  for(let j=0;j<37000 && !st.over && st.time<600-1e-8;j++) {
    const a=st.time*1.65,axis=G.U.norm(Math.cos(a)+.16,Math.sin(a))
    game.tick(dt,st.landing?[1,0]:axis)
    if(st.boss===1 && !row.firstLanding && G.EnemyMgr.list.some(e=>e.boss)) row.firstLanding=st.time
    if(row.firstLanding && !row.firstKill && !G.EnemyMgr.list.some(e=>e.boss&&!e.dead))
      row.firstKill=round(st.time-row.firstLanding)
    if(st.time+1e-8>=next && !p.dead) {
      if(next<=90) {
        row.near+=G.EnemyMgr.queryCircle(p.x,p.y,100).length
        row.samples++
      }
      if([180,360,600].includes(next)) row.levels[next]=p.level
      next++
    }
  }
  assert(st.over||st.time>=600-1e-8)
  return {...row,seconds:round(st.time),level:p.level,kills:p.kills,depth:st.peakDepth,bosses:st.boss,
    dead:!!p.dead,won:!!row.won,timeout:!!st.over&&!row.won&&!p.dead,evolved:!!p.signature?.evolved}
}
function probe(){
  G.DB.replace(G.DB.defaults())
  game.start(9,G.Regions.BY.plains)
  const p=game.player,st=game.st
  Object.assign(p.S,{armor:0,contactLess:1,reduce:1,dodge:0,ward:0})
  p.hp=p.maxHp=1000
  const e=G.Spawner.foe(G.getCreature(12),0,0,G.Enemies.TIERS[0])
  e.role='chase'
  p.x=200
  e.update(dt,p)
  const speed=e.x/dt
  p.hurt(e.damage,e)
  const loss=1000-p.hp
  p.invuln=0
  const b=G.Spawner.boss(G.getCreature(114),0,0,0)
  G.BossCombat.strike(b,p,b.damage*.86)
  b.die(null,true)
  let hits=0
  while(!e.dead && hits<100) {e.hurt(10);hits++}
  return {hp:e.maxHp,hits,speed,contact:loss,bossHit:1000-loss-p.hp,
    bossXp:st.drops.filter(d=>d.bonus).reduce((a,d)=>a+d.value,0)*G.DevMode.values.bossXp,
    due:G.BossEncounter.dueAt(st,0),last:G.BossEncounter.lastAt(st),
    depths:[0,4.5,9.5,16].map(d=>{
      const s=G.Chests.scaleForDistance(d*2500)
      return [s.hpMult,s.dmgMult,s.xpMult,s.spawnRateMult].map(round)
    })}
}
const runs=Array.from({length:50},(_,i)=>run(i))
function mean(f) {
  const a=runs.map(f).filter(Number.isFinite)
  return [a.length?round(a.reduce((a,b)=>a+b)/a.length):null,a.length]
}
const summary={build,probe:probe(),times:[2,4,8,10].map(l=>mean(r=>r.times[l])),
  levels:[180,360,600].map(t=>mean(r=>r.levels[t])),depth:mean(r=>r.depth),seconds:mean(r=>r.seconds),
  firstKill:mean(r=>r.firstKill),endLevel:mean(r=>r.level),timeouts:runs.filter(r=>r.timeout).length,
  near:mean(r=>r.near/r.samples),kills:mean(r=>r.kills),dead:runs.filter(r=>r.dead).length,
  won:runs.filter(r=>r.won).length,bosses:mean(r=>r.bosses),evolved:runs.filter(r=>r.evolved).length}
console.log(JSON.stringify(summary))
if(process.argv.includes('--rows')) for(const r of runs) console.log(JSON.stringify(r))
