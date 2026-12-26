// Draw only from live telegraphs. No extra sprite loads, particles or clocks.
G.BossRiteArt=(()=>{
  const tau=2*Math.PI,mint='#7affcf',gold='#ffcc59',ice='#79eaff',ink='#19122b',red='#ff6241'
  const gifts=['#80edff','#ffdb75','#baff83']
  const reduced=()=>G.Settings.get('reduceMotion')
  function circle(c,x,y,r,col,w=2,fill,start=0,end=tau) {
    c.beginPath();c.arc(x,y,r,start,end)
    if(fill) {c.fillStyle=fill;c.fill()}
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function ray(c,p,q,col,w=2) {
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y)
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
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
  function bell(c,f,t,k,ring) {
    const {x,y,r,seal}=f
    circle(c,x,y,r,mint,2,'#36b88d17')
    circle(c,x,y,r-9,'#c5a0ff',2)
    circle(c,x,y,r-4,'#fffae2',4,null,-tau/4,tau*(k-.25))
    const radius=f.t<0?87+27*k:104+145*Math.min(1,f.t)
    circle(c,x,y,radius,mint,3)
    c.save();c.translate(x,y);c.rotate(t*.2)
    for(let i=0;i<12;i++) {
      c.rotate(tau/12)
      star(c,r-5,0,9,mint)
      c.fillStyle=mint;c.fillRect(r-23,-2,10,4)
      if(!(i%2)) ray(c,{x:radius,y:0},{x:-radius/2,y:radius*.866},'#7affcf80')
    }
    c.restore()
    for(const g of f.graves) {
      if(!ring.includes(g) && !f.raised.includes(g)) continue
      ray(c,f,g,'#b691ffad',3)
      if(ring.includes(g)) skull(c,g,true)
      else {
        circle(c,g.x,g.y,33,mint,3,'#4affcf30')
        for(let j=-1;j<=1;j++) {
          const h=60+25*Math.cos(t*5+j)
          c.fillStyle='#66ffcf66';c.fillRect(g.x+17*j-4,g.y-h,8,h)
          star(c,g.x+17*j,g.y-h,6,mint)
        }
      }
    }
    if(f.t>=0) return
    ray(c,f,seal,mint,3)
    circle(c,seal.x,seal.y,24,mint,4,ink)
    star(c,seal.x,seal.y,14,mint)
  }
  function clock(c,e,f,t,k) {
    for(const s of [-1,1]) {
      const {x,y}=s<0?f.slow:f.fast,col=s<0?ice:gold
      c.save();c.translate(x,y)
      circle(c,0,0,f.r,col,3,col+(f.t<0?'14':'38'))
      circle(c,0,0,f.r-6,col,1)
      for(let i=0;i<12;i++) {
        c.rotate(tau/12)
        c.fillStyle=col;c.fillRect(-2,f.r-15,4,i%3?6:13)
      }
      c.rotate(s*t*1.8)
      ray(c,{x:0,y:-f.r*.74},{x:0,y:0},col,3)
      ray(c,{x:0,y:0},{x:34,y:0},col,5)
      c.restore()
    }
    const {x,y}=f.glass
    ray(c,e,f.glass,ink,8)
    c.setLineDash([10,4]);ray(c,e,f.glass,mint,4);c.setLineDash([])
    circle(c,f.x,f.y,48,ice,2,'#6180fc28')
    circle(c,x,y,26,ink,5,ink)
    circle(c,x,y,26,mint,3,null,-tau/4,tau*((f.t<0?k:1-f.t/f.duration)-.25))
    c.translate(x,y)
    c.beginPath();c.moveTo(-11,-15);c.lineTo(11,-15);c.lineTo(-11,15);c.lineTo(11,15);c.closePath()
    c.fillStyle=ice;c.fill();c.strokeStyle='#fffce1';c.lineWidth=2;c.stroke()
    c.fillStyle=gold;c.fillRect(-14,-17,28,4);c.fillRect(-14,13,28,4)
  }
  function coin(c,f,t,k) {
    const {x,y,r,real}=f
    circle(c,x,y,r,real?gold:red,3,real?'#fec05218':f.t<0?'#ff663144':'#ffa524bc')
    circle(c,x,y,r-6,'#fff6c3',3,null,-tau/4,tau*(k-.25))
    if(!f.taken && f.t<0) {
      c.translate(x,y-6+3*Math.cos(t*4))
      circle(c,0,3,19,ink,4,'#9c5222')
      circle(c,0,0,18,'#fff2ac',3,gold)
      circle(c,0,0,13,'#b35a24',2,real?'#28835b':'#ae301c')
      if(real) star(c,0,0,10,'#fff6a9')
      else {
        ray(c,{x:-6,y:-6},{x:6,y:6},gold,4)
        ray(c,{x:6,y:-6},{x:-6,y:6},gold,4)
      }
    }
  }
  function sweep(c,f,k) {
    c.translate(f.x,f.y)
    const start=f.aim-f.span/2,end=start+f.span,a=f.ray??start
    c.beginPath();c.moveTo(0,0);c.arc(0,0,f.r,start,end);c.closePath()
    c.fillStyle='#ff552531';c.fill();G.Danger.outline(c,gold,3)
    circle(c,0,0,f.r-7,'#ffeba4',4,null,start,start+k*f.span)
    c.rotate(a)
    if(f.ray!=null) {
      c.beginPath();c.moveTo(0,0);c.arc(0,0,f.r,-.24,.045);c.closePath()
      c.fillStyle='#ff5b24b3';c.fill()
    }
    c.lineCap='round'
    for(const [w,col] of [[34,'#ff592bbc'],[21,'#ffad30'],[7,'#fffbba']])
      ray(c,{x:0,y:0},{x:f.r,y:0},col,f.t<0?w*.35:w)
    for(let i=0;i<9;i++) star(c,65+i*29,i%2?9:-9,6+i%3,gold)
  }
  function comb(c,p,col,r=19) {
    c.beginPath()
    for(let j=0;j<6;j++) c.lineTo(p.x+Math.cos(j*tau/6)*r,p.y+Math.sin(j*tau/6)*r)
    c.closePath();c.fillStyle='#96702c46';c.fill();c.lineWidth=3;c.strokeStyle=col;c.stroke()
  }
  function ground(c,st) {
    G.DuelArt.ground(c,st)
    const t=reduced()?0:st.time
    for(const g of st.remains) skull(c,g,false)
    for(const e of G.EnemyMgr.list) if(e.signature && !e.dead && !e.encounter) {
      if(e.dex>=228) {G.LegendArt.ground(c,e,t);continue}
      if(e.dex>=224) {G.TrialArt.ground(c,e,t);continue}
      if(e.dex===218 && e.retinue?.length) {
        const r=G.BossRites.hiveRadius
        circle(c,e.x,e.y,r,'#aaff7385',2,'#92ec5412')
        for(const a of e.retinue) if(G.BossRites.shared(a)) {
          const col=gifts[a.trait>>1]
          ray(c,e,a,ink,5);ray(c,e,a,col,3)
          const k=(t*.7)%1
          star(c,G.U.lerp(e.x,a.x,k),G.U.lerp(e.y,a.y,k),7,col)
          comb(c,a,col,32)
        }
      }
      for(const f of e.marks) {
        if(!f.rite || f.broken) continue
        c.save()
        const k=Math.min(1,1+f.t/f.wind)
        switch(f.rite) {
          case 'bell':bell(c,f,t,k,st.remains);break
          case 'clock':clock(c,e,f,t,k);break
          case 'coin':coin(c,f,t,k);break
          case 'sweep':sweep(c,f,k);break
          case 'hatch':
            comb(c,f,gifts[f.index],f.r)
            comb(c,f,gold,f.r*k)
            star(c,f.x,f.y,10,gifts[f.index])
        }
        c.restore()
      }
    }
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
