// Ground art samples the same positions and timers as the hit tests. No
// persistent particles, independent animations or draws per unit of distance.
G.TrialArt=(()=>{
  const pi=Math.PI,tau=2*pi,ink='#17132b',white='#fff9dd',lime='#ceff56',green='#62ffd1',
    lilac='#e2afff',foam='#bbffff',gold='#ffcf56',red='#ff6b47'
  function stroke(c,color,w) {c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function ring(c,x,y,r,col,w=3,fill,from=0,to=tau) {
    c.beginPath();c.arc(x,y,r,from,to)
    if(fill) {c.fillStyle=fill;c.fill()}
    stroke(c,col,w)
  }
  function line(c,x,y,u,v,col,w=3) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);stroke(c,col,w)
  }
  function arrow(c,x,y,a,col,r=10) {
    c.save();c.translate(x,y);c.rotate(a)
    c.beginPath();c.moveTo(r,0);c.lineTo(-r,r*.73);c.lineTo(-r*.42,0);c.lineTo(-r,-r*.73)
    c.closePath();stroke(c,ink,4);c.fillStyle=col;c.fill()
    c.restore()
  }
  // Chunky stepped silhouette so the tiny halves still have distinct eyes.
  function ooze(c,o) {
    const t=G.Settings.get('reduceMotion')?0:G.Game.st.time
    c.save();c.translate(Math.round(o.x),Math.round(o.y))
    const s=o.scale*3
    c.scale(s,s)
    c.fillStyle='#1613299c';c.fillRect(-8,-1,16,3)
    const rise=Math.round(Math.sin(t*5+o.x*.01))
    c.translate(0,rise)
    for(const [col,x,y,w,h] of [
      [ink,-9,-6,18,6],[ink,-7,-10,14,11],[ink,-4,-12,9,5],
      ['#346624',-8,-5,16,4],['#62ba22',-6,-9,12,8],['#91e921',-3,-11,7,9],
      [lime,-4,-9,7,6],[white,-3,-10,3,2],[lime,-7,-5,2,2],
      [ink,-2,-6,2,3],[ink,3,-6,2,3],[ink,0,-3,3,1]
    ]) {c.fillStyle=o.flash>0 && !G.Settings.get('reduceMotion')?white:col;c.fillRect(x,y,w,h)}
    c.restore()
    if(o.hp<o.maxHp) o.drawHealth(c,0)
  }
  function rune(c,x,y,i,on) {
    c.save();c.translate(x,y);c.rotate(i*pi/2)
    c.beginPath();c.rect(-17,-17,34,34)
    c.fillStyle=on?'#9e3022':ink;c.fill()
    stroke(c,on?white:gold,3)
    arrow(c,0,0,0,on?white:gold,11)
    c.restore()
  }
  function collapse(c,e,k,y) {
    c.save()
    if(e.dex===224) {
      for(let j=-2;j<=2;j++) {
        const v=(k*2+Math.abs(j)*.2)%1
        line(c,j*12,y*(1-v),j*12,y*(1-v)+17,lime,7)
      }
      c.scale(1,.25)
      ring(c,0,0,15+124*k,lime,3,'#85d715ab')
    } else if(e.dex===225) {
      for(let i=-2;i<=1;i++) {
        const x=(i+.5)*56
        c.beginPath();c.moveTo(x,y-k*126)
        c.quadraticCurveTo(x+44,y-k*150,x-11,y+47-k*137)
        stroke(c,white,4)
      }
      c.translate(90,-143*(1-k));c.rotate(k*pi/2)
      ring(c,-50,0,50,lilac,13,null,-1.6,1.57)
      line(c,-50,-50,-160,-50,gold,8)
    } else if(e.dex===226) {
      c.scale(1,.38)
      for(let i=0;i<3;i++) ring(c,0,0,(144-i*33)*(1-k),foam,5)
    } else {
      const tilt=(1-Math.min(1,k*3))*.54
      line(c,-76,y-tilt*76,76,y+tilt*76,gold,6)
      for(const s of [-1,1]) {
        line(c,76*s,y+tilt*76*s,76*s,y+tilt*76*s+36,white,3)
        line(c,76*s-21,y+tilt*76*s+36,76*s+21,y+tilt*76*s+36,gold,9)
      }
      for(let i=0;i<4;i++) rune(c,(i-1.5)*(35+k*76),y-85+240*k*k,i,true)
    }
    c.restore()
  }
  return {collapse,ooze}
})()
