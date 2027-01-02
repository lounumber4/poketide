import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'

const homes={plains:220,tides:226,bog:225,peaks:56,wilds:69}
const titan=114
const ids=[...Object.values(homes),titan].sort((a,b)=>a-b)
const {G,start}=harness()
const {Bestiary:B,Enemies:E,Spawner:S,EnemyMgr:M,BossEncounter:clock}=G
G.Input={reset(){}}

for(const table of [G.Bosses,G.EncounterProfiles,G.BossItems.items,clock.figures])
  assert.deepEqual(Object.keys(table).map(Number),ids)
assert.deepEqual(G.DEX.filter(c=>c.boss).map(c=>c.dex),ids)
assert.equal(new Set(Object.values(G.BossItems.items).map(it=>it.key)).size,6)
assert.equal(new Set(Object.values(G.EncounterProfiles).map(p=>p.musicProfile.motifSequence.join())).size,6)
for(const c of G.DEX) assert(c.ascension.every(G.getCreature))
assert.equal(E.BOSS_SLOTS.length,5)
assert.deepEqual(G.Regions.ALL.map(p=>p.id),Object.keys(homes))
for(const [index,plane] of G.Regions.ALL.entries()) {
  const resident=homes[plane.id],pool=E.enemies[plane.id]
  assert.deepEqual(pool.bosses,[[resident],[resident],[resident],[resident],[titan]])
  assert(pool.rings.flat().concat(pool.hunters).every(id=>!G.getCreature(id).boss))
  const groups=B.roster(plane)
  assert.deepEqual(groups.Bosses.map(c=>c.dex),[resident])
  assert.deepEqual(groups.Wandering.map(c=>c.dex),[titan])
  for(const id of ids) {
    const create=()=>B.create(plane,G.STARTERS[0],G.getCreature(id))
    if(id===resident || id===titan) assert.equal(create().monster.dex,id)
    else assert.throws(create,/Invalid matchup/)
  }
  const demo=new G.PlaneDemo(1001,plane,()=>{})
  demo.select(demo.beats.findIndex(b=>b.id==='wild'))
  assert.deepEqual(M.list.filter(e=>e.c.boss).map(e=>e.dex),[resident])
  demo.finish()

  // Use the real clock, draws, echo queue and landing. Skip only the time
  // between fights. Compare each species with its previous appearance.
  const {p,st}=start(index,1,0,0)
  p.invuln=p.signature.t=1e8
  const previous=new Map()
  let lastPack,echoes=0
  function land(i,echo=false) {
    const slot=Math.min(i,4)
    const expected=(i+(echo?2:0))%5===4?titan:resident
    st.time=echo?st.echo.at:clock.dueAt(st,i)
    assert(Number.isFinite(st.time))
    S.schedule(0,p,st)
    const site=st.landing
    assert.equal(site.dex,expected)
    assert.equal(site.wave,i+1)
    assert.equal(site.slot,slot)
    assert.equal(site.encounter.profile,G.EncounterProfiles[expected])
    st.time=site.at
    S.advance(1/60,p,st)
    const d=st.encounter,e=d.owner
    assert.equal(e.dex,expected)
    assert.equal(e.phase,1)
    assert.equal(e.wave,i+1)
    assert.equal(e.ascended,i>=5)
    assert(!st.arena && !d.plan.clearNearby && !st.spawnLocks?.size)
    const scale=S.scale(Math.hypot(site.x,site.y),st,p,i+1)
    const base=E.BOSS_SLOTS[slot],sig=G.Bosses[expected]
    const hp=d.baseHp??e.maxHp // Phoenix hatches with 20% of its base.
    assert.equal(hp,base.hp*(scale.bossHpMult*(sig.hpMult??1)))
    assert.equal(e.damage,base.dmg*1.15*(scale.bossDmgMult*(sig.damageMult??1)))
    const prev=previous.get(expected)
    assert(Number.isFinite(hp+e.damage) && hp>(prev?.hp??0) && e.damage>(prev?.damage??0),
      plane.id+' wave '+e.wave+' must outgrow its last appearance')
    previous.set(expected,{hp,damage:e.damage,visits:(prev?.visits??0)+1})
    if(expected===56) {
      assert(d.sunburst && !e.ash && d.bodies.length===1 && !d.cinders.length)
      assert(G.BossItems.activate() && !d.sunburst)
      for(const phase of [2,3]) {
        for(const bird of d.bodies) bird.die(null,true)
        assert.equal(d.stage.name,'ashes')
        for(let j=0;j<75;j++) d.update(1/60)
        assert.equal(d.phase,phase)
        assert.equal(d.bodies.length,phase===2?2:1)
      }
    }
    if(expected===69) {
      assert.equal(d.wolves.length,3)
      assert(d.wolves.every(w=>!lastPack?.includes(w) && !w.hurt && !w.dart))
      lastPack=d.wolves
    }
    e.die(null,true)
    assert(e.dead && d.ended && !st.encounter && !d.bodies.length && !d.wolves?.length)
    assert.equal(p.heldBossItem,G.BossItems.items[expected])
  }
  for(let i=0;i<25;i++) {
    if(i===10 || i===20) p.x=(i===10?16:49)*G.Chests.levelSize
    land(i)
    if(st.echo) {land(i,true);echoes++}
  }
  assert.equal(echoes,6)
  assert.equal(st.bossesSlain,25+echoes)
  assert(previous.get(titan).visits>=5 && previous.get(resident).visits>=5)
  st.boss=1004
  land(1004)
  console.log('PASS',plane.name,'| demo, practice, 25 slots, 6 echoes, depth 50 and wave 1005')
}

