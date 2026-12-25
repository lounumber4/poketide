G.Stats = (() => {
  // Percentage stats: each group contributes a fraction (0.25 = +25%); groups multiply.
  const MUL = ['dmg', 'atkSpd', 'spd', 'area', 'dur', 'critDmg', 'gold', 'xp', 'pickup', 'heal', 'hpPct',
               'armorPct', 'range', 'burnPower', 'poisonPower', 'slowPower', 'knock', 'decay'];
  // Reductions: each group contributes a fraction removed (0.08 = -8%); groups multiply (1 - a) * (1 - b).
  const LESS = ['cdr', 'reduce', 'orbCost', 'contactLess'];
  // Flat stats: plain sums across all groups.
  const ADD = ['crit', 'luck', 'dodge', 'armor', 'regen', 'hp', 'proj', 'thorns', 'lifesteal',
               'burn', 'poison', 'slow', 'stun', 'choices', 'ward', 'flight', 'execute'];
  const GROUPS = ['sanctum', 'items', 'cards', 'buffs', 'plane', 'keywords', 'bossItem'];
  const DODGE_MAX = 0.6, REDUCE_MAX = 0.8, ORB_COST_MAX = 0.4, ARMOR_K = 45;

  /* Add stat values b into group a (mutates a). typeDmg is a nested map by type. */
  function add(a, b, times = 1) {
    for (const k in b) {
      if (k === 'typeDmg') { a.typeDmg = a.typeDmg || {}; for (const t in b.typeDmg) a.typeDmg[t] = (a.typeDmg[t] || 0) + b.typeDmg[t] * times; }
      else a[k] = (a[k] || 0) + b[k] * times;
    }
    return a;
  }

  /* A missing group adds nothing. */
  function total(mods) {
    const out = { typeDmg: {} };
    for (const k of MUL) out[k] = 1;
    for (const k of LESS) out[k] = 1;
    for (const k of ADD) out[k] = 0;
    for (const g of GROUPS) {
      const m = mods && mods[g];
      if (!m) continue;
      for (const k of MUL) if (m[k]) out[k] *= 1 + m[k];
      for (const k of LESS) if (m[k]) out[k] *= 1 - Math.min(0.95, m[k]);
      for (const k of ADD) if (m[k]) out[k] += m[k];
      if (m.typeDmg) for (const t in m.typeDmg) out.typeDmg[t] = (out.typeDmg[t] || 1) * (1 + m.typeDmg[t]);
    }
    out.dodge = Math.min(DODGE_MAX, Math.max(0, out.dodge));
    out.armor *= out.armorPct;
    out.orbCost = Math.max(1 - ORB_COST_MAX, out.orbCost);
    return out;
  }

  /* Damage taken multiplier after legacy reduction, grouped reductions and armor. */
  function armorK(armor) { return armor > 0 ? armor / (armor + ARMOR_K) : 0; }
  function taken(S, legacyReduce = 0) {
    const r = 1 - (1 - legacyReduce) * S.reduce * (1 - armorK(S.armor));
    return 1 - Math.min(REDUCE_MAX, Math.max(0, r));
  }

  const PROJ_KINDS = new Set(['projectile', 'orbit', 'chain', 'boomerang', 'nova']);
  /* Effective move for casting: damage by type, area, extra projectiles and duration. Cached per stats version. */
  function moveFor(pl, m) {
    const S = pl.S;
    if (!S) return m;
    const key = pl.statsVer + ':' + m.lvl + ':' + (m.ascended ? 1 : 0);
    if (m._eff && m._effKey === key) return m._eff;
    const e = Object.assign({}, m);
    delete e._eff; delete e._effKey; delete e.version;
    if (m.dmg && S.typeDmg[m.type]) e.dmg = m.dmg * S.typeDmg[m.type];
    // Length and footprint are separate. A range + area trait only applies once per dimension.
    if (m.radius) e.radius *= ['beam','dash','chain','boomerang'].includes(m.kind) ? S.range : S.area;
    if (m.width) e.width *= S.area;
    if (m.size) e.size *= Math.sqrt(S.area);
    if (m.range) e.range *= S.range;
    if (m.kind === 'longbow' && m.evolved) e.drain = 0.25;
    if (m.kind === 'sword') {
      e.arc = Math.min(2 * Math.PI, m.arc * S.area);
      e.range *= S.area;
      // Keen Edge extends only the central blade. Keep the fan and spin at base reach.
      e.sweepRange = e.range / (m.branch?.mods.range ?? 1);
      if (m.branch?.thrustWidth) e.thrustWidth = m.branch.thrustWidth * S.area;
      if (m.evolved) {
        const evo = m.def.evolution;
        e.waveRange = evo.waveRange * S.range;
        e.waveWidth = evo.waveWidth * S.area;
        e.waveDamage = e.dmg * evo.waveDamage;
      }
    }
    if (m.life) e.life *= S.range;
    if (m.knock) e.knock *= S.knock;
    if (m.rate) e.rate /= S.atkSpd;
    if (m.kind === 'orbit') e.speed *= S.atkSpd;
    e.cd *= S.cdr / S.atkSpd;
    if (S.proj && PROJ_KINDS.has(m.kind) && m.count != null) e.count = (m.count | 0) + Math.round(S.proj);
    if (S.dur !== 1 && m.dur) e.dur = m.dur * S.dur;
    m._eff = e; m._effKey = key;
    return e;
  }

  return { MUL, LESS, ADD, GROUPS, DODGE_MAX, REDUCE_MAX, ORB_COST_MAX, ARMOR_K, add, total, armorK, taken, moveFor };
})();
