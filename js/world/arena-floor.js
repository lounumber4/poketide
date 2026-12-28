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
  function draw(c,a) {
    const {x:rx,y:ry}=a.bounds
    const ink='#c1ab87'
    c.save()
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
    c.restore()
  }
  return {draw,viewport,bounds,contain}
})()
