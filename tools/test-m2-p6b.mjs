import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {browser} from './browser.mjs'
import {validate} from './check-sprites.mjs'

const output=process.argv[2]
if(output) mkdirSync(output,{recursive:true})
const read=f=>readFileSync(f,'utf8')
assert.match(read('tools/browser.mjs'),/spawn\(exe,\['--headless=new','--mute-audio'/)

// Freeze the Phase 6A distribution notices, including every third-party file.
const thirdParty=readdirSync('THIRD_PARTY',{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/')).sort()
const digest=createHash('sha256')
for(const path of ['LICENSE','NOTICE','CREDITS.md',...thirdParty]) digest.update(path).update(readFileSync(path))
assert.equal(digest.digest('hex'),'a3bd3eb1bc8b6c286b88fb37a3cbfc29005dd0fcace13462456e0c9e649d7d53')
const credit=read('LICENSE').split('\n').find(l=>l.includes('by Mnilax (')).trim()
assert(read('README.md').split(/\r?\n/).includes(credit))

const bosses=JSON.parse(read('content/bosses.json')),G={},self={}
assert.equal(bosses.length,30)
runInNewContext(read('js/data/sprites-meta.js'),{G})
runInNewContext(read('offline.js'),{self})
const inventory=new Set(self.gameFiles)
const actions=['Idle','Walk','Attack','Hurt','Faint']
for(const {dex} of bosses) {
  const key='boss-'+dex,meta=G.SPRITE_META[key]
  validate(key,meta)
  assert.equal(meta.portraitSize,96)
  for(const name of [...actions,'portrait']) assert(inventory.has('assets/creatures/'+key+'/'+name+'.png'))
}
assert(!self.gameFiles.some(f=>f.startsWith('art-raw/')))
console.log('PASS notices, README, 150 RGBA strips, 30 portraits and offline inventory')

// In the page, measure the source pixels, actual destination rectangles and
// visible idle silhouette separately. A cache alias can otherwise look valid.
async function inspect(bosses,actions) {
  const {Sprites,Spawner,Game:game}=G
  game.start(G.STARTERS[0].dex,G.Regions.BY.plains)
  game.active=false
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const check=(ok,m)=>{if(!ok) throw Error(m)}
  function bounds(img,i,size) {
    ctx.clearRect(0,0,96,96)
    ctx.drawImage(img,i*size,0,size,size,0,0,size,size)
    const data=ctx.getImageData(0,0,size,size).data
    let count=0,l=size,t=size,r=0,b=0
    for(let j=0;j<data.length;j+=4) {
      if(!data[j+3]) continue
      const x=j/4%size,y=Math.floor(j/4/size)
      check(data[j+3]===255 && !(data[j]>220 && data[j+1]<50 && data[j+2]>220),'alpha or key fringe')
      l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1)
      count++
    }
    check(count>200 && l>0 && t>0 && r<size && b<size,'empty or clipped frame '+img.src+' #'+i)
    return [l,t,r,b]
  }
  let frames=0
  for(const {dex,name} of bosses) {
    const c=G.getCreature(dex),e=Spawner.boss(c,0,0,0),a=e.anim,key='boss-'+dex
    check(a.dex===key && e.dex===dex && e.scale===3 && a.drawScale===1.5,name+' scale')
    check(Math.abs(e.r-63.36)<1e-6 && e.bodyH===Sprites.bodyHeight(dex,3),name+' geometry')
    check(Spawner.foe(c,0,0,G.Enemies.TIERS[0]).anim.dex===dex,name+' ordinary form')
    const old=Sprites.sheet(dex,'Idle'),portrait=Sprites.portrait(key)
    await Promise.all([old.img.decode(),portrait.img.decode()])
    check(old.img.naturalHeight===48 && portrait.img.naturalWidth===96 && portrait.img.naturalHeight===96,name+' sizes')
    bounds(portrait.img,0,96)
    const expected=bounds(old.img,0,48).map(n=>n*2)
    for(const action of actions) {
      const {img}=Sprites.sheet(key,action),m=Sprites.animMeta(key,action)
      await img.decode()
      check(img.src.endsWith('/'+key+'/'+action+'.png') && img.naturalHeight===96 && img.naturalWidth===96*m.n,name+' '+action)
      a.play(action)
      for(let i=0;i<m.n;i++) {
        const box=bounds(img,i,96)
        if(action==='Idle' && !i) check(box.join()===expected.join(),name+' idle bounds')
        let call
        const draw=ctx.drawImage
        ctx.drawImage=(source,...args)=>{if(source===img) call=args}
        a.frame=i
        try {a.draw(ctx,0,0)} finally {ctx.drawImage=draw}
        check(call?.join()===[96*i,0,96,96,-144,-270,288,288].join(),name+' '+action+' frame '+i)
        frames++
      }
    }
  }
  return frames
}

async function roster(bosses) {
  const cv=document.createElement('canvas')
  cv.width=1620;cv.height=2540
  const ctx=cv.getContext('2d')
  ctx.imageSmoothingEnabled=false
  await Promise.all([document.fonts.load('700 52px Pixel'),document.fonts.load('800 21px Text')])
  const inks={W:'#ffe3a3',U:'#67dffc',B:'#d4a5ff',R:'#ff8c65',G:'#94e2a6',C:'#b8cafa'}
  const gold='#eac485'
  function rect(x,y,w,h,color) {ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function label(str,x,y,font,color) {
    ctx.textAlign='center';ctx.font=font;ctx.fillStyle=color;ctx.fillText(str,x,y)
  }
  function diamond(x,y,r,color) {
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);rect(-r,-r,r*2,r*2,color);ctx.restore()
  }
  rect(0,0,1620,2540,'#100f1c')
  label('M A N A T I D E    /    4 . 2',810,50,'800 19px Text',gold)
  label('Boss Roster',810,112,'700 60px Pixel','#fff1d4')
  for(const dir of [-1,1]) {
    rect(810+(dir===1?232:-560),88,328,2,'#725639')
    diamond(810+dir*222,89,5,gold)
  }
  let index=0
  for(const [row,n] of [4,5,4,4,5,4,4].entries()) {
    for(let j=0;j<n;j++) {
      const {dex,name,color}=bosses[index++]
      const cx=810+(j-(n-1)/2)*308,y=148+row*330,ink=inks[color]
      rect(cx-146,y,292,312,'#3f394e')
      rect(cx-145,y+1,290,310,'#1c1a2b')
      const grad=ctx.createRadialGradient(cx,y+143,6,cx,y+143,145)
      grad.addColorStop(0,ink+'30');grad.addColorStop(1,ink+'00')
      rect(cx-144,y+1,288,270,grad)
      rect(cx-33,y,66,3,ink)
      const {img}=G.Sprites.sheet('boss-'+dex,'Idle')
      await img.decode()
      // Each enlarged pixel is exactly three screen pixels, including the outline.
      const cell=document.createElement('canvas')
      cell.width=cell.height=96
      const x=cell.getContext('2d')
      x.drawImage(img,0,0)
      const data=x.getImageData(0,0,96,96).data
      let top=96,bottom=0
      for(let k=3;k<data.length;k+=4) if(data[k]) {
        const v=Math.floor(k/384)
        top=Math.min(top,v);bottom=Math.max(bottom,v+1)
      }
      ctx.drawImage(img,0,0,96,96,cx-144,y+134-Math.round((top+bottom)*1.5),288,288)
      rect(cx-88,y+267,76,1,ink+'66');rect(cx+12,y+267,76,1,ink+'66')
      diamond(cx,y+267,4,ink)
      label(name,cx,y+296,'800 19px Text','#fff1d4')
    }
  }
  label('30 BOSSES     /     96 × 96 PX     /     IDLE FRAME   ·   3×',810,2503,'700 21px Pixel',gold)
  return cv.toDataURL().split(',')[1]
}

// Stage a reproducible mid-fight snapshot, then run the actual transition,
// attack timeline, game tick, camera and HUD at each viewport size.
async function combat(phone) {
  const {Game:game,Spawner,EnemyMgr,BossCombat,Sprites}=G
  let seed=317
  Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  game.start(G.STARTERS[4].dex,G.Regions.BY.peaks)
  const p=game.player,st=game.st
  G.World.reset(st.plane,722)
  G.Chests.reset(st.plane)
  for(let i=1;i<7;i++) p.levelUp()
  G.Moves.levelUp(p.moves[0]);G.Moves.levelUp(p.moves[0])
  G.RunItems.add(p,p.creature.relics[0].id)
  G.FX.clear()
  Object.assign(p,{gold:36,kills:228,xp:68,hp:p.maxHp-27})
  Object.assign(st,{time:318,boss:3,bankedXp:115,spawn:999,nextFormation:360})
  const boss=Spawner.boss(G.getCreature(50),phone?114:224,phone?46:34,2)
  Object.assign(boss,{age:15,hp:boss.maxHp/2,trail:.57})
  EnemyMgr.list.push(boss)
  for(const [dex,x,y] of [[44,-242,-40],[58,-175,147],[54,-329,67],[51,phone?-272:-109,phone?205:-115]]) {
    const e=Spawner.foe(G.getCreature(dex),x,y,G.Enemies.TIERS[1])
    e.elite=false;e.affix=null;e.anim.dir=2
    EnemyMgr.list.push(e)
  }
  if(phone) p.x=-90
  boss.hurt(.1)
  p.x-=phone?37:85;p.y+=phone?-184:48
  for(let i=0;i<24;i++) game.tick(1/60,[0,0])
  game.active=false
  await Promise.all([p,...EnemyMgr.list].map(e=>Sprites.sheet(e.anim.dex,e.anim.cur).img.decode()))
  const ctx=document.querySelector('#field').getContext('2d'),draw=ctx.drawImage
  let painted=false,top=0
  ctx.drawImage=function(img,...a) {
    if(img.src?.includes('/boss-50/')) {
      const [,,w,h,x,y,dw,dh]=a
      const m=ctx.getTransform(),cx=m.e+m.a*x,cy=m.f+m.d*y
      const field=ctx.canvas.getBoundingClientRect()
      // Transparent padding may pass behind the HUD. The artwork must clear it.
      const src=document.createElement('canvas')
      src.width=src.height=w
      const pixels=src.getContext('2d')
      pixels.drawImage(img,-a[0],-a[1])
      const first=pixels.getImageData(0,0,w,h).data.findIndex((v,i)=>i%4===3 && v)
      top=field.top+(cy+Math.floor(first/(4*w))*dh/h)*field.height/ctx.canvas.height
      painted=!ctx.imageSmoothingEnabled && w===96 && h===96 && dw===288 && dh===288 &&
        Math.min(cx,cx+m.a*dw)>=0 && Math.max(cx,cx+m.a*dw)<=ctx.canvas.width &&
        cy>=0 && cy+dh<=ctx.canvas.height
    }
    return draw.call(this,img,...a)
  }
  game.active=true
  try {game.draw()} finally {ctx.drawImage=draw;game.active=false}
  await document.fonts.ready
  await Promise.all([...document.querySelectorAll('#hud img')].map(img=>img.decode()))
  const hud=document.querySelector('.boss-hud.enraged')
  if(!painted || boss.phase!==2 || !boss.marks.some(f=>!f.fired) ||
     !hud?.innerText.includes('PHASE II') || !hud.innerText.includes('FRENZY') ||
     top<hud.getBoundingClientRect().bottom ||
     !hud.querySelector('img').src.endsWith('/boss-50/portrait.png'))
    throw Error('Combat render '+JSON.stringify({painted,top,phase:boss.phase,marks:boss.marks.length,hud:hud?.innerText}))
}

async function devPanel() {
  const $=s=>document.querySelector(s)
  const visible=el=>{
    const r=el.getBoundingClientRect()
    return r.width && r.height && r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
      el.checkVisibility() && (getComputedStyle(el).pointerEvents==='none' ||
        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
  }
  await G.Sprites.preload([G.STARTERS[0].dex])
  G.Game.start(G.STARTERS[0].dex,G.Regions.BY.wilds)
  G.Game.tick(1/60,[0,0])
  G.Game.draw()
  $('#dev-toggle').click()
  await document.fonts.ready
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  const rows=[...document.querySelectorAll('#dev-panel .dev-row')]
  if(!G.DevMode.enabled || !G.Game.st.devSandbox || !visible($('#dev-toggle')) ||
    $('#dev-toggle').innerText!=='DEV' || !visible($('#dev-sandbox')) ||
    !$('#dev-sandbox').innerText.includes('DEV SANDBOX') || rows.length!==14)
    throw Error('Sandbox indicators or controls missing')
  for(const row of rows) {
    const slider=row.querySelector('input[type=range]'),num=row.querySelector('input[type=number]')
    const key=num.id.slice(4)
    if(!visible(slider) || !visible(num) || slider.valueAsNumber!==1 || num.valueAsNumber!==1 ||
       G.DevMode.defaults[key]!==1 || G.DevMode.values[key]!==1) throw Error('Check '+key+' visibility and value')
  }
}

await browser(async({evaluate:ev,send,origin,wait})=>{
  const run=(fn,...args)=>ev('('+fn+')(...'+JSON.stringify(args)+')')
  const size=(width,height,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1})
  async function capture(name,width,height) {
    await wait(120)
    const png=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height])
    if(output) writeFileSync(join(output,name+'.png'),png)
    console.log('PASS '+name+' '+width+'x'+height)
  }
  assert(await ev("location.pathname==='/' && !location.search && !G.DevMode.enabled && !document.querySelector('[id^=dev-]')"))
  assert.equal(await ev("document.querySelector('nav button#credits').click();document.querySelector('dialog#credits[open] p').innerText"),credit)
  await ev("document.querySelector('dialog#credits').close()")
  console.log('PASS normal mode hides DEV and displays exact Credits text')
  assert.equal(await run(inspect,bosses,actions),720)
  console.log('PASS 30 bosses, 720 frames, 1.5x draw scale, identical idle bounds and 63.36 radius')
  if(output) writeFileSync(join(output,'boss-96px-roster.png'),Buffer.from(await run(roster,bosses),'base64'))
  await run(combat,false)
  await capture('desktop-boss-96px-combat',1280,800)
  await size(390,844,true)
  await run(combat,true)
  await capture('phone-final-view',390,844)
  await size(1280,800)
  await ev('window.previous=true')
  await send('Page.navigate',{url:origin+'/?dev=1'})
  for(let i=0;i<150;i++) {
    if(await ev("!window.previous && window.G?.UI?.screen==='menu'")) break
    await wait(40)
  }
  assert(await ev("location.search==='?dev=1' && G.DevMode.enabled"))
  await run(devPanel)
  await capture('desktop-dev-mode-final',1280,800)
  console.log('PASS 14 visible 1x controls, DEV pill and DEV SANDBOX badge')
})
