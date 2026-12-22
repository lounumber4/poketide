G.Settings = {
  get(key) { return G.DB.save.settings[key] },
  toggle(key) { G.DB.save.settings[key] = !this.get(key); G.DB.commit() }
}
