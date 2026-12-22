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
    if (!cv) {
      cv = PAINT[type] ? PAINT[type](BIOMES[bi], variant) : landmark(BIOMES[bi],type);
      propCache.set(k, cv);
    }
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

  // Tall scenery uses a 64 x 72 pixel surface with a shared ground anchor.
  // Shaded bands, faceted stone and the final dark outline match the small props.
  function landmark(B,type) {
    const P=Pix(64,72), stone=B.stone.map(c=>pack(c)), moss=B.grass.map(c=>pack(c))
    const [dark,mid,light]=stone, ink=pack(B.detail[0])
    const [bronze,gold,sun]=['#82512a','#e2a640','#ffe699'].map(c=>pack(c))
    const [deep,glow,hot]=({
      plains:['#863833','#d76038','#ffe49a'], tides:['#125877','#22c9cb','#b5fff1'],
      bog:['#562e73','#b676eb','#ffdcff'], peaks:['#9b261c','#ff571e','#ffcf53'],
      wilds:['#14704f','#4cdd83','#dcff95']
    })[B.id].map(c=>pack(c))
    const dot=(x,y,c)=>P.set(Math.round(x),Math.round(y),c)
    function rect(x,y,w,h,c){
      for(let i=0;i<w;i++) for(let j=0;j<h;j++) dot(x+i,y+j,c)
    }
    function stroke(x,y,u,v,c,r=0) {
      const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)))
      for(let i=0;i<=n;i++){
        const a=Math.round(x+(u-x)*i/n),b=Math.round(y+(v-y)*i/n)
        if(r) disc(P,a,b,r,()=>c)
        else dot(a,b,c)
      }
    }
    function oval(x,y,w,h,c){
      for(let j=-h;j<=h;j++){
        const r=Math.round(w*Math.sqrt(1-(j/h)**2))
        rect(x-r,y+j,r*2+1,1,c)
      }
    }
    function spark(x,y,c){
      rect(x-1,y,3,1,c); rect(x,y-2,1,5,c); dot(x,y,hot)
    }
    function slab(x,y,w,h,pal=stone) {
      rect(x-w,y,2*w+1,h,pal[0]); rect(x-w,y,Math.ceil(1.55*w),h-1,pal[1])
      rect(x-w,y,w*2,1,pal[2]); rect(x-w+1,y,1,h-1,pal[2])
      for(let i=0;i<w*h/18;i++){
        const u=x-w+2+Math.floor(H(i,x,y)*w*1.3),v=y+1+Math.floor(H(i,y,x)*(h-2))
        dot(u,v,i%4?pal[0]:pal[2])
      }
    }
    function vines(x,y,w) {
      for(let i=0;i<w;i+=2){
        const h=2+Math.floor(H(x+i,y,31)*11)
        rect(x+i,y,2,h,moss[0]);rect(x+i,y,1,h-1,moss[1])
        rect(x+i,y-1,2,2,moss[2]); dot(x+i+1,y+h-3,moss[2])
      }
    }
    function rune(x,y,c) {
      for(const s of [-1,1]){
        stroke(x,y-7,x+5*s,y,c);stroke(x+5*s,y,x,y+7,c)
        stroke(x+7*s,y-5,x+4*s,y-2,c)
      }
      rect(x,y-3,1,15,c); spark(x,y,hot)
    }
    const metal=[bronze,gold,sun]
    switch(type){
      case 'obelisk':
        slab(32,61,19,6);slab(32,56,15,5)
        for(let y=4;y<56;y++){
          const w=Math.min(y-4,6+(y>>4))
          for(let x=-w;x<=w;x++) dot(32+x,y,y<12?x<1?sun:gold:
            x===-w?sun:x<0?light:x<w-1?mid:dark)
        }
        slab(32,13,8,3,metal);slab(32,50,11,5,metal)
        rune(32,28,bronze)
        stroke(24,38,29,41,dark);stroke(29,41,27,46,dark);stroke(27,46,35,49,dark)
        vines(13,62,9)
        break
      case 'arch':
        for(const s of [-1,1]){
          const x=32+19*s
          slab(x,26,6,39);slab(x,60,9,7);slab(x,24,8,5,metal)
          for(const dx of [-3,0,3]) rect(x+dx,30,1,28,dark)
          rect(x-4,30,1,28,light)
        }
        for(let y=-25;y<=0;y++) for(let x=-25;x<=25;x++){
          const d=Math.hypot(x,y),a=Math.atan2(y,x)
          if(d>=13&&d<=25) dot(32+x,27+y,d<15||Math.abs(Math.sin(a*10))<.085?dark:
            d>23?sun:d>21?gold:x<0?light:mid)
        }
        slab(32,4,5,13,metal);oval(32,12,4,4,bronze);spark(32,12,sun)
        vines(6,25,8)
        break
      case 'sheaves':
        for(let i=-9;i<=9;i++){
          const x=32+i*2,y=18+Math.round(H(i,4,0)*16)+Math.abs(i)
          const u=32+Math.round(i*.56)
          stroke(32-i,64,u,48,bronze,1);stroke(32-i,63,u,48,gold)
          stroke(u,48,x,y,gold)
          for(let j=0;j<6;j++){
            const v=x+i*j*.08
            stroke(v,y-j*2,v+(j%2?2:-2),y-j*2-2,i%3?gold:sun,1)
            dot(v-1,y-j*2,sun)
          }
        }
        slab(32,46,7,5,[deep,glow,gold])
        break
      case 'standard':
        slab(24,60,10,6);slab(24,56,6,4,metal)
        rect(22,7,5,49,bronze);rect(23,6,2,49,gold)
        stroke(14,14,55,14,bronze,2);rect(13,12,44,1,sun)
        for(let x=26;x<52;x++){
          const bottom=49-Math.abs(x-39)*.75
          for(let y=16;y<=bottom;y++) dot(x,y,y>bottom-2||x===27||x===50?gold:x%13<5?deep:glow)
        }
        rune(39,28,sun);oval(24,7,4,4,gold);spark(24,7,sun)
        break
      case 'tidegate':
        for(const x of [15,49]){
          slab(x,57,11,9);slab(x,20,7,38);slab(x,16,9,7,metal)
          for(let y=26;y<55;y+=12) slab(x,y,8,4,metal)
          rect(x-4,22,2,35,gold);rect(x+3,22,2,35,bronze)
          oval(x,12,6,6,bronze);oval(x,12,4,4,glow);spark(x,11,hot)
        }
        for(let i=0;i<16;i++){
          const h=Math.floor(5*Math.sin(i*Math.PI/16))
          rect(24+i,23+h,1,3,bronze);dot(24+i,23+h,sun)
          if(i%4===0)rect(24+i,27+h,1,16-i%3*4,gold)
        }
        break
      case 'coral':
        for(let i=-3;i<=3;i++){
          let x=32+i*4,y=60
          const hue=i%2?[pack('#85364c'),pack('#ef7674'),sun]:[deep,glow,hot]
          for(let j=0;j<5-Math.abs(i);j++){
            const u=x+Math.round(i*.8+H(i,j,44)*7-3),v=y-10
            stroke(x,y,u,v,hue[0],4-j*.5);stroke(x-1,y,u-1,v,hue[1],2)
            stroke(u,v,u+6,v-4,hue[1],2);stroke(u+6,v-4,u+6,v-9,hue[1],1)
            spark(u+6,v-9,hue[2]);dot(u-2,v,hue[2])
            x=u;y=v
          }
          spark(x,y,hue[2])
        }
        for(let i=-2;i<=2;i++)slab(32+i*10,55+Math.abs(i)*2,6,7)
        break
      case 'tidepool':
        oval(32,48,30,16,light);oval(32,49,29,14,deep);oval(32,49,25,12,dark)
        oval(32,49,20,9,glow);oval(32,49,19,8,deep);oval(32,49,11,5,dark)
        for(let i=0;i<12;i++){
          const x=32+Math.round(27*Math.cos(i*.524)),y=46+Math.round(14*Math.sin(i*.524))
          if(i%3) slab(x,y,3,4)
          else spark(x,y,hot)
        }
        rect(19,45,9,1,hot);rect(37,52,6,1,glow);spark(30,39,hot)
        break
      case 'shrine':
        slab(32,58,27,7);slab(32,52,21,7);slab(32,28,17,25)
        rect(23,30,19,22,ink);rune(32,38,glow)
        for(const x of [16,48])slab(x,24,5,31)
        for(let i=0;i<5;i++)slab(32,25-i*4,24-i*4,5)
        vines(8,26,15);vines(39,25,13);vines(26,10,9);vines(14,53,16)
        for(let i=0;i<9;i++) rect(7+i*6,61+i%3*2,7,1,i%2?deep:light)
        break
      case 'lantern':
        slab(20,55,8,11);slab(20,8,3,48)
        stroke(20,31,38,13,mid,2);slab(32,10,20,4)
        rect(44,14,1,11,gold);vines(13,11,12)
        for(let i=0;i<5;i++)slab(44,23+i*2,2+i*2,3)
        rect(36,33,17,16,deep);oval(44,40,6,8,glow);oval(44,40,3,6,hot)
        for(const x of [35,39,49,53])rect(x,32,1,18,dark)
        slab(44,49,10,4);spark(44,56,glow)
        break
      case 'roots': case 'heartwood': {
        const lush=type==='heartwood'
        for(const s of [-1,1]){
          for(let i=0;i<5;i++){
            const x=32+s*(17+i),y=46+i
            stroke(x,y,x+s*(7-i*3),64-i%2*4,mid,4-i*.5)
            stroke(x-2,y,x+s*(7-i*3),62-i%2*4,light)
          }
          for(let i=0;i<7;i++){
            const x=32+s*(14+i),u=32+s*(17+i)
            stroke(x,52,u,29,mid,4)
            stroke(u,29,32+s*(7+i),14,mid,4)
            stroke(x-1,51,u-1,29,i%2?light:dark)
            stroke(u-1,29,32+s*(7+i),14,i%2?light:dark)
          }
          stroke(32+s*21,31,32+s*28,21,mid,2);stroke(32+s*28,21,32+s*26,13,light)
          if(lush){
            for(let i=0;i<6;i++){
              const x=32+s*i*4,y=12+Math.floor(i*i*.55)
              disc(P,x,y,8,(u,v)=>moss[v>y+2?0:H(u>>1,v>>1,4)<.3?2:1])
            }
            vines(28+s*13,20,9)
          } else {
            stroke(32+s*10,16,32+s*14,5,mid,2)
            stroke(32+s*9,16,32+s*4,24,light)
            vines(29+s*17,32,6)
          }
        }
        if(lush) rune(32,14,hot)
        else for(let i=0;i<6;i++)spark(21+i*4,56-i%3*3,glow)
        break
      }
      case 'vent':
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          let x=32,y=47
          for(let j=0;j<5;j++){
            const u=x+5*Math.cos(a)+H(i,j,6)*4-2,v=y+4*Math.sin(a)+H(j,i,2)*4-2
            stroke(x,y,u,v,deep,2);stroke(x,y,u,v,glow)
            x=u;y=v
          }
        }
        for(let i=0;i<7;i++)oval(32,49-i*2,23-i*2,8,i%3?mid:dark)
        oval(32,36,12,5,glow);oval(32,35,9,3,hot)
        for(let i=-3;i<=3;i++){
          const y=10+Math.round(H(i,0,17)*16)
          stroke(32+i*2,35,32+i*3,y,glow,1);spark(32+i*3,y-4,hot)
        }
        break
      case 'cairn':
        for(let i=0;i<6;i++){
          const x=32+(i%2?2:-2),y=58-i*9,w=24-i*3
          slab(x,y,w,8);slab(x,y-2,w-3,4)
          rect(x-w+3,y+7,w,1,deep);rect(x-7,y+7,9,1,glow)
          stroke(x+2,y-2,x-1,y+4,dark)
        }
        spark(34,7,hot)
        break
      case 'obsidian':
        for(const i of [-1,1,0]){
          const h=i===0?56:i===1?41:31
          for(let j=0;j<h;j++){
            const x=32+i*(13+Math.floor(j/3)),w=Math.min(10,Math.floor((h-j)*.5))
            rect(x-w,63-j,w*2+1,1,dark);rect(x-w,63-j,w,1,mid)
            dot(x-w,63-j,j%4?light:glow)
            if(j<h*.7) rect(x-2+Math.round(Math.sin(j*.42)*2),63-j,2,1,j%5?glow:hot)
          }
        }
        break
      case 'runestone':
        slab(32,58,22,8);slab(32,13,16,46);slab(32,8,12,8)
        rect(21,17,21,37,dark);rect(22,18,19,35,ink)
        rune(32,29,glow);rune(32,42,deep)
        vines(16,15,9);vines(35,9,10);vines(13,57,14);vines(39,56,14)
        break
      case 'mushrooms':
        oval(32,49,28,15,moss[0]);oval(32,49,24,12,deep);oval(32,49,21,10,moss[0])
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,x=32+Math.round(24*Math.cos(a)),y=49+Math.round(12*Math.sin(a)),h=i%3?7:14
          rect(x-1,y-h,3,h,light);rect(x-1,y-h,1,h,hot)
          oval(x,y-h,h*.45,4,deep);oval(x,y-h-2,h*.45,3,glow)
          rect(x-2,y-h-4,3,2,hot);dot(x+2,y-h-2,hot)
        }
        spark(30,44,hot);spark(39,26,glow)
        break
      default: throw Error('Unknown landmark '+type)
    }
    outline(P,ink)
    return P.canvas()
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
