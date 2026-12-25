// A fixed camera keeps the whole dueling ground in view, including both
// fighters at opposite edges. The markings are paint, never collision tiles.
G.ArenaFloor=(()=>{
  function viewport(width,height) {
    const scale=Math.min(width/580,height/656)
    return {w:Math.round(width/scale),h:Math.round(height/scale)}
  }
  function bounds({w,h}) {
    return {x:Math.min(440,Math.floor(w*.448)),y:Math.min(380,Math.floor(h*.30))}
  }
  function contain(unit,bounds) {
    const x=unit.x,y=unit.y
    for(const axis of ['x','y']) {
      const edge=bounds[axis]-(unit.r||0)
      unit[axis]=G.U.clamp(unit[axis],-edge,edge)
    }
    return unit.x!==x || unit.y!==y
  }
  function draw(c,a,x,y,w,h) {
    const {x:rx,y:ry}=a.bounds
    const ink=G.U.TYPE_COLOR[a.plane.color.toLowerCase()]
    c.save()
    const shade=c.createRadialGradient(0,0,ry*.4,0,0,Math.hypot(rx,ry)*1.28)
    shade.addColorStop(0,'#120e2000')
    shade.addColorStop(.75,'#130c2033')
    shade.addColorStop(1,'#090513dc')
    c.fillStyle=shade
    c.fillRect(x,y,w,h)
    c.beginPath()
    c.rect(x,y,w,h)
    c.roundRect(-rx,-ry,2*rx,2*ry,24)
    c.fillStyle='#100b1db0'
    c.fill('evenodd')
    function line(color,width=1.5) {
      c.strokeStyle=color
      c.lineWidth=width
      c.stroke()
    }
    for(const gap of [7,0]) {
      c.beginPath()
      c.roundRect(-rx-gap,-ry-gap,2*(rx+gap),2*(ry+gap),24+gap)
      line('#180f20a8',gap?3:6)
      line(gap?ink+'99':'#ffe6a3bf',gap?1.5:2)
    }
    function diamond(r,t) {
      c.beginPath()
      c.moveTo(-r,0);c.lineTo(0,-t);c.lineTo(r,0);c.lineTo(0,t);c.closePath()
    }
    for(const sign of [-1,1]) for(const side of [0,1]) {
      c.save()
      c.translate(side?sign*rx:0,side?0:sign*ry)
      if(side) c.rotate(Math.PI/2)
      diamond(34,12)
      c.fillStyle='#1d1228'
      c.fill();line('#ffe8ae',2)
      diamond(13,6)
      c.fillStyle=ink;c.fill()
      for(const d of [-46,46]) c.fillRect(d-2,-2,5,5)
      c.restore()
    }
    c.globalAlpha=.29
    for(const radius of [89,96,121]) {
      c.beginPath()
      c.arc(0,0,radius,0,Math.PI*2)
      line('#fff2bc',radius===89?3:1.5)
    }
    for(let i=0;i<16;i++) {
      c.rotate(Math.PI/8)
      c.save()
      c.translate(0,108)
      diamond(i%4?4:8,i%4?7:26)
      c.fillStyle='#fff1c0';c.fill()
      c.restore()
    }
    diamond(58,58);line('#fff2bc',2)
    c.beginPath()
    for(let i=0;i<16;i++) {
      const r=i%2?13:i%4?33:64,t=i*Math.PI/8
      c.lineTo(r*Math.cos(t),r*Math.sin(t))
    }
    c.closePath();c.fill()
    c.restore()
  }
  return {draw,viewport,bounds,contain}
})()
