import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {browser} from './browser.mjs'

const output=resolve(process.env.MANATIDE_ARTIFACTS||'../MTG Auto Battler-logs/m2-polish-3')
mkdirSync(output,{recursive:true})
process.env.MANATIDE_ARTIFACTS=output
// For before images run with --baseline from an exported aaf5e732 root.
const baseline=process.argv.includes('--baseline')

function fixture() {
  const {Game:game,World,EnemyMgr,Combat,LevelUp,Moves,UI,FX}=G
  const $=s=>document.querySelector(s)
  const check=(ok,msg)=>{if(!ok) throw Error(msg)}
  const close=(x,y)=>check(Math.abs(x-y)<1e-6,x+' != '+y)
  let p,m,st
  function start(i=0,id='plains',level=1,seed=722) {
    let rng=317
    Math.random=()=>(rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296
    game.start(G.STARTERS[i].dex,G.Regions.BY[id])
    p=game.player
    m=p.signature
    st=game.st
    World.reset(st.plane,seed)
    G.Chests.reset(st.plane)
    while(p.level<level) p.levelUp()
    st.spawn=st.nextFormation=999
    FX.clear()
  }
  function enemy(x,y,dex=12) {
    const e=new G.Enemy(G.getCreature(dex),x,y,{hp:5000,dmg:12,xp:1,spd:1})
    Object.assign(e,{role:'chase',speed:0,cool:99})
    EnemyMgr.list.push(e)
    return e
  }
  async function render() {
    game.active=false
    await Promise.all([p,...EnemyMgr.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
    game.active=true
    game.draw()
    game.active=false
    await Promise.all([document.fonts.ready,...[...document.images].map(img=>img.decode())])
  }
  function swing() {
    start(2)
    p.hp=20;p.maxHp=1000
    const unit=m.drain*Math.sqrt(p.atk)*p.healFactor()
    const gains=[],drain=p.drain
    p.drain=function(n) {
      const hp=p.hp
      drain.call(p,n)
      gains.push((p.hp-hp)/unit)
    }
    for(const y of [0,-60,40,-30,70,18]) enemy(78,y)
    for(let i=0;i<102;i++) {
      p.ultimate.charge=0
      Combat.tick(1/60,p,st.time+=1/60)
    }
    check(gains.length===12,'two sweeps')
    gains.forEach((n,i)=>close(n,i%6<2?1:.35))
    check(EnemyMgr.list.every(e=>e.hp<e.maxHp),'pack damage')
    game.active=false
  }
  function budget() {
    start(2)
    p.maxHp=100;p.hp=10;p.atk=1;p.S.heal=1
    const choir=Moves.instance('mire-choir')
    close(choir.drain,.9)
    p.moves=[choir]
    for(let i=0;i<6;i++) enemy(20+i,0)
    Combat.tick(0,p,0)
    close(p.hp,10+.9*(2+4*.35))
    st.time=.3
    p.moves=[Moves.instance('murk-siphon')]
    Combat.tick(0,p,st.time)
    close(p.hp,14.5)
    st.time=.999
    p.drain(90)
    close(p.hp,14.5)
    st.time=1
    p.S.heal=2
    p.drain(90)
    close(p.hp,14.5+.9*(2+4*.35))
    st.time=1.3
    p.drain(90)
    close(p.hp,19)
    p.restoreHealth(.5)
    close(p.hp,69)
    game.active=false
  }
  function projectiles() {
    start(2)
    p.hp=10;p.maxHp=1000;p.atk=1;p.S.heal=1
    const spell=Moves.instance('harbour-sutra')
    p.moves=[spell]
    const target=enemy(240,0)
    for(let i=0;i<2;i++) {
      spell.t=0
      Combat.tick(0,p,0)
    }
    const shots=G.Projectiles.all()
    check(shots.length===2,'overlapping casts')
    for(const x of [12,14,16]) enemy(x,0)
    Combat.tick(.02,p,.02)
    close(p.hp,10+2*spell.drain*2.35)
    check(target.hp===target.maxHp,'pierce exhausted')
    start(2)
    Moves.levelUp(m);Moves.levelUp(m)
    m.evolved=true;m.t=99
    const siphon=Moves.instance('murk-siphon')
    for(let i=0;i<5;i++) Moves.levelUp(siphon)
    p.moves.push(siphon)
    EnemyMgr.list.push(G.Spawner.boss(G.getCreature(114),60,0,0))
    p.hp=10
    Combat.tick(0,p,0)
    close(p.hp,10+siphon.drain*Math.sqrt(p.atk)*.4*p.healFactor())
    game.active=false
  }
  function tithe() {
    for(const count of [2,5,15]) {
      start(2)
      const pack=Array.from({length:count},(_,i)=>enemy(20+i*15,0))
      const far=enemy(310,0)
      m.t=30
      p.ultimate.charge=1
      p.hp=1
      if(count===15) p.S.heal=1.5
      Combat.tick(0,p,0)
      close(p.hp,1+Math.min(count*4*p.healFactor(),18))
      check(pack.every(e=>e.hp<e.maxHp) && far.hp===far.maxHp && !p.drainWindow.length,'ult range and budget')
    }
    game.active=false
  }
  function collision() {
    start(2)
    const obstacle=G.Routes.obstacle
    try {
      const block={kind:'rock',x:16,y:16}
      G.Routes.obstacle=(i,j)=>!i&&!j?block:null
      Object.assign(p,{x:-1,y:16})
      const bumps=[],c=document.createElement('canvas').getContext('2d')
      let flashes=0
      c.ellipse=(x,y,rx,ry,angle,from,to)=>{if(to-from<Math.PI) flashes++}
      for(let frame=0;frame<60;frame++) {
        const t=p.bumpTime
        p.update(1/60,[1,0])
        if(p.bumpTime>t) bumps.push(frame)
        if(frame===0 || frame===15) {
          p.draw(c)
          check(flashes===1,'flash on impact only')
        }
        close(p.x,-1)
      }
      check(bumps.length===3 && bumps[0]===0 && bumps.slice(1).every((v,i)=>v-bumps[i]>=24),'bump throttle '+bumps)
      World.move(p,256,0,true)
      check(p.x<0,'no tunneling')
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]) for(const edge of [3,29]) {
        p.x=dx?16-17*dx:edge
        p.y=dy?16-17*dy:edge
        for(let j=0;j<16;j++) {
          p.update(1/60,[dx,dy])
          check(World.floor(p.x,p.y),'entered solid')
        }
        check((p.x-16)*dx+(p.y-16)*dy>16,'snagged corner')
      }
      G.Routes.obstacle=(i,j)=>(!i&&!j || i===-1&&j===-1)?block:null
      Object.assign(p,{x:-1,y:2})
      World.move(p,128,0,true)
      check(p.x<0 && p.y===2,'cut through diagonal')
      return bumps
    } finally {G.Routes.obstacle=obstacle;game.active=false}
  }
  async function terrain(id) {
    start(id==='bog'?2:3,id,4)
    const [x,y]=id==='bog'?[-112,-1210]:[160,390]
    Object.assign(p,{x,y,kills:62,gold:8,xp:12})
    p.ultimate.charge=.47
    st.time=52
    check(World.floor(x,y),'player on floor')
    // Compare the very same tiles before and after the scenery pass.
    // Contrast is P90:P10 relative luminance within each 32px square.
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
    c.canvas.width=768;c.canvas.height=448
    const left=x-384,top=y-224
    c.translate(-left,-top);c.imageSmoothingEnabled=false
    const draw=G.Scenery.draw
    G.Scenery.draw=()=>{}
    try {World.draw(c,left,top,768,448)} finally {G.Scenery.draw=draw}
    const blocks=G.Routes.nearby(x,y,360).filter(b=>Math.abs(y-b.y)<208 && ['rock','pool'].includes(b.kind))
    const drawn=new Set()
    const linear=v=>v<=10?v/3294.6:((v/255+.055)/1.055)**2.4
    function contrast(b) {
      const d=c.getImageData(b.x-left-16,b.y-top-16,32,32).data,values=[]
      for(let i=0;i<d.length;i+=4) values.push(.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]))
      values.sort((a,b)=>a-b)
      return (values[921]+.05)/(values[102]+.05)
    }
    const blit=c.drawImage.bind(c)
    c.drawImage=(img,u,v,...rest)=>{
      const b=blocks.find(b=>u===b.x-60 && v===b.y-96)
      if(b) drawn.add(b)
      blit(img,u,v,...rest)
    }
    const before=blocks.map(contrast)
    draw(c,left,top,768,448,st.time,World.seed)
    const result={}
    for(const kind of id==='bog'?['rock','pool']:['rock']) {
      const samples=blocks.filter(b=>b.kind===kind)
      check(samples.length>=3 && samples.every(b=>drawn.has(b)),'draw '+kind)
      const avg=f=>+(samples.reduce((s,b)=>s+f(b),0)/samples.length).toFixed(2)
      const old=avg(b=>before[blocks.indexOf(b)]),now=avg(contrast)
      check(now>old && now>3,kind+' contrast '+old+' to '+now)
      result[kind]={count:samples.length,old,now}
    }
    await render()
    return result
  }
  function pacing() {
    const family=c=>c.category!=='SKILL'
    for(let i=0;i<5;i++) for(const slots of [3,4]) {
      start(i)
      p.choices=slots
      for(let lv=2;lv<=8;lv++) {
        p.levelUp()
        const choices=LevelUp.offer(p)
        const n=choices.filter(family).length
        check(choices.length===slots && n<=slots-2 && n<=2 && !!n===(lv%2===0),'cadence '+lv)
        const reroll=LevelUp.offer(p,true)
        check(reroll.length===slots && reroll.filter(family).length<=slots-2,'reroll budget')
        if(m.lvl===2 && lv<5)
          check(![...choices,...reroll].some(c=>c.category==='MILESTONE'),'early T3')
        if(lv===5) {
          const random=Math.random
          Math.random=()=>0
          try {check(LevelUp.offer(p,true)[0].category==='MILESTONE','eligible Lv 5 reroll')}
          finally {Math.random=random}
        }
        UI.level(choices)
        const locked=[...document.querySelectorAll('.upgrade-tree .tree-node.locked')]
        check(locked.length && locked.every(el=>el.ariaDisabled==='true' && !el.ariaKeyShortcuts),'locked nodes')
        check(!$('.offer-detail'),'idle tooltip')
        const evo=$('[aria-label=Signature] .tree-slot:last-child .locked')
        evo.focus()
        check($('.offer-detail.locked strong').textContent===m.def.evolution.name && !$('.offer-pick'),'evolution preview')
        if(lv<6) {
          const tier=$('[aria-label=Signature] [data-slot="5"] .locked')
          tier.focus()
          tier.click()
          check($('.offer-effect').textContent===m.def.tiers[2].desc &&
            $('.offer-unlock').textContent.includes('champion Lv 5') && UI.screen==='levelup','T3 preview')
        }
        const linked=[...document.querySelectorAll('.upgrade-tree kbd')].flatMap(el=>el.innerText.split(' / '))
        check(choices.every((_,j)=>linked.includes(String(j+1))),'tree links')
        $('.choice').click()
        check(m.lvl===(lv<6?2:3),'milestone '+lv)
      }
      check(p.stacks(p.creature.relics[0].id),'paired relic')
      st.rewards.push('first','second')
      game.tick(0,[0,0])
      check(st.bossChests===1 && !$('.evolution') && !LevelUp.evolution(p,st),'early evolution')
      $('.relics section > button:last-child').click()
      game.tick(0,[0,0])
      check(st.bossChests===2 && $('.evolution'),'second chest')
      $('[data-category="EVOLUTION"]').click()
      check(m.evolved,'evolution applied')
    }
    game.active=false
  }
  async function level() {
    start(2,'bog',5)
    Moves.levelUp(m)
    Moves.specialize(m,m.def.branches[0])
    Moves.learn(p,Moves.BY_ID['mire-choir'])
    const choices=LevelUp.offer(p)
    check(choices.length===3 && choices.every(c=>c.id),'three support offers')
    UI.level(choices)
    await document.fonts.ready
  }
  async function pack() {
    start(2,'bog',8)
    Moves.levelUp(m)
    Moves.specialize(m,m.def.branches[0])
    Moves.levelUp(m)
    for(const id of ['mire-choir','murk-siphon']) check(Moves.learn(p,Moves.BY_ID[id]),id)
    G.RunItems.add(p,p.creature.relics[0].id)
    Object.assign(st,{time:113,boss:1,bossChests:1})
    Object.assign(p,{xp:89,kills:195,gold:18,hp:p.maxHp-68})
    for(const [x,y,dex] of [[58,0,12],[84,-60,68],[70,66,13],[123,32,20],[42,-114,25],
      [18,119,51],[-68,30,15],[-120,-78,70],[-252,106,13],[270,-67,68],[-218,-162,12]])
      enemy(x,y,dex)
    const hp=p.hp
    for(let i=0;i<26;i++) {
      Combat.tick(1/60,p,st.time+=1/60)
      FX.tick(1/60)
    }
    close(p.hp-hp,p.drainLimit)
    await render()
    return p.drainLimit
  }
  function inspect() {
    game.active=true
    $('#moves').click()
    const text=$('#move-tree').innerText
    check(text.includes('35% after hit 2') && text.includes(+p.drainLimit.toFixed(2)+' HP/s') &&
      text.includes('18 HP per cast'),'live drain details')
    check(!text.includes(m.def.evolution.name),'locked name')
  }
  async function phone(arrival) {
    start(0,'plains',7)
    Moves.levelUp(m)
    Object.assign(p,{xp:65,kills:147,gold:32,hp:p.maxHp-28})
    p.ultimate.charge=.68
    Object.assign(st,{time:arrival?98.6:111,boss:1,bankedXp:27})
    if(arrival) {
      st.landing=G.BossCombat.warn(G.getCreature(220),0,p,97.3)
      p.y=132
    } else {
      const b=G.Spawner.boss(G.getCreature(220),54,-180,0)
      Object.assign(b,{age:9,hp:b.maxHp*.64,trail:.72,nextFigure:0})
      EnemyMgr.list.push(b)
      G.BossCombat.cast(b,p)
      G.BossCombat.update(b,p,.72)
    }
    for(const [x,y,id] of [[-203,178,68],[190,111,13],[-132,-268,25],[228,-92,51]]) enemy(x,y,id)
    await render()
    check(arrival?$('.boss-hud.countdown'):$('.boss-cue').innerText.includes('JUDGMENT'),'boss state')
    const rect=el=>{
      const {x,y,width,height}=el.getBoundingClientRect()
      return [x,y,width,height]
    }
    const bar=$('.boss-hud'),cue=$('.boss-cue')
    const boxes={}
    for(const el of document.querySelectorAll('.vitals,#hud button,.boss-hud,.run-dock,#depth-badge')) {
      const [x,y,w,h]=rect(el)
      check(w && h && x>=0 && y>=0 && x+w<=innerWidth && y+h<=innerHeight,'bounds '+el.className)
      for(const [a,b,c,d] of Object.values(boxes))
        check(x>=a+c || x+w<=a || y>=b+d || y+h<=b,'overlap '+el.className)
      boxes[el.id||el.className]=[x,y,w,h]
    }
    return {bar:rect(bar),cue:rect(cue),track:rect($('.boss-track')),boxes}
  }
  function cues() {
    start(2)
    for(const [dex,[name]] of Object.entries(G.BossEncounter.figures)) {
      const b=G.Spawner.boss(G.getCreature(+dex),0,130,4)
      Object.assign(b,{phase:2,age:9,hp:b.maxHp*.45,figure:{name}})
      EnemyMgr.list=[b]
      for(const cue of [name.toUpperCase(),'EXPOSED +50% DAMAGE','FRENZY']) {
        b.exposed=cue.startsWith('EXPOSED')
        if(cue==='FRENZY') b.rageAt=b.age
        UI.hud()
        const bar=$('.boss-hud')
        check($('.boss-cue').innerText===cue && bar.innerText.includes('PHASE II'),'cue '+cue)
        check(bar.offsetHeight<=46 && bar.scrollWidth<=bar.clientWidth,'bar overflow')
        for(const el of bar.querySelectorAll('strong,small,.boss-hp'))
          check(el.scrollWidth<=el.clientWidth+1,'clipped '+el.innerText)
      }
    }
    game.active=false
  }
  return {phone,cues,swing,budget,projectiles,tithe,collision,terrain,pacing,level,pack,inspect}
}

