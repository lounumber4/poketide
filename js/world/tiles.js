/* Procedural pixel-art world tiles. Draw at 16 art pixels per tile using ImageData, then scale by G.Sprites.PX without smoothing. Autotiling samples all eight neighbors for walls, corners and shoreline foam. */
G.Tiles = (() => {
  const T = 16;                       // Art pixels per tile.

  const BIOMES = [
    { liquid: 'water',
      floor: ['#3e7a39', '#44813d', '#397134'], dirt: ['#7d6742', '#735e3b', '#86704a'],
      speck: '#2f5f2b', light: '#5f9d50', flowers: ['#f4d65c', '#f39ac0', '#eef2ff'],
      wallTop: ['#5d6e49', '#677a50', '#566544'], wallLight: '#88a06e', wallEdge: '#26301f',
      wallFace: ['#3e4934', '#363f2d'], wallFaceDark: '#232a1d',
      liq: '#3b7fc6', liqDeep: '#2c64a6', foam: '#b3defa', shore: '#2b5b2a',
      prop: 'tree', leaf: ['#235a2b', '#2f7535', '#45943f', '#64b252'], trunk: ['#5b3b22', '#7a5130'],
      rock: ['#5e6670', '#7f8893', '#a1aab4'], grass: ['#2f6b2c', '#4c9a3f', '#7cc45a'] },
    { liquid: 'water',
      floor: ['#4d5778', '#535e81', '#47506f'], dirt: ['#3c4462', '#424a69', '#37405b'],
      speck: '#3b4363', light: '#6a78a4', flowers: ['#8fe3ff', '#c9a6ff', '#7ef0d0'],
      wallTop: ['#5f5089', '#695996', '#56497d'], wallLight: '#a08ddc', wallEdge: '#1f1934',
      wallFace: ['#3f3463', '#382e59'], wallFaceDark: '#221c3a',
      liq: '#2a9cab', liqDeep: '#1d7c8a', foam: '#aaf4f7', shore: '#33405e',
      prop: 'crystal', leaf: ['#5ad1e8', '#8fe7f5', '#c8f7ff', '#ffffff'], trunk: ['#3a4a78', '#4e64a0'],
      rock: ['#555d79', '#737c9c', '#959fc0'], grass: ['#3d5c8a', '#5a86c0', '#8ab8ee'] },
    { liquid: 'lava',
      floor: ['#5b4537', '#644c3c', '#533f32'], dirt: ['#403530', '#473b34', '#392f2b'],
      speck: '#47362b', light: '#806452', flowers: ['#ff8d3d', '#ffc45e', '#e06a4a'],
      wallTop: ['#3c3634', '#443d3a', '#35302e'], wallLight: '#625752', wallEdge: '#141110',
      wallFace: ['#2b2624', '#25201f'], wallFaceDark: '#151211',
      liq: '#e45a1f', liqDeep: '#b9401a', foam: '#ffd46a', shore: '#3a2a22',
      prop: 'dead', leaf: ['#4a3a30', '#5e4a3c', '#6f5a49', '#806a58'], trunk: ['#3a2e27', '#52423a'],
      rock: ['#4e4642', '#6a605b', '#877c76'], grass: ['#6b4a2a', '#94693a', '#c4914e'] },
  ];
  const REGION_BIOMES={};
  for(const r of G.Regions?.ALL||[]){
    REGION_BIOMES[r.id]=BIOMES.length;
    BIOMES.push({...BIOMES[r.shape==='rivers'?1:r.shape==='crater'?2:0],name:r.name,liquid:'water',floor:r.floor,dirt:r.dirt,prop:r.prop,speck:r.floor[2],light:r.floor[1],shore:r.floor[2],
      ...(r.shape==='snow'?{leaf:['#284f4b','#3c7167','#6c9b8e','#e2f0f2'],grass:['#899fae','#b5cad6','#e2edf4'],wallTop:['#a1b2c0','#bacbd7','#90a4b5'],wallFace:['#718698','#63798d']}:{}),
      ...(['ruins','streets','courts'].includes(r.shape)?{wallTop:['#8c9090','#a3a49c','#7c8082'],wallFace:['#656e73','#576169'],rock:['#737b80','#919a9e','#b7c2c5']}:{}),
      ...(r.shape==='garden'?{wallTop:['#376d36','#45813c','#2d5f2c'],wallFace:['#2b512c','#244729'],flowers:['#ff8abd','#fff1a6','#b8a1ff']}:{}),
      ...(r.shape==='coast'?{liq:'#29a7bb',liqDeep:'#188498',foam:'#d3f7ed',leaf:['#23734b','#2c9453','#50b861','#88d97a']}:{}),
      ...(r.shape==='crater'?{leaf:['#a0c8de','#c4dfee','#e2f2ff','#ffffff'],wallTop:['#aa9f9b','#c4b5ac','#9c8f89'],wallFace:['#8c7f7b','#786f6d']}:{}),
      ...(r.shape==='streets'?{liq:'#426986',liqDeep:'#335570',foam:'#a1bfd0'}:{})});
  }

  // Color and pixel helpers.

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // Pack little-endian ABGR for Uint32Array writes.
  function pack(hex, a = 255) {
    const [r, g, b] = rgb(hex);
    return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  /* Blend two hex colors and return the packed result. */
  function mixPack(h1, h2, t) {
    const a = rgb(h1), b = rgb(h2);
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
  }

  /* Pixel surface: set(x,y,color), then canvas() when complete. */
  function Pix(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const img = c.createImageData(w, h);
    const buf = new Uint32Array(img.data.buffer);
    return {
      w, h,
      set(x, y, col) { if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = col; },
      get(x, y) { return buf[y * w + x]; },
      canvas() { c.putImageData(img, 0, 0); return cv; }
    };
  }

  const H = (x, y, s) => G.U.hash(x, y, s);

  // Floor chunk.

  /* Draw an n-by-n tile chunk. at(tx,ty) returns global floor, wall or liquid terrain, allowing autotiling across chunk boundaries. */
  /* Pixel-resolution dirt mask with an extra row above for edge detection. Sample noise every four pixels and interpolate, reducing evaluations by roughly thirty times. */
  function* dirtMask(gx0, gy0, W, field, seed) {
    const S = 4, gw = W / S + 3;
    const grid = new Float32Array(gw * gw);
    for (let j = 0; j < gw; j++) {
      for (let i = 0; i < gw; i++)
        grid[j * gw + i] = field(gx0 + (i - 1) * S, gy0 + (j - 1) * S);
      yield;
    }
    const mask = new Uint8Array(W * (W + 1));
    for (let y = -1; y < W; y++) {
      const fy = (y + S) / S, j = Math.floor(fy), v = fy - j;
      for (let x = 0; x < W; x++) {
        const fx = (x + S) / S, i = Math.floor(fx), u = fx - i;
        const a = grid[j * gw + i], b = grid[j * gw + i + 1];
        const c = grid[(j + 1) * gw + i], d = grid[(j + 1) * gw + i + 1];
        let val = (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
        val += (H((gx0 + x) >> 1, (gy0 + y) >> 1, seed + 9) - 0.5) * 0.05;
        mask[(y + 1) * W + x] = val > 0.64 ? 1 : 0;
      }
      yield;
    }
    // dirtAt(x,y) uses chunk-local coordinates; y may be -1.
    return (x, y) => mask[(y + 1) * W + x] === 1;
  }

  function paintChunk(cx, cy, n, at, dirtField, bi, seed = 0) {
    const steps = paintChunkSteps(cx, cy, n, at, dirtField, bi, seed);
    let next;
    do { next = steps.next(); } while (!next.done);
    return next.value;
  }

  /* Yield between noise rows and tiles; the synchronous API drains identical steps. */
  function* paintChunkSteps(cx, cy, n, at, dirtField, bi, seed = 0) {
    const B = BIOMES[bi];
    const P = Pix(n * T, n * T);
    const C = {};
    for (const k of ['floor', 'dirt', 'wallTop', 'wallFace', 'flowers', 'grass'])
      C[k] = B[k].map(h => pack(h));
    for (const k of ['speck', 'light', 'wallLight', 'wallEdge', 'wallFaceDark', 'liq', 'liqDeep', 'foam', 'shore'])
      C[k] = pack(B[k]);
    C.liqLight = mixPack(B.liq, B.foam, 0.28);

    const tx0 = cx * n, ty0 = cy * n;
    const dirtAt = yield* dirtMask(tx0 * T, ty0 * T, n * T, dirtField, seed);

    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const tx = tx0 + i, ty = ty0 + j;
        const ox = i * T, oy = j * T;
        const kind = at(tx, ty);

        // Base floor remains visible through rounded wall corners.
        paintFloor(P, C, ox, oy, tx, ty, dirtAt, at);

        if (kind === 'wall') paintWall(P, C, ox, oy, tx, ty, at);
        else if (kind === 'liquid') paintLiquid(P, C, ox, oy, tx, ty, at);
        yield;
      }
    }
    return P.canvas();
  }

  function paintFloor(P, C, ox, oy, tx, ty, dirtAt, at) {
    let dirtCount = 0;
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const gx = tx * T + x, gy = ty * T + y;
        const lx = ox + x, ly = oy + y;           // Chunk-local coordinates.
        const dirt = dirtAt(lx, ly);
        if (dirt) dirtCount++;
        const pal = dirt ? C.dirt : C.floor;
        // Smooth noise shading with per-pixel dithering.
        const band = H(gx >> 3, gy >> 3, 11) * 0.7 + H(gx, gy, 12) * 0.5;
        let col = pal[Math.min(pal.length - 1, Math.floor(band * pal.length / 1.2))];
        const r = H(gx, gy, 13);
        if (r < 0.035) col = C.speck;
        else if (r > 0.985) col = C.light;
        // Dirt edge: dark upper lip and grass overlap below.
        if (dirt && !dirtAt(lx, ly - 1)) col = C.speck;
        else if (!dirt && dirtAt(lx, ly - 1) && r < 0.5) col = C.light;
        P.set(ox + x, oy + y, col);
      }
    }
    const dirt = dirtCount > T * T / 2;
    // Contact shadow below walls immediately to the north.
    if (at(tx, ty - 1) === 'wall') {
      for (let x = 0; x < T; x++) { P.set(ox + x, oy, C.wallFaceDark); if ((x + ty) % 2) P.set(ox + x, oy + 1, C.speck); }
    }

    // Small details: bush, pebble or flower.
    const d = H(tx, ty, 14);
    const dx = ox + 3 + Math.floor(H(tx, ty, 15) * 10), dy = oy + 4 + Math.floor(H(tx, ty, 16) * 9);
    if (dirt) {
      if (d < 0.22) { P.set(dx, dy, C.light); P.set(dx + 1, dy, C.light); P.set(dx, dy + 1, C.speck); P.set(dx + 1, dy + 1, C.speck); }
      return;
    }
    if (d < 0.18) {                         // Bush.
      P.set(dx, dy, C.light); P.set(dx - 1, dy - 1, C.light); P.set(dx + 1, dy - 1, C.light);
      P.set(dx, dy - 2, C.light); P.set(dx, dy + 1, C.speck);
    } else if (d < 0.26) {                  // Flower.
      const fc = C.flowers[Math.floor(H(tx, ty, 17) * C.flowers.length)];
      P.set(dx, dy - 1, fc); P.set(dx - 1, dy, fc); P.set(dx + 1, dy, fc); P.set(dx, dy + 1, fc);
      P.set(dx, dy, C.light);
    } else if (d < 0.32) {                  // Pebble.
      P.set(dx, dy, C.light); P.set(dx + 1, dy, C.light); P.set(dx, dy + 1, C.speck); P.set(dx + 1, dy + 1, C.speck);
    }
  }

  function paintWall(P, C, ox, oy, tx, ty, at) {
    const W = (x, y) => at(x, y) === 'wall';
    const n = W(tx, ty - 1), s = W(tx, ty + 1), w = W(tx - 1, ty), e = W(tx + 1, ty);
    const FACE = s ? 0 : 6;                 // Visible rows of the front face.

    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        // Rounded outer corners expose the floor.
        if (!n && !w && x + y < 3) continue;
        if (!n && !e && (T - 1 - x) + y < 3) continue;
        if (!s && !w && x + (T - 1 - y) < 2) continue;
        if (!s && !e && (T - 1 - x) + (T - 1 - y) < 2) continue;

        const gx = tx * T + x, gy = ty * T + y;
        let col;
        if (y >= T - FACE) {
          // Front face with vertical grain and a dark base.
          const fy = y - (T - FACE);
          col = C.wallFace[(x + (H(gx, 0, 21) < 0.5 ? 0 : 1)) % 3 === 0 ? 1 : 0];
          if (fy === 0) col = C.wallEdge;
          else if (y === T - 1) col = C.wallFaceDark;
          else if (H(gx, gy, 22) < 0.08) col = C.wallFaceDark;
        } else {
          // Dithered top surface.
          col = C.wallTop[Math.floor(H(gx >> 1, gy >> 1, 23) * 2.2 + H(gx, gy, 24) * 0.8) % C.wallTop.length];
          if (H(gx, gy, 25) < 0.05) col = C.wallLight;
          // Edges: highlight the north and outline the sides.
          if (!n && y === 0) col = C.wallEdge;
          else if (!n && y === 1) col = C.wallLight;
          if (!w && x === 0) col = C.wallEdge;
          if (!e && x === T - 1) col = C.wallEdge;
        }
        P.set(ox + x, oy + y, col);
      }
    }
  }

  function paintLiquid(P, C, ox, oy, tx, ty, at) {
    const L = (x, y) => at(x, y) === 'liquid';
    const n = L(tx, ty - 1), s = L(tx, ty + 1), w = L(tx - 1, ty), e = L(tx + 1, ty);
    const nw = L(tx - 1, ty - 1), ne = L(tx + 1, ty - 1), sw = L(tx - 1, ty + 1), se = L(tx + 1, ty + 1);
    const BIG = 99;

    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        // Rounded outer corners expose the underlying floor.
        if (!n && !w && x + y < 3) continue;
        if (!n && !e && (T - 1 - x) + y < 3) continue;
        if (!s && !w && x + (T - 1 - y) < 3) continue;
        if (!s && !e && (T - 1 - x) + (T - 1 - y) < 3) continue;

        // Distance to shoreline inside the tile, including inner corners.
        let d = Math.min(n ? BIG : y, s ? BIG : T - 1 - y, w ? BIG : x, e ? BIG : T - 1 - x);
        if (n && w && !nw) d = Math.min(d, Math.hypot(x, y) - 0.5);
        if (n && e && !ne) d = Math.min(d, Math.hypot(T - 1 - x, y) - 0.5);
        if (s && w && !sw) d = Math.min(d, Math.hypot(x, T - 1 - y) - 0.5);
        if (s && e && !se) d = Math.min(d, Math.hypot(T - 1 - x, T - 1 - y) - 0.5);

        const gx = tx * T + x, gy = ty * T + y;
        const r = H(gx, gy, 31);
        let col;
        if (d < 1) col = C.shore;                       // Dirt lip.
        else if (d < 2) col = C.foam;                   // Foam.
        else if (d < 4) col = C.liqLight;               // Shallow water.
        else if (d < 6) col = r < 0.5 ? C.liq : C.liqLight;
        else col = d < 8 && r < 0.5 ? C.liq : C.liqDeep;
        if (d >= 6 && d < BIG && r < 0.08) col = C.liq;

        // Sparse waves drawn as three-pixel horizontal lines.
        if (d >= 3 && H(gx >> 2, gy, 33) < 0.045 && (gx & 3) !== 3) col = C.liqLight;
        if (d >= 3 && H(gx, gy, 34) < 0.004) col = C.foam;
        P.set(ox + x, oy + y, col);
      }
    }
  }

  // Scenery sprites.

  const propCache = new Map();          // biome/type/variant -> canvas.

  function propSprite(bi, type, variant = 0) {
    const k = bi + '/' + type + '/' + variant;
    let cv = propCache.get(k);
    if (!cv) { cv = PAINT[type](BIOMES[bi], variant); propCache.set(k, cv); }
    return cv;
  }

  function disc(P, cx, cy, r, colFn) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r) { const c = colFn(x, y, d / r); if (c != null) P.set(x, y, c); }
      }
  }

  function outline(P, col) {
    // One-pixel outline around opaque pixels.
    const marks = [];
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      if (P.get(x, y) >>> 24) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
        const xx = x + a, yy = y + b;
        return xx >= 0 && yy >= 0 && xx < P.w && yy < P.h && (P.get(xx, yy) >>> 24);
      });
      if (near) marks.push([x, y]);
    }
    for (const [x, y] of marks) P.set(x, y, col);
  }

  const PAINT = {
    tree(B) {
      const P = Pix(30, 40);
      const L = B.leaf.map(h => pack(h)), Tr = B.trunk.map(h => pack(h));
      const edge = pack('#14200f');
      if (B.prop === 'crystal') return PAINT.crystal(B);
      if (B.prop === 'dead') return PAINT.deadtree(B);
      if(['pine','palm','ruin','lamp','topiary'].includes(B.prop))return PAINT.regional(B);
      for (let y = 26; y < 38; y++) for (let x = 13; x < 18; x++) P.set(x, y, Tr[x === 13 || x === 17 ? 0 : 1]);
      P.set(12, 37, Tr[0]); P.set(18, 37, Tr[0]); P.set(11, 38, Tr[0]); P.set(19, 38, Tr[0]);
      const blobs = [[15, 20, 10], [9, 16, 7], [21, 16, 7], [15, 10, 8], [10, 23, 6], [20, 23, 6]];
      for (const [bx, by, br] of blobs) {
        disc(P, bx, by, br, (x, y, d) => {
          // Upper-left lighting.
          const lit = ((x - bx) * -0.6 + (y - by) * -0.8) / br;
          const idx = lit > 0.45 ? 3 : lit > 0.05 ? 2 : lit > -0.45 ? 1 : 0;
          return (H(x, y, 41) < 0.12 && idx > 0) ? L[idx - 1] : L[idx];
        });
      }
      outline(P, edge);
      return P.canvas();
    },

    regional(B){
      const P=Pix(30,40),L=B.leaf.map(h=>pack(h)),D=B.trunk.map(h=>pack(h)),stone=B.rock.map(h=>pack(h));
      for(let y=22;y<38;y++)for(let x=13;x<17;x++)P.set(x,y,D[x%2]);
      if(B.prop==='pine'){
        for(let tier=0;tier<3;tier++)for(let y=0;y<13;y++)for(let x=-y/1.7;x<=y/1.7;x++)P.set(Math.round(15+x),3+tier*8+y,L[y<3?3:x<0?2:0]);
      }else if(B.prop==='palm'){
        for(let y=9;y<37;y++)for(let x=13;x<17;x++)P.set(x+Math.floor((37-y)/10),y,D[x%2]);
        for(let a=0;a<6;a++)for(let d=0;d<14;d++)for(let w=-1;w<=1;w++)P.set(Math.round(16+Math.cos(a*Math.PI/3)*d),Math.round(10+Math.sin(a*Math.PI/3)*d*.45+d*d*.025+w),L[a%3+1]);
      }else if(B.prop==='topiary'){
        for(let y=7;y<27;y++)for(let x=5;x<25;x++)if(Math.abs(x-15)+Math.abs(y-17)<17)P.set(x,y,L[x<12?2:y<12?3:0]);
      }else if(B.prop==='lamp'){
        for(let y=10;y<36;y++)for(let x=14;x<17;x++)P.set(x,y,stone[0]);
        for(let y=4;y<12;y++)for(let x=10;x<21;x++)P.set(x,y,pack(y===4||x===10||x===20?'#334052':'#f8e5a5'));
      }else{
        for(let y=8;y<37;y++)for(let x=7;x<23;x++)P.set(x,y,stone[(x%5===0||y%8===0)?0:1]);
        for(let y=7;y<11;y++)for(let x=4;x<26;x++)P.set(x,y,stone[2]);
        for(let x=5;x<25;x++)P.set(x,37,stone[0]);
      }
      outline(P,pack('#27383d'));return P.canvas();
    },
    crystal(B) {
      const P = Pix(26, 40);
      const L = B.leaf.map(h => pack(h)), D = B.trunk.map(h => pack(h));
      const spires = [[13, 2, 5, 38], [7, 14, 4, 38], [19, 12, 4, 38]];
      for (const [cx, top, half, bot] of spires) {
        for (let y = top; y <= bot; y++) {
          const t = Math.min(1, (y - top) / 8);
          const hw = Math.round(half * t);
          for (let x = cx - hw; x <= cx + hw; x++) {
            const side = x < cx ? (x === cx - hw ? 3 : 2) : x === cx ? 1 : 0;
            P.set(x, y, side >= 2 ? L[side] : y > bot - 4 ? D[1] : L[side]);
          }
        }
      }
      outline(P, D[0]);
      return P.canvas();
    },

    deadtree(B) {
      const P = Pix(28, 40);
      const Tr = B.trunk.map(h => pack(h)), L = B.leaf.map(h => pack(h));
      for (let y = 12; y < 38; y++) for (let x = 12; x < 16; x++) P.set(x, y, Tr[x < 14 ? 0 : 1]);
      const branch = (x0, y0, dx, len) => {
        for (let i = 0; i < len; i++) { P.set(x0 + dx * i, y0 - i, L[1]); P.set(x0 + dx * i, y0 - i + 1, L[0]); }
      };
      branch(12, 20, -1, 9); branch(15, 17, 1, 10); branch(13, 13, -1, 7); branch(14, 12, 1, 6);
      outline(P, pack('#0f0b09'));
      return P.canvas();
    },

    goldrock(B, variant) { return PAINT.rock(Object.assign({}, B, { rock: ['#8a6416', '#d1a224', '#ffe27a'] }), variant); },
    rock(B, variant) {
      const P = Pix(22, 17);
      const R = B.rock.map(h => pack(h));
      const shine = pack('#ffffff');
      // Flattened boulder: wide ellipse with a flat base.
      for (let y = 2; y <= 15; y++) for (let x = 1; x <= 20; x++) {
        const nx = (x - 10.5) / 9.5, ny = (y - 9.5) / 7;
        const d = nx * nx + ny * ny + (H(x, y, 61) - 0.5) * 0.08;
        if (d > 1) continue;
        const lit = -nx * 0.55 - ny * 0.85 + (H(x, y, 62) - 0.5) * 0.25;
        let c = R[lit > 0.4 ? 2 : lit > -0.15 ? 1 : 0];
        if (y >= 14) c = R[0];
        P.set(x, y, c);
      }
      // Highlights and texture.
      [[6, 5], [7, 5], [6, 6], [8, 4]].forEach(([x, y]) => P.set(x, y, shine));
      [[13, 8], [14, 9], [9, 11], [16, 11], [11, 7]].forEach(([x, y]) => P.set(x, y, R[0]));
      // Cracks on the damaged variant.
      if (variant === 1) {
        const dark = pack('#1b1d22');
        [[9, 4], [10, 5], [10, 6], [11, 7], [10, 8], [12, 8], [13, 9], [8, 9], [7, 10]].forEach(([x, y]) => P.set(x, y, dark));
      }
      outline(P, pack('#17191d'));
      return P.canvas();
    },

    grass(B, variant) {
      // Fan-shaped leaf clump with curved leaning leaves.
      // Leaves extend outward with dark bases and light tips; variant one
      // is the wind-sway frame.
      const P = Pix(20, 17);
      const Gc = B.grass.map(h => pack(h));
      const dark = pack(B.speck);
      const sway = variant === 1 ? 1.2 : 0;
      const blades = 11;
      // Draw darker rear leaves before the foreground leaves.
      for (let pass = 0; pass < 2; pass++) {
        for (let b = pass; b < blades; b += 2) {
          const t = b / (blades - 1);                     // Zero at the left, one at the right.
          const x0 = 3 + t * 13 + (H(b, 7, 52) - 0.5) * 2;
          const hgt = 8 + Math.floor(H(b, 3, 51) * 6) + (Math.abs(t - 0.5) < 0.25 ? 3 : 0);
          const lean = (t - 0.5) * 7 + sway * (0.6 + H(b, 1, 53));
          for (let i = 0; i <= hgt; i++) {
            const k = i / hgt;
            const x = Math.round(x0 + lean * k * k);
            const y = 16 - i;
            let c = k > 0.78 ? Gc[2] : k > 0.25 ? Gc[1] : Gc[0];
            if (pass === 0 && k <= 0.78) c = Gc[0];
            P.set(x, y, c);
            if (i < hgt * 0.45) P.set(x + 1, y, k < 0.15 ? dark : Gc[0]);
          }
        }
      }
      outline(P, pack('#0e1d0c'));
      return P.canvas();
    },

    // Interactive props.

    /* Power altar; variant is effect*2 plus one when used. */
  };
  return { T, REGION_BIOMES, paintChunk, propSprite };
})();
