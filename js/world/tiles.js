/* Procedural pixel-art world tiles. Draw at 16 art pixels per tile using ImageData, then scale by G.Sprites.PX without smoothing. Autotiling samples all eight neighbors for walls, corners and shoreline foam. */
G.Tiles = (() => {
  const T = 16;                       // Art pixels per tile.

  // All ground and scenery colours are compiled from the plane contract.
  const REGION_BIOMES = {};
  const BIOMES = G.Regions.ALL.map((r, index) => {
    REGION_BIOMES[r.id] = index;
    const {stone, grass, water, detail} = r.terrain;
    return {
      id:r.id, floor:r.floor, dirt:r.dirt, prop:r.prop, grass, stone, detail,
      speck:detail[0], light:detail[1], wallTop:[stone[1], r.dirt[1], stone[2]],
      wallLight:detail[2], wallEdge:stone[0], wallFace:[r.floor[2], stone[1]],
      wallFaceDark:detail[0], liq:water[1], liqDeep:water[0], foam:water[2], shore:stone[0]
    };
  });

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
    const C = {id:B.id};
    for (const k of ['floor', 'dirt', 'wallTop', 'wallFace', 'detail', 'grass'])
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
        // Group light and shadow into patches that run across tile edges.
        const band = H((gx+(gy>>1)) >> 4, gy >> 3, 11) * .74 + H(gx>>2,gy>>2,12) * .46;
        let col = pal[Math.min(pal.length - 1, Math.floor(band * pal.length / 1.2))];
        const r = H(gx, gy, 13);
        if (r < 0.018) col = C.speck;
        else if (r > 0.993) col = C.light;
        if(C.id==='wilds' && !dirt && H((gx+gy)>>5,gy>>4,42)>.82){
          const fleck=H(gx>>2,gy>>1,43);
          if(fleck>.42)col=fleck>.92?C.grass[1]:C.light;
        }
        // Staggered masonry, and veins of heat split by basalt.
        if (C.id==='plains' && dirt) {
          const joint=(gx+((gy>>3)&1)*7)&15;
          if (!(gy&7) || joint===0) col=C.floor[2];
          else if ((gy&7)===1 || joint===1) col=C.light;
        }
        if (C.id==='peaks' && H(tx,ty,19)<.17) {
          const gap=x-((y>>1)+Math.floor(H(tx,gy>>1,28)*3)+2);
          if (gap===0) col=r<.45?C.detail[2]:C.light;
          else if (Math.abs(gap)===1) col=C.speck;
        }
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

    const d=H(tx,ty,14);
    const dx=ox+4+Math.floor(H(tx,ty,15)*8), dy=oy+4+Math.floor(H(tx,ty,16)*8);
    if(d<.12 && C.id==='tides' && !dirt){
      for(let y=-3;y<=3;y++)for(let x=-4;x<=4;x++){
        const r=x*x+2*y*y;
        if(r<=18)P.set(dx+x,dy+y,r>11?C.light:y===-1?C.liqLight:C.liqDeep);
      }
      P.set(dx-2,dy-1,C.foam);
      P.set(dx-1,dy-1,C.foam);
    } else if (d<.22 && (C.id==='tides'||C.id==='bog')) {
      // Wet rock reflects horizontal streaks of sky. Mist lies lower over mud.
      const length=C.id==='bog'?8:5;
      for(let i=0;i<length;i++) P.set(dx-4+i,dy,C.light);
      P.set(dx-1,dy-2,C.dirt[1]);
      P.set(dx,dy-2,C.dirt[1]);
    } else if(d<.2 && !dirt && C.id==='wilds') {
      for(let i=-4;i<5;i++) {
        const v=dy+Math.round(2*Math.sin(i*.6));
        P.set(dx+i,v,C.speck);
        P.set(dx+i,v-1,C.grass[1]);
      }
      P.set(dx,dy-2,C.grass[2]);
    } else if (d<.16) {
      P.set(dx,dy,C.light);
      P.set(dx+1,dy,C.light);
      P.set(dx,dy+1,C.speck);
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
          // A few facets carry the light. Keep the interior quiet behind flyers.
          const face=H((gx+((gy>>2)&1)*3)>>3,gy>>2,23);
          col=C.wallTop[face<.38?0:face<.94?1:2];
          if ((gy&3)===0 && H(gx>>2,gy,25)<.16) col=C.wallLight;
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
    tree(B, variant) {
      const P=Pix(32,40), stone=B.stone.map(c=>pack(c)), moss=B.grass.map(c=>pack(c));
      const edge=pack(B.detail[0]), glint=pack(B.detail[2]);
      if (B.prop==='ruin') {
        // Broken fluted pillar, angled fracture, stepped plinth.
        for(let x=8;x<24;x++){
          const top=5+variant*8+Math.floor((x-8)/2)+Math.floor(H(x,0,1)*4);
          for(let y=top;y<34;y++) {
            const shade=x>19?0:x%4===1?2:x%4===0?0:1;
            P.set(x,y,y===top?glint:stone[shade]);
          }
        }
        for(let y=32;y<38;y++) for(let x=6-(y>>2)+8;x<26+(y>>2)-8;x++)
          P.set(x,y,stone[y%3===2?2:y%3===1?0:1]);
        for(let i=0;i<9;i++) P.set(16+(i>>1)+i%2,13+i,edge);
      } else if (B.prop==='reef'||B.prop==='basalt') {
        const hot=B.prop==='basalt';
        for(const [start,h,w] of [[7,17,5],[16,hot?34:24,6],[24,13,5]]){
          for(let y=0;y<h;y++){
            const centre=start+Math.floor((variant?1:-1)*y/7);
            const width=Math.min(w,Math.floor((h-y)*.7));
            for(let x=-width;x<=width;x++) {
              const seam=hot&&x===1+Math.round(Math.sin(y*.7))&&y<h*.7;
              P.set(centre+x,37-y,seam?glint:stone[x===-width?2:x<0?1:0]);
            }
          }
        }
        if(!hot){
          for(let x=2;x<30;x++) if(x%7) P.set(x,36-(x%3===0?0:2),glint);
          for(const x of [6,10,22,25])for(let i=0;i<8;i++){
            const u=x+Math.round(Math.sin(i*.65));
            P.set(u,33-i,moss[2]);
            if(i===4||i===6)P.set(u+1,33-i,glint);
          }
        }
      } else {
        const roots=B.prop==='tree';
        function branch(x,y,u,v,width) {
          const n=Math.max(Math.abs(u-x),Math.abs(v-y));
          for(let i=0;i<=n;i++){
            const t=i/n, k=Math.floor(width*(1-t*.7));
            disc(P,Math.round(x+t*(u-x)),Math.round(y+t*(v-y)),k+.25,
              (a,b)=>stone[a<x+t*(u-x)?2:(a+b)%3?1:0]);
          }
        }
        branch(16,32,variant?18:12,9,5);
        for(const sign of [-1,1]){
          branch(16,29,16+sign*13,37,3);
          const h=sign===1?13:18;
          branch(15,23,16+sign*10,h,3);
          branch(16+sign*10,h,16+sign*8,h-9,2);
          branch(16+sign*9,h,16+sign*14,h-5,1);
          branch(15,13,16+sign*4,3,2);
          if(roots) for(let i=0;i<4;i++)
            disc(P,16+sign*(3+i*2),7+i*3+variant,5,(x,y)=>moss[H(x>>1,y>>1,4)<.22?2:x%6?1:0]);
        }
        if(!roots) {
          for(let y=27;y<38;y++) for(let x=4;x<12;x++)
            if(y>29||Math.abs(x-8)<3) P.set(x,y,stone[x===4||y===27?2:1]);
          for(let i=-2;i<=2;i++) {P.set(8+i,31,edge);P.set(8,32+i,edge);}
        }
      }
      outline(P,edge);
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
            if(B.id==='plains' && b%3===1 && k>.75)P.set(x+1,y,Gc[2]);
            if (i < hgt * 0.45) P.set(x + 1, y, k < 0.15 ? dark : Gc[0]);
          }
        }
      }
      outline(P, dark);
      return P.canvas();
    },

  };
  return { T, REGION_BIOMES, paintChunk, propSprite };
})();
