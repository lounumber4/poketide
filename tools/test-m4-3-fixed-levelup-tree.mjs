import assert from 'node:assert/strict'
import {harness} from './m4-harness.mjs'
import {browser} from './browser.mjs'

const {G,start}=harness()
const {Moves,LevelUp,MoveTree}=G
const positions=tree=>tree.map(t=>[t.name,...t.cells.map(c=>c.label)])
const cells=tree=>tree.flatMap(t=>t.cells)
const names=['Signature','Relics','Ultimate','Cast','Power','Strike','Training']

assert.equal(G.STARTERS.length,5)
for(const [hero,champion] of G.STARTERS.entries()) {
  const {p}=start(0,3,hero),m=p.signature
  const empty=MoveTree.layout(p,[])
  assert.deepEqual(empty.map(t=>t.name),names)
  assert.deepEqual(positions(empty)[0],['Signature','T1','T2','A','B','T3','Evo'])
  const pool=Moves.poolFor(p.creature).filter(d=>!d.tiers)
  const lane=name=>pool.filter(d=>Moves.slot(d)===name)
  for(const name of Moves.slots) {
    const slots=empty.find(t=>t.name===name).cells
    assert.equal(slots.length,lane(name).length+5)
    for(const [i,d] of lane(name).entries()) {
      assert.equal(slots[i].detail.name,d.name)
      assert.equal(slots[i].detail.effect,d.desc)
      for(const [rank,step] of d.ladder.entries()) assert.equal(slots.at(-5+rank).detail.options[i][1],step.t)
      assert(slots.at(-1).detail.options[i][0].includes(d.ascended.name))
    }
  }
  for(const c of cells(empty).filter(c=>!c.owned)) {
    assert(c.detail.name && c.detail.unlock && (c.detail.effect || c.detail.options.length))
    assert(!c.row && !c.detail.apply)
  }
  assert.equal(empty.at(-1).cells.length,6)
  const expected=positions(empty)
  function check(offers) {
    const tree=MoveTree.layout(p,offers)
    assert.deepEqual(positions(tree),expected)
    const bound=cells(tree).map(c=>c.row).filter(Boolean)
    assert.equal(bound.length,offers.length)
    for(const row of offers) assert.equal(bound.filter(r=>r===row).length,1,row.title)
    const reversed=MoveTree.layout(p,[...offers].reverse())
    assert.deepEqual(positions(reversed),expected)
    cells(tree).forEach((c,i)=>assert.equal(c.row,cells(reversed)[i].row))
    return tree
  }

  // The only learned skill is guaranteed a place on successive draws.
  // Its original rank-one slot stays owned even if it was not the first option.
  p.levelUp()
  const first=LevelUp.offer(p).find(r=>r.id)
  const name=Moves.slot(Moves.BY_ID[first.id])
  const index=lane(name).findIndex(d=>d.id===first.id)
  const skills=tree=>tree.find(t=>t.name===name).cells
  assert.equal(skills(check([first]))[index].row,first)
  first.apply()
  const future=skills(check([])).slice(-5)
  assert.equal(future[0].detail.effect,Moves.BY_ID[first.id].ladder[0].t)
  assert.equal(future.at(-1).detail.name,Moves.BY_ID[first.id].ascended.name)
  assert.match(future.at(-1).detail.unlock,/rank 5/)
  for(let rank=2;rank<=6;rank++) {
    p.levelUp()
    const offers=LevelUp.offer(p)
    const nodes=skills(check(offers))
    assert.equal(nodes[index].owned.name,first.title)
    assert.equal(nodes.filter(c=>c.owned).length,rank-1)
    const next=nodes[lane(name).length+rank-2]
    assert.equal(next.row.id,first.id)
    next.row.apply()
    check(LevelUp.offer(p,true))
  }
  assert.equal(skills(check([])).at(-1).owned.name,Moves.BY_ID[first.id].ascended.name)

  // Both directions of the rotating branch offer bind to the same A/B cells.
  p.choices=4
  Moves.levelUp(m)
  for(const level of [4,6,8]) {
    p.level=level
    const offers=LevelUp.offer(p)
    const sig=check(offers)[0].cells
    for(const r of offers.filter(r=>r.branch))
      assert.equal(sig[2+m.def.branches.indexOf(r.branch)].row,r)
  }
  p.level=4
  const fork=check(LevelUp.offer(p))[0].cells
  assert(fork[2].row && fork[3].row)
  fork[3].row.apply()
  p.level=6
  const sig=check(LevelUp.offer(p))[0].cells
  assert(!sig[2].row && !sig[2].owned)
  assert.equal(sig[3].owned.name,m.def.branches[1].name)
  sig[4].row.apply()
  check(LevelUp.offer(p))[1].cells[0].row.apply()
  check(LevelUp.offer(p))[2].cells[1].row.apply()
  assert(check([])[2].cells.every(c=>c.owned))

  for(const def of pool) if(Moves.canLearn(p,def)) Moves.learn(p,def)
  for(const move of p.moves.slice(1)) while(!move.ascended) Moves.levelUp(move)
  p.level=9
  const training=LevelUp.offer(p)
  assert(training.every(r=>r.mods))
  const slot=check(training).at(-1).cells.findIndex(c=>c.row===training[0])
  training[0].apply()
  assert.equal(check(LevelUp.offer(p)).at(-1).cells[slot].owned.count,1)
  console.log('PASS fixed tree |',champion.name,'|',empty.length,'tracks,',cells(empty).length,'nodes')
}

