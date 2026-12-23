// Decide isolation before DB or Auth can write. A sandbox document is never
// promoted to a normal one, even if the panel is dismissed during a run.
G.DevMode = (() => {
  // Leave old, pre-calibration values intact but never stack them on this baseline.
  const sessionKey='manatide_dev_mode_session', presetKey='manatide_dev_tuning_v2'
  const localExit='manatide_dev_local_exit'
  const local=typeof location!=='undefined' && ['localhost','127.0.0.1'].includes(location.hostname)
  const defaults=Object.freeze({enemyXp:1,enemyHp:1,enemyDamage:1,enemySpeed:1,bossRate:1,bossXp:1,
    bossDamage:1,playerSpeed:1,depthStats:1,depthXp:1,spawnGrowth:1,gapDamage:1,contactDamage:1,contactGrace:1})
  const values={...defaults}
  let enabled=false,sandbox=false,paused=false,saved=true
  function limits(key) {
    const depth=['depthStats','depthXp','spawnGrowth','gapDamage'].includes(key)
    return {min:depth?0:.1,max:depth?3:5,step:.05,ceiling:depth?10:20}
  }
  function markRun(st) {
    st.devSandbox=true
    G.BossEncounter.retime(st,1,values.bossRate)
  }
  function apply(next) {
    const st=G.Game?.st
    if(st && !st.over) {
      if(values.enemyHp!==next.enemyHp) {
        const ratio=next.enemyHp/values.enemyHp
        for(const e of G.EnemyMgr.list) if(!e.boss && !e.dead) {
          e.hp*=ratio
          e.maxHp*=ratio
          e.trailHp*=ratio
        }
      }
      G.BossEncounter.retime(st,values.bossRate,next.bossRate)
    }
    Object.assign(values,next)
  }
  function update(changes) {
    if(!enabled) return
    const next={...values}
    for(const key in defaults) {
      const n=changes?.[key],{min,ceiling}=limits(key)
      if(Number.isFinite(n) && n>=min && n<=ceiling) next[key]=n
    }
    apply(next)
  }
  function set(changes) {
    if(!enabled) return
    update(changes)
    try {localStorage.setItem(presetKey,JSON.stringify(values));saved=true}
    catch {saved=false}
  }
  function checkLocation() {
    if(typeof location==='undefined') return
    if(enabled) return G.DevPanel?.mount()
    const flagged=new URLSearchParams(location.search).getAll('dev').includes('1')
    let requested=flagged || (local && !history.state?.[localExit])
    try {
      if(flagged) {
        sessionStorage.setItem(sessionKey,'1')
        sessionStorage.removeItem(localExit)
      }
      requested=flagged || sessionStorage.getItem(sessionKey)==='1' ||
        (local && !sessionStorage.getItem(localExit) && !history.state?.[localExit])
    } catch {}
    if(!requested) return
    enabled=sandbox=true
    const st=G.Game?.st
    if(st && !st.over) st.devSandbox=true
    try {update(JSON.parse(localStorage.getItem(presetKey)))} catch {}
    G.DevPanel?.mount()
    if(G.UI?.screen==='auth' || G.UI?.screen==='menu') G.UI.menu()
  }
  function pause(value) {
    if(paused===value) return
    paused=value
    G.Input.reset()
    G.Audio.sync()
  }
  function exit() {
    pause(false)
    apply(defaults)
    enabled=false
    let state=history.state
    try {
      sessionStorage.removeItem(sessionKey)
      if(local) sessionStorage.setItem(localExit,'1')
    } catch {
      if(local) state={...state,[localExit]:true}
    }
    const url=new URL(location.href)
    url.searchParams.delete('dev')
    history.replaceState(state,'',url)
    // Keep the current run isolated through settlement. The Main menu
    // action will discard this in-memory save and restore the normal one.
    if(!G.Game.st || G.Game.st.over) location.reload()
  }
  checkLocation()
  return {defaults,values,limits,markRun,set,checkLocation,pause,exit,
    get enabled(){return enabled},get sandbox(){return sandbox},
    get paused(){return paused},get saved(){return saved}}
})()
