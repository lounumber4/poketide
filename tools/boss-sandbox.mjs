import {browser} from './browser.mjs'
import assert from 'node:assert/strict'

// Exercise the actual sandbox selector, landing, draw and tap handler on a phone.
export async function challenge(batch,expected={}) {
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
        if(menu.hidden || menu.disabled || menu.options.length!==31) throw Error('disabled challenge')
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
          const first=({223:'ranks',216:'cleave',219:'lunge',226:'breaker',215:'pall',224:'slam',
            225:'lunge',217:'cross',229:'bracket',230:'hammer',69:'flush',218:'bloom',
            10:'bite',63:'trample',222:'rake',228:'skewer',221:'thunder',113:'rail',
            114:'rain',231:'belt'})[dex]
          if(first) for(let j=0;j<240 && d.stage.name!==first;j++) g.frameStep(1/60,[0,0])
          const c=$('#field').getContext('2d'),text=c.fillText,rect=c.roundRect
          const labels=[],lanes=[],radii=[],arc=c.arc
          const visible=(x,y,half)=>{
            const q=new DOMPoint(x,y).matrixTransform(c.getTransform())
            return q.x>=half && q.x<c.canvas.width-half && q.y>0 && q.y<c.canvas.height
          }
          c.fillText=function(t,x,y,...args) {
            if(visible(x,y,c.measureText(t).width*c.getTransform().a/2)) labels.push(t)
            return text.call(c,t,x,y,...args)
          }
          c.roundRect=function(x,y,w,h,...args) {
            if((w>300||dex===225&&h===56||d.stage.marks?.some(l=>l.width===h)) && visible(x+w/2,y+h/2,0)) lanes.push(h)
            return rect.call(c,x,y,w,h,...args)
          }
          c.arc=function(x,y,r,...args) {
            if(visible(x,y,0)) radii.push(r)
            return arc.call(c,x,y,r,...args)
          }
          try {g.draw()} finally {c.fillText=text;c.roundRect=rect;c.arc=arc}
          const action=(${JSON.stringify(expected)})[dex]
          if(action && (d.stage.name!==action[0]||d.stage.zones!==action[1]||!d.lock))
            throw Error('phase II attack '+dex+' '+d.stage.name+' '+d.stage.zones)
          const valid=dex===223 ? lanes.includes(90)&&lanes.filter(h=>h===38).length===2 :
            dex===220 ? ['REVERSE',1,2,3].every(t=>labels.includes(t)) :
            dex===216 ? d.stage.name==='cleave' && lanes.includes(92) :
            dex===219 ? d.stage.name==='lunge' && lanes.filter(h=>h===44).length===2 :
            dex===226 ? d.stage.name==='breaker' && lanes.includes(360) :
            dex===215 ? d.stage.name==='pall' && lanes.filter(h=>h===46).length===3 :
            dex===224 ? d.stage.name==='slam' && radii.includes(218)&&radii.includes(78) :
            dex===225 ? d.stage.name==='lunge' && radii.includes(210)&&lanes.includes(56) :
            dex===217 ? d.stage.name==='cross' && lanes.filter(h=>h===48).length===2 :
            dex===229 ? d.stage.name==='bracket' && lanes.filter(h=>h===36).length===3 :
            dex===230 ? d.stage.name==='hammer' && radii.includes(78)&&!d.worker :
            dex===69 ? d.stage.name==='flush'&&radii.includes(210)&&d.bodies.length===3 :
            dex===218 ? d.stage.name==='bloom'&&radii.includes(48)&&d.stage.marks.length===3 :
            dex===10 ? d.stage.name==='bite'&&lanes.includes(42)&&d.bodies.length===3 :
            dex===63 ? d.stage.name==='trample'&&radii.includes(22)&&d.course.length===3 :
            dex===222 ? d.stage.name==='rake'&&radii.includes(228)&&radii.includes(194) :
            dex===228 ? d.stage.name==='skewer'&&lanes.includes(42)&&d.bodies.length===2 :
            dex===221 ? d.stage.name==='thunder'&&radii.includes(52)&&!d.knots :
            dex===113 ? d.stage.name==='rail'&&lanes.includes(48)&&d.stage.marks.length===2 :
            dex===114 ? d.stage.name==='rain'&&radii.includes(54)&&d.stage.marks.length===3 :
            dex===231 ? d.stage.name==='belt'&&radii.includes(212)&&d.belt.gaps.length===2 :
            dex===227 && labels.includes('GO')
          if($('.boss-cue').textContent || !valid) throw Error('canvas cue '+dex+' '+d.stage.name+' '+labels+' '+lanes)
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
