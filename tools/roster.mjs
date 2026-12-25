import assert from 'node:assert/strict'
import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'
import {load} from './schema.mjs'
import {sheetsFor} from './art-contract.mjs'

// A partial wave must explicitly account for every remaining placeholder.
export async function roster({color, pairs, name, plane, title, wave, groups, width = 2112, remaining = []}) {
  // These are the original eight art waves. Expansion bosses have their own review sheet.
  const cast = load().creatures.filter(c => c.dex<=114).filter(c => pairs ? pairs.includes(c.guild) : c.colors.join('') === color)
  const colorless = color === 'C'
  if (!pairs) assert.equal(cast.length, colorless ? 5 : 15)
  assert.deepEqual(cast.filter(c => c.art.source !== 'bespoke').map(c => c.dex), remaining)
  assert.deepEqual(groups.flatMap(([,ids]) => ids).sort((a,b) => a-b), cast.map(c => c.dex))
  const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;')

  const accents = {W:'#ffe6ac',U:'#73caff',B:'#c8a0ff',R:'#ff8660',G:'#71e6a0'}
  function panel(dex, pair) {
    const {name, title, archetype, role, ascension, art} = cast.find(c => c.dex === dex)
    const path = 'assets/creatures/'+dex+'/'
    function strip(action) {
      const {w,h,n} = sheetsFor(art)[action]
      if (art.source === 'placeholder') {
        const px = w === 32 ? 128 : 144
        const note = action === 'Attack' ? `<figcaption>Placeholder<br>${w} × ${h} at ${px/w}×</figcaption>` : ''
        return `<figure class="pending" style="--cell:${px}px"><img src="${path+action}.png" width="${px*n}" height="${px}" alt="${action}">${note}</figure>`
      }
      assert.deepEqual([w,h,n], [48,48,action === 'Idle' ? 4 : 6])
      return `<figure><img src="${path+action}.png" width="${3*w*n}" height="${3*h}" alt="${action}"></figure>`
    }
    const stage = ascension.indexOf(dex)+1
    const badge = colorless ? `<strong>◆ Colorless</strong> ${art.size}` :
      pair ? `<strong><i>${pair[0]}</i><i>${pair[1]}</i></strong> ${art.size}` :
      `<b>◆</b> ${ascension.length === 1 ? 'Solo · ' : ''}Stage ${stage} / ${ascension.length}`
    return `<article>
      <img class="bust" src="${path}portrait.png" width="160" height="160" alt="">
      <div class="info">
        <label>#${String(dex).padStart(3,'0')} ${badge}</label>
        <h2>${esc(name)}</h2>
        <p>${esc(title)}</p>
        <small>${esc(archetype)} &nbsp; · &nbsp; ${esc(role)}</small>
      </div>
      ${strip('Idle')}${strip('Attack')}
    </article>`
  }

  function group([name, ids, pair], index) {
    const line = cast.find(c => c.dex === ids[0]).ascension
    const attacks = [...new Set(ids.map(d => remaining.includes(d) ? '05' : '06'))].sort().join(' / ')
    if (line.length > 1) assert.deepEqual(line, ids)
    const style = pair ? `class="guild" style="--first:${accents[pair[0]]};--second:${accents[pair[1]]}"` : ''
    return `<section ${style}><div class="head">
      <h3>${pair || (colorless ? 'C' : '0'+(index+1))} &nbsp; / &nbsp; ${esc(name)}</h3>
      <label>${pair ? ids.length+' forms' : line.length > 1 ? 'Ascension &nbsp; '+ids.join(' &nbsp;→&nbsp; ') : 'Standalone'}</label>
      <label>Idle <span>04 frames</span></label>
      <label>Attack <span>${attacks} frames</span></label>
    </div>${ids.map(d => panel(d,pair)).join('')}</section>`
  }

  const html = `<!doctype html><html lang="en" data-color="${color ?? 'guilds'}"><meta charset="utf-8">
  <title>ManaTide · ${title}</title>
  <style>
    @font-face{font-family:Pixel;src:url(assets/fonts/PixelifyPS-700.ttf)}
    @font-face{font-family:Nunito;src:url(assets/fonts/Nunito.ttf)}
    *{box-sizing:border-box;margin:0}
    body{overflow:hidden;padding:0 40px 24px;background:#0b0f19;color:#f9f1dc;font:20px Nunito}
    header,footer{display:flex;align-items:center;justify-content:space-between}
    header{height:152px;border-bottom:2px solid #ad8753}
    h1{font:64px Pixel;letter-spacing:-.03em}
    h1 em{font-style:normal;color:#e8c484}
    b{color:#ae8548;margin:0 12px;font-size:.78em}
    aside{text-align:right;color:#e0c28b}
    aside p{margin-top:7px;color:#aabaD2}
    .head,article{display:grid;grid-template-columns:160px 1fr 576px 864px;column-gap:24px;align-items:center;padding:0 24px}
    .head{height:72px;color:#f5dba1}
    .head h3{justify-self:start;grid-column:1/3;grid-row:1;font:30px Pixel}
    .head label:first-of-type{grid-column:1/3;grid-row:1;justify-self:end;text-align:right;letter-spacing:.06em}
    label,footer{color:#d6b375;letter-spacing:.14em;text-transform:uppercase;font-size:15px;font-weight:800}
    .head label{display:flex;gap:16px;align-items:center}
    .head label:first-of-type{justify-content:flex-end}
    .head label:not(:first-of-type)::after{content:"";height:1px;flex:1;background:#574a38}
    span{font-size:14px;color:#98a8c4;letter-spacing:.07em}
    article{height:192px;margin-bottom:6px;background:linear-gradient(97deg,#242331,#161c2a 40%,#141a27);box-shadow:inset 3px 0 #a27f47}
    .bust{background:radial-gradient(#4d4650,#222436);outline:1px solid #977c51}
    h2{font:29px Pixel;white-space:nowrap;margin:10px 0 3px;letter-spacing:-.03em}
    .info p{color:#d4d9e3;font-size:19px}
    small{display:block;margin-top:12px;text-transform:capitalize;color:#aec3e1;font-weight:700;font-size:16px}
    img{display:block;image-rendering:pixelated}
    figure{background:repeating-linear-gradient(90deg,#1d2639 0 143px,#3e4454 143px 144px);outline:1px solid #3e4454}
    figure:last-child{background:repeating-linear-gradient(90deg,#262637 0 143px,#494354 143px 144px);outline-color:#494354}
    footer{border-top:1px solid #816743;margin-top:30px;padding-top:21px}
    .guild .head h3,.guild .head label:nth-of-type(2){color:var(--first)}
    .guild label{color:var(--second)}
    .guild article{background:linear-gradient(105deg,color-mix(in srgb,var(--first) 14%,#101421),#171e2d 36%,color-mix(in srgb,var(--second) 8%,#0b1020));box-shadow:none}
    .guild .bust{outline-color:var(--first);background:radial-gradient(color-mix(in srgb,var(--second) 28%,#192037),#1a2031)}
    .guild .info label{display:flex;align-items:center;gap:14px}
    strong{display:inline-flex;color:#0d1220;font:21px Pixel;letter-spacing:0}
    i{font-style:normal;width:30px;line-height:26px;text-align:center;background:var(--first)}
    i+i{background:var(--second)}
    [data-color="C"] {
      body{background:#0c1020;color:#fffbef}
      h1 em,.head h3,label,footer{color:#cdd6ed}
      header,footer{border-color:#535f85}
      b,.head label:nth-of-type(3){color:#eed5a2}
      .head label:not(:first-of-type)::after{background:#535f85}
      article{background:linear-gradient(103deg,#28324d,#191f36 36%,#111729);box-shadow:inset 3px 0 #8899c3}
      .bust{background:radial-gradient(#434f72,#1c2239);outline-color:#97a7ce}
      .info label{display:flex;align-items:center;gap:15px}
      strong{background:#cdd6ed;color:#1c2239;font:800 13px Nunito;letter-spacing:.1em;padding:4px 10px}
      figure:last-child{background:repeating-linear-gradient(90deg,#282b40 0 143px,#474c68 143px 144px);outline-color:#474c68}
    }
    [data-color="G"] {
      body{background:#091715}
      h1 em,.head h3{color:#85e4a6}
      b{color:#e8b65a}
      label,footer{color:#efc87d}
      article{background:linear-gradient(97deg,#1e3830,#142428 40%,#101e24);box-shadow:inset 3px 0 #4dbf89}
      .bust{background:radial-gradient(#385447,#192932);outline-color:#b79658}
      figure:last-child:not(.pending){background:repeating-linear-gradient(90deg,#1e3030 0 143px,#3c504b 143px 144px);outline-color:#3c504b}
    }
    figure.pending{height:144px;display:flex;align-items:center;justify-content:center;background:#162329}
    .pending img{background:repeating-linear-gradient(90deg,#1c2a32 0 calc(var(--cell) - 1px),#354449 calc(var(--cell) - 1px) var(--cell))}
    figcaption{flex:1;text-align:center;color:#e0c28b;font-size:15px;line-height:1.65}
    [data-color="R"] {
      body{background:#100f16}
      h1 em,.head h3{color:#ffb16c}
      b{color:#f1713c}
      label,footer{color:#efb579}
      article{background:linear-gradient(97deg,#332329,#1c1c28 40%,#171923);box-shadow:inset 3px 0 #d87542}
      .bust{background:radial-gradient(#53434a,#282330);outline-color:#b67a4e}
      figure:last-child{background:repeating-linear-gradient(90deg,#2d2631 0 143px,#51434a 143px 144px);outline-color:#51434a}
    }
  </style>
  <header><h1><em>ManaTide</em> <b>◆</b> ${title}</h1>
  <aside><label>Art wave ${String(wave).padStart(2,'0')} &nbsp; / &nbsp; ${colorless ? name : pairs ? 'Dual-colour' : 'Mono-'+name}</label><p>${colorless ?
    cast.length+' standalone forms &nbsp; · &nbsp; 114 / 114 bespoke' : pairs ?
    cast.length+' standalone forms &nbsp; · &nbsp; '+groups.length+' guilds' : remaining.length ?
    `15 creatures &nbsp; · &nbsp; ${cast.length-remaining.length} bespoke &nbsp; · &nbsp; ${remaining.length} placeholders` :
    '15 creatures &nbsp; · &nbsp; 3 ascension lines &nbsp; · &nbsp; 6 standalone forms'}</p></aside></header>
  ${groups.map(group).join('')}
  <footer>${plane} &nbsp; / &nbsp; ${name} <span>Portraits &nbsp; 40 × 40 at 4× &emsp; · &emsp; ${remaining.length ? 'bespoke ' : ''}Action cells &nbsp; 48 × 48 at 3×</span></footer>
  </html>`

  await browser(async ({send,evaluate,wait}) => {
    const size = (height, deviceScaleFactor) => send('Emulation.setDeviceMetricsOverride',
      {width, height, deviceScaleFactor, mobile:false})
    await size(900, 2)
    const {frameTree} = await send('Page.getFrameTree')
    await send('Page.setDocumentContent', {frameId:frameTree.frame.id, html})
    const height = await evaluate(`(async () => {
      await Promise.all([...document.images].map(im => im.decode()))
      await document.fonts.ready
      const labels = document.body.innerText.match(/placeholder/gi) || []
      const badges = [...document.querySelectorAll('[data-color="C"] .info strong')]
      if (badges.length !== ${colorless ? cast.length : 0} || badges.some(b => b.textContent !== '◆ Colorless'))
        throw Error('Unexpected Colorless badges')
      if (labels.length !== ${remaining.length} || document.querySelectorAll('article').length !== ${cast.length} ||
          document.querySelectorAll('.guild strong').length !== ${pairs ? cast.length : 0})
        throw Error('Unexpected roster or placeholder count')
      const rect = el => el.getBoundingClientRect()
      if (document.images.length !== ${3*cast.length} || document.body.scrollWidth > innerWidth ||
          [...document.querySelectorAll('.info,h2,.head label')].some(el => el.scrollWidth > el.clientWidth) ||
          [...document.querySelectorAll('.head')].some(el =>
            rect(el.querySelector('h3')).right + 12 > rect(el.querySelector('label')).left))
        throw Error(JSON.stringify({width:document.body.scrollWidth, images:document.images.length,
          headings:[...document.querySelectorAll('.head')].map(el =>
            [el.innerText,rect(el.querySelector('label')).left - rect(el.querySelector('h3')).right])}))
      return Math.ceil(rect(document.body).height)
    })()`)
    console.log('Verified',cast.length,'rows,',3*cast.length,'decoded images and',remaining.length,'placeholder labels')
    if (colorless) console.log('Verified', cast.length, 'Colorless badges')
    for (const scale of [2,1]) {
      await size(height, scale)
      await wait(150)
      const {data} = await send('Page.captureScreenshot', {format:'png', fromSurface:true})
      const png = Buffer.from(data,'base64')
      assert.equal(png.readUInt32BE(16), width*scale)
      assert.equal(png.readUInt32BE(20), height*scale)
      const file = `m2-wave${wave}-${name.toLowerCase().replaceAll(' ','-')}`+(scale === 2 ? '' : '-review')+'.png'
      const output = join(process.env.MANATIDE_ARTIFACTS || 'artifacts',file)
      writeFileSync(output,png)
      if (scale === 2) {
        mkdirSync('docs/art',{recursive:true})
        copyFileSync(output,'docs/art/'+file)
      }
      console.log(file, width*scale, '×', height*scale)
    }
  })
}
