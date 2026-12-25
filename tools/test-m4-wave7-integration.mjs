import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {runInNewContext} from 'node:vm'
import {browser} from './browser.mjs'
import {harness} from './m4-harness.mjs'

const root=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts/wave7','screenshots')
const read=path=>readFileSync(path,'utf8')
const manifest={}
runInNewContext(read('offline.js'),{self:manifest})
const {gameFiles,contentVersion}=manifest,files=new Set(gameFiles)
assert.equal(files.size,gameFiles.length)
const hash=createHash('sha256')
let bytes=0
for(const file of gameFiles) {
  const data=readFileSync(file==='./'?'index.html':file.split('?')[0])
  bytes+=data.length
  if(file!=='./') hash.update(file).update(data)
}
assert.equal(hash.digest('hex').slice(0,16),contentVersion)
const expected=['./','index.html','manifest.webmanifest','favicon.ico','assets/fonts/PixelifyPS-700.ttf','assets/fonts/Nunito.ttf',
  ...[...read('index.html').matchAll(/(?:<script defer src|<link rel="stylesheet" href)="([^"]+)"/g)].map(m=>m[1])]
for(const dir of ['creatures','regions','icons','items','vfx']) {
  for(const f of readdirSync('assets/'+dir,{recursive:true}))
    if(f.endsWith('.png')) expected.push('assets/'+dir+'/'+f.replaceAll('\\','/'))
}
assert.deepEqual(files,new Set(expected))
const records=JSON.parse(read('assets/provenance-bespoke.json'))
const paths=new Set(records.map(r=>r.path))
assert.equal(paths.size,2128)
assert.equal(records.length,2128)
for(const f of readdirSync('art-raw')) if(/\.(png|prompt\.txt)$/.test(f)) assert(paths.has('art-raw/'+f),f)
for(const path of files) if(path.startsWith('assets/creatures/')) assert(paths.has(path),path)
for(const {path,sha256} of records) {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha256,path)
  if(path.startsWith('assets/')) assert(files.has(path),path)
  else {
    assert(path.startsWith('art-raw/') && !files.has(path))
    if(path.endsWith('.png')) assert(paths.has(path.replace(/\.png$/,'.prompt.txt')))
  }
}
for(const [pattern,n] of [[/^art-raw\/.*\.png$/,266],[/\.prompt\.txt$/,266],[/\/portrait\.png$/,266],
  [/\/(Idle|Walk|Attack|Hurt|Faint)\.png$/,1330]]) assert.equal(records.filter(r=>pattern.test(r.path)).length,n)
const base='d0e995c65514cde2e66b451c614f4568d27e5c21'
const protectedPaths=['README.md','LICENSE','NOTICE','CREDITS.md','THIRD_PARTY','assets/fonts']
const git=(...args)=>execFileSync('git',['--no-optional-locks',...args,'--',...protectedPaths],{encoding:'utf8',windowsHide:true})
const protectedFiles=git('ls-tree','-r','--name-only',base).trim().split('\n')
assert.equal(protectedFiles.length,43)
for(const path of protectedFiles) {
  const original=execFileSync('git',['show',base+':'+path],{windowsHide:true,maxBuffer:16*1024**2})
  assert(original.equals(readFileSync(path)),path+' changed on disk')
}
assert.equal(git('diff','--name-only',base),'')
console.log('PASS',files.size,'offline URLs,',bytes,'bytes,',contentVersion,'| 2,128 hashes | 43 protected files')

const {G,start}=harness()
assert.deepEqual([41,42,43].map(d=>G.getCreature(d).name),['Veilbound Shade','Veilbound Mender','Veilbound Oracle'])
for(let dex=115;dex<=214;dex++) assert.equal(G.getCreature(dex).enemyOnly,true)
assert.equal(G.Realm.threshold,10)
assert.equal(G.Realm.label,'Lv. 11+')
assert(!G.Realm.isWilderness(10) && G.Realm.isWilderness(11) && G.MiniBoss.cap(10)===3)
for(let i=0;i<5;i++) {
  const {p,st}=start(i,1,0,0) // avoid Kaelis's independent block
  const id=st.plane.color,key=id.toLowerCase()
  st.wardStock[id]=1
  assert(G.Wilderness.use(id))
  G.Hazards.zone(p,p.x,p.y,50,10,key,.1)
  G.Hazards.update(.12,p,st)
  assert.equal(p.hp,p.maxHp)
  assert(!p.snag && !p.chill && !p.venom)
  st.time=10
  G.Hazards.zone(p,p.x,p.y,50,10,key,.1)
  G.Hazards.update(.12,p,st)
  assert(p.hp<p.maxHp)
}
{
  const {p}=start(1,.5)
  const swimmer=G.Spawner.foe(G.getCreature(25),0,0,G.Spawner.wave(0,0))
  const spots={}
  for(let x=0;x<700;x+=8) if(G.World.floor(x,0)) spots[G.Environment.water({x,y:0})]??=x
  for(const [zone,sink,wet,rate] of [['sandbar',0,0,1],['shallow',.25,.12,.82],['deep',.5,.24,.64],['sandbar',0,0,1]]) {
    p.x=swimmer.x=spots[zone]
    assert.equal(p.attackRate,rate)
    for(const u of [p,swimmer]) G.Shoals.wade(u,.3)
    assert.deepEqual([p.submersion,swimmer.submersion],[sink,wet])
  }
}
console.log('PASS Veilbound, enemy-only roster, Depth 10/11 boundary, five wards, sink and cast rates')

