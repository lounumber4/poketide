import {watchBossArt} from './boss-attack-check.mjs'
import {browser} from './browser.mjs'
import assert from 'node:assert/strict'

// Exercise the actual sandbox selector, landing, draw and tap handler on a phone.
export async function challenge(batch,expected={}) {
  await browser(async({send,evaluate})=>{
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
    await evaluate('window.attacks=('+watchBossArt.toString()+')();true')
    const result=await evaluate(`(()=>{
      const {Game:g,EnemyMgr:m}=G,seen=[]
      const $=s=>document.querySelector(s)
      G.DB.save.onboardingSeen=true
      for(const dex of ${JSON.stringify(batch)}) {
        g.start(1001,G.Regions.BY[G.getCreature(dex).planes[0]])
        const p=g.player
        p.need=1e7;p.invuln=99;p.signature.t=99
        g.st.spawn=999
        $('#dev-toggle').click()
        const menu=$('#dev-challenge')
        if(menu.hidden || menu.disabled || menu.options.length!==Object.keys(G.Bosses).length+1) throw Error('disabled challenge')
        menu.value=dex
        menu.dispatchEvent(new Event('change'))
        if(g.st.landing?.dex!==dex || !g.active) throw Error('challenge '+dex)
        for(let j=0;j<182;j++) g.frameStep(1/60,[1,0])
        const b=m.list.find(e=>e.signature)
        if(b?.dex!==dex) throw Error('missing landing')
        b.age=4
        b.hp=b.maxHp*.45
        b.hurt(1)
        for(let j=0;j<48;j++) g.frameStep(1/60,[0,0])
        const d=b.encounter
        if(!d) throw Error('missing encounter '+dex)
        {
          // Encounter plans use the canvas instead of a HUD caption.
          // Running east through the landing can force a formation reset.
          const first=({220:'keys',226:'breaker',225:'whirl',69:'pounce',114:'hailfire'})[dex]
          if(first) for(let j=0;j<240 && d.stage.name!==first;j++) g.frameStep(1/60,[0,0])
          const stats=window.attacks,prev=stats.frames
          g.draw()
          if(stats.frames!==prev+1||!stats.paints) throw Error('missing combat pass '+dex)
          const action=(${JSON.stringify(expected)})[dex]
          if(action && (d.stage.name!==action[0]||(d.stage.marks?.length??Number(!!d.belt))!==action[1]||d.lock))
            throw Error('phase II attack '+dex+' '+d.stage.name)
          const valid=dex===220 ? d.plates.length===3&&d.order[0]===3 :
            dex===226 ? Number.isFinite(d.wallY)&&!d.flood :
            dex===225 ? !d.cage&&d.struck :
            dex===69 ? d.wolves.length===3&&d.bodies.length===1&&Number.isFinite(d.aim) :
            dex===114 && !d.lock&&d.meteors.some(q=>q.age<q.fall)
          if($('.boss-cue').textContent || !valid || d.stage.name!==first)
            throw Error('missing physical attack '+dex+' '+d.stage.name)
        }
        b.die(null,true)
        for(let j=0;j<52;j++) g.frameStep(1/60,[0,0])
        g.draw()
        for(let j=0;j<180 && g.active;j++) g.frameStep(1/60,[0,0])
        $('.relics section > button').click()
        // The eastward run can end on a random paid chest. Keep it from
        // reopening the relic picker between the boss reward and the tap.
        p.gold=0
        g.frameStep(1/60,[0,0])
        g.draw()
        $('#boss-item').click()
        g.frameStep(1/60,[0,0])
        g.draw()
        if(!$('#boss-item.active') || p.burst?.item!==G.BossItems.items[dex]) throw Error('tap '+dex)
        const box=$('#boss-item').getBoundingClientRect()
        if(box.x<0 || box.right>innerWidth) throw Error('chip '+dex)
        seen.push(dex)
      }
      g.active=false
      return seen
    })()`)
    assert.deepEqual(result,batch)
  },{signedOut:true,host:'127.0.0.1'})
  console.log('PASS sandbox challenge selector, arrivals, mobile cues, collapses and active tap chips')
}
