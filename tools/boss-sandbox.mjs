import {browser} from './browser.mjs'
import assert from 'node:assert/strict'

// Exercise the actual sandbox selector, landing, draw and tap handler on a phone.
export async function challenge(batch) {
  await browser(async({send,evaluate})=>{
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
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
        if(menu.hidden || menu.disabled || menu.options.length!==27) throw Error('disabled challenge')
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
        g.draw()
        const cue=$('.boss-cue')
        if(!cue.textContent || cue.scrollWidth>cue.clientWidth+1) throw Error('cue '+cue.textContent)
        b.die(null,true)
        for(let j=0;j<52;j++) g.frameStep(1/60,[0,0])
        g.draw()
        for(let j=0;j<180 && g.active;j++) g.frameStep(1/60,[0,0])
        $('.relics section > button').click()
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
