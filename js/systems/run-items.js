G.RunItems = (() => {
  const BASE = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 };
  const R = G.Items.RARITIES;

  function weights(luck = 0) {
    const shift = Math.min(BASE.common - 3, 3 * Math.floor(Math.max(0, luck) / 10));
    const rest = 100 - BASE.common, w = { common: BASE.common - shift };
    for (const r of R.slice(1)) w[r] = BASE[r] + shift * BASE[r] / rest;
    return w;
  }
  function rollRarity(luck, boost = 0, rng = Math.random) {
    const w = weights(luck), total = R.reduce((a, r) => a + w[r], 0);
    let x = rng() * total, i = 0;
    for (; i < R.length - 1; i++) { x -= w[R[i]]; if (x < 0) break; }
    return R[Math.min(R.length - 1, i + boost)];
  }

  const unlocked = (save, it) => !it.locked || !!(save && save.itemsUnlocked && save.itemsUnlocked[it.id]);
  const archived = (save, id) => !!(save && Array.isArray(save.archive) && save.archive.includes(id));

  function pool(pl, save) {
    return G.Items.LIST.filter(it => unlocked(save, it) && !archived(save, it.id) && (pl.items[it.id] || 0) < it.max);
  }

  function roll(pl, n, opts = {}) {
    const save = opts.save !== undefined ? opts.save : G.DB.save, rng = opts.rng || Math.random;
    const avail = pool(pl, save), out = [];
    for (let k = 0; k < n && avail.length; k++) {
      const want = R.indexOf(rollRarity(pl.luck || 0, opts.boost || 0, rng));

      const order = [want];
      for (let d = 1; d < R.length; d++) { if (want - d >= 0) order.push(want - d); if (want + d < R.length) order.push(want + d); }
      for (const ri of order) {
        const list = avail.filter(it => it.rarity === R[ri] && !out.includes(it.id));
        if (!list.length) continue;
        out.push(list[Math.floor(rng() * list.length)].id);
        break;
      }
    }
    return out;
  }

  const canAscend = pl => pl.chain.indexOf(pl.dex) < pl.chain.length - 1;

  function rebuild(pl) {
    const g = {};
    for (const id in pl.items) {
      const it = G.Items.BY[id], n = pl.items[id];
      if (it && n) G.Stats.add(g, it.stats, n);
    }
    const st = pl.itemState || (pl.itemState = {});
    if (st.metro) g.dmg = (g.dmg || 0) + st.metro;
    if (st.reaper) g.dmg = (g.dmg || 0) + st.reaper;
    const shell = pl.stacks('uncut-shell') > 0 && canAscend(pl);
    if (shell) g.hpPct = (g.hpPct || 0) + G.Items.BY['uncut-shell'].hpK;
    pl.armorK = shell ? 1 + G.Items.BY['uncut-shell'].armorK : 1;
    pl.mods.items = g;
    pl.refreshStats();
  }

  function add(pl, id) {
    const it = G.Items.BY[id];
    if (!it || (pl.items[id] || 0) >= it.max) return false;
    pl.items[id] = (pl.items[id] || 0) + 1;
    if (it.hook === 'levels' && G.Game && G.Game.grantLevels && pl === G.Game.player) G.Game.grantLevels(it.levels);
    rebuild(pl);
    return true;
  }

  function onHurt(pl, dmg) {
    const st = pl.itemState || (pl.itemState = {});
    st.calm = 0;
    if (st.metro) { st.metro = 0; rebuild(pl); }
    const smoke = pl.stacks('mist-mantle');
    if (smoke && pl.hp > 0 && Math.random() < Math.min(G.Items.BY['mist-mantle'].cap, G.Items.BY['mist-mantle'].chance * smoke)) {
      pl.invuln = Math.max(pl.invuln, G.Items.BY['mist-mantle'].dur);
      st.smokeT = G.Items.BY['mist-mantle'].dur;
    }
  }

  function onLethal(pl) {
    const st = pl.itemState || (pl.itemState = {});
    const now = G.Game && G.Game.st ? G.Game.st.time : 0;
    const sash = G.Items.BY['last-ribbon'];
    if (pl.stacks('last-ribbon') && now - (st.sashAt ?? -1e9) >= sash.every && Math.random() < sash.chance) {
      st.sashAt = now;
      pl.hp = 1; pl.invuln = 1.2;
      say(pl, sash.name, '#ff9a3d');
      return true;
    }

    const opts = [];
    if (pl.stacks('phoenix-tithe')) opts.push(['phoenix-tithe', G.Items.BY['phoenix-tithe'].revive]);
    if (pl.sanctumRevive > 0) opts.push(['sanctum', 0.5]);
    if (pl.stacks('second-wick')) opts.push(['second-wick', G.Items.BY['second-wick'].revive]);
    if (!opts.length) return false;
    opts.sort((a, b) => b[1] - a[1]);
    const [src, k] = opts[0];
    if (src === 'sanctum') pl.sanctumRevive--;
    else { pl.items[src]--; if (!pl.items[src]) delete pl.items[src]; rebuild(pl); }
    pl.hp = Math.max(1, Math.round(pl.maxHp * k));
    pl.invuln = 2;
    say(pl, G.L('eco.revived'), '#5fe08a');
    G.FX.ring(pl.x, pl.y, 8, 120, '#5fe08a', 0.7, 5);
    return true;
  }

  function say(pl, text, col) { G.FX.dmgText(pl.x, pl.y - pl.bodyH - 16, text, col, true); }

  function tick(pl, dt) {
    if (pl.dead) return;
    const st = pl.itemState || (pl.itemState = {});

    const metro = pl.stacks('quiet-pendulum');
    if (metro) {
      const M = G.Items.BY['quiet-pendulum'];
      st.calm = (st.calm || 0) + dt;
      const v = Math.min(M.cap * metro, M.step * metro * Math.floor(st.calm / M.every));
      if (v !== (st.metro || 0)) { st.metro = v; rebuild(pl); }
    }
    const reserve = pl.stacks('amber-reserve');
    if (reserve) {
      const B = G.Items.BY['amber-reserve'];
      st.reserveT = Math.max(0, (st.reserveT || 0) - dt);
      if (st.reserveT <= 0 && pl.hp < pl.maxHp * B.below) { pl.heal(pl.maxHp * B.heal, 'item:amber-reserve'); st.reserveT = B.every / reserve; }
    }
    const mint = pl.stacks('mint-phial');
    if (mint) {
      const B = G.Items.BY['mint-phial'];
      st.mintT = (st.mintT ?? B.every / mint) - dt;
      if (st.mintT <= 0) { pl.heal(pl.maxHp * B.heal, 'item:mint-phial'); st.mintT = B.every / mint; }
    }
    const barb = pl.stacks('burr-cape');
    if (barb) {
      st.barbT = (st.barbT || 0) - dt;
      if (st.barbT <= 0) {
        const B = G.Items.BY['burr-cape'];
        st.barbT = B.tick;
        const dmg = B.dps * barb * B.tick;
        for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, B.radius)) if (!e.dead) itemHit(pl, e, dmg, 'burr-cape', '#c9b27a');
      }
    }
    if (st.smokeT > 0) st.smokeT -= dt;
  }

  function itemHit(pl, e, dmg, id, col) {
    e.hurt(dmg, col, e.x - pl.x, e.y - pl.y, 0);
    pl.dmgDealt += dmg;
  }

  function onKill(pl, e) {
    const st = pl.itemState || (pl.itemState = {});
    if (pl.stacks('harvest-shroud')) {
      const R2 = G.Items.BY['harvest-shroud'], v = Math.min(R2.cap, R2.per * Math.floor(pl.kills / R2.kills));
      if (v !== (st.reaper || 0)) { st.reaper = v; rebuild(pl); }
    }
    const blast = (e.burn > 0 && pl.stacks('ash-relay')) ? ['ash-relay', '#ff7b3d'] : (e.slow > 0 && pl.stacks('hail-relay')) ? ['hail-relay', '#8fe3ff'] : null;
    const now = G.Game.st.time;
    if (blast && !(e.blastAt >= now - G.Items.BLAST.lockout)) {           
      const B = G.Items.BY[blast[0]].blast, dmg = B.base + pl.level * B.perLevel, r = B.radius;
      G.FX.ring(e.x, e.y, 6, r, blast[1], 0.35, 4);
      for (const o of G.EnemyMgr.queryCircle(e.x, e.y, r)) if (!o.dead && o !== e) { o.blastAt = now; itemHit(pl, o, dmg, blast[0], blast[1]); }
    }
  }

  function superK(pl, k) { const n = pl.stacks('fracture-key'); return k > 1 && n ? 1 + G.Items.BY['fracture-key'].superDmg * n : 1; }

  return { BASE, weights, rollRarity, pool, roll, add, rebuild, onHurt, onLethal, tick, onKill, superK, itemHit, unlocked, archived };
})();
