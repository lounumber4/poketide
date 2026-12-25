// Temporary cover uses the same 32-unit foot grid as walking, dashes and
// blinks. A roller is pushable, never a solid tile. No edits to Routes.
G.Cairns=(()=>{
  const tile=n=>Math.floor(n/32)*32+16
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const field=()=>G.Game.st.cairns??={walls:[],roller:null}
  function blocked(x,y) {
    const walls=G.Game?.st?.cairns?.walls
    return !!walls?.some(w=>Math.abs(tile(x)-w.x)<w.rx && Math.abs(tile(y)-w.y)<w.ry)
  }
  // Require an entire open ring around EACH solid rectangle, corners
  // included. Any old four-neighbour path through the footprint can be
  // rerouted around that ring. Recheck at impact, after earlier casts.
  function clearRing(w,p) {
    for(let i=-w.rx-16;i<=w.rx+16;i+=32) for(let j=-w.ry-16;j<=w.ry+16;j+=32) {
      const x=w.x+i,y=w.y+j
      if(!p && Math.abs(i)<w.rx && Math.abs(j)<w.ry) continue
      if(!G.World.floor(x,y)) return false
      if(p && Math.abs(i)<w.rx && Math.abs(j)<w.ry &&
        (Math.hypot(p.x-x,p.y-y)<p.r+32 || (field().roller && dist({x,y},field().roller)<50))) return false
    }
    return true
  }
  function plan(e,p,a) {
    const vertical=Math.abs(Math.cos(a))>=Math.abs(Math.sin(a))
    const x=tile(p.x),y=tile(p.y)
    const walls=[]
    // Two short offset ridges with a wide break down the middle.
    for(const side of [-1,1]) {
      const u=side*128,v=side*64
      const w={x:x+(vertical?v:u),y:y+(vertical?u:v),rx:vertical?16:48,ry:vertical?48:16}
      if(clearRing(w,p)) walls.push(w)
    }
    return walls
  }
  function lift(e,w,p) {
    const s=field()
    if(s.walls.length>=4 || !clearRing(w,p)) return false
    s.walls.push({...w,owner:e,left:6})
    return true
  }
  function roll(e,q,a,speed) {
    const s=field()
    if(s.roller || !G.World.floor(q.x,q.y)) return
    s.roller={x:q.x,y:q.y,a,owner:e,r:24,left:6,speed,hot:speed>0}
  }
  function push(r,a) {
    r.hot=false
    r.speed=360
    r.a=a
    G.Audio.rite(222,'stone')
  }
  function cover(shot) {
    const s=G.Game.st.cairns
    if(!s) return false
    const r=s.roller
    if(r && dist(shot,r)<r.r+shot.r) {
      if(shot.friendly && !shot.orb) push(r,Math.atan2(shot.vy,shot.vx))
      return !shot.orb
    }
    return !shot.friendly && blocked(shot.x,shot.y)
  }
  function tick(e,p,dt) {
    const s=field()
    s.walls=s.walls.filter(w=>w.owner!==e || ((w.left-=dt)>0 && clearRing(w)))
    const r=s.roller
    if(!r || r.owner!==e) return
    if((r.left-=dt)<=0) {s.roller=null;return}
    if(dist(p,r)<r.r+p.r) {
      if(r.hot) G.BossCombat.strike(e,p,e.damage*.72,'push')
      push(r,Math.atan2(r.y-p.y,r.x-p.x))
    }
    const n=Math.ceil(r.speed*dt/8)
    for(let i=0;i<n;i++) {
      const x=r.x+Math.cos(r.a)*r.speed*dt/n,y=r.y+Math.sin(r.a)*r.speed*dt/n
      const w=s.walls.find(w=>Math.abs(x-w.x)<w.rx+18 && Math.abs(y-w.y)<w.ry+18)
      if(w) {
        s.walls.splice(s.walls.indexOf(w),1)
        s.roller=null
        w.owner.interruptRoot=true
        G.FX.callout(w.x,w.y-54,'BREACH','#ccff9a')
        G.Audio.rite(222,'break')
        return
      }
      if(!G.World.floor(x,y)) {r.speed=0;r.hot=false;break}
      r.x=x;r.y=y
    }
    r.speed=Math.max(0,r.speed-115*dt)
    if(!r.speed) r.hot=false
  }
  function dismiss(e) {
    const s=G.Game.st.cairns
    if(!s) return
    s.walls=s.walls.filter(w=>w.owner!==e)
    if(s.roller?.owner===e) s.roller=null
  }
  function patterns({mark,step}) {
    return {
      ridgeRise(e,p,a) {
        const walls=plan(e,p,a)
        for(const w of walls) mark(e,w,36,{rite:'ridge',wind:1.6,duration:0,w,a})
        if(!walls.length) mark(e,p,48,{wind:1.6,effect:'fissure'})
      },
      rootStone(e,p) {
        const w=field().walls.find(w=>w.owner===e)
        mark(e,w||p,49,{rite:'root',wind:1.3,duration:0,w})
      },
      screeRun(e,p,a) {
        mark(e,step(e,a,70),24,{rite:'scree',wind:1.2,duration:0,a,to:step(e,a,470)})
      }
    }
  }
  function fire(e,p,f) {
    const s=field()
    if(f.rite==='ridge') {
      if(lift(e,f.w,p)) {
        const q={x:(f.x+p.x)*.5,y:(f.y+p.y)*.5}
        roll(e,q,f.a,0)
      }
    } else if(f.rite==='scree') {
      if(s.roller?.owner===e) s.roller=null
      roll(e,f,f.a,300)
    } else if(e.interruptRoot || (f.w && !s.walls.includes(f.w))) {
      e.interruptRoot=false
      G.FX.callout(f.x,f.y-48,'STILLED','#bdff86')
    } else if(f.w) {
      const a=G.BossRites.recruit(e,f,'sentinels',110,e.maxHp*.028,88,1.65)
      if(a) {
        s.walls.splice(s.walls.indexOf(f.w),1)
        a.stoneLife=6
      }
    } else if(dist(p,f)<=p.r+f.r) G.BossCombat.strike(e,p,e.damage*.78,'push')
  }
  return {plan,lift,roll,blocked,cover,tick,dismiss,patterns,fire}
})()
