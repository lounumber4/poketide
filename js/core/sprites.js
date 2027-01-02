/* Local sprite-sheet rendering. sheets live at assets/creatures/{dex}/{Anim}.png with generated geometry in G.SPRITE_META. Columns are frames and rows are one or eight directions, ordered Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft. Every animation uses its own frame size but shares a ground anchor, keeping the entity's feet stable when animations change. */
G.Sprites = (() => {
  /* World units per art pixel; sprites and tiles share this scale. */
  const PX = 2;
  const sheets = new Map();          // "dex/Anim[/s]" -> {img, ready, failed}

  function meta(dex) { return G.SPRITE_META[dex] || null; }
  // A boss and an ordinary creature can share a species, but never a sheet lease.
  function bossKey(dex) {
    const key = 'boss-' + dex;
    return meta(key) ? key : dex;
  }

  /* Whether the artwork visibly floats; hovering creatures cross rocks and water. */
  function hovers(dex) { const m = meta(dex); return !!(m && m.hv); }

  /* Cache a white source-in version of each sheet for damage flashes. Reusing it is much cheaper than applying ctx.filter during every enemy draw. */
  const whites = new WeakMap(), golds = new WeakMap(), brine = new WeakMap();
  function white(img, cache=whites) {
    let c = cache.get(img);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = cache===golds?'#ffda52':cache===brine?'#31d8e6':'#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    cache.set(img, c);
    return c;
  }

  /* Fog silhouettes reuse a black sheet while preserving the source alpha. Weak keys
     let unloaded images and their derived canvases be collected together. */
  const blacks = new WeakMap();
  function black(img) {
    let c = blacks.get(img);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#000000';
    x.fillRect(0, 0, c.width, c.height);
    blacks.set(img, c);
    return c;
  }

  /* Whether a local foil sprite variant exists. */
  function hasFoil(dex) { const m = meta(dex); return !!(m && m.sh); }

  /* Animations available for the selected form. */
  function has(m, anim, foil) {
    return !!m.a[anim] && !(foil && m.sm && m.sm.includes(anim));
  }

  function animName(dex, anim, foil = false) {
    const m = meta(dex);
    if (!m) return null;
    foil = foil && !!m.sh;
    if (has(m, anim, foil)) return anim;
    return has(m, 'Idle', foil) ? 'Idle' : 'Walk';
  }

  /* Animation geometry, including rare foil-specific differences. */
  function animMeta(dex, anim, foil = false) {
    const m = meta(dex);
    if (!m) return null;
    const name = animName(dex, anim, foil);
    if (foil && m.sh && m.sa && m.sa[name]) return m.sa[name];
    return m.a[name] || null;
  }

  // Bound cache admission, not browser/GPU memory or caller-owned images.
  // Reserve32 slots for direct draws; preload must not consume the entire cache.
  const MAX_SHEETS = 200, PRELOAD_SHEETS = 168, IDLE_MS = 20000;
  // Explicit host scopes own active resources separately from the reusable cache.
  const borrowed = new Map();
  const MAX_BORROWED = 512, NORMAL_BORROWED = 480, MAX_PENDING = 64, NORMAL_PENDING = 48;
  const MAX_SCOPE_SHEETS = 8;
  const MAX_LEASES = 2048, NORMAL_LEASES = 1984;
  let leaseCount = 0;
  function pendingCount() { return [...borrowed.values()].filter(s => !s.ready && !s.failed).length; }
  function releaseBorrowed(s) {
    if (s.owners.size || borrowed.get(s.key) !== s) return;
    // A hung request keeps its bounded slot until load/error; releasing a scope must
    // not permit unlimited detached downloads by repeatedly opening new scopes.
    if (!s.ready && !s.failed) return;
    borrowed.delete(s.key);
    if (sheets.size < MAX_SHEETS) { s.at = Date.now(); s.used = false; sheets.set(s.key, s); }
  }
  function makeSheet(dex, name, foil, key, now, used) {
    const s = { key, dex, name, foil, ready: false, failed: false, img: new Image(), tries: 0, retryAt: 0,
      at: now, used, owners: new Set(), src: `assets/creatures/${dex}/${foil ? 's/' : ''}${name}.png` };
    s.img.onload = () => { s.ready = true; s.failed = false; releaseBorrowed(s); };
    s.img.onerror = () => {
      s.failed = true; s.retryAt = performance.now() + 1000 * Math.min(8, 2 ** s.tries++);
      releaseBorrowed(s);
    };
    return s;
  }

  /* One scope per host consumer. Close it on scene/UI/entity teardown; release old
     raw-sheet records when the view changes. No global scope registry retains hosts. */
  function createScope({ critical = false } = {}) {
    const owner = {}, held = new Set();
    let closed = false;
    function acquire(dex, anim, foil = false) {
      if (closed) return null;
      const m = meta(dex), name = animName(dex, anim, foil);
      if (!name) return null;
      foil = foil && !!m.sh;
      const key = dex + '/' + name + (foil ? '/s' : '');
      let s = borrowed.get(key);
      if (s && held.has(s)) return retry(s);
      if (held.size >= MAX_SCOPE_SHEETS) return null;
      if (leaseCount >= (critical ? MAX_LEASES : NORMAL_LEASES)) return null;
      if (!s) {
        if (borrowed.size >= (critical ? MAX_BORROWED : NORMAL_BORROWED)) return null;
        s = sheets.get(key);
        if (!s && pendingCount() >= (critical ? MAX_PENDING : NORMAL_PENDING)) return null;
        if (s && !s.ready && !s.failed && pendingCount() >= (critical ? MAX_PENDING : NORMAL_PENDING)) return null;
        if (s) sheets.delete(key);
        else s = makeSheet(dex, name, foil, key, Date.now(), true);
        borrowed.set(key, s);
      }
      s.owners.add(owner); held.add(s); leaseCount++;
      if (!s.img.src) s.img.src = s.src;
      return retry(s);
    }
    function retry(s) {
      if (s.failed && performance.now() > s.retryAt &&
          pendingCount() < (critical ? MAX_PENDING : NORMAL_PENDING)) {
        s.failed = false; s.img.src = s.src + '?r=' + s.tries;
      }
      return s;
    }
    function release(s) {
      if (!held.delete(s)) return;
      s.owners.delete(owner); leaseCount--; releaseBorrowed(s);
    }
    return { sheet: acquire, release,
      close() { if (closed) return; closed = true; for (const s of [...held]) release(s); },
      get size() { return held.size; }, get closed() { return closed; } };
  }
  function evict(now, limit, preloading) {
    const old = [...sheets].filter(([, s]) => (s.ready || s.failed) &&
      (now - s.at > IDLE_MS || (!preloading && !s.used)))
      .sort((a, b) => Number(a[1].used) - Number(b[1].used) || a[1].at - b[1].at);
    const drop = old.slice(0, Math.max(sheets.size - Math.floor(limit * 0.75), 0));
    for (const [k] of drop) {
      // Callers may retain a sheet or a derived canvas. Drop cache ownership only.
      sheets.delete(k);
    }
  }

  function sheet(dex, anim, foil = false, preloading = false) {
    const m = meta(dex);
    foil = foil && !!(m && m.sh);
    const name = animName(dex, anim, foil);
    if (!name) return null;
    const k = dex + '/' + name + (foil ? '/s' : '');
    // Legacy callers can read an already scoped resource without taking ownership.
    const active = borrowed.get(k);
    if (active) return active;
    let s = sheets.get(k);
    const now = Date.now();
    if (s) {
      if (!preloading) { s.at = now; s.used = true; }
      // Retry interrupted downloads later.
      if (s.failed && performance.now() > s.retryAt) { s.failed = false; s.img.src = s.src + '?r=' + s.tries; }
      return s;
    }
    const limit = preloading ? PRELOAD_SHEETS : MAX_SHEETS;
    if (sheets.size >= limit) evict(now, limit, preloading);
    // Keep recent and in-flight sheets stable; saturation uses the existing fallback.
    if (sheets.size >= limit) return null;
    s = makeSheet(dex, name, foil, k, now, !preloading);
    sheets.set(k, s);
    s.img.src = s.src;
    return s;
  }

  // Creature portraits are 40px, champions and boss variants use 96px.
  // A missing foil portrait falls back to the normal one.
  const portraits = new Map();
  let fallback;
  function silhouette() {
    if (fallback) return fallback;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 40;
    const c = cv.getContext('2d');
    c.fillStyle = '#354563';
    for (const box of [[6,6,5,10],[29,6,5,10],[10,10,20,18],[5,27,30,10]]) c.fillRect(...box);
    c.fillStyle = '#99cbea';
    c.fillRect(13,18,4,4);
    c.fillRect(23,18,4,4);
    return fallback = cv.toDataURL();
  }
  function portraitSrc(dex, foil = false) {
    const m = meta(dex);
    if (!m || m.portrait === false) return silhouette();
    return `assets/creatures/${dex}/${foil && m && m.sh ? 's/' : ''}portrait.png`;
  }
  function portrait(dex, foil = false) {
    const k = dex + (foil ? '/s' : '');
    let p = portraits.get(k);
    if (p) return p;
    p = { ready: false, failed: false, img: new Image() };
    p.img.onload = () => { p.ready = true; };
    p.img.onerror = () => {
      if (foil && hasFoil(dex) && !p.fellBack) { p.fellBack = true; p.img.src = portraitSrc(dex, false); }
      else {
        p.failed = true;
        p.img.onerror = null;
        p.img.src = silhouette();
      }
    };
    p.img.src = portraitSrc(dex, foil);
    portraits.set(k, p);
    return p;
  }

  const ANIMS = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'];

  /* Preload every animation for the supplied species. */
  /* onProgress(f) (1.1a, optional) gets the share of sheets settled, 0..1, while waiting. */
  function preload(dexes, timeout = 8000, foil = false, onProgress = null) {
    const hs = [];
    for (const d of dexes) for (const a of ANIMS) { const s = sheet(d, a, foil, true); if (s) hs.push(s); }
    return new Promise(res => {
      const t0 = Date.now();
      (function check() {
        const done = hs.filter(h => h.ready || h.failed).length;
        if (onProgress) { try { onProgress(hs.length ? done / hs.length : 1); } catch (e) { /* Display only. */ } }
        if (done === hs.length || Date.now() - t0 > timeout) return res();
        setTimeout(check, 50);
      })();
    });
  }

  /* Map a screen-space angle from atan2 to one of eight direction rows. */
  function dirFromAngle(a) {
    return ((Math.round((Math.PI / 2 - a) / (Math.PI / 4)) % 8) + 8) % 8;
  }

  /* Approximate collision radius derived from sprite dimensions. */
  function bodyRadius(dex, scale = 1) {
    const m = animMeta(dex, 'Idle');
    // Padding for a cast must not enlarge the collision radius.
    const w = meta(dex)?.bodySize ?? m?.w ?? 32;
    return G.U.clamp(w * 0.22, 5, 26) * PX * scale;
  }

  /* Approximate visual height for health bars and damage numbers. */
  function bodyHeight(dex, scale = 1) {
    const m = animMeta(dex, 'Idle');
    return (meta(dex)?.bodyHeight ?? m?.ay ?? 24) * PX * scale;
  }

  /* Draw an elliptical foot shadow using the sprite's ShadowSize metadata. */
  function drawShadow(ctx, dex, x, y, scale = 1) {
    const m = meta(dex);
    const s = m ? m.s : 1;
    const rx = [5, 8, 12][G.U.clamp(s, 0, 2)] * PX * scale;
    const dusk = G.Game?.st?.plains?.weights[1] || 0;
    if (dusk > .01) {
      ctx.beginPath();
      ctx.ellipse(x - rx * dusk, y + rx * .38 * dusk, rx * (1 + dusk * 1.45), rx * .46, -.32, 0, 6.2832);
      ctx.fillStyle = 'rgba(28,14,43,' + (.59 * dusk * G.Settings.get('effectOpacity')) + ')';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.42, 0, 0, 6.2832);
    ctx.fill();
  }

  // ---------------- Animator ----------------

  /* Animate a creature. loop selects a continuous Idle/Walk background without restarting it; play overlays a one-shot Attack/Shoot/Hurt animation until it finishes. */
  class Animator {
    constructor(dex, scale = 1, foil = false, scope = null) {
      this.scope = scope;
      this.borrowedSheets = new Set();
      this.dex = dex;
      this.foil = foil && hasFoil(dex);
      this.scale = scale;
      this.base = 'Idle';
      this.cur = 'Idle';
      this.frame = 0;
      this.t = 0;              // Elapsed time inside the frame, measured in sixtieths of a second.
      this.speed = 1;
      this.once = false;
      this.hold = false;       // Hold the final Faint frame.
      this.done = false;
      this.dir = 0;
      this.lastFlip = false;
      // Sheets load on first draw; preload all run sprites
      // to prevent flicker when the first attack begins.
    }

    loop(anim, speed = 1) {
      this.base = anim;
      if (!this.once && this.cur !== anim) this._start(anim, false);
      if (!this.once) this.speed = speed;
    }

    /** opts: { speed, hold } */
    play(anim, opts = {}) {
      this._start(anim, true);
      this.speed = opts.speed || 1;
      this.hold = !!opts.hold;
    }

    /* Whether a one-shot animation is still playing. */
    busy() { return this.once && !this.done; }

    // World geometry stays in the original units, even for double-resolution art.
    get drawScale() { return this.scale / (meta(this.dex)?.density ?? 1); }

    // Host teardown for a scoped Animator. Legacy Animators own no module lease.
    dispose() {
      if (this.scope) this.scope.close();
      this.borrowedSheets.clear();
    }

    /* Current animation progress from0 to1. */
    progress() {
      const m = animMeta(this.dex, this.cur, this.foil);
      if (!m) return 1;
      let total = 0, before = 0;
      for (let i = 0; i < m.n; i++) { if (i < this.frame) before += m.d[i]; total += m.d[i]; }
      return total ? (before + this.t) / total : 1;
    }

    _start(anim, once) {
      this.cur = animName(this.dex, anim, this.foil) || 'Idle';
      this.frame = 0; this.t = 0;
      this.once = once; this.done = false;
    }

    update(dt) {
      const m = animMeta(this.dex, this.cur, this.foil);
      if (!m || this.done) return;
      this.t += dt * 60 * this.speed;
      while (this.t >= m.d[this.frame]) {
        this.t -= m.d[this.frame];
        this.frame++;
        if (this.frame >= m.n) {
          if (this.once) {
            if (this.hold) { this.frame = m.n - 1; this.done = true; return; }
            // Return to the background animation.
            this._start(this.base, false);
            this.speed = 1;
            return;
          }
          this.frame = 0;
        }
      }
    }

    /* Draw with feet at x,y; options include flash, alpha and a fog silhouette. */
    draw(ctx, x, y, opts = {}) {
      const requested = new Set();
      const getSheet = (anim) => {
        const s = this.scope ? this.scope.sheet(this.dex, anim, this.foil) : sheet(this.dex, anim, this.foil);
        if (s && this.scope) requested.add(s);
        return s;
      };
      const action = opts.pose?.sample != null && this.cur !== 'Faint' ? 'Attack' : this.cur;
      let m = animMeta(this.dex, action, this.foil);
      let s = getSheet(action);
      const current = s;
      if (!s || !s.ready) {
        // Use an already loaded Idle sheet while the requested animation loads.
        const idle = getSheet('Idle');
        if (idle && idle.ready) { s = idle; m = animMeta(this.dex, 'Idle', this.foil); }
        else if (this.scope) {
          // Keep the last ready frame while both the new action and Idle are pending.
          const previous = [...this.borrowedSheets].find(record => record.ready);
          if (previous) { s = previous; m = animMeta(s.dex, s.name, s.foil); requested.add(s); }
        }
      }
      if (this.scope) {
        for (const previous of this.borrowedSheets) if (!requested.has(previous)) this.scope.release(previous);
        this.borrowedSheets = requested;
      }
      const skipFlash = s?.name === 'Hurt' && this.frame === 0 && G.Settings.get('reduceMotion');
      let frame = s === current ? (skipFlash ? 1 : this.frame) : 0;
      if (m && s === current && action === 'Attack' && opts.pose?.sample != null) {
        let time = opts.pose.sample * m.d.reduce((sum, v) => sum + v, 0);
        frame = 0;
        while (frame < m.n - 1 && time >= m.d[frame]) time -= m.d[frame++];
      }
      if (!m || !s || !s.ready) {
        // Fallback sphere when an asset is missing.
        const k = PX * this.scale;
        ctx.fillStyle = opts.silhouette ? '#000000' : (opts.color || '#6b7a94');
        ctx.beginPath(); ctx.arc(x, y - 12 * k, 8 * k, 0, 6.2832); ctx.fill();
        return;
      }
      // Direction zero and four preserve the last horizontal facing.
      const dir = opts.pose?.dir ?? this.dir;
      if (dir !== 0 && dir !== 4) this.lastFlip = dir > 4;
      const flipX = m.r === 1 && meta(this.dex).fl !== 0 && this.lastFlip;
      const row = Math.min(dir, m.r - 1);
      const alpha = opts.alpha == null ? 1 : opts.alpha;
      if (alpha <= 0) return;
      const sx = Math.min(frame, m.n - 1) * m.w, sy = row * m.h;
      // Transform the foot anchor once for colour, silhouette and both flash layers.
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (opts.pose) {
        const {sx, sy, lean, recoil} = opts.pose;
        ctx.translate(recoil, 0);
        ctx.rotate(lean);
        ctx.scale(sx, sy);
      }
      if (flipX) ctx.scale(-1, 1);
      const k = PX * this.drawScale;
      const dx = -m.ax * k, dy = -m.ay * k;
      const prev = ctx.globalAlpha;
      if (opts.sink > 0) {
        // The feet stay at the collision point. Lower every sprite layer
        // through that plane, retaining a narrow wash below the surface.
        const sink = Math.round(opts.sink), wash = Math.min(sink, Math.ceil(k*5));
        ctx.translate(0,sink);
        ctx.save();
        ctx.beginPath(); ctx.rect(dx,-sink,m.w*k,wash); ctx.clip();
        ctx.globalAlpha = prev*alpha*.32;
        ctx.drawImage(s.img,sx,sy,m.w,m.h,dx,dy,m.w*k,m.h*k);
        ctx.globalAlpha = prev*alpha*.42;
        ctx.drawImage(white(s.img,brine),sx,sy,m.w,m.h,dx,dy,m.w*k,m.h*k);
        ctx.restore();
        ctx.beginPath(); ctx.rect(dx-3,dy-3,m.w*k+6,-dy-sink+3); ctx.clip();
      }
      if (alpha < 1) ctx.globalAlpha = prev * alpha;
      if (opts.gold) {
        const gold = white(s.img, golds);
        for (let u=-2; u<=2; u+=2) for (let v=-2; v<=2; v+=2)
          if (u || v) ctx.drawImage(gold, sx, sy, m.w, m.h, dx+u, dy+v, m.w*k, m.h*k);
      }
      if (opts.silhouette) {
        ctx.drawImage(black(s.img), sx, sy, m.w, m.h, dx, dy, m.w * k, m.h * k);
      } else {
        // Show the authored recoil or collapse. Only overlay a flash on a
        // fallback pose while an action is loading or has been interrupted.
        const flash = opts.flash && s.name !== 'Hurt' && s.name !== 'Faint' && !G.Settings.get('reduceMotion');
        if (!flash || opts.softFlash) ctx.drawImage(s.img, sx, sy, m.w, m.h, dx, dy, m.w * k, m.h * k);
        // A rising cast tint follows the exact sprite alpha, including the
        // waterline clip. Reuse the elite and water masks on crowded frames.
        if (opts.pose?.heat && !flash) {
          ctx.globalAlpha = prev * alpha * opts.pose.heat;
          ctx.drawImage(white(s.img, opts.pose.cold ? brine : golds), sx, sy, m.w, m.h, dx, dy, m.w * k, m.h * k);
        }
        if (flash) {
          if (opts.softFlash) ctx.globalAlpha = prev * alpha * (opts.pose ? 0.28 : 0.55);
          ctx.drawImage(white(s.img), sx, sy, m.w, m.h, dx, dy, m.w * k, m.h * k);
        }
      }
      ctx.restore();
    }
  }

  return { PX, meta, bossKey, hasFoil, hovers, white, black, animMeta, sheet, createScope, portrait, portraitSrc, preload, dirFromAngle, bodyRadius, bodyHeight,
           get resources() { return { cached: sheets.size, borrowed: borrowed.size, pendingBorrowed: pendingCount(), leases: leaseCount }; },
           drawShadow, Animator, ANIMS, get sheetCount() { return sheets.size; } };
})();