// Use the production modal and catalog. Keep the same support skill through
// three real draws so a locked rank becomes an offer, then a check, in place.
async function checkBoard() {
  const {Game:game,UI,LevelUp}=G
  const all=q=>[...document.querySelectorAll(q)]
  const one=q=>document.querySelector(q)
  const phone=innerWidth<=900
  G.DB.replace({onboardingSeen:true,settings:{sound:false,sfxVolume:0,musicVolume:0}})
  await document.fonts.ready
  for(const hero of G.STARTERS) {
    game.start(hero.dex,G.Regions.ALL[0])
    const p=game.player
    let first,skill
    function check(ok,what) {
      if(!ok) throw Error(hero.name+' '+innerWidth+'×'+innerHeight+' level '+p.level+' '+what)
    }
    function geometry() {
      for(const e of all('main,.levelup section,.upgrade-tree,.tree-board,.tree-sheet,.offer-detail')) {
        check(e.scrollHeight<=e.clientHeight && e.scrollWidth<=e.clientWidth,'overflow '+e.className)
      }
      const panel=one('.levelup section').getBoundingClientRect()
      const boxes=all('.tree-track,.tree-slot,.tree-node').map(e=>{
        const r=e.getBoundingClientRect()
        check(r.left>=Math.max(0,panel.left) && r.right<=Math.min(innerWidth,panel.right) &&
          r.top>=Math.max(0,panel.top) && r.bottom<=Math.min(innerHeight,panel.bottom),'clipped '+e.className)
        return [r.x,r.y,r.width,r.height]
      })
      check(all('.tree-track').length===7 && all('.tree-slot').length===42 && all('.tree-node').length===42,'missing slots')
      for(const tile of all('.choice')) {
        const r=tile.getBoundingClientRect()
        check(r.width>=34 && r.height>=34,'small tap target')
      }
      first??=JSON.stringify(boxes)
      check(JSON.stringify(boxes)===first,'tree moved')
    }
    for(let rank=1;rank<=3;rank++) {
      game.active=false
      p.levelUp()
      const rows=LevelUp.offer(p)
      skill??=rows.find(r=>r.id).id
      UI.level(rows)
      geometry()
      const tiles=rows.map((_,i)=>one('.choice[aria-keyshortcuts="'+(i+1)+'"]'))
      const next=tiles[rows.findIndex(r=>r.id===skill)]
      if(phone) check(one('.selected strong').textContent===rows[0].title,'initial preview')
      else check(!one('.offer-detail'),'persistent detail')
      const locked=one('.tree-node.locked')
      check(locked.getAttribute('aria-disabled')==='true' && !locked.hasAttribute('aria-keyshortcuts'),'unavailable tile enabled')
      if(!phone) locked.focus()
      locked.click()
      check(one('.offer-detail.locked .offer-unlock') && !one('.offer-pick') && UI.screen==='levelup','locked inspection')
      const owned=one('.tree-node.taken')
      if(phone) owned.click()
      else owned.focus()
      check(one('.offer-detail.taken .offer-effect') && !one('.offer-pick') && UI.screen==='levelup','owned inspection')
      geometry()
      owned.blur()
      if(phone) {
        const title=()=>one('.selected strong').textContent
        for(const [i,tile] of tiles.entries()) {
          tile.click()
          tile.click()
          check(UI.screen==='levelup' && title()===rows[i].title,'tap applied or preview incorrect')
          check(all('.offer-pick').filter(b=>b.offsetHeight>=44).length===1,'confirm target')
          geometry()
        }
      }
      next.click()
      if(phone) one('.selected .offer-pick').click()
      check(UI.screen==='run' && p.moves.length===2 && p.moves[1].id===skill && p.moves[1].lvl===rank,'wrong pick')
    }
    game.active=false
  }
}

await browser(async({send,evaluate,api})=>{
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  for(const [width,height] of [[1280,800],[390,844],[360,740],[375,667]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768})
    await evaluate('('+checkBoard+')()')
    console.log('PASS',width+'×'+height,'| 5 champions × 3 levels | full fit, 0 px movement, correct picks')
  }
  assert(!api.calls.some(c=>c.method!=='GET'))
},{signedOut:true})
