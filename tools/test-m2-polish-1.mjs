import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {compileFunction} from 'node:vm'
import {browser} from './browser.mjs'
import preset from '../docs/LOUIE-DEV-PRESET-2.json' with {type:'json'}

const [, ,output,baseline]=process.argv
if(output) mkdirSync(output,{recursive:true})
assert.deepEqual(preset,{enemyXp:1.3,enemyHp:.7,enemyDamage:1,enemySpeed:1,bossRate:1,bossXp:1,
  bossDamage:.9,playerSpeed:1,depthStats:.95,depthXp:1.3,spawnGrowth:.4,gapDamage:.8,contactDamage:.85,contactGrace:1})
assert.match(readFileSync('tools/browser.mjs','utf8'),/spawn\(exe,\['--headless=new','--mute-audio'/)
const inventory=readFileSync('offline.js','utf8')
assert(inventory.includes('"js/entities/hearts.js?v=m41"') && !inventory.includes('814a0de9fa68a883'))

// Independent snapshots of the release and the current game. With a baseline
// checkout supplied we compare unrounded values, including order of operations.
function probe(root,old) {
  const read=f=>readFileSync(join(root,f),'utf8')
  const G={},math=Object.create(Math),canvas={getContext:()=>({})}
  const doc={documentElement:{lang:'en'},querySelector:()=>canvas}
  if(old) assert.match(read('offline.js'),/814a0de9fa68a883/)
  for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
    if(['js/core/input.js','js/main.js','js/core/auth.js','js/dev-panel.js'].includes(file)) continue
    const loc=old && file==='js/core/dev-mode.js'?{hostname:'test',search:'?dev=1'}:undefined
    compileFunction(read(file),['G','Math','document','location'],{filename:file})(G,math,doc,loc)
  }
  if(old) G.DevMode.set(preset)
  assert.deepEqual(G.DevMode.values,old?preset:G.DevMode.defaults)
  G.UI={resume(){G.Game.active=true}}
  const rows=[]
  for(const step of [0,1.25,4.5,6.75,9.5,12,16,18.5,29,51.25]) for(const elite of [false,true]) {
    math.random=()=>elite?0:.99
    G.Game.start(9,G.Regions.BY.plains)
    const {player:p,st}=G.Game,x=step*2500
    const scale=G.Chests.scaleForDistance(x)
    Object.assign(p,{x,hp:1e6,maxHp:1e6,moves:[],need:1e6,level:3,hover:true})
    Object.assign(p.S,{armor:0,reduce:1,dodge:0,regen:0,contactLess:1,xp:1.25})
    const foe=G.Spawner.foe(G.getCreature(12),x,0,G.Enemies.TIERS[0])
    const boss=G.Spawner.boss(G.getCreature(10),x,0,0)
    const hit=(source,origin=source)=>{
      p.invuln=0;p.hp=p.maxHp
      p.hurt(8,source,origin)
      return p.maxHp-p.hp
    }
    const losses=[hit(foe),hit(boss),hit(null,boss),hit(null,{bossLanding:true}),hit(null,{planeHazard:true})]
    Object.assign(p,{hp:p.maxHp,venom:1,bossVenom:true,venomRate:20,vx:0,vy:0})
    p.update(.25,[0,0])
    losses.push(p.maxHp-p.hp)
    st.spawn=999
    st.drops.push({x,y:0,value:foe.xp},{x,y:0,value:boss.xp,bonus:true})
    G.Game.tick(0,[0,0])
    rows.push([scale.hpMult,scale.dmgMult,scale.bossDmgMult,scale.xpMult,scale.spawnRateMult,
      G.Chests.underlevelMult(x,p.level),foe.elite,foe.hp,foe.speed,foe.damage,foe.xp,boss.hp,boss.damage,
      boss.xp,p.xp,G.BossEncounter.dueAt(st,0),...losses])
  }
  for(const [i,c] of G.STARTERS.entries()) for(let stage=1;stage<=4;stage++) {
    G.Game.start(c.dex,G.Regions.BY.plains)
    const p=G.Game.player,m=p.signature
    for(let n=1;n<Math.min(stage,3);n++) G.Moves.levelUp(m)
    m.evolved=stage===4
    m.t=10
    p.ultimate.charge=old?p.ultimate.cost:1
    G.EnemyMgr.list.push(new G.Enemy(G.getCreature(12),100,0,{hp:10000,dmg:1,xp:0}))
    const hits=[]
    G.Signatures.tick(p,m,G.Stats.moveFor(p,m),0,(_p,_e,spell)=>hits.push(spell.dmg))
    const amount=old?72:[160,200,250,320][stage-1]
    assert.deepEqual(hits,i===1?Array(3).fill(amount/2):[amount],c.name+' tier '+stage)
  }
  return rows
}
const current=probe('.',false)
if(baseline) {
  assert.deepEqual(current,probe(baseline,true))
  console.log('PASS exact release + preset parity | 20 cases × '+current[0].length+' values and 20 old Ult casts')
}
for(const [i,values] of [[0,[.85,.85,1,.72,.9,1]],[12,[3.928,3.016,1.475,4.542,1.26,1+.28*14**2]]]) {
  values.forEach((v,j)=>assert(Math.abs(current[i][j]-v)<1e-10))
}
assert.equal(current[0][7],31.2*(.85*(1+2.1*2/3))*.7)
assert.equal(current[0][14],900*1.25+3.5*.25*.72*1.25*1.3)
console.log('PASS baked center, outer ring, XP, HP and 20 upgraded Ult casts')

function fixture() {
  const {Game:game,EnemyMgr:foes,Spawner,Moves,Signatures:sig,UI,Hearts}=G
  const check=(ok,text)=>{if(!ok) throw Error(text)}
  const close=(a,b)=>check(Math.abs(a-b)<1e-7,a+' != '+b)
  const $=s=>document.querySelector(s)
  let p,m,st
  function start(i=0,stage=1,plane='plains') {
    let seed=317
    Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
    game.start(G.STARTERS[i].dex,G.Regions.BY[plane])
    p=game.player;st=game.st;m=p.signature
    G.World.reset(st.plane,722)
    G.Chests.reset(st.plane)
    st.spawn=999
    for(let j=1;j<Math.min(stage,3);j++) Moves.levelUp(m)
    if(stage===4) {
      G.RunItems.add(p,p.creature.relics[0].id)
      st.bossChests=2
      st.rewards.push('reward')
      check(G.LevelUp.evolution(p,st).apply(),'evolve')
      st.rewards.pop()
    }
    Object.assign(p.S,{crit:-.05,dodge:0,regen:0})
    G.FX.clear()
  }
  function foe(x,y,dex=12,hp=10000) {
    const e=new G.Enemy(G.getCreature(dex),x,y,{hp,dmg:5,xp:0,spd:1})
    Object.assign(e,{speed:0,role:'chase',cool:100})
    e.anim.dir=x>0?6:2
    foes.list.push(e)
    return e
  }
  function boss(dex=10,x=150,y=0,slot=0) {
    const e=Spawner.boss(G.getCreature(dex),x,y,slot)
    foes.list.push(e)
    return e
  }
  function healing() {
    const roster=G.DEX.filter(c=>c.boss)
    check(roster.length===17,'boss roster')
    for(const [i,c] of roster.entries()) {
      start()
      p.maxHp=201;p.hp=20;p.S.heal=3
      const b=boss(c.dex,150,0,i%5)
      b.hp=1;b.hurt(999)
      close(p.hp,120.5)
      b.die(null,true)
      close(p.hp,120.5)
      check(G.FX.callouts.includes('+101'),'missing green pop')
      boss().die(null,true)
      close(p.hp,201)
      for(const hp of [0,-1]) {
        p.hp=hp
        boss().die(null,true)
        close(p.hp,hp)
      }
    }
    start()
    const b=boss()
    b.hp=1;p.hp=1;p.S.thorns=50
    p.hurt(500,b)
    check(p.dead && p.hp<=0 && b.dead,'same-frame lethal contact and reflected kill')
    game.active=false
  }
  function aim() {
    start(1)
    const front=foe(100,0)
    const pack=[[-131,-55],[-105,-32],[-130,0],[-104,34],[-130,58]].map(([x,y])=>foe(x,y))
    p.steering=0
    G.Combat.tick(.13,p,0)
    check(pack.every(e=>e.scorch===1) && !front.burn && Math.cos(p.cast.a)<-.95,'five behind')
    const ctx=document.createElement('canvas').getContext('2d')
    const arc=ctx.arc
    let flame
    ctx.arc=function(x,y,r,a,b,...args) {
      if(r===m.range && a===-m.arc/2 && b===m.arc/2) flame=this.getTransform()
      arc.call(this,x,y,r,a,b,...args)
    }
    G.SignatureArt.draw(ctx,p,0)
    close(flame.a,Math.cos(p.cast.a));close(flame.b,Math.sin(p.cast.a))
    foes.list=[foe(400,0)]
    p.steering=1.1
    G.Combat.tick(.18,p,0)
    close(p.cast.a,1.1)
    p.steering=null;p.anim.dir=6
    close(sig.breathAim(p,m),-Math.PI)
    start(1)
    const a=foe(80,85),b=foe(80,-85)
    a.r=b.r=23
    G.Combat.tick(.13,p,0)
    check(a.burn && b.burn,'both cone edges need disk overlap and an intermediate bearing')
    start(1)
    const rim=foe(168,0),outside=foe(172,0)
    rim.r=outside.r=15
    G.Combat.tick(.13,p,0)
    check(rim.burn && !outside.burn,'finite tip and radius')
    start(1)
    const first=foe(60,0),elite=foe(-100,0)
    close(sig.breathAim(p,m),0)
    elite.elite=true
    close(sig.breathAim(p,m),Math.PI)
    const priority=boss(10,140)
    priority.r=15
    close(sig.breathAim(p,m),0)
    check(!first.dead,'aim is read-only')
    for(const tier of [1,2,3,4]) for(const branch of tier===1?[null]:[0,1]) {
      start(1,tier)
      if(branch!=null) Moves.specialize(m,m.def.branches[branch])
      p.S.range=1.2;p.statsVer++
      const eff=G.Stats.moveFor(p,m)
      close(eff.range,155*(tier>=3?1.55:1)*(branch===0?.85:branch===1?1.35:1)*1.2)
      close(eff.arc,1.25*(tier>=2?1.4:1)*(branch===0?1.35:branch===1?.8:1))
      const far=foe(eff.range+24,0)
      const angle=eff.arc*(tier===4?1.14:.49)
      const pair=[-1,1].map(d=>foe(-(eff.range-1)*Math.cos(angle),d*(eff.range-1)*Math.sin(angle)))
      for(const e of [...pair,far]) e.r=2
      for(let j=0;j<49;j++) G.Combat.tick(1/60,p,j/60)
      check(!far.burn && pair.every(e=>e.burn),'effective geometry '+tier+'/'+branch)
      if(tier===4) check(p.trails.length===3,'sweeping magma')
    }
    game.active=false
  }
  function ults() {
    for(let i=0;i<5;i++) for(let tier=1;tier<=4;tier++) {
      start(i,tier)
      const base=[160,200,250,320][tier-1]
      const e=foe(95,0)
      e.types=['c'];p.atk=1;m.t=10
      const u=p.ultimate
      close(u.charge,0)
      e.hurt(560)
      close(u.charge,1)
      UI.hud()
      check(!p.kills && $('.ult-meter').innerText==='ULT READY','ready without kills')
      const before=e.hp
      G.Combat.tick(0,p,0)
      const loss=before-e.hp
      close(loss,base*(i===1?1.5:1))
      check(loss>=2*(i===1?108:72) && u.flare,'stronger Ult '+i+'/'+tier)
      close(u.charge,loss/560)
      close(p.dmgDealt,e.maxHp-e.hp)
      start(i,tier)
      const b=boss()
      b.types=['c'];p.atk=1;m.t=10
      // Saturate ordinary burst pressure and prove the next Ult still hits.
      b.pressure=b.maxHp*.035
      p.ultimate.charge=1
      G.Combat.tick(0,p,0)
      const budget=b.maxHp*.08
      close(b.maxHp-b.hp,-budget*Math.expm1(-base*(i===1?1.5:1)/budget))
    }
    start()
    const b=boss()
    b.maxHp=b.hp=100000
    const u=p.ultimate
    b.hurt(100)
    close(u.charge,(b.maxHp-b.hp)/560)
    b.hurt(1000)
    check(u.charge===1 && !b.dead && !p.kills,'boss alone fills the meter')
    start()
    const steady=foe(90,0)
    for(let i=0;i<10;i++) steady.hurt(56)
    check(p.ultimate.charge===1 && !p.kills,'ten partial hits fill the meter exactly')
    start()
    const victim=foe(120,0,12,9)
    victim.hurt(9000)
    close(p.ultimate.charge,9/560)
    foe(0,0).die(null,true)
    foe(0,0).die(null,false)
    foe(90,0).hurt(40,null,0,0,0,{credit:false})
    close(p.ultimate.charge,9/560)
    const target=foe(130,0)
    target.shield=1
    G.RunItems.itemHit(p,target,20,'thorn-helm','#fff')
    close(p.dmgDealt,19)
    Object.assign(target,{burn:1,scorch:1,venom:1,poison:1,shield:0,freeze:1})
    target.update(0,p)
    check(p.dmgDealt>19,'DoT')
    close(p.ultimate.charge,p.dmgDealt/560)
    const prior=p.dmgDealt
    G.Projectiles.spawn({x:130,y:0,hits:new Set(),m:{kind:'turret',type:'c',dmg:6}})
    G.Combat.tick(0,p,0)
    check(p.dmgDealt>prior,'support projectile')
    close(p.ultimate.charge,p.dmgDealt/560)
    start()
    G.RunItems.add(p,'ash-relay')
    const other=foe(125,0),burn=foe(120,0,12,1)
    burn.burn=1
    burn.hurt(100)
    close(p.dmgDealt,1+other.maxHp-other.hp)
    check(p.dmgDealt>1,'on-kill blast')
    close(p.ultimate.charge,p.dmgDealt/560)
    start()
    const dummy=foe(400,0)
    dummy.hurt(360)
    UI.hud()
    check($('.ult-meter').innerText==='Ult 64%' && $('.ult-meter').getAttribute('aria-valuenow')==='64','percentage')
    st.time=300
    close(sig.ultCost(p),7400)
    close(p.ultimate.charge,360/560)
    UI.pause()
    check($('.loadout').innerText.includes('damage') && !$('.loadout').innerText.includes(' kills'),'pause text')
    game.active=false
  }
  // Find a qualifying kill with the live deterministic drop roll.
  function heart(size,x,y) {
    const bands=[(r)=>r>=43 && r<163,(r)=>r>=8 && r<43,(r)=>r<8]
    const e=foe(x,y,12,1)
    for(let n=0;n<100000;n++) {
      if(bands[size](G.U.hash(n+1,e.dex,G.World.seed+417)*10000)) {p.kills=n;break}
    }
    e.hurt(50)
    const h=st.hearts.at(-1)
    check(h?.size===size && h.x===x && h.y===y,'spawned size '+size)
    return h
  }
  function hearts() {
    const widths=[]
    for(const size of [0,1,2]) {
      start()
      const b=boss(10,290)
      m.t=10
      p.maxHp=p.hp=200;p.S.heal=3;p.S.pickup=1.5
      const h=heart(size,280,0)
      game.tick(.1,[0,0])
      check(st.hearts.includes(h) && h.x===280,'preserve full HP')
      p.hp=50
      game.tick(.1,[0,0])
      close(h.x,232)
      h.x=10
      game.tick(0,[0,0])
      const gain=[16,36,70][size]
      close(p.hp,50+gain)
      check(!st.hearts.length && !b.dead && G.BossEncounter.locked(st) &&
        G.FX.callouts.includes('+'+gain),'instant heal while locked')
      const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      Hearts.draw(c,{x:64,y:80,size},0)
      const pixels=c.getImageData(0,0,128,128).data
      let left=128,right=0
      for(let j=3;j<pixels.length;j+=4) if(pixels[j]===255 && pixels[j-2]<240) {
        const x=(j>>2)%128
        left=Math.min(left,x);right=Math.max(right,x)
      }
      widths.push(right-left+1)
    }
    check(widths.join()==='13,26,39','pixel widths '+widths)
    start()
    for(let i=0;i<14;i++) heart(0,100+i,0)
    check(st.hearts.length===12 && st.hearts[0].x===102,'heart cap')
    st.time=25
    Hearts.collect(st,p,0)
    check(!st.hearts.length,'expiry')
    heart(1,0,0)
    start()
    check(!st.hearts.length,'restart')
    heart(1,0,0)
    UI.menu()
    check(!st.hearts.length,'menu')
    start()
    heart(2,0,0)
    game.surrender()
    check(!st.hearts.length,'settlement')
  }
  async function scene(name) {
    const phone=name.startsWith('phone'),breath=name.includes('rhogar'),heal=name.includes('boss')
    const ult=name.includes('ult-charge')
    start(breath?1:heal?3:ult?4:0,breath?3:ult?4:2,heal?'peaks':'plains')
    for(let i=1;i<7;i++) p.levelUp()
    Object.assign(p,{gold:38,xp:61,hp:p.maxHp-35})
    Object.assign(st,{time:heal?132:ult?228:86,boss:heal?1:ult?2:0,orbs:2})
    G.FX.clear()
    if(breath) {
      foe(155,0,25)
      for(const [x,y,dex] of [[-173,-76,68],[-113,4,12],[-218,0,51],[-208,104,7],[-129,137,13]])
        foe(x,y,dex)
      p.steering=0
      G.Combat.tick(.49,p,st.time)
      check(!foes.list[0].burn && foes.list.slice(1).every(e=>e.burn),'five target screenshot')
      p.anim.update(.12)
      for(const e of foes.list) {e.anim.update(.11);e.flash=0}
      G.FX.tick(.18)
    } else if(heal) {
      const b=boss(50,206,65)
      b.age=29;b.hp=1;b.anim.dir=6
      p.maxHp=240;p.hp=71
      b.hurt(999)
      close(p.hp,191)
      b.anim.update(.18)
      st.falls[0].age=.4
      G.FX.tick(.25)
      G.BossEffects.track(st,p,.45)
    } else if(ult) {
      for(const [x,y,dex] of [[-184,64,12],[-64,163,13],[130,98,51],[185,-36,68],[30,-125,25]])
        foe(x,y,dex)
      m.t=1
      p.ultimate.charge=1
      G.Combat.tick(0,p,st.time)
      check(p.ultimate.flare && foes.list.every(e=>e.freeze),'real Ult hits')
      for(const e of foes.list) {e.anim.update(.15);e.flash=0}
      p.ultimate.flare.life-=.235
      G.FX.tick(.235)
    } else {
      const y=phone?187:100
      for(const size of [0,1,2]) heart(size,phone?size*72-156:(size-1)*86,y)
      if(!phone) {
        p.hp=67
        heart(1,0,0)
        Hearts.collect(st,p,0)
      }
      foes.list=[]
      for(const [x,y,dex] of [[-242,-41,68],[225,72,51],[phone?248:159,-91,25],[-205,phone?286:135,13]]) foe(x,y,dex)
      if(phone) {
        const b=boss(50,130,350)
        b.age=8;b.anim.dir=6
        st.bankedXp=48
      }
      G.FX.tick(.19)
    }
    if(!ult) {
      const source=foe(750,0)
      source.hurt(sig.ultCost(p)*.645)
      foes.list.pop()
    }
    p.kills=heal?246:ult?482:157
    game.active=false
    await Promise.all([p,...foes.list].map(e=>G.Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
    await document.fonts.ready
    game.active=true;game.draw();game.active=false
    await Promise.all([...document.querySelectorAll('#hud img')].map(el=>el.decode()))
    const meter=$('.ult-meter')
    check(/^Ult \d+%$/.test(meter.innerText) && meter.lastChild.offsetWidth>45,'visible charge bar')
    for(const el of document.querySelectorAll('#hud>*,.vitals>*,.ult-meter')) {
      const box=el.getBoundingClientRect()
      check(box.left>=-1 && box.right<=innerWidth+1 && box.bottom<=innerHeight &&
        el.scrollWidth<=el.clientWidth+1,'overflow '+el.className)
    }
  }
  async function dev() {
    check(G.DevMode.enabled && Object.values(G.DevMode.values).every(n=>n===1),'ignore old preset')
    healing()
    start()
    await G.Sprites.preload([p.dex])
    game.draw()
    $('#dev-toggle').click()
    await document.fonts.ready
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const sliders=[...document.querySelectorAll('#dev-panel input[type=range]')]
    check(sliders.length===14 && sliders.every(el=>{
      const b=el.getBoundingClientRect()
      return el.valueAsNumber===1 && document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el
    }),'14 visible 1x controls')
  }
  return {healing,aim,ults,hearts,scene,dev}
}

await browser(async({evaluate:ev,send,wait,origin})=>{
  const load=()=>ev('window.polish=('+fixture+')();true')
  const call=(fn,...args)=>ev('polish.'+fn+'(...'+JSON.stringify(args)+')')
  await load()
  for(const fn of ['healing','aim','ults','hearts']) {
    await call(fn)
    console.log('PASS '+fn)
  }
  for(const name of ['desktop-rhogar-autoaim','desktop-hearts-3sizes','desktop-ult-charge-hud',
    'desktop-boss-kill-heal','phone-polish-hud','desktop-dev-mode-1x']) {
    const mobile=name.startsWith('phone'),width=mobile?390:1280,height=mobile?844:800
    await send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1})
    if(name.includes('dev-mode')) {
      await ev('localStorage.manatide_dev_tuning_v1='+JSON.stringify(JSON.stringify(preset))+';window.previous=true')
      await send('Page.navigate',{url:origin+'/?dev=1'})
      for(let i=0;i<150;i++) {
        if(await ev("!window.previous && window.G?.UI?.screen==='menu'")) break
        await wait(40)
      }
      await load()
      await call('dev')
    } else await call('scene',name)
    await wait(125)
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height])
    if(output) writeFileSync(join(output,name+'.png'),png)
    console.log('PASS '+name+' '+width+'x'+height)
  }
})
