/* Shared projectile list for player shots, enemy shots and orbiting orbs. Orbs are owner-anchored projectiles with a rehit interval. Simulation coordinates remain on the ground plane; draw sprites G.LIFT units above their shadows. */
G.Projectiles = (() => {
  let list = [];
  let nextId = 1;

  function clear() { list = []; }
  function all() { return list; }

  /* Create a player projectile. */
  function spawn(o) {
    const p = Object.assign({
      id: nextId++, x: 0, y: 0, vx: 0, vy: 0,
      dmg: 10, r: 6, life: 1.4, t: 0,
      pierce: 0, hits: null, friendly: true,
      color: '#fff', homing: 0, slow: 0, burn: 0, poison: 0, knock: 0,
      orb: false, rehit: 0.34, hitLog: null
    }, o);
    list.push(p);
    return p;
  }

  /* Create an owner-anchored orb for its active move group. */
  function spawnOrb(o) {
    return spawn(Object.assign({
      orb: true, life: Number.MAX_SAFE_INTEGER, pierce: Number.MAX_SAFE_INTEGER, hitLog: new WeakMap()
    }, o));
  }

  /* Remove one player's or all players' orbs when move state changes. */
  function clearOrbs(owner,id) {
    list = list.filter(p => !p.orb || (owner && p.owner !== owner) || (id && p.m.id !== id));
  }

  function update(elapsed, player, enemies, attackDt=elapsed) {
    const hostileDt=elapsed*G.BossItems.enemyRate(player)
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const dt=p.friendly?elapsed:hostileDt
      p.t += dt;
      if (p.boss?.dead) { list.splice(i, 1); continue; }

      if (p.orb) {
        // Orbit around the owning player.
        const o = p.owner || player;
        p.oa += p.ospeed * attackDt;
        p.x = o.x + Math.cos(p.oa) * p.orad;
        p.y = o.y + Math.sin(p.oa) * p.orad * 0.7;
        continue;
      }

      if (p.t >= p.life) { list.splice(i, 1); continue; }
      if (p.brine) {
        G.Brine.advance(p,dt);
        continue;
      }
      if (p.gravity) {
        const angle=p.oa+p.t*1.85, radius=Math.min(180,p.boss.r+p.t*58);
        p.x=p.boss.x+Math.cos(angle)*radius;
        p.y=p.boss.y+Math.sin(angle)*radius;
        continue;
      }
      if (p.turn) {
        const a=Math.atan2(p.vy,p.vx)+dt*p.turn, speed=Math.hypot(p.vx,p.vy);
        p.vx=Math.cos(a)*speed;
        p.vy=Math.sin(a)*speed;
      }

      // A boomerang reverses after its boom delay and can hit targets again
      // while returning, then disappears on reaching its owner.
      if (p.boom) {
        const o = p.owner || player;
        if (!p.back && p.t >= p.boom) { p.back = true; p.hits = new Set(); }
        if (p.back) {
          const [dx, dy] = G.U.norm(o.x - p.x, o.y - p.y);
          p.vx = G.U.damp(p.vx, dx * p.bsp, 7, dt);
          p.vy = G.U.damp(p.vy, dy * p.bsp, 7, dt);
          if (G.U.dist2(p.x, p.y, o.x, o.y) < (o.r + 8) ** 2) {
            list.splice(i, 1);
            p.onReturn?.(o,p);
            continue;
          }
        }
      }

      // Homing gradually bends velocity toward the nearest enemy.
      if (p.homing > 0 && p.friendly) {
        const tg = nearest(enemies, p.x, p.y, 340,p.hits);
        if (tg) {
          const [dx, dy] = G.U.norm(tg.x - p.x, tg.y - p.y);
          const sp = Math.hypot(p.vx, p.vy);
          p.vx = G.U.damp(p.vx, dx * sp, p.homing, dt);
          p.vy = G.U.damp(p.vy, dy * sp, p.homing, dt);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if(p.vine) {
        const path=p.vine.path,last=path.at(-1);
        if(G.U.dist2(last.x,last.y,p.x,p.y)>24**2) path.push({x:p.x,y:p.y});
      }

    }
  }

  function nearest(enemies, x, y, maxDist, exclude) {
    let best = null, bd = maxDist * maxDist;
    for (const owner of enemies) {
      if(owner.dead || owner.submerged || owner.yielding || (!owner.targets && exclude?.has(owner))) continue
      if(owner.targets) {
        for(const b of owner.targets) {
          if(b.dead || b.ash || exclude?.has(b)) continue
          const d=G.U.dist2(x,y,b.x,b.y)
          if(d<bd) {bd=d;best=b}
        }
        continue
      }
      if(owner.bodies && exclude && owner.bodies.some(b=>exclude.has(b))) continue
      const e=owner.bodies?G.Encounters.closest(owner,x,y):owner
      const d = G.U.dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  return {clear, all, spawn, spawnOrb, clearOrbs, update, nearest};
})();