// Exercise both local storage and account restore using the loopback test
// server. Historical totals belong to the run even if a boss has retired.
await browser(async({evaluate:ev,send,wait})=>{
  const row={championId:1001,planeId:'plains',score:700,depth:12,survivalSec:450,
    playerLevel:12,bossesSlain:4,bossDex:11,rareItem:'halo',puzzleChests:1,reignSec:3}
  const save={owned:[1,11,220],foil:[1,43],levels:{hp:3},shards:712,onboardingSeen:true,
    bestDepthByPlane:{plains:12},archive:['oak-heart','halo'],itemsUnlocked:{'oak-heart':true,halo:true},
    localRecords:{plains:{1001:{score:row},43:{score:{...row,championId:43}}}},
    achievements:{hunter:4},mastery:{1001:{score:700}},runHistory:[row]}
  assert(await ev(`(async()=>{
    localStorage.setItem(G.Bestiary.key,JSON.stringify({plains:{1:3,11:8,220:2},bog:{43:5}}))
    G.DB.replace(${JSON.stringify(save)})
    G.DB.commit()
    return G.Auth.syncNow()
  })()`))
  // Force the account copy to supply the missing value on reload.
  await ev('G.DB.replace({...G.DB.snapshot(),shards:1})')
  await send('Page.reload')
  for(let i=0;i<200;i++) {
    if(await ev("window.G?.UI?.screen==='menu' && G.DB.save.shards===712")) break
    await wait(40)
  }
  assert.deepEqual(await ev(`(()=>{
    const s=G.DB.save,b=G.Bestiary
    return [s.shards,s.levels.hp,s.owned.includes(220),s.foil.includes(1),s.itemsUnlocked['oak-heart'],
      s.archive.includes('oak-heart'),s.achievements.hunter,s.mastery[1001].score,G.Regions.open(1),
      b.total(1),b.total(220),b.total(11),b.total(43),b.planeTotal(G.Regions.BY.plains),
      G.Records.local('all','score').map(r=>r.score),s.runHistory[0].score,s.runHistory[0].bossesSlain]
  })()`),[712,3,true,true,true,true,4,700,true,3,2,0,0,5,[700],700,4])
  await ev(`(async()=>{
    const row=${JSON.stringify(row)}
    G.Auth.leaderboard=async()=>({entries:[
      {...row,rank:1,championId:43,displayName:'Retired'},
      {...row,rank:2,displayName:'Survivor'}]})
    document.querySelector('#leaderboards').click()
    await Promise.resolve()
  })()`)
  assert.deepEqual(await ev("[...document.querySelectorAll('.board-player > div')].map(b=>b.firstChild.textContent)"),['Survivor'])
  assert.equal(await ev("document.querySelector('.board-player').parentElement.firstChild.textContent"),'#2')
  assert.deepEqual(await ev(`(()=>{
    G.UI.menu()
    document.querySelector('#bestiary').click()
    const panel=document.querySelector('.arena-picker')
    ;[...panel.querySelectorAll('.arena-tabs button')].find(b=>b.textContent==='Bosses').click()
    return [...panel.querySelectorAll('[data-monster]')].map(b=>+b.dataset.monster).sort((a,b)=>a-b)
  })()`),ids)
  for(const [plane,dex] of Object.entries(homes)) {
    assert.equal(await ev(`(()=>{
      document.querySelector('[data-monster="${dex}"]').click()
      return document.querySelector('.arena-maps [aria-pressed=true]').dataset.plane
    })()`),plane)
  }
  console.log('PASS restored save, old drops and records, leaderboard, Bestiary and practice picker')

  // Capture the actual canvas transform inside World.draw, before the HUD.
  const rows=await ev(`(()=>{
    const {Game:g,Spawner:S,EnemyMgr:M}=G
    g.frameStep=()=>{}
    return G.Regions.ALL.flatMap(plane=>[0,4].map(i=>{
      g.start(1001,plane)
      const {st,player:p}=g
      p.signature.t=p.invuln=999
      st.time=G.BossEncounter.dueAt(st,i)-1/60
      st.boss=i
      const foe=S.spawn(p.x+90,p.y+40,0,true)
      foe.freeze=10
      foe.elite=false
      const before=g.viewport()
      for(let n=0;n<240&&!st.encounter?.owner;n++) g.tick(1/60,[0,0])
      const draw=G.World.draw
      let scale
      G.World.draw=function(c,...args) {
        const m=c.getTransform()
        scale=[m.a,m.d]
        return draw.call(this,c,...args)
      }
      try {g.draw()} finally {G.World.draw=draw}
      G.UI.hud()
      const counter=document.querySelector('.vitals').children[1].textContent
      return [st.encounter.owner.dex,scale,counter.includes(p.kills+(p.kills===1?' kill':' kills')) &&
        !st.arena && !st.panX && !st.panY &&
        before.w===g.viewport().w && before.h===g.viewport().h &&
        M.list.includes(foe) && G.Encounters.ordinary(foe) && !foe.yielding &&
        M.list.some(e=>e!==foe && G.Encounters.ordinary(e))]
    }))
  })()`)
  assert.deepEqual(rows,Object.values(homes).flatMap(id=>[[id,[1,1],true],[titan,[1,1],true]]))
  console.log('PASS live planes | 10 normal camera checks, existing enemies and fresh spawns')
})
