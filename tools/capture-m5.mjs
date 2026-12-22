import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {browser} from './browser.mjs'

await browser(async({send,evaluate})=>{
  async function capture(name) {
    await evaluate(`(async()=>{
      await document.fonts.ready
      await Promise.all([...document.images].map(img=>img.decode()))
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })()`)
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    const png=Buffer.from(data,'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,800])
    const path='docs/art/m5-'+name+'.png'
    writeFileSync(path,png)
    console.log(path,'1280x800')
  }
  await evaluate("document.querySelector('#auth-tab-register').click()")
  await capture('account-gate')
  await evaluate(`(async()=>{
    await G.Auth.register({email:'capture@example.test',password:'capture-only'})
    G.Regions.recordDepth('plains',7)
    G.Regions.recordDepth('tides',3)
    G.UI.menu()
    document.querySelector('#play').click()
    const starter='[data-dex="'+G.FIRST_PARTNER[0]+'"]'
    for(let i=0;i<3 && !document.querySelector(starter);i++) document.querySelector('#cycle').click()
    document.querySelector(starter).click()
  })()`)
  assert.equal(await evaluate('document.querySelectorAll(".planes .grid :disabled").length'),3)
  await capture('plane-unlocks')
},{signedOut:true})
