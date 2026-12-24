// Review fixtures run exclusively on the loopback browser and mock D1.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {browser} from './browser.mjs'

const output=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts','screenshots')
mkdirSync(output,{recursive:true})

async function scene(name) {
  const {Game:game,Chests,Realm,Records,World,Spawner,Sprites,Regions}=G
  const plane=Regions.BY[name==='protection'?'bog':'plains']
  const puzzle=name==='puzzle'
  G.DB.save.onboardingSeen=name!=='onboarding'
  game.start(name==='protection'?1004:1001,plane)
  game.active=false
  const p=game.player,st=game.st
  World.reset(plane,3024)
  Chests.reset(plane)
  if(name!=='onboarding') {
    for(let i=1;i<15;i++) p.levelUp()
    for(let i=0;i<2;i++) G.Moves.levelUp(p.signature)
    p.gold=92
    p.xp=.54*p.need
    p.hp*=.78
    p.ultimate.charge=.78
    p.kills=417
    Object.assign(st,{time:387,boss:3,runScore:34217,bossesSlain:3,orbs:3})
  }
  if(name==='crossing') {
    p.x=Realm.threshold*Chests.levelSize+44
    Chests.update(p,st)
    G.Regions.recordDepth(plane.id,Realm.threshold+1)
  }
  if(puzzle) {
    let site
    for(let i=0;!site && i<100;i++) {
      p.x=(Realm.threshold+2+i)*Chests.levelSize
      Chests.update(p,st)
      site=Chests.active.find(c=>c.sealed && c.kind===1)
    }
    p.x=site.x-39;p.y=site.y
    st.crossed=true
    G.Regions.recordDepth(plane.id,Chests.depthLevel(site.dist))
    Chests.update(p,st)
    if(!st.puzzle) throw Error('missing puzzle')
  }
  if(name==='protection') {
    st.wardStock={W:1,U:1,G:1,B:1}
    game.active=true
    G.Wilderness.use('U')
    game.active=false
    st.time+=2.3
    st.alerts=[]
    p.x=0;p.y=0
  }
  G.FX.clear()
  const ids=[]
  for(const [x,y,id] of [[-152,-78,28],[104,-130,12],[-185,96,15],[173,53,18],[12,128,70],[259,-69,1],[-278,-121,12]]) {
    const e=Spawner.foe(G.getCreature(id),p.x+x,p.y+y,G.Enemies.TIERS[2])
    e.anim.dir=G.Sprites.dirFromAngle(Math.atan2(-y,-x))
    e.anim.loop('Walk')
    e.anim.update(.22)
    ids.push(e.dex)
    G.EnemyMgr.list.push(e)
  }
  if(name==='protection') G.Hazards.zone(p,146,114,52,41,'b')
  await Sprites.preload([...ids,p.dex])
  game.active=true
  game.draw()
  game.active=false
}
function profiles() {
  for(const [i,c] of G.STARTERS.entries()) {
    const plane=G.Regions.ALL[(4-i)]
    G.Game.start(c.dex,plane)
    G.Game.active=false
    const {st,player:p}=G.Game
    Object.assign(st,{time:799-i*96,runScore:124590-23765*i,deepestDepth:21-4*i,
      bossesSlain:10-2*i,puzzleChestsSolved:Math.max(0,4-2*i),wardsUsed:3,
      longestReignSec:Math.max(0,156-53*i),firstClear:i<3,highestEndlessWave:Math.max(0,3-i)})
    G.Records.settle(st,p)
  }
  G.UI.menu()
}
await browser(async({evaluate:ev,send,wait,api})=>{
  const until=async expression=>{
    for(let i=0;i<100;i++) {if(await ev(expression)) return;await wait(50)}
    throw Error(expression)
  }
  const size=async mobile=>send('Emulation.setDeviceMetricsOverride',
    {width:mobile?390:1280,height:mobile?844:800,mobile,deviceScaleFactor:1})
  const click=id=>ev('document.getElementById('+JSON.stringify(id)+').click()')
  async function shot(name) {
    await ev('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode())))')
    await wait(210)
    if(name.endsWith('phone')) {
      // Each card leaves the hero and the surrounding controls clear of its touch area.
      const issues=await ev(`(()=>{
        const nodes=[...document.querySelectorAll('.vitals,#pause,#shop,#mute,#moves,.run-dock,#depth-badge,.cipher,.run-notice,.run-points,.menu-actions nav button,.menu-actions .primary')].filter(el=>el.offsetWidth)
        return nodes.filter(el=>{
          const a=el.getBoundingClientRect()
          return a.top<0 || a.left<0 || a.right>innerWidth || a.bottom>innerHeight ||
            (el.matches('.cipher,.run-notice') && a.top<innerHeight/2+12) ||
            nodes.some(other=>{
              if(el===other) return false
              const b=other.getBoundingClientRect()
              return a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom
            })
        }).map(el=>el.id||el.className)
      })()`)
      assert.deepEqual(issues,[],name)
    }
    const data=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],name.endsWith('phone')?[390,844]:[1280,800])
    writeFileSync(resolve(output,name+'.png'),data)
    console.log('PASS',name)
  }
  await shot('menu-v3-desktop')
  await size(true)
  await shot('menu-v3-phone')
  await ev('('+scene+')("onboarding")')
  await shot('onboarding-phone')
  await ev('('+scene+')("crossing")')
  await shot('depth10-alert-phone')
  await ev('('+scene+')("puzzle")')
  await shot('puzzle-chest-phone')
  await size(false)
  await ev('G.Game.active=true;G.Game.draw();G.Game.active=false')
  await shot('puzzle-chest-desktop')
  await ev('('+scene+')("protection")')
  await shot('protection-buff-desktop')
  await ev('('+profiles+')()')
  await click('mastery')
  await shot('mastery-desktop')
  await click('back')
  const post=async(path,body,token)=>{
    const res=await api.fetch(new Request('http://localhost/api/'+path,{
      method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)
    }))
    assert.equal(res.status,201)
    return res.json()
  }
  for(const [i,name] of ['moss','reed','ash','sol','wren','briar','rime'].entries()) {
    const {token}=await post('auth/register',{email:name+'@example.test',password:'fixture123'})
    await post('leaderboard',{planeId:['wilds','tides','peaks','plains','bog'][i%5],championId:1001+(i+2)%5,
      depth:33-3*i,score:265140-32294*i,bossesSlain:18-2*i,puzzleChests:6-i,
      survivalSec:1562-154*i,reignSec:300-40*i,playerLevel:41-3*i},token)
  }
  await ev(`G.Game.start(1001,G.Regions.BY.plains)
    Object.assign(G.Game.st,{time:1258,deepestDepth:26,bossesSlain:15,runScore:207453,
      longestReignSec:287,puzzleChestsSolved:7,firstClear:true,highestEndlessWave:8})
    Object.assign(G.Game.player,{level:39,kills:2047,hp:0})
    G.Game.tick(0,[0,0])`)
  await until("document.querySelector('.submission')?.textContent.includes('Submitted')")
  await shot('death-summary-desktop')
  await click('home')
  await click('leaderboards')
  await until("document.querySelector('.board-row.own')")
  await shot('leaderboards-desktop')
})
