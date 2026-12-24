G.DB = (() => {
  const key='manatide.save'
  const defaults=()=>({
    owned:[],foil:[],shards:120,levels:{},itemsUnlocked:{},archive:[],best:{},
    bestDepthByPlane:{plains:0,tides:0,bog:0,peaks:0,wilds:0},
    stats:{},pity:{},claimed:[],mastery:{},achievements:{},localRecords:{},onboardingSeen:false,
    settings:{sound:true,reduceMotion:false,sfxVolume:.75,musicVolume:.45,effectOpacity:.8}
  })
  const object=v=>v && typeof v==='object' && !Array.isArray(v)
  function normalize(target) {
    const base=defaults()
    for(const k of ['owned','foil','archive','claimed'])
      if(!Array.isArray(target[k])) target[k]=[]
    for(const k of ['levels','itemsUnlocked','best','stats','pity','bestDepthByPlane','settings','mastery','achievements','localRecords'])
      if(!object(target[k])) target[k]={}
    target.onboardingSeen=target.onboardingSeen===true
    if(!Number.isFinite(target.shards)) target.shards=base.shards
    // Old saves also store earned levels, so a change in units per level preserves unlocks.
    for(const id of Object.keys(base.bestDepthByPlane)) {
      const v=Number(target.bestDepthByPlane[id])
      target.bestDepthByPlane[id]=Number.isFinite(v)?Math.max(0,Math.floor(v)):0
    }
    const settings=target.settings={...base.settings,...target.settings}
    for(const k of ['sound','reduceMotion'])
      if(typeof settings[k]!=='boolean') settings[k]=base.settings[k]
    for(const k of ['sfxVolume','musicVolume'])
      settings[k]=Number.isFinite(settings[k])?G.U.clamp(settings[k],0,1):0
    settings.effectOpacity=Number.isFinite(settings.effectOpacity)?
      G.U.clamp(settings.effectOpacity,.1,1):base.settings.effectOpacity
    // Older saves omit dangerOpacity. Full visibility is the implicit default.
    if(Number.isFinite(settings.dangerOpacity)) settings.dangerOpacity=G.U.clamp(settings.dangerOpacity,.1,1)
    else delete settings.dangerOpacity
    return target
  }
  function hasProgress(obj) {
    if(!object(obj)) return false
    const base=defaults()
    return obj.onboardingSeen===true || ['mastery','achievements','localRecords'].some(k=>Object.keys(obj[k]||{}).length) ||
      (obj.shards??base.shards)!==base.shards ||
      ['owned','foil','archive','claimed'].some(k=>obj[k]?.length>0) ||
      ['levels','itemsUnlocked','best','bestDepthByPlane','stats','pity'].some(k=>
        Object.values(obj[k]||{}).some(v=>v>0)) ||
      Object.entries(obj.settings||{}).some(([k,v])=>v!==(k==='dangerOpacity'?1:base.settings[k]))
  }
  function read(k) {
    try { if(typeof localStorage!=='undefined') return JSON.parse(localStorage.getItem(k)) }
    catch {}
    return null
  }
  function write(k,value) {
    if(G.DevMode.sandbox) return
    try {
      if(typeof localStorage==='undefined') return
      if(value===null) localStorage.removeItem(k)
      else localStorage.setItem(k,JSON.stringify(value))
    } catch {
      if(typeof document!=='undefined' && document.body?.dataset) document.body.dataset.unsaved='true'
    }
  }
  // The menu and economy keep this reference for the entire lifetime of the page.
  const save=normalize({...defaults(),...read(key)})
  function replace(nextSave) {
    const next={...defaults(),...nextSave}
    delete next.__proto__
    for(const k of Object.keys(save)) delete save[k]
    normalize(Object.assign(save,next))
    commit({skipCloud:true})
    G.Audio?.sync()
  }
  function commit(options) {
    if(G.DevMode.sandbox) return
    const user=G.Auth?.getUser?.()
    if(user) write(key+'.'+user.id,save)
    write(key,save)
    if(!options?.skipCloud) G.Auth?.scheduleSync?.()
  }
  const snapshot=()=>JSON.parse(JSON.stringify(save))
  return {save,defaults,normalize,replace,snapshot,hasProgress,commit,read,write}
})()
