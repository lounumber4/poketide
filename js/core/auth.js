G.Auth = (() => {
  const {read,write}=G.DB
  const sessionKey='manatide.session', ownerKey='manatide.saveOwner'
  const api='https://api.playmanatide.com'
  let current=null, override
  const getSession=()=>current?.session||null
  const getUser=()=>getSession()?.user||null
  const isSignedIn=()=>!!getSession()
  function apiUrl() {
    if(override) return override
    if(typeof window!=='undefined' && window.__MANATIDE_API_URL) return window.__MANATIDE_API_URL
    try {
      if(typeof localStorage!=='undefined') return localStorage.getItem('manatide.apiUrl')||api
    } catch {}
    return api
  }
  function setApiUrl(url) { override=url }
  async function request(path,method='GET',body,token,timeout=5000) {
    // Also covers a queued upload that was awaiting an earlier request on entry.
    if(G.DevMode.sandbox) throw Error('Exit Dev Mode to use your account.')
    if(typeof fetch!=='function' || (typeof navigator!=='undefined' && navigator.onLine===false))
      throw Error('You’re offline. Reconnect to sign in.')
    const headers={}
    if(body) headers['Content-Type']='application/json'
    if(token) headers.Authorization='Bearer '+token
    const controller=typeof AbortController==='function'?new AbortController():null
    const timer=controller && typeof setTimeout==='function'?setTimeout(()=>controller.abort(),timeout):null
    try {
      const response=await fetch(apiUrl().replace(/\/+$/,'')+path,{
        method,headers,body:body?JSON.stringify(body):undefined,signal:controller?.signal,cache:'no-store'
      })
      const data=await response.json().catch(()=>null)
      if(!response.ok) throw Object.assign(Error(data?.error||'The server could not complete your request.'),{status:response.status})
      if(!data) throw Error()
      return data
    } catch(error) {
      if(error.status) throw error
      throw Error('Couldn’t reach ManaTide. Check your connection and try again.')
    } finally {
      if(timer && typeof clearTimeout==='function') clearTimeout(timer)
    }
  }
  function cancelTimer(state) {
    if(state?.timer && typeof clearTimeout==='function') clearTimeout(state.timer)
  }
  function activate({token,user},save) {
    if(!token || !user?.id) throw Error('Missing account details. Please try again.')
    cancelTimer(current)
    const session={token,user,cachedAt:Date.now()}
    const pendingKey='manatide.pending.'+user.id
    current={session,pendingKey,dirty:!!save && !!read(pendingKey),revision:0}
    write(ownerKey,user.id)
    write(sessionKey,session)
    G.DB.replace(save||{})
    return current
  }
  function clearSession() {
    cancelTimer(current)
    current=null
    write(sessionKey,null)
    G.DB.replace({})
    write('manatide.save',null)
    write(ownerKey,null)
  }
  function anonymousSave() {
    return !current && !read(ownerKey) && G.DB.hasProgress(G.DB.save)?G.DB.snapshot():null
  }
  async function register({email,password,marketingOptIn=false}) {
    const initialSave=anonymousSave()
    const data=await request('/api/auth/register','POST',{email,password,marketingOptIn,initialSave})
    activate(data,data.save||initialSave)
    if(!data.save && initialSave) scheduleSync()
    return getSession()
  }
  async function login({email,password}) {
    const data=await request('/api/auth/login','POST',{email,password})
    const cached=read('manatide.save.'+data.user.id)
    const pending=cached && read('manatide.pending.'+data.user.id)
    const fallback=G.DB.hasProgress(cached)?cached:anonymousSave()
    const save=pending?cached:data.save||fallback
    activate(data,save)
    if(pending || (!data.save && save)) scheduleSync()
    return getSession()
  }
  async function logout() {
    if(G.DevMode.sandbox) return
    const token=getSession()?.token
    // Capture the outgoing account and its last edit before clearing the active slot.
    const flush=current?.dirty?syncNow():null
    clearSession()
    await flush
    if(token) await request('/api/auth/logout','POST',null,token,2000).catch(()=>{})
  }
  async function restore() {
    if(G.DevMode.sandbox) return {authenticated:false}
    const session=read(sessionKey)
    if(!session?.token || !session.user?.id) {
      if(session || read(ownerKey)) clearSession()
      return {authenticated:false}
    }
    const {token,user}=session
    const cached=read('manatide.save.'+user.id) || (read(ownerKey)===user.id?G.DB.snapshot():null)
    const state=activate(session,cached)
    const pending=state.dirty
    try {
      const data=await request('/api/me','GET',null,token)
      if(state!==current) return {authenticated:isSignedIn()}
      if(!data.user?.id) return {authenticated:true,online:false}
      if(data.user.id!==user.id) {
        clearSession()
        return {authenticated:false}
      }
      state.session={token,user:data.user,cachedAt:Date.now()}
      write(sessionKey,state.session)
      // A commit during validation, or an unsent offline save, takes priority.
      if(!pending && !state.revision && data.save) G.DB.replace(data.save)
      else if(state.dirty || (!data.save && G.DB.hasProgress(G.DB.save))) scheduleSync()
      return {authenticated:true,online:true}
    } catch(error) {
      if(state!==current) return {authenticated:isSignedIn()}
      if(error.status===401) {
        clearSession()
        return {authenticated:false}
      }
      return {authenticated:true,online:false}
    }
  }
  function scheduleSync() {
    if(!current || G.DevMode.sandbox) return
    current.revision++
    current.dirty=true
    write(current.pendingKey,true)
    cancelTimer(current)
    if(typeof setTimeout==='function') current.timer=setTimeout(syncNow,800)
  }
  async function syncNow() {
    const state=current
    if(!state || G.DevMode.sandbox) return false
    cancelTimer(state)
    const {revision,session,upload}=state
    if(upload && state.uploadRevision===revision) return upload
    // Snapshot before any await, even if sign-out is queued behind an older PUT.
    const save=G.DB.snapshot()
    state.uploadRevision=revision
    state.upload=(async()=>{
      if(upload) await upload
      try {
        await request('/api/save','PUT',{save},session.token)
        if(state.revision===revision && (!current || current===state)) {
          state.dirty=false
          write(state.pendingKey,null)
        }
        return true
      } catch(error) {
        if(error.status===401 && current===state) {
          clearSession()
          G.UI?.auth?.()
        }
        return false
      } finally {
        if(state.uploadRevision===revision) state.upload=null
      }
    })()
    return state.upload
  }
  if(typeof window!=='undefined' && window.addEventListener) {
    window.addEventListener('online',()=>{if(current?.dirty) syncNow()})
  }
  function leaderboard(plane='all',metric='depth') {
    return request('/api/leaderboard?plane='+encodeURIComponent(plane)+'&metric='+encodeURIComponent(metric)+'&limit=25',
      'GET',null,getSession()?.token)
  }
  function submitRun(entry) {
    if(!current || G.DevMode.sandbox || G.Game.st?.devSandbox) return
    return request('/api/leaderboard','POST',entry,getSession().token)
  }
  return {leaderboard,submitRun,register,login,logout,restore,syncNow,scheduleSync,getSession,isSignedIn,getUser,setApiUrl}
})()
