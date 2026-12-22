G.DB = (() => {
  const key='manatide.save'
  const save = {owned:[], foil:[], shards:120, levels:{}, itemsUnlocked:{}, archive:[], best:{},
    stats:{}, pity:{}, claimed:[], settings:{sound:true,reduceMotion:false}}
  try { Object.assign(save, JSON.parse(localStorage.getItem(key))) } catch {}
  function commit() {
    try { localStorage.setItem(key, JSON.stringify(save)) }
    catch { document.body.dataset.unsaved='true' }
  }
  return {save,commit}
})()
