G.RunItems = (() => {
  const BASE = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 };
  const hooks = G.Items.hooks;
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
  function canAdd(pl,it) {
    if(!it || (it.owner && it.owner!==pl.dex) || pl.itemState?.claimed?.has(it.id)) return false
    const n=pl.items[it.id]||0
    if(n || !pl.creature?.signature) return n<it.max
    // Keep a socket for the matching relic so an early purchase can't block evolution.
    const reserved=!it.paired && !pl.items[pl.creature.relics[0].id] && !pl.itemState?.releasedPair
    return Object.keys(pl.items).length<(reserved?3:4)
  }

  // Use the fresh-account pool regardless of legacy archive exclusions or purchases.
  function pool(pl) {
    const own=(pl.creature?.relics||[]).map(r=>G.Items.BY[r.id])
    return G.Items.LIST.concat(own).filter(it => !it.locked && canAdd(pl,it) &&
      !(pl.creature?.signature && it.hook==='unripe'));
  }

  function colorWeight(pl, it) {
    const color = pl.creature?.colors?.[0];
    if (!color || color === 'C' || !it.colors?.length || it.colors[0] === 'C') return 1;
    if (!it.colors.includes(color)) return .2;
    return it.colors.length === 1 ? 4 : 2;
  }

  // Use the original slot draw, after rarity and eligibility have been decided.
  function pickIndex(pl, items, roll) {
    const weights = items.map(it => colorWeight(pl, it));
    let left = roll * weights.reduce((sum, w) => sum + w, 0);
    for (let i = 0; i < weights.length - 1; i++) {
      left -= weights[i];
      if (left < 0) return i;
    }
    return weights.length - 1;
  }

  function roll(pl, n, opts = {}) {
    const rng = opts.rng || Math.random;
    // Only relax the ceiling when the entire starter pool is exhausted.
    const available = pool(pl).filter(it => R.indexOf(it.rarity) >= (opts.minTier ?? 0));
    const capped = available.filter(it => R.indexOf(it.rarity) <= (opts.maxTier ?? R.length - 1));
    const ranks = R.map(() => []), out = [];
    for (const it of capped.length ? capped : available) {
      // Check once per menu. Extra slots and rarity fallback cannot bypass this roll.
      if (it.offerChance != null && rng() >= it.offerChance) continue;
      ranks[R.indexOf(it.rarity)].push(it);
    }
    while (out.length < n && ranks.some(list => list.length)) {
      const want = R.indexOf(rollRarity(pl.luck || 0, opts.boost || 0, rng));

      const order = [want];
      for (let d = 1; d < R.length; d++) { if (want - d >= 0) order.push(want - d); if (want + d < R.length) order.push(want + d); }
      for (const ri of order) {
        const list = ranks[ri];
        if (!list.length) continue;
        const index = G.RunItems.pickIndex(pl, list, rng());
        out.push(list.splice(index, 1)[0].id);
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
    if (pl.stacks(hooks.reaper.id)) {
      const r=hooks.reaper;
      st.reaper=Math.min(r.cap, r.per*Math.floor(pl.kills/r.kills));
      g.dmg = (g.dmg || 0) + st.reaper;
    }
    const shell = pl.stacks(hooks.unripe.id) > 0 && canAscend(pl);
    if (shell) g.hpPct = (g.hpPct || 0) + hooks.unripe.hpK;
    pl.armorK = shell ? 1 + hooks.unripe.armorK : 1;
    pl.mods.items = g;
    pl.refreshStats();
  }

  function add(pl, id) {
    const it = G.Items.BY[id];
    if (!canAdd(pl,it)) return false;
    pl.items[id] = (pl.items[id] || 0) + 1;
    // A spent revive leaves inventory, but its acquisition still counts this run.
    if (it.oncePerRun) (pl.itemState.claimed ??= new Set()).add(id);
    if (it.hook === 'levels' && pl === G.Game.player) G.Game.grantLevels(it.levels);
    rebuild(pl);
    return true;
  }

  function sacrifice(pl,id) {
    const it=G.Items.BY[id],state=pl.itemState
    if(!it || !pl.items[id] || Object.keys(pl.items).length!==4) return false
    delete pl.items[id]
    // Voluntarily giving up the pair releases its reserved slot. An earned
    // evolution lives on the move and survives the loss of the relic stats.
    if(it.paired) state.releasedPair=true
    if(it.hook==='calm') state.metro=state.calm=0
    if(it.hook==='reaper') delete state.reaper
    if(it.hook==='restore') delete state.mintT
    if(it.hook==='reserve') delete state.reserveT
    if(it.hook==='barb') delete state.barbT
    // Keep spent one-shot claims and the lethal-hit lockout for this run.
    rebuild(pl)
    return true
  }

  function onHurt(pl, dmg) {
    const st = pl.itemState || (pl.itemState = {});
    st.calm = 0;
    if (st.metro) { st.metro = 0; rebuild(pl); }
    const smoke = pl.stacks(hooks.smoke.id);
    if (smoke && pl.hp > 0 && Math.random() < Math.min(hooks.smoke.cap, hooks.smoke.chance * smoke)) {
      pl.invuln = Math.max(pl.invuln, hooks.smoke.dur);
      st.smokeT = hooks.smoke.dur;
    }
  }

  function onLethal(pl) {
    const st = pl.itemState || (pl.itemState = {});
    const now = G.Game && G.Game.st ? G.Game.st.time : 0;
    const sash = hooks.sash;
    if (pl.stacks(hooks.sash.id) && now - (st.sashAt ?? -1e9) >= sash.every && Math.random() < sash.chance) {
      st.sashAt = now;
      pl.hp = 1; pl.invuln = 1.2;
      say(pl, sash.name, '#ff9a3d');
      return true;
    }

    const opts = G.Items.revives.filter(it => pl.stacks(it.id)).map(it => [it.id, it.revive]);
    if (pl.sanctumRevive > 0) opts.push(['sanctum', 0.5]);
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

    const metro = pl.stacks(hooks.calm.id);
    if (metro) {
      const M = hooks.calm;
      st.calm = (st.calm || 0) + dt;
      const v = Math.min(M.cap * metro, M.step * metro * Math.floor(st.calm / M.every));
      if (v !== (st.metro || 0)) { st.metro = v; rebuild(pl); }
    }
    const reserve = pl.stacks(hooks.reserve.id);
    if (reserve) {
      const B = hooks.reserve;
      st.reserveT = Math.max(0, (st.reserveT || 0) - dt);
      if (st.reserveT <= 0 && pl.hp < pl.maxHp * B.below) { pl.heal(pl.maxHp * B.heal,true); st.reserveT = B.every / reserve; }
    }
    const mint = pl.stacks(hooks.restore.id);
    if (mint) {
      const B = hooks.restore;
      st.mintT = (st.mintT ?? B.every / mint) - dt;
      if (st.mintT <= 0) { pl.heal(pl.maxHp * B.heal,true); st.mintT = B.every / mint; }
    }
    const barb = pl.stacks(hooks.barb.id);
    if (barb) {
      st.barbT = (st.barbT || 0) - dt;
      if (st.barbT <= 0) {
        const B = hooks.barb;
        st.barbT = B.tick;
        const dmg = B.dps * barb * B.tick;
        for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, B.radius)) if (!e.dead) itemHit(pl, e, dmg, hooks.barb.id, '#c9b27a');
      }
    }
    if (st.smokeT > 0) st.smokeT -= dt;
  }

  function itemHit(pl, e, dmg, id, col) {
    e.hurt(dmg, col, e.x - pl.x, e.y - pl.y, 0, {area:id !== 'thorn-helm'});
  }

  function onKill(pl, e) {
    const st = pl.itemState || (pl.itemState = {});
    if (pl.stacks(hooks.reaper.id) && pl.kills % hooks.reaper.kills === 0 && st.reaper<hooks.reaper.cap) rebuild(pl);
    const blast = (e.burn > 0 && pl.stacks(hooks.burnBlast.id)) ? [hooks.burnBlast.id, '#ff7b3d'] : (e.slow > 0 && pl.stacks(hooks.slowBlast.id)) ? [hooks.slowBlast.id, '#8fe3ff'] : null;
    const now = G.Game.st.time;
    if (blast && !(e.blastAt >= now - G.Items.BY[blast[0]].blast.lockout)) {
      const B = G.Items.BY[blast[0]].blast, dmg = B.base + pl.level * B.perLevel, r = B.radius;
      G.FX.ring(e.x, e.y, 6, r, blast[1], 0.35, 4);
      for (const o of G.EnemyMgr.queryCircle(e.x, e.y, r)) if (!o.dead && o !== e) { o.blastAt = now; itemHit(pl, o, dmg, blast[0], blast[1]); }
    }
  }

  function superK(pl, k) { const n = pl.stacks(hooks.superDmg.id); return k > 1 && n ? 1 + hooks.superDmg.superDmg * n : 1; }

  return { BASE, weights, rollRarity, pool, roll, pickIndex, canAdd, add, sacrifice, rebuild, onHurt, onLethal, tick, onKill, superK, itemHit, unlocked, archived };
})();
