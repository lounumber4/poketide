import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {browser} from './browser.mjs'
import {mockApi} from './mock-api.mjs'

const schema=readFileSync('worker/schema.sql','utf8')
const migration=readFileSync('worker/migrations/0002_leaderboards.sql','utf8')
assert(schema.endsWith(migration))
const sql=new DatabaseSync(':memory:')
sql.exec(schema.slice(0,-migration.length))
sql.exec("INSERT INTO users(id,email,password_hash,created_at,updated_at) VALUES ('1','a@b.test','h','now','now')")
sql.exec(migration)
sql.exec(migration)
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM users').get().n,1)
assert.equal(sql.prepare('PRAGMA table_info(leaderboard_runs)').all().length,14)
assert.equal(sql.prepare('PRAGMA index_list(leaderboard_runs)').all().length,9)
sql.close()
console.log('PASS migration | old account intact, repeatable DDL, fresh schema matches')

const api=mockApi()
const request=async(path,body,token,status=200)=>{
  const response=await api.fetch(new Request('http://localhost/api/'+path,{
    method:body?'POST':'GET',headers:token?{Authorization:'Bearer '+token}:{},body:body?JSON.stringify(body):undefined
  }))
  const value=await response.json()
  assert.equal(response.status,status,JSON.stringify(value))
  if(path.startsWith('leaderboard')) assert.doesNotMatch(JSON.stringify(value),/@|private|user_id|email|token|save_json/i)
  return value
}
try {
  const register=email=>request('auth/register',{email,password:'fixture123'},null,201)
  const a=await register('violet@private.test'),b=await register('b@private.test')
  const row={championId:1001,planeId:'plains',score:5500,depth:11,survivalSec:233,bossesSlain:2,
    puzzleChests:1,playerLevel:12,reignSec:21,buildVersion:'3.0',displayName:'unexpected@private.test'}
  await request('leaderboard',row,null,401)
  for(const bad of [{championId:1},{planeId:'all'},{devMode:true},{devSandbox:true},{depth:1.2},
    {score:NaN},{score:1e20},{playerLevel:'4'},{survivalSec:-1},{bossesSlain:Infinity},{puzzleChests:-1},
    {reignSec:234},{buildVersion:'x@private.test'}]) await request('leaderboard',{...row,...bad},a.token,400)
  for(const q of ['plane=none','metric=constructor','metric=score%20DESC','limit=101','limit=1.5'])
    await request('leaderboard?'+q,null,null,400)
  const saved=await request('leaderboard',row,a.token,201)
  assert.equal(saved.rank,1)
  assert.match(saved.entry.displayName,/^vio\*{3}[a-f0-9]{4}$/)
  const second=await request('leaderboard',{...row,depth:20,score:10,survivalSec:300,bossesSlain:3},b.token,201)
  assert.equal(second.rank,1)
  assert.equal((await request('leaderboard',row,a.token,201)).rank,3)
  await request('leaderboard',{...row,planeId:'tides',depth:24},a.token,201)
  for(const metric of ['depth','score','survival','bosses']) {
    const res=await request('leaderboard?plane=plains&metric='+metric+'&limit=1',null,a.token)
    assert.equal(res.entries.length,1)
    assert.equal(res.ownBest.rank,metric==='score'?1:2)
    assert.equal(res.ownBest.displayName,saved.entry.displayName)
  }
  const publicList=await request('leaderboard?plane=all')
  assert.equal(publicList.entries[0].depth,24)
  assert.equal(publicList.ownBest,null)
  console.log('PASS Worker | session, validation, masks, 4 sorts, plane filters, ties, own rank outside limit')
} finally {api.close()}