await browser(async({send,evaluate:ev,wait})=>{
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=580})
  async function capture(name) {
    await wait(150)
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],await ev('[innerWidth,innerHeight]'))
    writeFileSync(join(output,(baseline?'before-':'')+name+'.png'),png)
  }
  await ev('window.test=('+fixture+')(); true')
  if(!baseline) {
    await size(1440,900)
    for(const [id,name] of [['plains','plane1-plains-obstacles'],['bog','plane3-swamp-obstacles']]) {
      console.log('PASS',id,await ev('test.terrain("'+id+'")'))
      await capture(name)
    }
    for(const key of ['swing','budget','projectiles','tithe','collision','pacing'])
      console.log('PASS',key,await ev('test.'+key+'()')||'')
    await ev('test.level()')
    await capture('levelup-pacing-desktop')
    console.log('PASS level 5 support choices')
    console.log('PASS Vhalrik pack cap',await ev('test.pack()'))
    await capture('vhalrik-drain-cap-desktop')
    await ev('test.inspect()')
    await capture('vhalrik-drain-tree-desktop')
    console.log('PASS live drain details')
    await ev('document.querySelector("#close-moves").click(); G.Game.active=false')
  }
  await size(390,844)
  for(const arrival of [false,true]) {
    const name='mobile-boss-'+(arrival?'arrival':'bar')+'-phone'
    const r=await ev('test.phone('+arrival+')')
    if(!baseline) {
      const [x,y,w,h]=r.bar,[a,b,c,d]=r.cue
      assert(Math.abs(2*x+w-390)<1 && w>=390*.68 && w<=390*.72 && h>=36 && h<=46)
      assert.equal(r.track[3],6)
      if(!arrival) assert(c && d && a>=x && a+c<=x+w && b>=y && b+d<=y+h)
      assert(await ev(`!document.querySelector('.boss-hud img').offsetWidth &&
        !document.querySelector('.boss-title span').offsetWidth &&
        getComputedStyle(document.querySelector('.boss-hud')).backgroundColor.endsWith('0.6)') &&
        (${arrival} || document.querySelector('.boss-hp').innerText.includes(' / '))`))
    }
    console.log('PASS',name,JSON.stringify(r))
    await capture(name)
  }
  if(!baseline) {
    await ev('test.cues()')
    console.log('PASS 6 bosses, attack names, exposed and frenzy at 390x844')
  }
})
