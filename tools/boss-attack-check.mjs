// Install in a real browser. Scope the probe to boss passes, leaving
// unrelated terrain, ordinary foes, player spells and the HUD out of it.
export function watchBossArt() {
  const c=document.querySelector('#field').getContext('2d')
  let active,hud,item,points=[],arcs=[],rects=[],strokes=0
  const stats={frames:0,paints:0,shots:0,drops:0,blades:0,stages:{}}
  function check(ok,msg) {
    if(!ok) throw Error([active?.dex,active?.stage?.name,msg].join(' '))
  }
  function wrap(obj,key,fn) {
    const original=obj[key]
    obj[key]=function(...args){return fn(()=>original.apply(this,args),...args)}
  }
  for(const [obj,key] of [[G.PlainsArt,'front'],[G.PlainsArt,'draw'],[G.BossEffects,'actors'],[G.BossEffects,'ground'],[G.BossItemArt,'draw']]) {
    wrap(obj,key,(run,ctx,d)=>{
      hud=false
      item=obj===G.BossItemArt
      active=item?G.Game.st.encounter:key==='ground'?d.encounter:d
      try {
        if(key==='front') {
          stats.frames++
          const id=d.dex+'-'+d.phase+'-'+d.stage.name
          stats.stages[id]=(stats.stages[id]||0)+1
          check(!d.stage.zones&&!d.plan.art?.ground&&!G.PlainsArt.ground,'unexpected boss floor pass')
        }
        return run()
      } finally {active=null}
    })
  }
  wrap(c,'resetTransform',run=>{
    if(active?.stage.name==='keys') hud=true
    return run()
  })
  wrap(c,'beginPath',run=>{
    if(active) {points=[];arcs=[];rects=[]}
    return run()
  })
  for(const key of ['moveTo','lineTo','arc','ellipse','rect','roundRect']) {
    wrap(c,key,(run,x,y,u,v,w)=>{
      if(active) {
        if(key==='arc') arcs.push({x,y,r:u,span:Math.abs(w-v)})
        else if(key==='ellipse') arcs.push({x,y,r:Math.min(u,v),span:6.28})
        else if(key==='rect'||key==='roundRect') rects.push([Math.abs(u),Math.abs(v)])
        else points.push([x,y])
      }
      return run()
    })
  }
  function unsafeColor(style) {
    if(typeof style!=='string') return false
    const [r,g,b]=style.startsWith('#')?[1,3,5].map(i=>parseInt(style.slice(i,i+2),16)):style.match(/[\d.]+/g).map(Number)
    return r>155&&r-g>46&&r>b || g>142&&g-r>45
  }
  function size(w,h) {return Math.max(w,h)>=96&&Math.min(w,h)>=14}
  for(const key of ['fill','stroke','fillRect','strokeRect']) wrap(c,key,(run,x,y,w,h)=>{
    if(active) {
      stats.paints++
      strokes++
      const stroke=key.startsWith('stroke')
      const style=stroke?c.strokeStyle:c.fillStyle
      if(key.endsWith('Rect')) {
        check(!(size(Math.abs(w),Math.abs(h))&&unsafeColor(style)),'tinted rectangle '+style)
      } else {
        const s=active.stage
        for(const [u,v] of rects) check(!size(u,v)||hud&&v===34&&['#100c24','#ffcf54'].includes(style),'lane '+u+' x '+v)
        for(const a of arcs) {
          // Only specific actors at their actual sizes can use large arcs.
          if(a.r<28||a.span<.55) continue
          const clock=active.dex===216&&active.head&&a.r===46&&a.x===active.head.x&&a.y===active.head.y
          const pot=active.dex===224&&active.wall&&a.r===active.cage&&stroke
          const vortex=active.dex===30&&['squall','gust'].includes(s?.name)&&a.r===34&&a.span<1.4
          const orb=[113,231,37].includes(active.dex)&&a.r<=44&&['mass','eclipse','nova'].includes(s?.name)
          if(!clock&&!pot&&!vortex&&!orb)
            check(!unsafeColor(style)&&a.r<54,'floor arc '+a.r+' '+style)
        }
        if(!item&&points.length>=2&&unsafeColor(style)) {
          const dx=points.map(p=>p[0]),dy=points.map(p=>p[1])
          const span=Math.hypot(Math.max(...dx)-Math.min(...dx),Math.max(...dy)-Math.min(...dy))
          const weapon=active.stage?.weapons?.blades.some(b=>Math.abs(G.Encounters.dist(b.from,b.to)+7-Math.max(...dx))<.01&&Math.max(...dy)<=9)
          const streak=active.dex===56&&active.lunge&&style==='#ff7722'&&span<138
          check(weapon||streak||span<125||stroke&&c.lineWidth<12,'tinted polygon or broad stroke '+style)
        }
      }
    }
    return run()
  })
  // Check positive output as well as absence. A missing attack renderer
  // cannot pass simply by drawing an empty frame.
  wrap(G.StrikeArt,'draw',(run,ctx,d)=>{
    const w=d.stage.weapons
    if(!w) return run()
    const before=strokes
    const shots=w.shots.filter(l=>!l.body&&!l.spent)
    const count=shots.length+w.drops.length+w.blades.length
    const value=run()
    check(strokes-before>=count,'missing weapon art')
    for(const l of shots) {
      const q=G.Encounters.mix(l.from,l.to,w.travel)
      check(G.Encounters.dist(q,l.head??l.from)<.001,'off-path projectile')
    }
    stats.shots+=shots.length
    stats.drops+=w.drops.length
    stats.blades+=w.blades.length
    return value
  })
  return stats
}
