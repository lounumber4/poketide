// Every outline samples the combat mark directly, including the analytic
// orbit gap. The six stones are decoration, never six separate hitboxes.
G.LegendArt=(()=>{
  const pi=Math.PI,tau=pi*2,ink='#171226',cream='#fff6cd',gold='#ffbf53',
    red='#ff633b',mint='#76ffcf',pink='#ff97cd',violet='#c8adff'
  function stroke(c,col,w) {c.strokeStyle=col;c.lineWidth=w;c.stroke()}
  function edge(c,col,w=3) {stroke(c,ink,w+4);stroke(c,col,w)}
  function fill(c,col) {c.fillStyle=col;c.fill()}
  function box(c,x,y,w,h,col) {c.fillStyle=col;c.fillRect(x,y,w,h)}
  function ring(c,x,y,r,col,w=3,bg,a=0,b=tau) {
    c.beginPath();c.arc(x,y,r,a,b)
    if(bg) fill(c,bg)
    edge(c,col,w)
  }
  function label(c,x,y,text,col) {
    c.font='bold 17px Pixel';c.textAlign='center'
    c.strokeStyle=ink;c.lineWidth=5;c.strokeText(text,x,y)
    c.fillStyle=col;c.fillText(text,x,y)
  }
  function leaf(c,x,y,a,col) {
    c.save();c.translate(x,y);c.rotate(a)
    c.beginPath();c.moveTo(-14,0);c.quadraticCurveTo(-5,-15,15,0)
    c.quadraticCurveTo(-5,15,-14,0)
    stroke(c,ink,4);fill(c,col)
    box(c,-10,-1,15,2,cream)
    c.restore()
  }
  function paw(c,x,y,a,col) {
    c.save();c.translate(x,y);c.rotate(a)
    ring(c,0,3,6,col,2,red)
    for(let i=-1;i<=1;i++) ring(c,i*7,-7+3*i*i,2,col,2,col)
    c.restore()
  }
  function plate(c,q) {
    c.save();c.translate(q.x,q.y);c.rotate(-.39)
    c.globalAlpha*=Math.min(1,q.left*2)
    box(c,-14,-11,28,22,ink);box(c,-11,-8,22,16,gold)
    box(c,-9,-6,18,12,'#ac4434');box(c,-7,-5,14,3,cream)
    box(c,-3,0,6,5,ink);box(c,-2,0,4,3,gold)
    c.restore()
  }
  function machine(c,u,walking) {
    c.save();c.translate(u.x,u.y)
    const dir=u.x>G.Game.player.x?-1:1
    c.scale(dir,1)
    for(const s of [-1,1]) {
      const x=s*(walking?16:12),y=walking?-27:-14
      box(c,x-7,y,14,-y,ink);box(c,x-4,y,8,-y-2,'#b76546')
      box(c,x-10,-7,20,9,ink);box(c,x-7,-5,14,4,gold)
    }
    c.translate(0,walking?-45:-29)
    box(c,-23,-17,46,35,ink);box(c,-19,-14,38,28,'#a44b34')
    box(c,-17,-13,34,6,gold);box(c,-16,7,32,4,'#60353a')
    box(c,-16,-12,21,2,cream);box(c,-23,-10,5,19,'#613640')
    box(c,-18,12,35,2,'#d57746')
    for(const s of [-1,1]) {
      box(c,-24,11*s-4,7,9,ink);box(c,-22,11*s-2,4,4,gold)
      box(c,-3+s*14,14,4,3,'#ffe199')
    }
    for(let i=0;i<3;i++) box(c,1+i*4,5,2,6,ink)
    for(const y of walking?[-10,8]:[0]) {
      box(c,10,y-7,30,15,ink);box(c,10,y-4,27,9,'#d97548')
      box(c,12,y-4,22,3,cream);box(c,32,y-6,6,13,gold)
      box(c,17,y-5,4,11,'#7a4044');box(c,33,y-4,4,8,ink);box(c,35,y-2,3,4,red)
    }
    ring(c,-5,0,7,cream,2,u.loaded?mint:red)
    for(let i=0;i<3;i++) box(c,-14+10*i,-23,7,5,u.loaded||i<u.stock?mint:ink)
    c.restore()
  }
  function prop(c,o) {
    c.save()
    const {x,y}=o,p=G.Game.player
    G.Sprites.drawShadow(c,o.dex,x,y,1)
    if(o.recruit==='hosts') {
      c.globalAlpha*=.62
      o.leader.anim.draw(c,x,y,{flash:true,softFlash:true,color:mint})
      c.globalAlpha=1
      for(let j=-1;j<=1;j++) leaf(c,x+j*23,y+12-j*j*8,j*.58,j?pink:mint)
    } else if(o.recruit==='hounds') {
      o.anim.dir=G.Sprites.dirFromAngle(Math.atan2(p.y-y,p.x-x))
      o.anim.scale=1.62
      o.anim.draw(c,x,y,{flash:!!o.stun,color:cream})
      if(o.stun) label(c,x,y-59,'STUN',gold)
    } else if(o.recruit==='machines') machine(c,o,o.walking)
    else {
      ring(c,x-13,y-7,8,gold,3,ink);ring(c,x+13,y-7,8,gold,3,ink)
      box(c,x-19,y-36,38,26,ink);box(c,x-16,y-33,32,19,'#bb5739')
      box(c,x-12,y-29,24,7,ink);box(c,x-9,y-28,18,4,mint)
      for(const dx of [-13,-7,-1,5,11]) box(c,x+dx,y-19,3,5,ink)
      box(c,x-21,y-38,42,6,gold);box(c,x-14,y-43,28,6,'#ff8550')
    }
    if(o.hp<o.maxHp) o.drawHealth(c,0)
    c.restore()
  }
  function lane(c,f,k) {
    const dx=f.to.x-f.x,dy=f.to.y-f.y,d=Math.hypot(dx,dy)
    const route=f.rite==='call',col=route?mint:gold
    c.save();c.translate(f.x,f.y);c.rotate(Math.atan2(dy,dx))
    c.beginPath();c.roundRect(-f.r,-f.r,d+2*f.r,2*f.r,f.r)
    fill(c,route?'#62fff536':'#e230264a')
    if(f.rite==='flank' || route) c.setLineDash([7,9])
    edge(c,col)
    c.setLineDash([])
    box(c,0,-2,k*d,4,cream)
    for(let i=42;i<d;i+=55) {
      c.beginPath();c.moveTo(i-7,-7);c.lineTo(i+2,0);c.lineTo(i-7,7)
      edge(c,route?mint:red,3)
    }
    c.restore()
  }
  function bow(c,f,k) {
    if(f.copy.dead) return
    const q=f.copy,e=q.leader
    const dx=q.x-e.x,dy=q.y-e.y
    c.save()
    c.setLineDash([9,10])
    c.beginPath();c.moveTo(e.x,e.y);c.quadraticCurveTo(e.x+dx/2,e.y+dy/2-87,q.x,q.y)
    edge(c,mint,3);c.setLineDash([])
    for(const o of [q,e]) {
      ring(c,o.x,o.y,67,mint,3,'#12483e66')
      ring(c,o.x,o.y,59,cream,3,null,-pi/2,tau*(k-.25))
      for(let i=0;i<6;i++) {
        const a=i*pi/3
        leaf(c,o.x+68*Math.cos(a),o.y+68*Math.sin(a),a+.8,i%2?mint:'#d2ff56')
      }
    }
    c.restore()
  }
  function belt(c,f,k) {
    c.save();c.translate(f.x,f.y);c.rotate(f.gap)
    const a=f.open,b=tau-a,r=f.r
    c.beginPath();c.arc(0,0,r+f.width,a,b);c.arc(0,0,r-f.width,b,a,true);c.closePath()
    fill(c,f.fired?'#6427afa8':'#49378060');edge(c,f.fired?gold:violet)
    ring(c,0,0,r,cream,2,null,a,a+k*(b-a))
    for(const s of [-1,1]) {
      c.save();c.rotate(s*a)
      box(c,r-32,-4,64,8,ink);box(c,r-30,-2,60,4,mint)
      c.restore()
    }
    const n=G.BossLegends.rocks
    for(let j=0;j<n;j++) {
      c.save();c.rotate(a+(b-a)*(j+.5)/n);c.translate(r,0);c.rotate(j*1.4)
      c.beginPath()
      for(const [x,y] of [[-21,-6],[-8,-21],[11,-18],[22,-4],[14,16],[-7,23],[-20,12]]) c.lineTo(x,y)
      c.closePath();fill(c,f.fired?'#30274e':'#16152cb0');edge(c,violet,3)
      c.beginPath();c.moveTo(-18,-5);c.lineTo(-7,-17);c.lineTo(9,-14);c.lineTo(-4,1);fill(c,'#8873c3')
      box(c,-7,-13,11,4,cream);box(c,6,4,7,7,'#695592')
      c.restore()
    }
    c.restore()
  }
  function ground(c,e,t) {
    c.save();c.lineJoin='round'
    const p=G.Game.player,h=G.Game.st.scent
    if(e.dex===229 && h?.marked) {
      ring(c,p.x,p.y,40,red,4,'#fb3c2629')
      for(let j=0;j<4;j++) {
        const a=h.angle,d=59+j*27,s=j%2?9:-9
        paw(c,p.x-d*Math.cos(a)-s*Math.sin(a),p.y-d*Math.sin(a)+s*Math.cos(a),a+pi/2,gold)
      }
    }
    for(const f of e.marks) {
      if(!f.rite || f.t < -f.wind || f.dog?.dead || f.gun?.dead) continue
      const k=G.U.clamp(1+f.t/f.wind,0,1)
      if(f.to) lane(c,f,k)
      else if(f.rite==='bow') bow(c,f,f.fired?f.t/f.duration:k)
      else if(f.rite==='banquet') {
        const a=f.aim-f.span/2,b=a+f.span
        c.beginPath();c.arc(f.x,f.y,f.r,a,b);c.arc(f.x,f.y,f.inner,b,a,true);c.closePath()
        fill(c,'#e4344550');edge(c,pink)
        ring(c,f.x,f.y,f.inner+(f.r-f.inner)*k,cream,3,null,a,b)
      } else if(f.rite==='weld') {
        ring(c,f.x,f.y,f.r,f.spoiled?mint:gold,4,'#df502742')
        ring(c,f.x,f.y,f.r-9,cream,3,null,-pi/2,tau*(k-.25))
        if(!f.spoiled && f.unit) {
          c.save();c.globalAlpha*=.58;machine(c,{x:f.x,y:f.y-54},true);c.restore()
          label(c,f.x,f.y+78,'BREAK THE WELD',gold)
        }
      } else if(f.rite==='belt') belt(c,f,k)
      else if(f.rite==='north') {
        const g=c.createRadialGradient(f.x,f.y,9,f.x,f.y,f.r)
        g.addColorStop(0,'#100726fe');g.addColorStop(1,'#5743a535')
        ring(c,f.x,f.y,f.r,violet,3,g)
        ring(c,f.x,f.y,f.r-7,cream,2,null,-pi/2,tau*(k-.25))
        for(let i=0;i<4;i++) {
          const a=i*pi/2+t*2
          c.beginPath()
          for(let j=0;j<26;j++) {
            const r=140-j*4.9
            c.lineTo(f.x+r*Math.cos(a+j*.114),f.y+r*Math.sin(a+j*.114))
          }
          stroke(c,'#b6a0ff',3)
        }
        ring(c,f.x,f.y,23,cream,4,ink)
      }
    }
    if(e.dex===229 && h?.marked) label(c,p.x,p.y-p.bodyH-22,'PREY',gold)
    c.restore()
  }
  function badge(c,e) {
    c.save()
    for(const q of e.scrap||[]) plate(c,q)
    if(e.pile) {
      for(const [i,q] of e.pile.petals.entries()) {
        const fall=G.Settings.get('reduceMotion')?0:Math.max(0,1-(e.age-q.at)/.5)
        leaf(c,q.x-25+25*i,q.y-110-15*(i%2)-fall*74,i-1+fall,pink)
      }
    }
    if(e.dex===231) {
      const h=G.Game.st.aperture
      const i=h?.i||0,y=e.y-e.bodyH*.74
      const colors=['#ffde72','#59deff','#dc8eff','#ff653b','#83ff83']
      for(const k of [0,1]) {
        const n=(i+k)%5,x=e.x+32*k
        ring(c,x,y, k?11:16,colors[n],3,ink)
        label(c,x,y+6,G.BossLegends.elements[n].glyph,colors[n])
      }
      for(let j=0;j<(h?.charges||0);j++) box(c,e.x-14+j*10,y+24,7,6,mint)
    }
    c.restore()
  }
  function collapse(c,e,k,y) {
    c.save()
    if(e.dex===228) {
      for(let i=0;i<9;i++) leaf(c,(i-4)*k*42,y-118*k+Math.sin(i)*31,i+k,i%2?mint:gold)
      c.translate(-48,y*(1-k)-48);c.scale(2,2)
      G.BossItemArt.icon(c,G.BossItems.items[228])
    } else if(e.dex===229) {
      for(let i=0;i<3;i++) if(k<(3-i)*.29) for(const s of [-1,1]) paw(c,53*i-48,y+s*22,pi/2,gold)
      ring(c,-54,y,38*(1-k)+2,red,7,null,k*4,tau)
    } else if(e.dex===230) {
      const drop=Math.min(1,k*3)
      box(c,36,-95+drop*78,10,44,ink);box(c,17,-117+drop*78,48,29,gold)
      for(let i=0;i<14;i++) {
        const x=31*Math.sin(i*2.4)-12,v=Math.min(1,k*2-i*.045)
        box(c,x,-152+v*151,6,13,'#bacee2');box(c,x-3,-152+v*151,12,5,ink)
      }
    } else {
      for(const d of [-1,1]) for(let i=0;i<4;i++) {
        const r=(1-k)*(76+i*15)
        box(c,d*r,y+Math.sin(i+k*4)*r*.6,21*(1-k),27*(1-k),violet)
      }
      ring(c,0,y,26*(1-k),cream,2,cream)
    }
    c.restore()
  }
  return {prop,badge,ground,collapse}
})()
