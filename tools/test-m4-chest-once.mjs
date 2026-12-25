import assert from 'node:assert/strict'
import {browser} from './browser.mjs'

// Run synchronously so only explicit ticks can advance the game between inputs.
function scenarios() {
  const {Game:game,UI,Chests:C,RunItems,Items,World}=G
  const size=C.levelSize/2,plane=G.Regions.BY.plains
  const $=s=>document.querySelector(s)
  const cards=()=>[...document.querySelectorAll('.relics .grid button')]
  const names=()=>cards().map(b=>b.querySelector('strong').textContent)
  const leave=()=>$('.relics section > button')
  const key=key=>window.dispatchEvent(new KeyboardEvent('keydown',{key,code:key==='1'?'Digit1':key}))
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const opened=()=>G.DB.save.stats.orbsOpened||0
  const count=()=>Object.values(p.items).reduce((a,b)=>a+b,0)
  const balance=()=>JSON.stringify([p.gold,p.earned,p.items,p.hp,p.maxHp,p.xp,st.grants,st.orbs,opened(),
    st.runScore,st.puzzleChestsSolved,st.wardStock,st.wards])
  const tick=()=>game.tick(0,[0,0])
  const results=[],random=Math.random
  let seed=7,p,st
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function test(name,run) {
    try {run();results.push({name})}
    catch(e) {results.push({name,error:e.message})}
  }
  function start(dex=1001) {
    game.start(dex,plane)
    p=game.player;st=game.st
    st.spawn=st.nextFormation=10000
    World.reset(plane,3024)
    C.reset(plane)
    p.gold=500
  }
  function visit(x,y) {
    p.x=x;p.y=y
    C.update(p,st)
  }
  function find(sign,sealed=false) {
    visit(sign*16*size,sign*16*size)
    const ch=C.active.find(c=>c.sealed===sealed && (!sign || c.x*sign>0 && c.y*sign>0))
    check(ch && C.reserved(ch.x+63,ch.y) && !C.reserved(ch.x+64,ch.y),'missing site or reservation')
    visit(ch.x,ch.y)
    return ch
  }
  function roundTrip(ch) {
    // Travel along a sector boundary to avoid triggering unrelated sites.
    const y=(Math.round(ch.y/size)+.5)*size
    for(let n=1;n<=25;n++) visit(ch.x+n*size,y)
    for(let n=24;n>0;n--) visit(ch.x+n*size,y)
    st.time+=2
    visit(ch.x,ch.y)
  }
  function spent(ch) {
    const before=balance()
    const same=c=>c && (ch.i==null ? c.x===ch.x && c.y===ch.y : c.i===ch.i && c.j===ch.j)
    function absent(when) {
      check(ch.opened && !C.reserved(ch.x,ch.y) &&
        !same(C.nearest(p)) && !C.active.some(same),'spent site still present '+when)
      UI.shop(false,ch)
      check(game.active && !st.puzzle && !C.canOpen(ch,p,st) && !C.claim(ch,p,st) &&
        balance()===before,'spent chest returned or paid again '+when)
    }
    absent('immediately')
    st.time+=2
    visit(ch.x,ch.y)
    absent('after cooldown')
    roundTrip(ch)
    absent('after 25 sectors and back')
  }
  function hasArrow(ch) {
    // Look from just outside a phone viewport, closer than any other site.
    const pl={x:ch.x-220,y:ch.y,bodyH:p.bodyH,gold:p.gold}
    const c=document.createElement('canvas').getContext('2d'),labels=[]
    c.fillText=text=>labels.push(text)
    C.drawCompass(c,pl.x-195,pl.y-422,390,844,pl,C.price(),st.time)
    return labels.includes(C.units(220))
  }
  function decline(ch) {
    const b=leave(),card=cards()[0],before=balance()
    check(b?.textContent==='Leave permanently','wrong label: '+b?.textContent)
    if(ch) check(hasArrow(ch),'missing compass arrow before decline')
    key('Escape')
    check(b.isConnected && !game.active && !ch?.opened && balance()===before,'Escape changed the offer')
    b.click()
    const hud=$('#shop')
    b.click()
    card?.click()
    check(game.active && !b.isConnected && hud.isConnected && balance()===before,'decline changed balance or resumed twice')
    if(ch) {
      check(ch.opened && !ch.choices && !ch.cipher,'declined chest or saved offer survived')
      check(!hasArrow(ch),'compass still points to declined chest')
      spent(ch)
      check(!hasArrow(ch),'compass arrow returned')
    }
  }
  function pick(byKey) {
    const [b]=cards()
    check(b,'missing reward')
    key('Escape')
    check(b.isConnected && !game.active,'Escape closed picker')
    if(byKey) {key('1');key('1')}
    else {b.click();b.click()}
    check(game.active && !b.isConnected,'picker still open')
  }
  try {
    for(const [sign,label] of [[0,'frontier'],[1,'positive sector'],[-1,'negative sector']]) {
      test(label+' single purchase',()=>{
        start()
        const ch=find(sign),gold=p.gold,cost=C.price(),n=opened()
        const rebate=p.goldPayout(ch.tier.bonusGold*G.Spawner.scale(ch.dist).reward,1)
        st.landing={}
        cards()[0].click()
        check(!ch.opened && !count() && p.gold===gold,'boss lock bypassed')
        st.landing=null
        pick(sign<0)
        check(count()===1 && st.orbs===1 && opened()===n+1 && p.gold===gold-cost+rebate.coins &&
          Math.abs(p.earned-rebate.carry)<1e-8,'debit, rebate or relic count')
        spent(ch)
      })
      test(label+' Leave permanently',()=>{
        start()
        p.hp=10
        const ch=find(sign)
        check(sign ? ch.i*sign>0 && ch.j*sign>0 && ch.tier.bonusGold : ch.i==null,'wrong site')
        check(ch.choices?.length,'missing offer')
        decline(ch)
      })
    }
    test('burn uses the original sector even if the chest moves',()=>{
      start()
      const ch=find(-1),{x,y}=ch
      ch.x+=size
      p.x=ch.x
      leave().click()
      roundTrip({x,y})
      check(ch.opened && game.active && !C.reserved(x,y) &&
        !C.active.some(c=>c.i===ch.i && c.j===ch.j),'original placement returned')
    })
    test('detached Leave cannot burn a live offer or close its replacement',()=>{
      start()
      const ch=find(1),first=names(),old=leave(),card=cards()[0],before=balance()
      UI.resume()
      roundTrip(ch)
      const current=leave()
      old.onclick()
      card.click()
      check(current.isConnected && !game.active && !ch.opened && C.reserved(ch.x,ch.y) &&
        balance()===before && names().join()===first.join(),'stale handler changed offer')
      pick(true)
      spent(ch)
    })
    test('inventory changes replace invalid relics only with boons',()=>{
      start()
      const ch=find(1),first=names()
      UI.resume()
      const item=RunItems.pool(p).find(it=>it.name===first[0])
      while(RunItems.canAdd(p,item)) check(RunItems.add(p,item.id),'fill stack')
      p.S.choices++
      roundTrip(ch)
      check(names().join()===first.slice(1).concat('Vitality Surge','Leyline Tome').join(),'invalid relic or missing boons')
      UI.resume()
      for(const it of RunItems.pool(p)) p.items[it.id]=it.max
      const before=balance()
      roundTrip(ch)
      check(names().join()==='Vitality Surge,Leyline Tome,Wrath Nova' && leave() && !ch.opened && balance()===before,'boons missing or charged')
      decline(ch)
    })
    test('same seed starts a fresh run',()=>{
      start()
      const old=find(1)
      leave().click()
      visit(0,0)
      start()
      const roll=RunItems.roll
      let options
      try {
        RunItems.roll=(pl,n,tier)=>{options=tier;return roll(pl,n,tier)}
        const ch=find(1)
        check(ch!==old && ch.x===old.x && ch.y===old.y && !C.claim(old,p,st),'stale chest')
        check(options===ch.tier && cards().length,'expected a fresh roll with the original tier')
      } finally {RunItems.roll=roll}
      pick(false)
      start()
      check(!find(1).opened && cards().length && !st.orbs,'claim persisted into new run')
    })
    test('no free offer without a boss or paid picker for a seal',()=>{
      start()
      UI.shop(true)
      check(game.active,'unearned free offer')
      const ch=find(1,true)
      UI.shop(false,ch)
      check(game.active && st.puzzle?.ch===ch && !cards().length,'shop bypassed puzzle')
    })
    test('puzzle cancellation, flee, boss lock and solve',()=>{
      start()
      const ch=find(1,true),before=balance()
      UI.hud()
      const q=st.puzzle,cipher=ch.cipher
      check(q?.ch===ch && cipher && !leave() && !C.claim(ch,p,st),'seal bypassed')
      if(q.code.length>1) G.Wilderness.answer(q.code[0])
      $('#cancel-puzzle').click()
      check(!st.puzzle && !ch.opened && ch.cipher===cipher && balance()===before,'cancel changed seal or balance')
      for(const cancel of [()=>key('Escape'),()=>game.tick(1/60,[1,0]),()=>{
        st.time=G.BossEncounter.dueAt(st,0)
        tick()
        check(st.landing,'missing boss landing')
        st.landing=null
      }]) {
        st.time+=2
        visit(ch.x,ch.y)
        check(st.puzzle?.step===0,'failed to restart puzzle')
        cancel()
        check(!st.puzzle && !ch.opened && ch.cipher===cipher && balance()===before,'abort changed seal or balance')
      }
      roundTrip(ch)
      UI.hud()
      const puzzle=st.puzzle,site=puzzle.ch,cost=C.price(),scale=G.Spawner.scale(site.dist)
      const expected=p.gold+p.earned-cost+(site.tier.bonusGold*scale.reward+120*scale.goldMult*p.S.gold)/1.5
      const tile=v=>[...document.querySelectorAll('.cipher-tiles button')].find(b=>b.textContent===v)
      tile(puzzle.tiles.find(v=>v!==puzzle.code[0])).click()
      check(!puzzle.step && balance()===before,'wrong answer paid')
      const buttons=puzzle.code.map(tile)
      for(const b of buttons) b.click()
      buttons.at(-1).click()
      check(!st.puzzle && st.puzzleChestsSolved===1 && st.orbs===1 && count()===1 && p.xp>0 &&
        st.runScore===Math.round(2000*scale.goldMult) && Math.abs(p.gold+p.earned-expected)<1e-8,'puzzle payout')
      spent(site)
      check(puzzle.prompt===q.prompt && puzzle.code.join()===q.code.join(),'cancel changed puzzle')
    })
    test('Scholar Coil levels wait for the next boss chest',()=>{
      start()
      const roll=RunItems.roll
      let ch
      try {
        RunItems.roll=()=>['scholar-coil']
        ch=find(1)
      } finally {RunItems.roll=roll}
      pick(false)
      st.rewards.push('Sentinel')
      tick()
      check($('.boss-loot .prize') && st.bossChests===1,'missing boss reward')
      leave().click()
      for(let n=Items.BY['scholar-coil'].levels;n>0;n--) {
        check(st.grants===n && ch.opened && st.orbs===1,'duplicate grant or claim')
        tick()
        check(UI.screen==='levelup' && st.bossChests===1,'interrupted level')
        key('1')
      }
      tick()
      check(game.active && st.bossChests===1 && !st.grants,'replayed boss reward')
      spent(ch)
    })
    test('level-up and queued boss rewards',()=>{
      start()
      const ch=find(0),oldLeave=leave()
      st.grants=1
      st.rewards.push('Twin','Twin')
      tick()
      check(UI.screen==='relics' && st.grants===1,'level interrupted shop')
      oldLeave.click()
      tick()
      check($('.boss-loot .prize') && st.grants===1 && ch.opened && !st.orbs,'missed boss loot or failed to burn chest')
      const first=cards()[0],bossLeave=leave()
      bossLeave.click()
      tick()
      first.click()
      check(st.bossChests===2 && !st.rewards.length && !count() && !game.active,'boss Leave or stale pick')
      oldLeave.click()
      bossLeave.click()
      check(!game.active && cards().length,'stale Leave closed new reward')
      // The next panel may appear under the pointer between clicks.
      leave().dispatchEvent(new MouseEvent('click',{bubbles:true,detail:2}))
      check(!game.active && cards().length,'double click forfeited the next reward')
      pick(false)
      check(count()===1 && !st.orbs,'second boss payout')
      tick()
      check(UI.screen==='levelup','missed deferred level')
      key('1')
    })
    const offers=[['relic'],['evolution'],['cache'],['relic',true],['cache',true]]
    for(const [kind,skip] of offers) test('boss '+(skip?'decline ':'')+kind,()=>{
      start(kind==='cache'?3:1001)
      // Leave room for healing without triggering the low-HP reserve in a full inventory.
      if(skip) p.hp-=10
      // Keep the next tick free of Scholar Coil's level-ups, tested separately above.
      if(kind==='relic') p.items['scholar-coil']=Items.BY['scholar-coil'].max
      if(kind==='cache') for(const it of Items.LIST) p.items[it.id]=it.max
      if(kind==='evolution') {
        st.bossChests=1
        G.Moves.levelUp(p.signature);G.Moves.levelUp(p.signature)
        RunItems.add(p,p.creature.relics[0].id)
      }
      const n=count(),dmg=p.signature?.dmg,gold=p.gold
      const payout=p.goldPayout(!skip && kind==='cache'?100*G.Spawner.scale(0).bossGoldMult:0)
      st.rewards.push('Sentinel')
      tick()
      if(kind==='cache') check(names().join()==='Soul Orb Cache,Vitality Surge,Leyline Tome,Wrath Nova','missing cache or boons')
      if(kind==='evolution') check(!leave(),'unexpected evolution Leave button')
      if(skip) decline()
      else pick(kind!=='cache')
      check(!st.orbs && p.gold===gold+payout.coins && p.earned===payout.carry && count()===n+Number(!skip && kind==='relic') &&
        (kind!=='evolution' || p.signature.evolved && p.signature.dmg===dmg*1.2),'wrong boss reward')
      const before=balance()
      tick()
      check(!st.rewards.length && game.active && balance()===before,'queue replayed reward')
      UI.shop(true)
      check(game.active && !cards().length,'shop accepted same boss reward again')
    })
    return results
  } finally {Math.random=random;game.active=false}
}

await browser(async({evaluate})=>{
  const results=await evaluate('('+scenarios.toString()+')()')
  for(const {name,error} of results) console.log(error?'FAIL':'PASS',name,error||'')
  assert.equal(results.filter(r=>r.error).length,0,'chest regressions')
})
