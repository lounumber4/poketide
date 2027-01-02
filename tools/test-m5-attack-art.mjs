import {browser} from './browser.mjs'

// Exercise the full combat canvas. The purple charger trap in particular
// lives outside the boss passes, as do ordinary enemies and elite affixes.
async function combat() {
  const {Game:g,EnemyMgr:foes,Environment:env,Sprites}=G
  const c=document.querySelector('#field').getContext('2d')
  const check=(ok,msg)=>{if(!ok) throw Error(g.st.encounter.dex+' '+g.st.encounter.stage.name+' '+msg)}
  const dt=1/60
  g.frameStep=()=>{}
  let seed=177
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const bosses=[69,220,226,114,225,56]
  await Sprites.preload([1001,13,67,...bosses.map(Sprites.bossKey)])
  const poses=new Map(),ghosts=new Set()
  let names=false,order=[]
  const labels=G.MiniBoss.labels
  G.MiniBoss.labels=function(...args) {
    names=true
    try {return labels(...args)} finally {names=false}
  }
  let checked=false,path=[],images=0,frames=0
  function observe(obj,key,before) {
    const original=obj[key]
    obj[key]=function(...args) {
      if(checked) before.call(this,...args)
      return original.apply(this,args)
    }
  }
  for(const obj of [G.Hazards,G.Tactics,G.Grove,G.Brine,G.Bog,G.Caldera,G.EnemyMechanics,G.PlainsArt,G.BossRiteArt,G.LegendArt,G.DuelArt])
    for(const key of ['lane','chevron','badge','warning'])
      if(obj[key]) observe(obj,key,()=>check(false,'marker helper '+key))
  observe(c,'roundRect',(x,y,w,h)=>check(names&&h===27 || w===60&&h===39&&g.st.encounter.dex===220,'pill or badge '+[w,h]))
  observe(c,'arc',()=>check(!names,'hunter arrival bubble'))
  observe(c,'beginPath',()=>{path=[]})
  for(const key of ['moveTo','lineTo']) observe(c,key,(x,y)=>path.push([x,y]))
  observe(c,'stroke',arg=>{
    if(arg instanceof Path2D || path.length!==3) return
    const [[x,y],[u,v],[a,b]]=path
    check(!(x===a && u>x && u-x>=5 && u-x<=14 && b-y>=10 && b-y<=28 && v===(b+y)/2),'inline chevron')
  })
  observe(c,'drawImage',()=>images++)
  observe(Sprites.Animator.prototype,'draw',function(ctx,x,y,opts) {
    order.push(this)
    if(opts?.pose && opts.alpha!==0) poses.set(this,opts.pose)
    if(opts?.pose?.state==='charge' && opts.alpha>0 && opts.alpha<.5) ghosts.add(this)
  })
  const draw=()=>{
    poses.clear();ghosts.clear();order=[]
    images=0
    checked=true
    try {g.draw()} finally {checked=false}
    check(images>0,'empty frame')
    const d=g.st.encounter
    for(const w of d.wolves||[]) {
      const i=order.indexOf(w.anim),j=order.lastIndexOf(d.owner.anim)
      check(i>=0 && j>=0 && (w.dart || w.y>=d.owner.y ? i>j : i<j),'hidden attacker')
    }
    frames++
  }
  function until(test) {
    for(let i=0;!test() && i<750;i++) g.tick(dt,[0,0])
    check(test(),'could not reach '+test)
  }
  function wind(actor) {
    const p=poses.get(actor.anim)
    check(p?.state==='windup' && p.k>0 && p.k<1 && p.sy!==1 &&
      p.heat>0 && Number.isFinite(p.dir+p.sample+p.lean+p.recoil),'missing visible windup')
    return p
  }
  for(const id of bosses) {
    const plane=G.Regions.ALL.find(p=>G.Enemies.enemies[p.id].bosses.flat().includes(id))
    g.start(1001,plane)
    const {st,player:p}=g
    Object.assign(st,{time:40,spawn:999,nextFormation:999})
    p.invuln=p.signature.t=999
    st.landing=G.BossCombat.warn(G.getCreature(id),id===114?4:0,p,st.time)
    const d=st.encounter
    until(()=>d.owner)
    const e=d.owner
    // Create an actual death trap. The deterministic roll is spatial.
    for(let x=-330;x<-200 && !env.traps.length;x++)
      env.death({role:'charger',dex:13,x,y:85,aim:.32})
    check(env.traps[0]?.to,'no directional trap')
    const knight=new G.Enemy(G.getCreature(13),-240,60,G.Enemies.TIERS[1])
    Object.assign(knight,{elite:true,affix:'Rooted',cool:0,pulse:0})
    foes.list.push(knight)
    until(()=>knight.wind>0)
    draw()
    const first=wind(knight)
    until(()=>knight.wind<.06)
    draw()
    check(wind(knight).sy<first.sy,'stationary coil')
    until(()=>knight.rush>0 && knight.rush<.36)
    draw()
    check(poses.get(knight.anim)?.trail>0 && ghosts.has(knight.anim) && knight.x>-240,'no moving afterimage')
    foes.list.splice(foes.list.indexOf(knight),1)
    if(id===69) {
      const hunter=G.MiniBoss.spawn(G.getCreature(195),p.x+145,p.y+65,0,12)
      draw()
      foes.list.splice(foes.list.indexOf(hunter),1)
      until(()=>d.wolves.some(w=>w.dart?.age<-.1 && w.dart.age>-.28))
      const w=d.wolves.find(w=>w.dart)
      draw()
      wind(w)
      until(()=>w.dart?.age>.06)
      draw()
      check(poses.get(w.anim)?.state==='charge' && ghosts.has(w.anim),'missing spirit dart')
    }
    if(id===56 || id===225) {
      draw()
      check(poses.get(e.anim).state!=='windup','added warning')
      until(()=>id===56?d.lunge:d.struck)
      draw()
      check(poses.get(e.anim).sample!=null && !d.stage.marks,'missing active attack')
      continue
    }
    until(()=>id===114?d.pass?.age<0 && d.pass.age>-.55:d.poseState==='windup' && d.k>.48)
    draw()
    wind(e)
    check(!env.traps.length || env.traps[0].armed,'trap failed to arm')
    G.Settings.set('reduceMotion',true)
    draw()
    wind(e)
    G.Settings.set('reduceMotion',false)
    until(()=>d.poseState==='charge')
    for(let i=0;i<9;i++) g.tick(dt,[0,0])
    draw()
    check(poses.get(e.anim)?.state==='charge','missing release')
    if(id===69 || id===114) check(ghosts.has(e.anim),'no moving boss afterimage')
    if(id===226) {
      until(()=>d.stage.name==='breach' && d.k>.4)
      draw()
      check(wind(e).dir===Sprites.dirFromAngle(G.Encounters.angle(e,d.breach)),'breach facing')
    }
  }
  return frames
}

await browser(async({evaluate})=>{
  const frames=await evaluate('('+combat.toString()+')()')
  console.log('PASS',frames,'combat frames | six bosses, spirits, elite lunge, death traps, windups and releases without markers')
})
