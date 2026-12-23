import {spawn} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {once} from 'node:events'
import {serve} from './serve.mjs'
import {mockApi} from './mock-api.mjs'

// Use a secure loopback subdomain for normal-player tests. The bare loopback
// hosts deliberately start in Dev Mode, including before account restore.
export async function browser(run,{signedOut=false,host='manatide.localhost'}={}) {
  const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
  if(!exe) throw Error('No browser found')
  const artifacts=resolve(process.env.MANATIDE_ARTIFACTS||'artifacts')
  mkdirSync(resolve(artifacts,'smoke'),{recursive:true})
  const prefix=resolve(artifacts,'profile-')
  const profile=mkdtempSync(prefix)
  const api=mockApi()
  const server=await serve(0,api)
  const origin='http://'+host+':'+server.address().port
  let socket,send
  const child=spawn(exe,['--headless=new','--mute-audio','--remote-debugging-port=0','--user-data-dir='+profile,
    '--no-first-run','--disable-default-apps','--no-default-browser-check','--disable-background-networking',
    '--disable-component-update','--disable-sync','--disable-extensions','--disable-gpu',
    '--host-resolver-rules=MAP manatide.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE manatide.localhost','about:blank'],
    {stdio:'ignore',windowsHide:true})
  let failure
  child.on('error',err=>failure=err)
  try {
    let page
    for(let i=0;!page && i<150;i++){
      if(failure) throw failure
      if(child.exitCode!==null) throw Error('Browser exited '+child.exitCode)
      await wait(100)
      try{
        const port=parseInt(readFileSync(profile+'/DevToolsActivePort','utf8'))
        const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
        page=tabs.find(t=>t.type==='page')
      } catch {}
    }
    if(!page) throw Error('Browser control port unavailable')
    socket=new WebSocket(page.webSocketDebuggerUrl)
    await once(socket,'open')
    let seq=0
    const calls=new Map(),errors=[],requests=new Set()
    send=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++seq
      const timeout=setTimeout(()=>reject(Error(method+' timed out')),15000)
      calls.set(id,m=>{clearTimeout(timeout); m.error?reject(Error(m.error.message)):resolve(m.result)})
      socket.send(JSON.stringify({id,method,params}))
    })
    socket.onmessage=({data})=>{
      const m=JSON.parse(data),p=m.params
      if(m.id){calls.get(m.id)?.(m);calls.delete(m.id);return}
      switch(m.method){
        case 'Runtime.exceptionThrown':errors.push(p.exceptionDetails.exception?.description||p.exceptionDetails.text);break
        case 'Runtime.consoleAPICalled':if(['warning','error'].includes(p.type)) errors.push(p.args.map(v=>v.value||v.description).join(' '));break
        case 'Log.entryAdded':if(['warning','error'].includes(p.entry.level)) errors.push(p.entry.text);break
        case 'Network.loadingFailed':errors.push(p.errorText+' '+p.requestId);break
        case 'Network.responseReceived':if(p.response.status>=400) errors.push(p.response.status+' '+p.response.url);break
        case 'Network.requestWillBeSent':{
          const url=new URL(p.request.url)
          if(url.protocol!=='data:' && url.origin!==origin) errors.push('External request '+url.origin)
          requests.add(p.request.url)
        }
      }
    }
    for(const domain of ['Page','Runtime','Network','Log']) await send(domain+'.enable')
    async function evaluate(expression) {
      const m=await send('Runtime.evaluate',{expression,userGesture:true,returnByValue:true,awaitPromise:true})
      if(m.exceptionDetails) throw Error(m.exceptionDetails.exception?.description||m.exceptionDetails.text)
      return m.result.value
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
    await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__MANATIDE_API_URL=location.origin'})
    await send('Page.navigate',{url:origin+'/'})
    for(let i=0;i<100;i++){
      if(await evaluate('window.G?.UI?.screen')) break
      await wait(50)
    }
    if(!signedOut) await evaluate(`G.Auth.register({email:'fixture@example.test',password:'fixture-only'}).then(()=>G.UI.menu())`)
    try{await run({send,evaluate,wait,origin,errors,api})}
    finally{
      await wait(250)
      if(errors.length) throw Error([...new Set(errors)].slice(0,8).join('\n'))
    }
    console.log('PASS browser diagnostics | '+requests.size+' unique URLs | 0 errors, warnings, failures or off-origin requests')
  } finally {
    if(child.pid && child.exitCode===null) {
      const exited=once(child,'exit')
      if(send && socket.readyState===1) await send('Browser.close').catch(()=>child.kill())
      else child.kill()
      await Promise.race([exited,wait(3000,undefined,{ref:false})])
    }
    socket?.close()
    server.close()
    api.close()
    if(profile.startsWith(prefix) && resolve(profile,'..')===artifacts)
      rmSync(profile,{recursive:true,force:true,maxRetries:6,retryDelay:200})
  }
}
