G.I18n = (() => {
  const catalogs = {}
  const register = (lang, entries) => Object.assign(catalogs[lang] ??= {}, entries)
  function text(key,...args) {
    const value = catalogs[document.documentElement.lang]?.[key] ?? catalogs.en[key]
    if (value == null) throw Error('Missing UI key: '+key)
    return value.replace(/\{(\d+)\}/g, (_,i)=>args[i])
  }
  return {register,text}
})()
G.L = G.I18n.text