function mechanics() {
  const {Game:g,Realm:r,Chests:ch,Wilderness:w,UI,Records,Spawner}=G
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const click=selector=>document.querySelector(selector).click()
  const key=(key,code)=>window.dispatchEvent(new KeyboardEvent('keydown',{key,code}))
  const start=()=>{
    g.start(1001,G.Regions.BY.plains)
    g.st.spawn=g.st.nextFormation=10000
    g.player.S.dodge=0
    return [g.player,g.st]
  }
  const idle=[0,0],tick=(dt=1/60,axis=idle)=>g.tick(dt,axis)
  const {threshold}=r
  check(threshold===10 && r.wildernessDepth===10 && r.pvpEnabled===false && !r.addonUnlocked,'realm defaults')
  const preview={...r,pvpEnabled:true}
  for(const [d,gap] of [[10,0],[11,1],[20,10]]) {
    check(r.bracketForDepth(d)===gap && !r.canAttack(d,50,50,true),'dormant')
    for(const delta of [-11,-10,-2,-1,0,1,2,10,11]) {
      check(!preview.canAttack(d,50,50+delta,false),'locked')
      check(preview.canAttack(d,50,50+delta,true)===(gap>0 && Math.abs(delta)<=gap),'bracket')
    }
  }
  r.threshold=30
  check(r.wildernessDepth===30 && !r.isWilderness(30) && r.bracketForDepth(31)===1,'single threshold')
  r.threshold=threshold
  G.DB.replace({shards:777,levels:{hp:2},bestDepthByPlane:{plains:5},owned:[1001]})
  let [p,st]=start()
  check(G.DB.save.onboardingSeen && document.querySelector('#got-it') && g.active,'first tips')
  click('#got-it')
  tick(.05,[1,0])
  check(p.x>0 && document.querySelector('.run-notice').hidden,'dismiss and move')
  start()
  check(!document.querySelector('#got-it') && G.DB.read('manatide.save').onboardingSeen,'seen persists')
  UI.menu();click('#settings');click('#replay-tips')
  ;[p,st]=start()
  check(document.querySelector('#got-it'),'replay')
  click('#got-it')
  p.hover=true
  p.x=threshold*ch.levelSize-.01
  tick(0)
  check(!st.crossed && !st.timeAboveThreshold,'exact boundary')
  tick(.05,[1,0]);UI.hud()
  check(st.crossed && document.querySelector('#dismiss-crossing') && g.active,'crossing')
  click('#dismiss-crossing')
  tick(.05,[1,0])
  Records.score(st,p,100)
  p.x=0;tick()
  check(st.reign===0 && st.longestReignSec===.1 && st.scoreAboveThreshold===100,'reign reset')
  p.x=threshold*ch.levelSize+10;tick();UI.hud()
  check(!document.querySelector('#dismiss-crossing') && st.timeAboveThreshold>.1,'alert once')

  ;[p,st]=start()
  const saveRandom=Math.random
  Math.random=()=>0
  try {
    const near=ch.nearest(p)
    Object.assign(p,{x:near.x,y:near.y,gold:100})
    check(ch.claim(near,p,st) && st.wardStock.W===1,'paid chest drop')
    for(let i=0;i<8;i++) w.drop({sealed:true,dist:30000},st)
    check(Object.values(st.wardStock).join()==='1,1,1,1,1','one per color')
  } finally {Math.random=saveRandom}
  UI.hud()
  key('1','Digit1')
  const before=p.hp
  check(st.wards.W===10 && !w.use('W'),'activation')
  const attacker={x:0,y:0,types:['w']}
  check(!p.hurt(30,attacker) && p.hp===before && G.FX.callouts.includes('PROTECTED'),'contact')
  check(!p.hurt(30,null,{planeHazard:true,key:'w'}),'trap')
  G.Projectiles.spawn({friendly:false,types:['w'],x:p.x,y:p.y})
  G.Combat.tick(0,p,st.time)
  G.Hazards.zone(p,p.x,p.y,50,30,'w',.1)
  G.Hazards.update(.2,p,st)
  p.sandTick(30)
  check(p.hp===before && !p.invuln,'spell, hazard and lingering sand')
  check(p.hurt(5,null,{types:['b']}),'other color')
  p.invuln=0
  st.time=9.999
  check(!p.hurt(30,attacker),'still warded')
  st.time=10
  check(p.hurt(30,attacker),'expired exactly at 10')
  for(const c of w.colors.slice(1)) {
    click('#ward-'+c.id)
    check(w.guards({types:[c.id.toLowerCase()]})===c.id,'tap '+c.name)
  }

  const find=kind=>{
    for(let i=0;i<120;i++) {
      p.x=(threshold+2+i)*ch.levelSize;p.y=0;p.gold=0
      ch.update(p,st)
      check(ch.active.every(site=>!site.sealed || ch.depthLevel(site.dist)>threshold),'spawn gating')
      const site=ch.active.find(site=>site.sealed && site.kind===kind)
      if(site) return site
    }
    throw Error('missing sealed site '+kind)
  }
  for(let kind=0;kind<3;kind++) {
    ;[p,st]=start()
    G.World.reset(st.plane,3024);ch.reset(st.plane)
    for(let i=1;i<=threshold;i++){
      p.x=(i-.5)*ch.levelSize;ch.update(p,st)
      check(ch.active.every(site=>ch.depthLevel(site.dist)>threshold || !site.sealed),'safe sites')
    }
    const site=find(kind)
    const approach=()=>{
      Object.assign(p,{x:site.x,y:site.y,gold:500,hover:true})
      st.time=Math.max(st.time,site.cooldown)
      ch.update(p,st);UI.hud()
      check(st.puzzle?.ch===site && g.active && !ch.claim(site,p,st),'real seal')
    }
    approach()
    const foe=Spawner.spawn(p.x+100,p.y,0,true)
    foe.hover=true
    const x=foe.x,now=st.time
    p.vx=300;p.xp=p.need
    tick(.05)
    check(st.time>now && foe.x<x && p.x===site.x && p.y===site.y && st.puzzle && g.active,'live clock and anchor')
    p.xp=0
    click('#cancel-puzzle')
    check(!st.puzzle && !site.opened && p.gold===500,'cancel')
    approach();key('Escape','Escape')
    check(!st.puzzle && g.active,'escape')
    approach();tick(.05,[1,0])
    check(!st.puzzle && !site.opened && p.x>site.x,'move abort')
    approach()
    const q=st.puzzle
    const choose=value=>click('.cipher-tiles button:nth-child('+(q.tiles.indexOf(value)+1)+')')
    choose(q.tiles.find(v=>v!==q.code[0]))
    check(q.wrong && q.step===0 && !site.opened,'wrong answer retry')
    p.hp=10
    for(const tile of q.code) choose(tile)
    check(!st.puzzle && site.opened && st.puzzleChestsSolved===1 && p.hp>10 && p.gold>500 &&
      st.runScore>2000 && p.xp>0 && Object.values(st.wardStock).includes(1),'puzzle reward '+kind)
  }
  ;[p,st]=start()
  const end=G.BossEncounter.lastAt(st)
  st.boss=5;st.time=end+60
  p.invuln=9999
  tick()
  g.finish(true)
  check(g.active && !st.over,'overtime never ends')
  // Compare each boss with its own previous appearance.
  const stats=new Map()
  for(let i=5;i<20;i++) {
    st.time=G.BossEncounter.dueAt(st,i)
    tick()
    check(st.landing?.wave===i+1 && Number.isFinite(st.landing.at),'infinite schedule')
    st.time=st.landing.at;tick()
    const boss=G.EnemyMgr.list.find(e=>e.wave===i+1)
    check(boss?.ascended && boss.speed<=160,'ascending boss '+(i+1))
    const previous=stats.get(boss.dex)
    for(const key of ['maxHp','damage','points','xp','goldDrop'])
      check(boss[key]>(previous?.[key]??0),'ascending '+key+' for '+boss.dex+' at wave '+(i+1))
    stats.set(boss.dex,boss)
    G.BossCombat.mitigate(boss,10)
    check(Number.isFinite(boss.pressure) && G.EnemyMgr.list.filter(e=>e.boss).length<=6,'finite overlap')
    if(st.echo) {
      st.time=st.echo.at;tick()
      check(st.landing?.wave===i+1 && !st.echo,'paired warning')
      st.time=st.landing.at;tick()
    }
    check(g.active && !st.over,'no clear cutoff')
  }
  const sample=()=>Spawner.foe(G.getCreature(12),0,0,G.Enemies.TIERS.at(-1))
  const a=sample()
  p.level+=20
  const b=sample()
  check(['hp','damage','points','goldDrop','xp','speed'].every(k=>Number.isFinite(b[k]) && b[k]>a[k]),'growth scaling')
  const boss=G.EnemyMgr.list.find(e=>!e.dead && e.boss)
  boss.die(null,true)
  p.hp=0;tick()
  check(!g.active && st.over && p.dead && UI.screen==='end','death')
  const save=G.DB.read('manatide.save')
  check(save.shards>=777 && save.levels.hp===2 && save.bestDepthByPlane.plains>=5 && save.owned.includes(1001) &&
    save.mastery[1001].planes.plains.bossesSlain===1 && save.achievements.first && save.localRecords.bests.bossesSlain===1,'legacy save')
}
await browser(async({evaluate:ev,wait,api,send})=>{
  const until=async expression=>{
    for(let i=0;i<100;i++){if(await ev(expression)) return;await wait(40)}
    throw Error(expression)
  }
  const click=id=>ev('document.getElementById('+JSON.stringify(id)+').click()')
  await click('auth-credits')
  const credit=readFileSync('LICENSE','utf8').split('\n').find(l=>l.includes('by Mnilax (')).trim()
  assert.equal(await ev("document.querySelector('dialog[open] p').textContent"),credit)
  assert(await ev("!G.Auth.isSignedIn()"))
  await ev("document.querySelector('dialog').close();G.Auth.register({email:'run@private.test',password:'fixture123'}).then(G.UI.menu)")
  assert.deepEqual(await ev("[...document.querySelectorAll('.menu-actions button')].filter(b=>b.offsetWidth).map(b=>b.textContent)"),
    ['Begin a run','Bestiary1v1 Practice','Leaderboards','Mastery','Settings','Credits'])
  assert.equal(await ev("document.querySelectorAll('.cast canvas').length"),5)
  console.log('PASS menu | 5 portraits, public Credits, no legacy navigation')
  await ev('('+mechanics+')()')
  console.log('PASS gameplay | onboarding, crossing, brackets, Reign, wards, all ciphers, waves 6–20, growth, death')
  await until("document.querySelector('.submission').textContent.includes('Submitted')")
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1})
  const fits=async()=>assert(await ev("document.querySelector('main').scrollWidth<=innerWidth && [...document.querySelectorAll('main button,main article')].every(e=>e.scrollWidth<=e.clientWidth+1)"))
  await fits()
  await click('home');await click('mastery')
  await fits()
  assert.deepEqual(await ev("['.mastery-card','.achievements progress','.planes-bar button'].map(q=>document.querySelectorAll(q).length)"),[5,19,6])
  await ev("document.querySelector('[data-key=tides]').click()")
  assert(await ev("document.querySelector('.mastery-values').textContent.includes('Bosses slain0')"))
  await click('back');await click('leaderboards')
  await until("document.querySelector('.board-row.own')")
  await fits()
  assert(!await ev("document.querySelector('.board').textContent.includes('@')"))
  await ev("document.querySelector('[data-key=score]').click()")
  await until("document.querySelector('.board-row.own')")
  await ev("Object.defineProperty(navigator,'onLine',{value:false,configurable:true});document.querySelector('[data-key=plains]').click()")
  await until("document.querySelector('.board-status').textContent.includes('showing local records') && document.querySelector('.board-player')")
  await ev("delete navigator.onLine;history.pushState({},'', '/?dev=1');G.DevMode.checkLocation();G.Game.start(1001,G.Regions.ALL[0]);G.Game.surrender()")
  assert.equal(api.calls.filter(c=>c.method==='POST' && c.path==='/api/leaderboard').length,1)
  console.log('PASS records | old save retained, submission, 5 mastery cards, 19 achievements, local PB, Dev Mode isolation')
},{signedOut:true})
