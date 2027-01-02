// Runtime indices. Only stable numeric creature IDs are persisted.
(() => {
  const by = (rows, key='id') => Object.fromEntries(rows.map(x => [x[key], x]))
  const cast = G.Creatures.map(c => ({...c, ...c.stats, types:c.colors.map(x=>x.toLowerCase())}))
  G.DEX = cast.filter(c=>!c.enemyOnly)
  // Keep encounter, summon and collection pools independent of the picker.
  G.STARTERS = G.Champions.map(c=>({...c,...c.stats,types:c.colors.map(x=>x.toLowerCase()),
    keywords:[],starterSpell:c.signature.id}))
  G.DEX_BY = by([...cast,...G.STARTERS], 'dex')
  G.getCreature = id => G.DEX_BY[id]
  G.LEGACY_STARTERS = G.DEX.filter(c => c.starter)
  G.FIRST_PARTNER = G.STARTER_POOLS.map(pool=>pool[0])
  G.GUILD_BY = by(G.Guilds)
  G.U.TYPE_COLOR = Object.fromEntries(G.Colors.map(c=>[c.id.toLowerCase(), c.palette.primary]))
  const CHART = {}
  for (const a of G.Colors) {
    const row = CHART[a.id.toLowerCase()] = {}
    for (const b of G.Colors) row[b.id.toLowerCase()] = a.strong[b.id] ? 2 : b.strong[a.id] ? .5 : 1
  }
  G.Types = {CHART, label:k=>k>1.05?'super':k<.95?'weak':null,
    mult(atk, types=[]) {
      return G.U.clamp(types.reduce((k,t) => k * ({2:1.6, .5:.6}[CHART[atk]?.[t]] || 1), 1), .3, 2.4)
    }}
  const signatures=G.STARTERS.map(c=>({...c.signature,color:c.colors[0]}))
  const spells = by([...G.Spells,...signatures])
  const slots={
    Strike:['projectile','cone','melee','dash','boomerang'],
    Cast:['beam','chain','meteor','mine','turret'],
    Power:['orbit','nova','aura','buff','trail']
  }
  const slot=def=>Object.keys(slots).find(k=>slots[k].includes(def.kind))
  function enhance(m, mods) {
    for (const [k, v] of Object.entries(mods)) {
      if (['count','pierce','stacks'].includes(k)) m[k] = (m[k]||0) + v
      else m[k] *= v
    }
  }
  G.Moves = {
    slots:Object.keys(slots),slot,
    canLearn(pl,def) {
      return pl.moves.length<4 && !def.tiers && !pl.banned.has(def.id) &&
        !pl.moves.some(m=>m.id===def.id || (pl.creature.signature && slot(m)===slot(def)))
    },
    learn(pl,def) {
      if(!this.canLearn(pl,def) || !this.poolFor(pl.creature).includes(def)) return false
      pl.moves.push(this.instance(def.id))
      return true
    },
    ALL:G.Spells, BY_ID:spells,
    POOL:Object.fromEntries(G.Colors.map(c=>[c.id.toLowerCase(),G.Spells.filter(s=>s.learn.includes(c.id)).map(s=>s.id)])), EVO:Object.fromEntries(G.Spells.map(s=>[s.id,s.ascended])),
    poolFor(c) {
      const pool=G.Spells.filter(s=>s.learn.every(id=>id==='C'||c.colors.includes(id)))
      if(c.signature) pool.unshift(spells[c.starterSpell])
      return pool
    },
    instance(id) {
      const def = spells[id]
      return {...def.params, id, def, name:def.name, type:def.color.toLowerCase(), kind:def.kind, t:0, lvl:1}
    },
    levelUp(m) {
      if(m.def.tiers) {
        if(m.lvl>=3) return false
        m.lvl++
        m.dmg*=1.15
        if(m.kind==='breath') {
          if(m.lvl===2) m.arc*=1.4
          else m.range*=1.55
        }
        return true
      }
      if (m.lvl < 5) enhance(m, m.def.ladder[m.lvl++ - 1].m)
      else if (!m.ascended) {
        enhance(m, m.def.ascended.mods)
        m.name = m.def.ascended.name
        m.ascended = true
      }
    },
    specialize(m,branch) {
      if(m.lvl<2 || m.branch || !m.def.branches?.includes(branch)) return false
      m.branch=branch
      enhance(m,branch.mods)
      m._eff=null
      return true
    }
  }
  // Spell bonuses define mana directly. Other artifacts may have a theme in content.
  const artifacts=G.Artifacts.map(it=>({...it,colors:it.stats.typeDmg?
    Object.keys(it.stats.typeDmg).map(id=>id.toUpperCase()):it.colors??['C']}))
  // Exclusive drops are run-only. Keep them out of the permanent archive.
  const exclusive=G.STARTERS.flatMap(c=>c.relics.map((r,i)=>({...r,owner:c.dex,paired:i===0,
    colors:c.colors,rarity:'rare',type:'heirloom',max:1})))
  G.Items = {LIST:artifacts, BY:by([...artifacts,...exclusive]), RARITIES:['common','uncommon','rare','epic','legendary'],
    hooks:by(artifacts.filter(i=>i.hook && i.hook!=='revive'),'hook'),
    revives:artifacts.filter(i=>i.hook==='revive')}
  G.Regions = {ALL:G.Planes.planes, BY:by(G.Planes.planes),
    requirement(i) {
      if(i<G.Planes.startOpen || !this.ALL[i]) return null
      return {prevPlane:this.ALL[i-1],depth:G.Planes.unlockLevels[i]}
    },
    open(i) {
      const req=this.requirement(i)
      return req ? (G.DB.save.bestDepthByPlane?.[req.prevPlane.id]||0)>=req.depth : !!this.ALL[i]
    },
    recordDepth(planeId,depth) {
      const depths=G.DB.save.bestDepthByPlane
      const i=this.ALL.findIndex(p=>p.id===planeId)
      const bestDepth=i<0?0:depths[planeId]||0
      depth=Math.floor(depth)
      if(i<0 || !Number.isFinite(depth) || depth<=bestDepth)
        return {newBest:false,unlockedPlane:null,bestDepth}
      const locked=!this.open(i+1)
      depths[planeId]=depth
      const unlockedPlane=locked && this.open(i+1)?this.ALL[i+1]:null
      G.DB.commit()
      return {newBest:true,unlockedPlane,bestDepth:depth}
    }
  }
  const tiers = G.Waves.TIERS.map(()=>[])
  for (const c of G.DEX) {
    if(c.boss) continue
    const tier = c.tier ?? Math.max(0,G.Waves.TIERS.findLastIndex(t=>c.bst>=t.bst[0]))
    tiers[tier].push(c)
  }
  G.Enemies = {...G.Waves, tiers:tiers.map((list,i)=>{
    if (list.length) return list
    for(let d=1;d<tiers.length;d++) {
      if(tiers[i-d]?.length) return tiers[i-d]
      if(tiers[i+d]?.length) return tiers[i+d]
    }
    throw Error('No creature candidates')
  })}
})()
