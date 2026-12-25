// Run-local pickups. The drop roll is independent of combat and card draws.
G.Hearts = (() => {
  const fractions=[.08,.18,.35],cap=12
  // Cumulative chances out of 10,000, starting with the rarest size.
  function drop(e,p,st) {
    const roll=G.U.hash(p.kills,e.dex,G.World.seed+417)*10000
    const [large,medium,small]=e.elite || e.leader?[30,130,330]:[8,43,163]
    if(!e.miniBoss && roll>=small) return
    const size=e.miniBoss?(roll<3500?2:1):roll<large?2:roll<medium?1:0
    if(st.hearts.length>=cap) st.hearts.shift()
    st.hearts.push({x:e.x,y:e.y,size,expires:st.time+25})
  }
  function collect(st,p,dt) {
    const hearts=st.hearts
    for(let i=hearts.length-1;i>=0;i--) {
      const h=hearts[i]
      if(st.time>=h.expires) {hearts.splice(i,1);continue}
      if(p.dead || p.hp<=0 || p.hp>=p.maxHp) continue
      const dx=p.x-h.x,dy=p.y-h.y,d=Math.hypot(dx,dy)
      if(d<22) {
        p.restoreHealth(fractions[h.size],h.size)
        hearts.splice(i,1)
      } else if(d<215*p.S.pickup) {
        const k=Math.min(1,dt*(G.BossItems.is(p,'gale')?990:480)/d)
        h.x+=dx*k
        h.y+=dy*k
      }
    }
  }

  // One grid, three integer pixel scales and distinct rims and highlights.
  const pixels=[
    '  111   111  ',
    ' 12221 12221 ',
    '1254221224421',
    '1524222244441',
    '1244444444431',
    '1244444444331',
    ' 13444444331 ',
    '  134444331  ',
    '   1344331   ',
    '    13331    ',
    '     131     ',
    '      1      '
  ]
  const inks=[
    [null,'#451536','#ffbccc','#c6396a','#ff719c','#fffdec'],
    [null,'#370e25','#ff8071','#ab1036','#f52a49','#fffbe2'],
    [null,'#ffdc6a','#ffaf7d','#bf1549','#ff355d','#ffffff']
  ]
  function draw(c,h,time) {
    // Preserve a legible silhouette when the canvas is shrunk on phones.
    const s=h.size,k=s+(c.canvas.width>innerWidth*1.25?2:1)
    const x=Math.round(h.x),y=Math.round(h.y)
    const bob=G.Settings.get('reduceMotion')?0:Math.round(2*Math.sin(time*4+s))
    c.save()
    c.translate(x,y)
    c.fillStyle='#240f2f70'
    c.beginPath()
    c.ellipse(0,2,6*k,2*k,0,0,Math.PI*2)
    c.fill()
    c.translate(0,bob-6*k-3)
    if(s===2) {
      const radius=13*k
      const glow=c.createRadialGradient(0,0,2*k,0,0,radius)
      glow.addColorStop(0,'#fff4a2')
      glow.addColorStop(1,'#ff994400')
      c.fillStyle=glow
      c.fillRect(-radius,-radius,radius*2,radius*2)
      c.fillStyle='#fffdd4'
      for(const side of [-1,1]) {
        c.fillRect(side*8*k-1,side*3*k-5,2,10)
        c.fillRect(side*8*k-4,side*3*k-1,8,2)
      }
    }
    c.translate(-Math.floor(13*k/2),-6*k)
    for(let r=0;r<pixels.length;r++) for(let i=0;i<13;i++) {
      const ink=inks[s][pixels[r][i]]
      if(!ink) continue
      c.fillStyle=ink
      c.fillRect(i*k,r*k,k,k)
    }
    c.restore()
  }
  return {drop,collect,draw}
})()