for(let hero=0;hero<5;hero++) {
  const {p}=start(0,.5,hero,0)
  const initial=p.maxHp,limit=({rhogar:9,vhalrik:11})[p.creature.slug]??8
  while(p.level<14) {
    p.levelUp()
    assert.equal(p.maxHp,initial+16*Math.min(limit,p.level-1))
  }
}
{
  const {p,st}=start(0,.5,0,0)
  const m=p.signature
  while(m.lvl<3) assert(G.Moves.levelUp(m))
  assert(G.RunItems.add(p,p.creature.relics[0].id))
  assert(!G.Stats.moveFor(p,m).drain)
  st.bossChests=2
  st.rewards.push('boss')
  assert(G.LevelUp.evolution(p,st).apply())
  assert.equal(G.Stats.moveFor(p,m).drain,.25)
}
console.log('PASS five champion HP growth caps and evolved bow drain')

function fixture() {
  const {Game:g,UI,LevelUp:L,Moves:M,Regions,Chests,EnemyMgr,Sprites}=G
  const $=q=>document.querySelector(q)
  const all=q=>[...document.querySelectorAll(q)]
  function check(ok,label) {if(!ok) throw Error(label)}
  let seed,p,st,m,choices
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function fresh(plane=0,hero=0) {
    seed=753
    G.DB.save.onboardingSeen=true
    G.DB.save.bestDepthByPlane[Regions.ALL[plane].id]=55
    g.start(G.STARTERS[hero].dex,Regions.ALL[plane])
    p=g.player;st=g.st;m=p.signature
    g.active=false
    G.World.reset(st.plane,722)
    Chests.reset(st.plane)
  }
  function rank(level) {while(p.level<level) p.levelUp()}
  function draw() {g.active=true;g.draw();g.active=false}
  async function ready() {
    await Promise.all([p,...EnemyMgr.list].map(u=>Sprites.sheet(u.anim.dex,u.anim.cur).img.decode()))
    await Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())])
    draw()
  }
  async function tree(mid=false) {
    fresh()
    rank(mid?8:2)
    if(mid) {
      M.levelUp(m)
      M.specialize(m,m.def.branches[0])
      for(const id of ['briar-loop','rootsnare','pack-chorus']) M.learn(p,M.BY_ID[id])
      M.levelUp(p.moves[1])
      M.levelUp(p.moves[2])
      G.RunItems.add(p,p.creature.relics[0].id)
    }
    await ready()
    for(let i=0;i<100;i++) {
      choices=L.offer(p)
      if(choices[1].id==='briar-loop' && M.slot(M.BY_ID[choices[2].id])==='Cast') break
    }
    UI.level(choices)
    await $('.tree-root img').decode()
    await document.fonts.ready
    inspect()
    return choices.map(c=>[c.category,c.id,c.title])
  }
  function inspect() {
    const panel=$('.levelup section'),tree=$('.upgrade-tree')
    check(panel.scrollWidth<=panel.clientWidth+1 && $('main').scrollWidth<=innerWidth,'horizontal overflow')
    check(!$('.levelup .grid') && all('.choice').length===choices.length,'detached choices')
    check(tree.querySelector('.tree-root img') && tree.textContent.includes(p.creature.name),'champion root')
    const phone=innerWidth===390
    check(panel.scrollHeight<=panel.clientHeight && tree.scrollHeight<=tree.clientHeight,'vertical overflow')
    check(all('.offer-detail').filter(e=>e.offsetWidth).length===(phone?1:choices.length),'visible cards')
    const locked=all('.tree-node.mystery')
    check(locked.length && locked.every(e=>e.innerHTML==='?' && e.attributes.length===1 && e.className==='tree-node mystery'),'leaked mystery')
    const hidden=[]
    for(const def of G.Spells) {
      const move=p.moves.find(a=>a.id===def.id)
      if(!move && !choices.some(r=>r.id===def.id)) hidden.push(def)
      if(!move?.ascended && !choices.some(r=>r.title===def.ascended.name)) hidden.push(def.ascended)
    }
    for(let j=m.lvl;j<3;j++) if(!choices.some(c=>c.after===m.def.tiers[j].desc)) hidden.push(m.def.tiers[j])
    for(const future of [...hidden,m.def.evolution,...m.def.branches.filter(b=>b!==m.branch&&!choices.some(c=>c.branch===b)),
      ...p.creature.relics.filter(r=>!p.stacks(r.id)&&!choices.some(c=>c.item?.id===r.id))])
      for(const t of [future.name,future.desc,future.t]) if(t) check(!panel.outerHTML.includes(t),'spoiler '+t)
    check(!/NaN|undefined/.test(tree.outerHTML),'bad tree preview')
    for(const tail of all('.tree-crown .tree-tail')) {
      const link=getComputedStyle(tail,'::after')
      check(parseFloat(link.width)>=1 && parseFloat(link.height)>tail.offsetHeight/2,'disconnected future slots')
    }
    const lines=all('.tree-lines path.active')
    check(lines.length>=2&&!lines.some(l=>/NaN/.test(l.getAttribute('d'))),'root path')
    const rect=tree.getBoundingClientRect(),boxes=[]
    const root=$('.tree-root').getBoundingClientRect()
    check(lines.some(l=>{
      const a=l.getPointAtLength(0)
      return Math.abs(a.x+rect.left-root.left)<2 || Math.abs(a.y+rect.top-root.bottom)<2
    }),'root disconnected')
    for(const [i,c] of choices.entries()) {
      const b=tree.querySelector('.tree-track.active .tree-fork button[aria-keyshortcuts="'+(i+1)+'"]')
      const card=all('.offer-detail')[i]
      check(b && b.getAttribute('aria-label').includes(c.title) && b.querySelector('kbd').textContent===String(i+1),'wrong offer')
      check(card.querySelector('strong').textContent===c.title && card.querySelector('.offer-number').textContent===String(i+1),'wrong detail')
      for(const q of ['small','.offer-rank','.offer-effect','.before','.after']) check(card.querySelector(q)?.textContent,q+' '+card.innerText)
      check(b.querySelector('svg') && card.querySelector('.change').textContent.includes('→'),'delta')
      if(c.category==='MILESTONE') {
        const value=a=>String(+(G.Stats.moveFor(p,a).dmg*p.atk).toFixed(2))
        const copy={...m}
        M.levelUp(copy)
        check(card.querySelector('.before').textContent===value(m) &&
          card.querySelector('.after').textContent===value(copy),'wrong damage preview')
      }
      const r=b.getBoundingClientRect()
      check(r.left>=0 && r.right<=innerWidth && r.width>=34 && r.height>=34,'clipped tile '+c.title)
      if(card.offsetWidth) check(card.scrollWidth<=card.clientWidth+1 && card.scrollHeight<=card.clientHeight+1 &&
        card.offsetHeight>=100 && card.getBoundingClientRect().bottom<=innerHeight,'clipped card '+c.title)
      check(!boxes.some(a=>a.right>r.left&&a.left<r.right&&a.top<r.bottom&&a.bottom>r.top),'overlap')
      boxes.push(r)
      check(lines.some(l=>{
        const a=l.getPointAtLength(l.getTotalLength())
        return Math.abs(a.y+rect.top-r.top-r.height/2)<2 && Math.abs(a.x+rect.left-r.left-r.width/2)<2
      }),'gold path missing '+c.title)
    }
  }
  function picked(i) {
    const c=choices[i-1]
    check(UI.screen==='run','did not resume')
    g.active=false
    const a=p.moves.find(a=>a.id===c.id)
    if(i===1) check(m.lvl===2 && p.moves.length===1,'tier')
    else check(a?.lvl===1 && m.lvl===1 && p.moves.length===2,'wrong spell')
    UI.level()
    check(all('.taken summary').some(e=>e.innerText.includes(c.title)),'missing owned state')
  }
  function variants() {
    function pick(selector) {
      const tile=$(selector)
      tile.click()
      if(innerWidth===390) {
        check(tile.getAttribute('aria-pressed')==='true' && UI.screen==='levelup','tap should preview')
        $('.selected .offer-pick').click()
      }
    }
    for(let hero=0;hero<5;hero++) {
      fresh(0,hero)
      rank(4)
      p.choices=4
      M.levelUp(m)
      const show=()=>{
        choices=L.offer(p)
        UI.level(choices)
        inspect()
      }
      show()
      check(all('.choice[data-category=BRANCH]').length===2 && !m.branch,'fork preview')
      if(m.kind==='sword') {
        const [keen,great]=all('.offer-detail[data-category=BRANCH] .change')
        check(m.id==='kaelis-sword' && keen.textContent.includes('Thrust reach') &&
          great.textContent.includes('Knockback') && [keen,great].every(c=>c.textContent.includes('Arc')),
          'sword trade-offs')
      }
      pick('.choice[aria-keyshortcuts="2"]')
      check(m.branch===choices[1].branch,'wrong specialization')
      rank(6)
      M.levelUp(m)
      show()
      const paired=p.creature.relics[0].id
      pick('.choice[data-category=RELIC]')
      check(p.stacks(paired)===1,'paired relic')
      show()
      pick('.choice[data-category=ULTIMATE]')
      check(p.ultimate.quick,'quick charge')
      rank(7)
      for(const def of M.poolFor(p.creature)) if(M.canLearn(p,def)) M.learn(p,def)
      const skills=p.moves.slice(1)
      for(const a of skills) while(a.lvl<5) M.levelUp(a)
      show()
      const first=skills.find(a=>a.id===choices[0].id)
      pick('.choice[aria-keyshortcuts="1"]')
      check(first.ascended,'ascension')
      for(const a of skills) if(!a.ascended) M.levelUp(a)
      show()
      check(choices.every(c=>c.mods),'training')
      pick('.choice[aria-keyshortcuts="3"]')
      check(L.training(p)[0].name===choices[2].title,'wrong training')
    }
  }
  function mechanics() {
    fresh()
    rank(2)
    p.rerolls=1
    UI.level()
    const old=$('.choice')
    $('.tree-actions button').click()
    check(p.rerolls===0 && !old.isConnected,'reroll')
    const b=G.Spawner.boss(G.getCreature(10),0,170,0)
    EnemyMgr.list.push(b)
    const current=$('.choice')
    current.click()
    UI.level()
    g.active=true
    UI.shop(true)
    check(current.isConnected && m.lvl===1 && p.moves.length===1,'boss lock')
    EnemyMgr.list=[]
    M.levelUp(m);M.levelUp(m)
    G.RunItems.add(p,p.creature.relics[0].id)
    st.rewards=['reward']
    st.bossChests=1
    g.tick(0,[0,0])
    $('.evolution button[data-category=EVOLUTION]').click()
    check(m.evolved,'evolution')
    $('#moves').click()
    check($('#move-tree').open && $('#move-tree').innerText.includes(m.name),'live tree')
    $('#close-moves').click()
  }
  function checkRings() {
    for(let i=0;i<5;i++) {
      fresh(i,i)
      for(const d of [1,3,4,6,7,9,10,11,12,30]) {
        p.x=(d-.5)*Chests.levelSize
        g.active=true;UI.hud();g.active=false
        const tag=d<4?'Frontier':d<7?'Mid':d<10?'Outer':'Deep'
        check($('#depth-badge span').textContent.startsWith(tag+' · '),st.plane.name+' '+d+' '+$('#depth-badge').outerHTML)
        if(i===1) check($('.breath').innerText.includes('Breath '),'breath')
        check(!$('#hud').innerText.includes('NaN'),'bad HUD number')
      }
      for(let n=0;n<40;n++) {
        g.active=true
        g.tick(1/60,[1,0])
        g.active=false
      }
      draw()
      check(Number.isFinite(p.x+p.y+p.hp+st.time),'simulation')
    }
  }
  async function scene(phone) {
    fresh(phone?1:4)
    const d=phone?5:8
    rank(d)
    M.levelUp(m)
    st.time=49
    p.x=(d-.5)*Chests.levelSize
    if(phone) G.Shoals.tick(st,p,1)
    for(let y=0;y<1800;y+=8) {
      if(G.World.floor(p.x,y) && (!phone || G.Environment.water({x:p.x,y})==='deep')) {p.y=y;break}
    }
    Object.assign(p,{drowning:.31,kills:83,gold:28,xp:p.need*.55,hp:p.maxHp*.87})
    p.ultimate.charge=.74
    p.anim.dir=2
    const positions=[[-161,115],[158,-134],[135,228],[-98,-219],[221,74],[-242,-49],[-116,-78],[320,-69]]
    for(const [j,id] of (phone?[143,141,142,144,26,140,33]:[205,206,209,202,204,208,199,201]).entries()) {
      const [x,y]=positions[j]
      const e=G.Spawner.foe(G.getCreature(id),p.x+x,p.y+y,G.Spawner.wave(0,st.time),true)
      EnemyMgr.list.push(e)
      e.anim.dir=x<0?2:6
    }
    if(phone) for(const u of [p,...EnemyMgr.list]) G.Shoals.wade(u,.35)
    G.FX.clear()
    await ready()
    if(phone) {
      check(p.submersion===.5 && $('.breath').innerText.includes('ATK SPD 64%'),'deep HUD')
      for(const el of all('.water-reading span')) check(el.scrollWidth<=el.clientWidth+1,'water clipping')
    }
  }
  function composite() {
    const box=$('#depth-badge')
    const x=p.x,y=p.y
    rank(10)
    for(const [i,d] of [1,4,7,10].entries()) {
      p.x=(d-.5)*Chests.levelSize;p.y=0
      g.active=true;UI.hud();g.active=false
      const badge=box.cloneNode(true)
      badge.style.cssText='bottom:160px;left:'+(17+22*i)+'%;right:auto;transform:translateX(-50%)'
      $('#hud').append(badge)
    }
    p.x=x;p.y=y
    box.hidden=true
  }
  return {tree,picked,variants,mechanics,checkRings,scene,composite}
}

