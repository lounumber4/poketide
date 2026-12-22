G.DB = (() => {
  const key='manatide.save'
  const save = {owned:[], foil:[], shards:120, levels:{}, itemsUnlocked:{}, archive:[], best:{},
    stats:{}, pity:{}, claimed:[]}
  try { Object.assign(save, JSON.parse(localStorage.getItem(key))) } catch {}
  // Merge separately so pre-mixer saves keep their mute and motion preferences.
  save.settings={sound:true,reduceMotion:false,sfxVolume:.75,musicVolume:.45,...save.settings}
  for(const key of ['sfxVolume','musicVolume']) {
    const value=save.settings[key]
    save.settings[key]=Number.isFinite(value)?G.U.clamp(value,0,1):0
  }
  function commit() {
    try { localStorage.setItem(key, JSON.stringify(save)) }
    catch { if(typeof document!=='undefined' && document.body) document.body.dataset.unsaved='true' }
  }
  return {save,commit}
})()
