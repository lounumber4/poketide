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
        <label>#${String(c.dex).padStart(3,'0')} &ensp; ${color.glyph} ${color.name}</label>
        <h2>${esc(c.name)}</h2>
        <p>${esc(c.title)} &nbsp;·&nbsp; ${esc(spells.find(s=>s.id===c.starterSpell).name)}</p>
        <div class="sources">
          <div><label>Source</label><img width="104" height="104" src="data:image/png;base64,${raw}"></div>
          <div><label>Portrait</label><img width="80" height="80" src="${path}portrait.png"></div>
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
    body{background:#0c1123;color:#fffaef;font:16px Text;padding:0 32px 24px}
    header,section,.line,.sources,figure{display:flex}
    header{height:100px;align-items:center;justify-content:space-between}
    h1,h2{font:44px Pixel;color:#ffe1a1}
    header p{font-size:18px;letter-spacing:.04em}
    header small{color:#a8b9dc;display:block;text-align:right;margin-top:4px}
    section{height:274px;background:#161f39;margin-bottom:12px;padding:10px 16px;border-left:5px solid var(--accent)}
    aside{flex:1;padding:6px 0 0 10px}
    h2{font-size:36px;color:var(--accent);margin-top:3px}
    aside p{color:#d6e2f8;font-size:15px;margin-bottom:17px}
    .sources{align-items:flex-start;gap:28px}
    .sources img{outline:1px solid #485476;background:#273458}
    .sources div+div img{margin-top:12px}
    .line{gap:14px}
    .line+.line{margin-top:8px}
    label{display:block;font:bold 13px Text;text-transform:uppercase;letter-spacing:.12em;color:var(--accent);height:25px;line-height:22px}
    span{color:#9dacce;font:12px monospace;letter-spacing:0;white-space:pre}
    img,i{image-rendering:pixelated;display:block}
    figure{position:relative;outline:1px solid #354361;background:#212d49}
    figure::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0px 95px,#455370 95px 96px)}
    i{width:96px;height:96px;background-size:384px 96px}
    i+i{transform:scaleX(-1)}
    .turn{background:#31405e}
  </style>
  <header><h1>ManaTide &nbsp; / &nbsp; Starter studies</h1>
  <div><p>5 familiars &nbsp; · &nbsp; 120 frames &nbsp; · &nbsp; 24 colours each</p>
  <small>48 × 48 cells &nbsp; / &nbsp; 4× pixels &nbsp; / &nbsp; frame holds in ticks at 60 Hz</small></div></header>
  ${pilots.map(panel).join('')}</html>`
}

await browser(async({send,evaluate,wait})=>{
  const size=(width,height,deviceScaleFactor=2)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
  async function capture(name,proof=false){
    const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true})
    const file='m2-pilot-'+name+'.png',path='artifacts/'+file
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
    await G.Sprites.preload([...new Set([...ids,...G.Waves.enemies.plains.tiers.slice(0,3).flat()])])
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
  const state=await evaluate(`(async()=>{
    G.Game.start(1,G.Regions.BY.plains)
    const p=G.Game.player
    // Two real level-up rewards, staying in the first form. Select legal offers
    // for this shot rather than depending on the random order of cards.
    for(const id of ['chancel-keys','bell-relay']){
      p.levelUp()
      let choice
      for(let i=0;i<100&&!choice;i++) choice=G.LevelUp.offer(p).find(c=>c.id===id)
      choice.apply()
    }
    // Leave space for the level-up effect to finish before the encounter.
    G.Game.st.spawn=2
    while(G.Game.st.time<1.6) await new Promise(requestAnimationFrame)
    G.Game.st.time=164
    // Place two members of the actual Plains pool in the near and far ranks.
    for(const [x,y] of [[-260,90],[170,-144]]){
      const c=G.getCreature(3)
      if(!G.Waves.enemies.plains.tiers[c.tier].includes(c.dex)) throw Error('Outside spawn pool')
      G.EnemyMgr.list.push(new G.Enemy(c,x,y,G.Enemies.TIERS[c.tier]))
    }
    for(const [radius,n,tier] of [[142,7,0],[225,12,1],[315,17,2],[402,21,0]]){
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n+radius*.02
        const r=radius+Math.random()*40
        const x=Math.cos(a)*r*1.14,y=Math.sin(a)*r*.81
        if(Math.abs(y)>246||Math.abs(x)>433) continue
        G.Spawner.spawn(x,y,tier)
      }
    }
    // Let the game loop run normally to the second chain cast.
    const start=performance.now()
    while(G.Game.st.time<165.10 && performance.now()-start<6000)
      await new Promise(requestAnimationFrame)
    G.Game.active=false
    return {time:G.Game.st.time,screen:G.UI.screen,kills:p.kills,damage:p.dmgDealt,
      enemies:G.EnemyMgr.list.length,shots:G.Projectiles.all().length,
      pilots:[...new Set(G.EnemyMgr.list.map(e=>e.dex).filter(d=>G.FIRST_PARTNER.includes(d)))]}
  })()`)
  console.log(state)
  assert(state.time>=165 && state.screen==='run' && state.enemies>20 && state.shots && state.damage>0 && state.pilots.includes(3))
  await capture('ingame')
  await size(1440,912,1)
  await wait(100)
  await capture('battle-review',true)
  await size(1664,1554)
  const {frameTree}=await send('Page.getFrameTree')
  await send('Page.setDocumentContent',{frameId:frameTree.frame.id,html:showcase()})
  await evaluate('Promise.all([...document.images].map(im=>im.decode())).then(()=>document.fonts.ready).then(()=>true)')
  await wait(150)
  assert(await evaluate('document.body.scrollWidth<=innerWidth&&document.querySelector("section:last-child").getBoundingClientRect().bottom<=innerHeight'))
  await capture('showcase')
  await size(1664,1554,1)
  await wait(100)
  await capture('review',true)
})