await browser(async({evaluate:ev,send,wait})=>{
  assert(await ev("document.querySelector('#auth-credits').click();document.querySelector('dialog#credits').open"))
  await ev("document.querySelector('dialog#credits').close();G.Auth.register({email:'wave7@example.test',password:'fixture-only'}).then(()=>G.UI.menu())")
  assert.deepEqual(await ev('[...document.querySelectorAll(".menu nav button")].filter(e=>e.offsetWidth).map(e=>e.id)'),['leaderboards','mastery','settings','credits'])
  for(let i=0;i<150&&!await ev('!!navigator.serviceWorker.controller');i++) await wait(80)
  assert(await ev('!!navigator.serviceWorker.controller'),'SW control')
  const urls=await ev(`caches.open('manatide.0.1.${contentVersion}').then(c=>c.keys()).then(rows=>rows.map(r=>r.url.slice(location.origin.length)))`)
  assert.deepEqual(new Set(urls),new Set(gameFiles.map(f=>f==='./'?'/':'/'+f)))
  console.log('PASS public Credits, menu, SW installation and all cache keys')
  await ev('window.wave7=('+fixture+')();true')
  mkdirSync(root,{recursive:true})
  async function shot(name) {
    await wait(120)
    const png=await send('Page.captureScreenshot',{format:'png'})
    writeFileSync(resolve(root,'wave7-'+name+'.png'),Buffer.from(png.data,'base64'))
  }
  async function point(i,touch) {
    const {x,y}=await ev(`(()=>{
      const e=document.querySelector('.choice[aria-keyshortcuts="${i}"]')
      e.scrollIntoView({block:'nearest',behavior:'instant'})
      const b=e.getBoundingClientRect()
      return {x:b.x+b.width/2,y:b.y+b.height/2}
    })()`)
    if(touch) {
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await wait(80)
      const confirm=await ev(`(()=>{
        const e=document.querySelector('.selected .offer-pick[aria-keyshortcuts="${i}"]')
        const r=e.getBoundingClientRect()
        return {x:r.left+r.width/2,y:r.top+r.height/2}
      })()`)
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[confirm]})
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await wait(80)
    } else for(const type of ['mousePressed','mouseReleased'])
      await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
    await ev('wave7.picked('+i+')')
  }
  for(const i of [1,2,3]) {
    await ev('wave7.tree()')
    if(i===1) await shot('upgrade-tree-early-desktop')
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:String(i),code:'Digit'+i})
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:String(i),code:'Digit'+i})
    await ev('wave7.picked('+i+')')
  }
  await ev('wave7.tree()')
  await point(2,false)
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:10})
  await ev('wave7.tree(true)')
  await shot('upgrade-tree-mid-desktop')
  await ev('wave7.variants();wave7.mechanics()')
  await wait(60)
  await ev('wave7.checkRings();wave7.scene(false)')
  await shot('cross-plane-desktop')
  await ev('wave7.composite()')
  await shot('hud-rings-desktop')
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1})
  await send('Emulation.setTouchEmulationEnabled',{enabled:true})
  await ev('wave7.tree()')
  await shot('upgrade-tree-phone')
  await point(3,true)
  await ev('wave7.variants();wave7.checkRings();wave7.scene(true)')
  await shot('shoals-breath-phone')
  console.log('PASS tree, paths, mysteries, click, shortcuts, tap, reroll, boss lock, evolution, live panel, HUD × 5 × 2')
},{signedOut:true})
