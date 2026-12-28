// Remains, badges and defeat animation.
G.BossRiteArt=(()=>{
  const tau=2*Math.PI,mint='#7affcf',gold='#ffcc59',ice='#79eaff',ink='#19122b',red='#ff6241'
  const gifts=['#80edff','#ffdb75','#baff83']
  function circle(c,x,y,r,col,w=2,fill,start=0,end=tau) {
    c.beginPath();c.arc(x,y,r,start,end)
    if(fill) {c.fillStyle=fill;c.fill()}
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function star(c,x,y,r,col) {
    c.fillStyle=col
    c.fillRect(x-r,y-2,r*2,4);c.fillRect(x-2,y-r,4,2*r)
    c.fillStyle='#ffffdc';c.fillRect(x-2,y-2,4,4)
  }
  function skull(c,p,active) {
    c.save();c.translate(Math.round(p.x),Math.round(p.y))
    c.globalAlpha*=active?1:.64
    circle(c,0,0,14,active?mint:'#ba9dd6',2,ink)
    for(const s of [-1,1]) {
      c.save();c.rotate(.58*s)
      c.fillStyle=active?mint:'#e5d8ff'
      c.fillRect(-17,-1,34,3)
      for(const x of [-18,15]) c.fillRect(x,-3,4,7)
      c.restore()
    }
    c.fillStyle=ink;c.fillRect(-10,-10,20,17)
    c.fillStyle='#fff0c9';c.fillRect(-7,-8,14,11);c.fillRect(-4,2,8,5)
    c.fillStyle=ink;c.fillRect(-6,-4,5,4);c.fillRect(2,-4,5,4);c.fillRect(-1,4,2,3)
    c.restore()
  }
  function comb(c,p,col,r=19) {
    c.beginPath()
    for(let j=0;j<6;j++) c.lineTo(p.x+Math.cos(j*tau/6)*r,p.y+Math.sin(j*tau/6)*r)
    c.closePath();c.fillStyle='#96702c46';c.fill();c.lineWidth=3;c.strokeStyle=col;c.stroke()
  }
  function ground(c,st) {
    for(const g of st.remains) skull(c,g,false)
  }
  function badge(c,e) {
    c.save()
    const p={x:e.x,y:e.barY()-18}
    if(e.recruit==='sentinels') {
      G.FXMarker(c,e.x,e.y,e.r+5,'#bef771')
      star(c,p.x,p.y,11,'#bef771')
    } else if(e.recruit==='zombies') {
      skull(c,p,true)
      G.FXMarker(c,e.x,e.y,e.r+3,mint)
    } else {
      const col=gifts[e.trait>>1]
      c.translate(p.x,p.y)
      circle(c,0,0,13,G.BossRites.shared(e)?col:'#8d8682',2,ink)
      c.font='bold 16px Text';c.textAlign='center';c.fillStyle=col
      c.fillText(['»','◆','+'][e.trait>>1],0,5)
    }
    c.restore()
  }
  function collapse(c,e,k,y) {
    if(e.dex>=228) return G.LegendArt.collapse(c,e,k,y)
    if(e.dex>=224) return G.TrialArt.collapse(c,e,k,y)
    if(e.dex>=219) return G.DuelArt.collapse(c,e,k,y)
    if(e.dex===215) {
      for(let i=0;i<6;i++) skull(c,{x:Math.cos(i*tau/6)*172*(1-k),y:y*k+Math.sin(i*tau/6)*76*(1-k)},true)
    } else if(e.dex===216) {
      c.save();c.translate(0,y);c.rotate(-k*tau)
      for(let i=0;i<12;i++) {c.rotate(tau/12);star(c,142-90*k,0,i%3?5:11,ice)}
      c.restore()
    } else if(e.dex===217) {
      for(let i=-4;i<=4;i++) circle(c,i*52*k,-Math.abs(Math.sin(k*6+i*.2))*(175-25*Math.abs(i))*(1-k),9,gold,3,'#a23d19')
    } else if(e.dex===218) {
      for(let i=0;i<9;i++) comb(c,{x:Math.cos(i*tau/9)*136,y:y+155*k+Math.sin(i*tau/9)*84},gifts[i%3],26*(1-k))
    }
  }
  return {ground,badge,collapse}
})()
