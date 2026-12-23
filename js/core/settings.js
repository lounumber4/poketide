G.Settings = {
  get(key) { return G.DB.save.settings[key] },
  set(key,value) {
    if(key==='sfxVolume' || key==='musicVolume') value=G.U.clamp(Number(value)||0,0,1)
    else if(key==='effectOpacity') value=G.U.clamp(Number(value)||0,.1,1)
    else if(key==='sound' || key==='reduceMotion') value=!!value
    else return
    G.DB.save.settings[key]=value
    G.DB.commit()
    if(key!=='effectOpacity') G.Audio?.sync()
    return value
  },
  toggle(key) { return this.set(key,!this.get(key)) }
}
