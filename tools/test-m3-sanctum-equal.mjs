import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

function play(maxed) {
  const {DB,Game,RunItems,Upgrades}=G
  if(maxed) {
    DB.save.levels=Object.fromEntries(Upgrades.LIST.map(u=>[u.id,u.max]))
    DB.save.archive=['guild-token']
    DB.save.itemsUnlocked={'choice-comb':true}
  }
  const before=JSON.stringify(DB.save.levels)
  const accountKey='manatide.save.'+G.Auth.getUser().id
  function checkLevels(runs) {
    for(const save of [DB.save,DB.read('manatide.save'),DB.read(accountKey)]) {
      if(JSON.stringify(save.levels)!==before || (save.stats.runs||0)!==runs)
        throw Error('Unexpected levels or saved run count at run '+runs)
    }
  }
  DB.commit()
  checkLevels(0)
  const starts=G.STARTERS.map(({dex},i)=>{
    Game.start(dex,G.Regions.BY.plains)
    checkLevels(i)
    const p=Game.player
    const start={dex,hp:p.hp,maxHp:p.maxHp,atk:p.atk,luck:p.luck,stats:p.S,mods:p.mods,choices:p.choices,
      rerolls:p.rerolls,skips:p.skips,bans:p.bans,sanctumRevive:p.sanctumRevive,
      moves:p.moves.map(m=>[m.id,m.lvl]),offers:G.LevelUp.offer(p).length,
      // Draw the full pool, including chance-gated relics, in a repeatable order.
      relics:RunItems.roll(p,G.Items.LIST.length,{rng:()=>0})}
    Game.surrender()
    checkLevels(i+1)
    return start
  })
  return {before,starts}
}

await browser(async({evaluate:ev,api})=>{
  async function account(email,maxed) {
    await ev(`G.Auth.register({email:'${email}',password:'fixture-only'}).then(G.UI.menu)`)
    const {before,starts}=await ev('('+play+')('+maxed+')')
    assert(await ev('G.Auth.syncNow()'))
    const saved=api.save(email)
    assert.equal(saved.stats.runs,starts.length)
    assert.equal(JSON.stringify(saved.levels),before)
    assert.equal(Object.keys(saved.levels).length,maxed?await ev('G.Upgrades.LIST.length'):0)
    assert.deepEqual(saved.archive,maxed?['guild-token']:[])
    assert.deepEqual(saved.itemsUnlocked,maxed?{'choice-comb':true}:{})
    console.log('PASS saved levels | '+email+' | '+before+' | '+saved.stats.runs+' settled runs')
    await ev('G.Auth.logout()')
    return starts
  }
  const fresh=await account('fresh@example.test',false)
  const maxed=await account('maxed@example.test',true)
  assert.equal(fresh.length,5)
  assert.equal(maxed.length,fresh.length)
  for(const [i,p] of fresh.entries()) {
    assert.deepEqual(maxed[i],p)
    assert.deepEqual([p.choices,p.offers,p.rerolls,p.skips,p.bans,p.sanctumRevive,p.moves.length],[3,3,0,0,0,0,1])
    assert(Object.values(p.mods.sanctum).every(n=>n===0))
    assert(p.relics.includes('guild-token') && !p.relics.includes('choice-comb'))
    console.log('PASS equal start | '+p.dex+' | HP '+p.hp+'/'+p.maxHp+' | '+p.moves[0][0]+' | '+p.relics.length+' relics')
  }
},{signedOut:true})
