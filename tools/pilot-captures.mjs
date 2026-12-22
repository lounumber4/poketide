// Local Chrome proof sheets and a live encounter, using the smoke-test server.
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {browser} from './browser.mjs'
import {load} from './schema.mjs'
import {metadata} from './art-contract.mjs'

const {creatures,colors,spells}=load()
const pilots=[1,3,5,7,9].map(d=>creatures.find(c=>c.dex===d))
assert(pilots.every(c=>c.art.source==='bespoke'))
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function showcase(){
  function panel(c){
    const path='assets/creatures/'+c.dex+'/'
    const raw=readFileSync('art-raw/'+c.slug+'.png').toString('base64')
    const color=colors.find(x=>x.id===c.colors[0])
    const {a}=metadata(c)
    function strip(name){
      const {n,w,h,d}=a[name]
      assert.equal(w,48)
      assert.equal(h,48)
      return `<div><label>${name} <span>· ${d.join('  ')}</span></label>
        <figure><img width="${w*n*2}" height="${h*2}" src="${path+name}.png"></figure></div>`
    }
    return `<section style="--accent:${color.palette.primary}">
      <aside>
        <label>#${String(c.dex).padStart(3,'0')} &ensp; ${color.glyph} ${color.name} &ensp; / &ensp; ${c.art.options.paletteSize} colour limit</label>
        <h2>${esc(c.name)}</h2>
        <p>${esc(c.title)} &nbsp;·&nbsp; ${esc(spells.find(s=>s.id===c.starterSpell).name)}</p>
        <div class="sources">
          <div><label>Source · key</label><img width="160" height="160" src="data:image/png;base64,${raw}"></div>
          <div><label>Portrait · 4×</label><img width="160" height="160" src="${path}portrait.png"></div>
        </div>
      </aside>
      <article>
        <div class="line">${strip('Idle')}${strip('Walk')}${strip('Hurt')}</div>
        <div class="line">${strip('Attack')}${strip('Faint')}
          <div><label>Facing <span>· mirrored</span></label><figure class="turn">
            <i style="background-image:url(${path}Idle.png)"></i><i style="background-image:url(${path}Idle.png)"></i>
          </figure></div>
        </div>
      </article>
    </section>`
  }
  return `<!doctype html><html lang="en"><meta charset="UTF-8"><title>ManaTide · Starter studies</title>
  <style>
    @font-face{font-family:Pixel;src:url(assets/fonts/PixelifyPS-700.ttf)}
    @font-face{font-family:Text;src:url(assets/fonts/Nunito.ttf)}
    *{box-sizing:border-box;margin:0}
    body{background:#09090f;color:#f4e6cf;font:16px Text;padding:0 32px 24px}
    header,section,.line,.sources,figure{display:flex}
    header{height:114px;align-items:center;justify-content:space-between}
    h1,h2{font:44px Pixel;color:#e4c38c}
    header p{font-size:18px;letter-spacing:.04em}
    header small{color:#a8b9dc;display:block;text-align:right;margin-top:4px}
    section{height:320px;align-items:center;background:linear-gradient(117deg,#1b1922,#100f16);margin-bottom:14px;padding:12px 22px;border:1px solid #44392e;border-left:4px solid var(--accent)}
    aside{flex:1;padding:0 0 0 6px}
    h2{font-size:36px;color:var(--accent);margin-top:3px}
    aside p{color:#d4c7ba;font-size:15px;margin-bottom:17px}
    .sources{align-items:flex-start;gap:24px}
    .sources img{outline:1px solid #69573f;background:#24212a}
    article{border-left:1px solid #3b3341;padding:12px 0 12px 28px}
    .line{gap:14px}
    .line+.line{margin-top:20px}
    label{display:block;font:bold 13px Text;text-transform:uppercase;letter-spacing:.12em;color:var(--accent);height:25px;line-height:22px}
    span{color:#a9a2b1;font:12px monospace;letter-spacing:0;white-space:pre}
    img,i{image-rendering:pixelated;display:block}
    figure{position:relative;outline:1px solid #433c4d;background:#1d1c27}
    figure::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0px 95px,#494252 95px 96px)}
    i{width:96px;height:96px;background-size:384px 96px}
    i+i{transform:scaleX(-1)}
    .turn{background:#272633}
  </style>
  <header><h1>ManaTide &nbsp; / &nbsp; Champions of the Five</h1>
  <div><p>Five champions &nbsp; · &nbsp; 120 frames &nbsp; · &nbsp; 5 actions</p>
  <small>48 × 48 cells &nbsp; / &nbsp; 2× strips &nbsp; / &nbsp; frame holds in ticks at 60 Hz</small></div></header>
  ${pilots.map(panel).join('')}</html>`
}

