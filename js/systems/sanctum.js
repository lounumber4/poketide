G.Upgrades = (() => {
  const LIST = G.Improvements;
  const BY = {};
  for (const u of LIST) BY[u.id] = u;

  function cost(id, lvl) {
    const u = BY[id];
    return Math.round(u.base * u.grow ** lvl / 10) * 10;
  }

  function perks(levels = {}) {
    // Clamp to the configured maximum even if a browser save was edited.
    const L = id => Math.max(0, Math.min(BY[id].max, Math.floor(+levels[id] || 0)));
    return {
      sanctum: {
        hp: L('hp') * 8,
        dmg: L('atk') * 0.04,
        spd: L('spd') * 0.03,
        cdr: L('cd') * 0.03,
        reduce: L('def') * 0.02,
        regen: L('regen') * 0.2,
        pickup: L('magnet') * 0.12,
        xp: L('xp') * 0.05,
        gold: L('coins') * 0.08,
        crit: L('crit') * 0.03,
        luck: L('luck') * 5
      },
      startMoves: 1 + L('moves'),
      rerolls: L('reroll'),
      bans: L('ban'),
      skips: L('skip'),
      choices: L('choice4'),
      revive: L('revive'),
      archive: L('archive')
    };
  }

  return { LIST, BY, cost, perks };
})();
