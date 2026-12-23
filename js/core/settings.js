G.Settings = {
  get(key) {
    const value=G.DB.save.settings[key]
    return key==='dangerOpacity' ? value??1 : value
  },
  set(key,value) {
    if(key==='sfxVolume' || key==='musicVolume') value=G.U.clamp(Number(value)||0,0,1)
    else if(key==='effectOpacity' || key==='dangerOpacity') value=G.U.clamp(Number(value)||0,.1,1)
    else if(key==='sound' || key==='reduceMotion') value=!!value
    else return
    G.DB.save.settings[key]=value
    G.DB.commit()
    if(!key.endsWith('Opacity')) G.Audio?.sync()
    return value
  },
  toggle(key) { return this.set(key,!this.get(key)) }
}
