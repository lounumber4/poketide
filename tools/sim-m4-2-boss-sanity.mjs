// Matched sandbox draws: each species faces the same five champion, slot
// and depth combinations, independent of scheduled eligibility. No forced
// kills, invulnerability, cooldown resets, or damage injected by the pilot.
import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
import {evade} from './trial-steering.mjs'

const {G,start}=harness()
const {Spawner:S,EnemyMgr:M,Game:g,BossCombat:C,Moves}=G
const roster=G.DEX.filter(o=>o.boss)
const dt=1/30,profiles=[[1,0],[4,1],[7,3],[10,2],[12,4]]
const results=[]
function play(c,slot,depth,hero) {
  const plane=G.Regions.ALL.findIndex(r=>r.id===c.planes[0])
  const {p,st}=start(plane,depth,hero,10,4217+slot)
  const id=c.dex+' / '+p.creature.name
  Object.assign(st,{spawn:999,nextHunt:999,nextFormation:999,boss:5})
  const level=9+slot*3
  while(p.level<level) p.levelUp()
  for(const def of Moves.poolFor(p.creature)) Moves.learn(p,def)
  Moves.levelUp(p.signature)
  Moves.specialize(p.signature,p.signature.def.branches[0])
  Moves.levelUp(p.signature)
  for(const m of p.moves.slice(1)) for(let j=0;j<1+slot;j++) Moves.levelUp(m)
  for(const key of ['oak-heart','gate-plate','wind-bobbin','racing-dial','quiet-pendulum','bastion-weave'])
    G.RunItems.add(p,key)
  // One XP shy ensures even the first slot really unlocks a level choice.
  p.xp=p.need-1
  const events=[]
  G.UI.shop=free=>{assert(free && st.slain===c.name,id);events.push('chest')}
  G.UI.level=()=>{assert.equal(st.falls.length,0);events.push('level')}
  const site=C.warn(c,slot,p,st.time)
  G.World.openArena(site)
  p.x=site.x+224
  p.y=site.y
  const b=S.boss(c,site.x,site.y,slot)
  const scale=S.scale(Math.hypot(b.x,b.y),st,p,slot+1)
  const expected=G.Enemies.BOSS_SLOTS[slot].hp*(scale.bossHpMult*(G.Bosses[c.dex].hpMult??1))
  assert.equal(b.hp,expected,id)
  const boost=c.dex===43?3:c.dex===37?1.8:1
  assert(b.maxHp>0 && b.maxHp<=G.Enemies.BOSS_SLOTS[slot].hp*2*boost,id)
  let peak=0
  const hurt=p.hurt
  p.hurt=function(...args) {
    const before=this.hp,result=hurt.apply(this,args)
    const loss=(before-this.hp)/this.maxHp
    assert(Number.isFinite(loss) && loss<1,'single-hit loss '+id)
    peak=Math.max(peak,loss)
    return result
  }
  C.land(site,b,p)
  M.list.push(b)
  for(let i=0;i<120*boost/dt && !b.dead && !p.dead;i++) {
    const a=Math.atan2(p.y-b.y,p.x-b.x)
    const d=Math.hypot(b.x-p.x,b.y-p.y)
    const dir=a+Math.PI/2+G.U.clamp((d-Math.min(185,p.signature.range*.76))/55,-1.15,1.15)
    const orbit=[Math.cos(dir),Math.sin(dir)]
    // Validate the geometry used by the pilot, including moving lane heads.
    const stage=st.encounter?.stage
    if(stage?.marks) {
      assert(stage.marks.length>0&&stage.weapons&&!stage.call,id)
      for(const q of stage.weapons.shots) {
        const head=q.head??q.from
        assert(q.width>0 && Number.isFinite(head.x+head.y),id)
      }
      for(const blade of stage.weapons.blades) assert(G.Encounters.dist(blade.from,blade.to)>0,id)
      for(const m of stage.marks) {
        if(m.from) {
          assert(m.width>0&&Number.isFinite(m.from.x+m.from.y+m.to.x+m.to.y),id)
          if(m.head) assert(G.Combat.segment(m.from,m.to,{...m.head,r:.001},0),id)
        } else assert(m.r>m.inner&&m.inner>=0&&Number.isFinite(m.x+m.y+m.r),id)
      }
    }
    if(c.dex===50&&st.encounter?.heat) {
      const d=st.encounter
      assert(d.heat.length+(d.rain?1:0)<=3&&d.heat.every(q=>Number.isFinite(q.x+q.y+q.r+q.until)),id)
    }
    g.tick(dt,st.encounter?evade(G,p,st,orbit):orbit)
    assert(C.zones()<=3,id)
    for(const o of [p,...M.list]) assert(Number.isFinite(o.hp+o.maxHp+o.x+o.y+o.vx+o.vy),id)
    for(const q of G.Projectiles.all()) assert(Number.isFinite(q.x+q.y+q.vx+q.vy+q.life),id)
    for(const f of b.marks) assert(Number.isFinite(f.x+f.y+f.r+f.t+f.wind),id)
    assert.equal(events.length,0,'early reward '+id)
  }
  assert(b.dead || p.dead,'timeout '+id+' hp '+b.hp)
  if(b.dead) {
    assert.equal(b.phase,c.dex===56?3:2,id)
    assert.equal(p.heldBossItem,G.BossItems.items[c.dex],id)
    assert.equal(st.bossesSlain,1,id)
    assert(!G.BossEncounter.locked(st) && st.falls.length===1,id)
    for(let i=0;i<180 && events.at(-1)!=='level';i++) g.tick(dt,[0,0])
    assert.deepEqual(events,['chest','level'],id)
    assert.equal(p.level,level+1,id)
    assert(!st.rewards.length && !st.falls.length && !st.bankedXp,id)
  }
  results.push({dex:c.dex,slot,depth,hero,seconds:b.age,hp:b.maxHp,peak,win:!!b.dead})
}
assert.equal(roster.length,30)
for(const [slot,[depth,hero]] of profiles.entries()) for(const c of roster) play(c,slot,depth,hero)
for(const [name,lo,hi] of [['Original',10,114],['Batch 1',215,218],['Batch 2',219,223],['Batch 3',224,227],['Batch 4',228,231],['All new',215,231]]) {
  const rows=results.filter(r=>r.dex>=lo && r.dex<=hi),wins=rows.filter(r=>r.win)
  const times=wins.map(r=>r.seconds).sort((a,b)=>a-b)
  const median=(times[Math.floor(times.length/2)]+times[Math.ceil(times.length/2)-1])/2
  console.log(name,wins.length+'/'+rows.length,'reward chains | median',median.toFixed(1),'s | max hit',
    (100*Math.max(...rows.map(r=>r.peak))).toFixed(1)+'% | max HP',Math.round(Math.max(...rows.map(r=>r.hp))))
}
if(process.argv.includes('--detail')) console.table(results)
for(const c of roster) assert(results.some(r=>r.dex===c.dex && r.win),'no clear #'+c.dex)
console.log('PASS 30/30 reward paths, 5 champions and depths, no non-finite values, timeouts or one-shots')