await browser(async({send,evaluate,wait})=>{
  const size=(width,height,deviceScaleFactor=2)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
  async function capture(name,proof=false){
    const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true})
    const file='m2-classic-'+name+'.png',path='artifacts/'+file
    const bytes=Buffer.from(data,'base64')
    writeFileSync(path,bytes)
    if(!proof){
      mkdirSync('docs/art',{recursive:true})
      copyFileSync(path,'docs/art/'+file)
    }
    console.log(path,bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20))
  }
  await size(1440,912)
  // Load real sheets, then compare the renderer's canvas pixels, not just a flag.
  assert(await evaluate(`(async()=>{
    await document.fonts.ready
    const ids=G.FIRST_PARTNER
    await G.Sprites.preload(ids)
    const cv=document.createElement('canvas')
    cv.width=cv.height=96
    const ctx=cv.getContext('2d',{willReadFrequently:true})
    ctx.imageSmoothingEnabled=false
    for(const dex of ids){
      const a=new G.Sprites.Animator(dex)
      if(!G.Sprites.sheet(dex,'Idle').ready) return false
      const draw=dir=>{
        ctx.clearRect(0,0,96,96)
        a.dir=dir
        a.draw(ctx,48,90)
        return new Uint32Array(ctx.getImageData(0,0,96,96).data.buffer)
      }
      const right=draw(2),left=draw(6),up=draw(4)
      if(!right.some((v,i)=>v!==left[i])) return false
      if(!left.every((v,i)=>v===right[i+95-2*(i%96)]&&v===up[i])) return false
    }
    return true
  })()`))
  console.log('PASS mirrored canvas pixels and vertical turns for all five pilots')
  // The harness controls the initial encounter and the clock. The live game
  // generates every damage number, drop, cast and sprite via its normal loop.
  const runs=[
    ['plains',1,'chancel-keys','bell-relay',1.08,1561,-1],
    ['tides',3,'borrowed-moons','sleet-shuttle',1.25,1737],
    ['bog',5,'borrowed-moons','debt-needle',1.01,1886],
    ['peaks',7,'borrowed-moons','cracklewire',1.035,2052,-1],
    ['wilds',9,'borrowed-moons','burr-lance',1.12,2220]
  ]
  for(const [id,dex,orbit,spell,elapsed,seed,direction=1] of runs){
    await size(1440,912)
    const state=await evaluate(`(async()=>{
      const plane=G.Regions.BY.${id}
      const random=Math.random
      let seed=${seed}
      Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
      try {
        G.Game.start(${dex},plane)
        const p=G.Game.player,st=G.Game.st
        for(const id of ['${orbit}','${spell}']){
          p.levelUp()
          let choice
          for(let i=0;i<100&&!choice;i++) choice=G.LevelUp.offer(p).find(c=>c.id===id)
          choice.apply()
        }
        st.spawn=2
        // Tick in the page at 60 Hz so the captured frame is repeatable even
        // when Chrome spends a long time warming its terrain and image caches.
        const step=()=>G.Game.tick(1/60,[0,0])
        for(let i=0;i<96;i++) step()
        st.time=164
        // A vanguard enters range before the surrounding wave. Kills outside
        // the pickup radius leave real shards on the ground.
        for(const [x,y] of [[235,64],[315,109],[274,14],[345,-30]]) G.Spawner.spawn(x,y,0)
        step()
        for(const [radius,n,tier] of [[168,8,0],[244,13,1],[328,17,2],[418,22,0]]){
          for(let i=0;i<n;i++){
            const a=i*2*Math.PI/n+radius*.02
            const r=radius+Math.random()*27
            // Approach from either side of the road to keep the initial
            // chain cast from hiding the champion behind its own beam.
            const x=Math.cos(a)*r*1.13,y=Math.sin(a)*r*.81*${direction}
            if(Math.abs(y)>244||Math.abs(x)>429) continue
            G.Spawner.spawn(x,y,tier)
          }
        }
        for(let i=1;i<Math.round(${elapsed}*60);i++) step()
        G.Game.active=false
        const present=[...new Set(G.EnemyMgr.list.map(e=>e.dex))]
        const visible=[...new Set([p,...G.EnemyMgr.list].map(e=>G.Sprites.sheet(e.dex,e.anim.cur)))]
        await Promise.all(visible.map(s=>s.img.decode()))
        if(visible.some(s=>!s.ready))
          throw Error('Missing live sheet')
        let labels=0
        const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText
        proto.fillText=function(...args){
          if(this.canvas.id==='field'&&/^\\d+$/.test(args[0])) labels++
          return fill.apply(this,args)
        }
        G.Game.active=true
        try { G.Game.draw() } finally {G.Game.active=false;proto.fillText=fill}
        if(!document.querySelector('.vitals').textContent.includes(p.creature.name))
          throw Error('Missing HUD')
        return {plane:plane.id,time:st.time,screen:G.UI.screen,kills:p.kills,damage:p.dmgDealt,
          enemies:G.EnemyMgr.list.length,shots:G.Projectiles.all().length,drops:st.drops.length,labels,
          pilots:present.filter(d=>G.FIRST_PARTNER.includes(d))}
      } finally { Math.random=random }
    })()`)
    console.log(state)
    assert(state.screen==='run'&&state.enemies>20&&state.shots&&state.damage>0&&state.labels)
    assert(state.drops,'Missing XP gems on '+id)
    await wait(100)
    await capture(id==='plains'?'ingame':'plane-'+id,id!=='plains')
    await size(1440,912,1)
    await wait(100)
    await capture('review-'+id,true)
  }
  await size(1824,1808)
  const {frameTree}=await send('Page.getFrameTree')
  await send('Page.setDocumentContent',{frameId:frameTree.frame.id,html:showcase()})
  await evaluate('Promise.all([...document.images].map(im=>im.decode())).then(()=>document.fonts.ready).then(()=>true)')
  await wait(150)
  assert(await evaluate('document.body.scrollWidth<=innerWidth&&document.querySelector("section:last-child").getBoundingClientRect().bottom<=innerHeight'))
  await capture('showcase')
  await size(1824,1808,1)
  await wait(100)
  await capture('review',true)
})
