// Original two-world-unit pixel art. Paint in a reusable, low-resolution layer.
// Every pose is a function of simulation time, independent of frame rate and RNG.
G.HazardArt = (() => {
  const {PI,sin,cos,round}=Math, tau=2*PI
  const unit=t=>Math.max(0,Math.min(1,t))
  const ink='#1c1023', light='#fffad8'
  let layer,pen,color
  function begin() {
    if(!layer) {
      layer=document.createElement('canvas')
      // Leave room below the origin for the largest Shoals whirlpool.
      layer.width=144; layer.height=224
      pen=layer.getContext('2d')
      pen.translate(72,150)
    }
    pen.clearRect(-72,-150,layer.width,layer.height)
  }
  function blit(c,x,y,alpha) {
    c.save()
    c.imageSmoothingEnabled=false
    c.globalAlpha*=alpha
    c.drawImage(layer,round(x)-144,round(y)-300,2*layer.width,2*layer.height)
    c.restore()
  }
  function box(col,x,y,w=1,h=w) {
    if(color!==col) {pen.fillStyle=col; color=col}
    pen.fillRect(round(x),round(y),w,h)
  }
  function oval(col,x,y,w,h) {
    w=round(w); h=round(h)
    for(let i=-h;i<=h;i++) {
      const l=round(w*Math.sqrt(1-(i/(h+.25))**2))
      box(col,x-l,y+i,2*l+1,1)
    }
  }
  function line(col,x,y,u,v,width=1) {
    const n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y)))||1
    const d=(width-1)/2
    for(let i=0;i<=n;i++) box(col,x+(u-x)*i/n-d,y+(v-y)*i/n-d,width)
  }
  function star(col,x,y,n) {
    box(col,x-n,y,n*2+1,1); box(col,x,y-n,1,n*2+1)
    box(light,x,y)
  }
  // A funnel of sinking terraces. Each layer curls into the one below.
  function sand(r,k,t) {
    const hit=t>=0, phase=hit?3+t*2.7:k*3
    const open=hit?1-.15*sin(t*6):k*.25
    oval('#55271e',0,0,r,r)
    for(let i=0;i<5;i++) {
      const d=round(r-2-i*(4.6-1.2*open)), y=i*2-2
      const h=round(d*(.92-.06*i))
      oval('#a05729',0,y,d,h)
      oval('#e19a42',0,y-1,d-1,h-1)
      oval('#884023',0,y+1,d-2,h-2)
      for(let j=0;j<24;j++) {
        const a=j*2.4+phase+i*.55
        const x=cos(a)*(d-1), v=y+sin(a)*(h-1)
        box(j%3?'#ffd66e':'#ae5c2a',x,v,2,1)
      }
    }
    const hole=round(4+6*open)
    oval('#401b20',0,7,hole,hole*.67)
    oval('#261322',0,7,hole-2,hole*.45)
    for(let i=0;i<7;i++) {
      const a=phase+i*tau/7
      for(let j=0;j<14;j++) {
        const f=(j+phase*7)%14/14, d=r-3-f*(r-hole-4)
        const x=cos(a-f*1.3)*d, y=sin(a-f*1.3)*d*(1-f*.29)+7*f
        box(j%4?'#f8c770':light,x,y,2,2)
      }
    }
    if(!hit || t>.46) return
    const f=t/.46
    for(let i=0;i<20;i++) {
      const a=i*2.4, d=(.35+.73*f)*r
      const x=cos(a)*d,y=sin(a)*d-(12+i%8*2)*4*f*(1-f)
      const n=round(3*(1-f)*(i%3?1:2))
      oval('#b76d34',x,y,n,n)
      oval(i%3?'#ffd76d':light,x,y-1,n,n-1)
    }
  }
  function whirlpool(r,phase,open) {
    const colors=['#0c315e','#155a98','#198bbe','#3bd4e3','#bcffff']
    oval(colors[0],0,0,r,r)
    oval(colors[1],0,0,r-2,r-2)
    const arms=3
    for(let i=0;i<arms;i++) {
      // Run each contour from lip to eye so a later brush stroke can't
      // cut through the highlights on a neighbouring part of the curve.
      for(let band=0;band<4;band++) {
        const n=7, col=colors[band?band+1:0]
        for(let j=0;j<=82;j++) {
          const k=j/82, d=(r-5)*(1-k*.84)+band*.72
          const a=tau*i/arms+phase+4.3*k
          const w=round((n-band*1.6)*(1-k))+1
          if(band<3 || (j+i*5)%19<10)
            box(col,cos(a)*d-w/2,sin(a)*d-w/2,w)
        }
      }
    }
    const hole=3+open*6
    oval(colors[0],0,0,hole+2,hole+1)
    oval('#081b47',0,0,hole,hole*.82)
    for(let i=0;i<44;i++) {
      const d=hole+2+(r-hole-4)*(i*17%44)/44
      const a=i*2.4-phase*(i%3+1)*.45
      const x=cos(a)*d, y=sin(a)*d
      if(i%8===0) star('#8afcff',x,y,2)
      else box(i%3?colors[4]:colors[0],x,y,i%4?1:2)
    }
  }
  function shoals(r,k,t) {
    const hit=t>=0
    whirlpool(r,hit?4+t*5:k*4,hit?1:k)
    if(!hit) return
    const rise=unit(.32+t*7)*unit((.68-t)*2.6)
    const h=round(57*rise)
    // Striated ascending water, white foam at the crown and a split spray.
    if(h>0) {
      for(let i=0;i<h;i++) {
        const w=round(6+5*(i/h)**5+5*(1-i/h)**4+sin(i*.38+t*30))
        const x=round(sin(i*.2+t*19))
        box('#10356e',x-w-2,-i,2*w+4,1)
        box('#168fd5',x-w,-i,2*w,1)
        box('#47e7ff',x-w+1,-i,w+2,1)
        box('#e3ffff',x-w+1,-i,2,1)
        box('#bafffb',x+w-2,-i,1,1)
        if((i+round(t*80))%16<10) box(light,x-2,-i,2,1)
      }
      for(let i=-2;i<=2;i++) {
        const y=-h+Math.abs(i)*3+sin(t*26+i)*2
        oval('#51e0ff',i*5,y,6,5)
        oval('#efffff',i*5,y-2,5,3)
      }
      for(let i=-4;i<=4;i++) {
        const y=round(3*cos(i*.36)+sin(t*23+i))
        oval('#1fabe1',i*3,y,4,3)
        oval('#9effff',i*3,y-1,3,2)
        box('#f5ffff',i*3-1,y-2,3,1)
      }
    }
    for(const side of [-1,1]) for(let i=0;i<20;i++) {
      const f=(i/20+t*1.3)%1, x=side*(6+f*(14+i%9))
      const y=-(h+7)*(1-f*f)-Math.sin(PI*f)*(12+i%5)
      box('#1a98cd',x-1,y,3,4); box('#d4ffff',x-1,y,2,2)
      if(i%6===0) star('#8efaff',x+side*4,y-5,2)
    }
  }
  // A jagged split with a lit edge. Branches open from the middle out.
  function cracks(r,k,col) {
    for(let i=0;i<7;i++) {
      let x=0,y=0
      for(let j=0;j<5;j++) {
        const d=(r-4)*unit(k*1.35-i*.05)*(j+1)/5
        const a=tau*i/7+.18*sin(8*i+j*4)
        const u=d*cos(a),v=d*sin(a)
        line(ink,x,y,u,v,3)
        line(col,x,y-1,u,v-1)
        if(j===2) line(ink,u,v,u+cos(a+1)*d*.45,v+sin(a+1)*d*.45,2)
        x=u; y=v
      }
    }
  }
  // Draw the same jointed fingers at the bog and, in miniature, on a catch.
  function hand(x,y,side,size,lift,curl) {
    const palmY=y-round(lift*15*size), palmX=x+side*round(curl*5*size)
    const bone='#d7c6a6', shade='#79567a'
    const w=round(5*size)
    line(ink,x,y,palmX,palmY,w+3)
    line(shade,x,y,palmX,palmY,w)
    line(bone,x+side,y-1,palmX+side,palmY,2)
    for(let i=-2;i<=2;i++) {
      const thumb=i===2
      const len=(thumb?6:11-Math.abs(i)*1.5)*size*lift
      const a=palmX+side*i*size*2, b=palmY-(thumb?0:w*.6)
      const u=a+side*(i*1.9+2*curl)*size, v=b-len
      const tip=u+side*(2+4*curl)*size, end=v+(curl*6-2)*size
      line(ink,a,b,u,v,4); line(ink,u,v,tip,end,3)
      line(shade,a,b,u,v,2); line(bone,a,b,u,v)
      line(bone,u,v,tip,end)
      box(light,u-1,v-1,2)
    }
    oval(ink,palmX,palmY,w+1,w)
    oval(shade,palmX,palmY,w,w-1)
    for(let i=-1;i<=1;i++) line(bone,palmX+i,palmY+2,palmX+i*3*size,palmY-w+1,2)
    box('#db80ff',x-4,y-2,9,2)
  }
  function bog(r,k,t) {
    const hit=t>=0, phase=hit?6+t*7:k*6
    oval('#301538',0,0,r,r)
    for(let i=0;i<19;i++) {
      const a=i*2.4,d=(r-6)*Math.sqrt((i+1)/19)
      const x=d*cos(a),y=d*sin(a),b=round(2+1.5*sin(i*7+phase))
      oval('#812da0',x,y,b+1,b)
      oval('#491c64',x,y,b,b)
      box('#edb4ff',x-1,y-b,2,1)
    }
    const lift=hit?unit(.7+t*3)*unit((.93-t)*1.95):.16+k*.48
    const curl=hit?unit(.1+t*4):.08
    for(const side of [-1,1]) {
      const x=side*round((hit?19-curl*8:19)*r/30), y=side*5+5
      oval('#bd5ed4',x,y,10,4); oval('#130b20',x,y,9,3)
      hand(x,y,-side,1.2,lift,curl)
      for(let i=0;i<5;i++) box('#b251d9',x+i*3-7,y+2,2,2+(3*i%5))
    }
  }
  function leaf(x,y,s) {
    line(ink,x,y,x+5*s,y-4,4)
    line('#57bb46',x,y,x+5*s,y-4,3)
    line('#d7fb7b',x,y-1,x+6*s,y-5)
  }
  function root(x,y,s,lift) {
    // Paired bands of bark, a hooked tip, pale thorns, and a spray of leaves.
    const knots=[[0,0],[-5,-7],[-4,-15],[2,-22],[7,-23],[10,-19]]
    for(let j=1;j<knots.length;j++) {
      const a=knots[j-1], b=knots[j]
      const u=x+s*a[0],v=y+a[1]*lift, m=x+s*b[0],n=y+b[1]*lift
      const thick=7-j
      line(ink,u,v,m,n,thick+2)
      line('#663627',u,v,m,n,thick)
      line('#b77233',u+s,v,m+s,n,Math.max(1,thick-2))
      line('#fdd578',u+s*2,v,m+s*2,n)
      if(j===2 || j===4) {
        line('#f7efad',m,n,m-5*s,n-4*lift,2)
        if(lift>.4) leaf(m,n,-s)
      }
    }
  }
  function forest(r,k,t) {
    const hit=t>=0
    oval('#233121',0,0,r,r)
    cracks(r,hit?1:k,'#a2ef61')
    for(let i=0;i<5;i++) {
      const a=tau*i/5-PI/2,x=cos(a)*(r-11),y=sin(a)*(r-11)
      const height=hit?unit(.59+t*4)*unit((.95-t)*2):unit((k-.28)*.62)
      oval(ink,x,y,7,3)
      if(height>0) root(round(x),round(y),x>0?-1:1,height*(1+i%2*.25))
      else leaf(x,y,i%2?1:-1)
      if(!hit && height>0) leaf(x,y-7*height,x>0?1:-1)
    }
    for(let i=0;i<12;i++) {
      const a=i*2.4+(hit?t*1.2:0),d=(hit?unit(t*3)*7:0)+r-12
      const x=d*cos(a), y=d*sin(a)-(hit?sin(t*PI)*(12+i%5):0)
      box('#82cd39',x,y,3,2); box('#edff98',x+1,y-1,2,1)
    }
  }
  function meteor(r,k,t) {
    if(t<0) {
      oval('#381522',0,0,r,r)
      cracks(r,k,'#ec5132')
      // Keep the falling rock's shadow without a growing red outline.
      oval('#120b17',0,0,4+k*16,3+k*9)
      const h=round(100*(1-k*k)), x=round(-h*.37),y=-h
      // Split the tail into uneven, flickering tongues of flame.
      for(let band=0;band<3;band++) {
        const col=['#d33316','#ff741a','#ffec5a'][band]
        for(let i=-5+band;i<=5-band;i++) {
          const d=round(32-3*Math.abs(i)+10*sin(i*7+k*33)+6*cos(i*3)-5*band)
          line(col,x+i*2,y,x+i*1.8-.37*d,y-d,4-band)
        }
      }
      oval('#ff701a',x,y,13,13); oval('#fff27a',x,y,12,12)
      oval('#bb3923',x,y,10,10)
      // Irregular basalt plates with incandescent seams.
      for(const [u,v,w] of [[0,-6,4],[-5,-3,4],[5,-2,4],[-3,4,5],[5,5,3]]) {
        oval('#ff9b27',x+u,y+v,w+1,w+1)
        oval('#763037',x+u,y+v,w,w)
        oval('#351a30',x+u,y+v-1,w-1,w-1)
        box('#97504b',x+u-1,y+v-2,2,1)
      }
      for(let i=0;i<12;i++) {
        const d=(k*130+i*17)%40
        box(i%2?'#ffb52f':light,x-.37*d+(i%2?1:-1)*(12+i%6),y-d,2)
      }
      return
    }
    const hot=unit(1-t*2.7)
    oval('#321221',0,0,r-2,(r-2)*.77)
    oval('#9b3726',0,0,r-6,r*.63)
    oval('#421b27',0,0,r-9,r*.52)
    cracks(r,1,hot>.3?'#fff264':'#ff661d')
    for(let i=0;i<19;i++) {
      const a=tau*i/19, x=cos(a)*(r-7), y=sin(a)*(r-7)*.73
      oval(ink,x,y,4,3)
      oval('#743138',x,y-1,3,2)
      box('#ff6925',x-2,y-3,4,1)
    }
    if(hot>0) {
      for(let i=0;i<16;i++) {
        const a=tau*i/16,d=r*(1.26-hot*.65)*(.72+(i*13%9)*.05)
        const x=cos(a)*d,y=sin(a)*d*.54
        line('#ff5c16',cos(a)*7,sin(a)*5,x,y,round(6*hot)+1)
        line('#ffdb38',cos(a)*7,sin(a)*5,x,y,2)
        oval('#ff9119',x*.7,y*.7,7*hot,5*hot)
      }
      oval('#ff9d19',0,0,22*hot,18*hot)
      oval(light,0,0,15*hot,12*hot)
    }
    if(t<.75) for(let i=0;i<21;i++) {
      const a=i*2.4, f=t/.75, d=(.14+Math.sqrt(f)*(.8+i%3*.26))*r
      const x=cos(a)*d, y=sin(a)*d*.63-(13+i%7*6)*4*f*(1-f)
      const n=round((1-f)*(i%4))+1
      if(i%3===0) {
        oval(ink,x,y,n,n-1); box('#de411a',x-1,y,n,2)
      }
      box('#ffcd48',x,y-1,2,1)
    }
  }
  const painters={w:sand,u:shoals,b:bog,r:meteor,g:forest}
  function paint(c,z,reduced) {
    const hit=z.elapsed!=null
    // Hold one pose per phase in reduced motion. Keep the clock running.
    const k=hit ? 1 : reduced ? .84 : z.age/z.wind
    const pose=z.elapsed<.24 ? .16 : .65
    const t=hit?(reduced?pose:z.elapsed):-1
    const fade=hit && z.key!=='w'?unit((z.theme.life-z.elapsed)/.32):1
    begin()
    const radius=Math.floor(z.r/2)-2
    if(z.kind==='pull') whirlpool(radius,hit?4+t*5:k*4,k)
    else painters[z.key](radius,k,t)
    blit(c,z.x,z.y,fade)
  }
  function bind(c,pl) {
    const {zone,left}=pl.snag
    const k=G.Settings.get('reduceMotion')?1:unit((zone.theme.snag-left)*12+.5)
    begin()
    for(const s of [-1,1]) {
      if(zone.key==='b') hand(11*s,5,-s,.55,k,1)
      else {
        root(8*s,4,-s,k*.53)
        line('#663627',8*s,4,-7*s,0,4)
        line('#b8f77b',8*s,3,-7*s,-1)
      }
    }
    blit(c,pl.x,pl.y,1)
  }
  // Only hostile attacks and active sand use a hit-circle overlay.
  function rim(c,z) {
    const {x,y,r,theme,planeHazard}=z
    const {crimson,violet,amber}=G.Danger,col=planeHazard?violet:amber
    const active=z.elapsed!=null
    const k=active?1-z.elapsed/theme.life:z.wind?z.age/z.wind:1
    c.save()
    c.translate(x,y)
    c.beginPath(); c.arc(0,0,r,0,tau)
    c.fillStyle=planeHazard?violet+'1a':crimson+'38'; c.fill()
    G.Danger.outline(c,col,4)
    if(!planeHazard) {
      c.beginPath(); c.arc(0,0,r*k,0,tau)
      c.fillStyle=crimson+'50'; c.fill()
      c.strokeStyle=crimson; c.lineWidth=2; c.stroke()
    }
    c.beginPath(); c.arc(0,0,r-6,-tau/4,tau*(k-.25))
    G.Danger.outline(c,light,2)
    if(!active) for(let i=0;i<12;i++) {
      c.rotate(tau/12)
      c.fillStyle=col; c.fillRect(-1,r-3,2,6)
      if(i%3===0) {
        c.beginPath()
        c.moveTo(-6,r+9); c.lineTo(6,r+9); c.lineTo(0,r-2)
        c.closePath()
        c.strokeStyle=ink; c.lineWidth=3; c.stroke(); c.fill()
      }
    }
    if(!planeHazard) {
      c.beginPath(); c.arc(0,0,15,0,tau)
      G.Danger.outline(c,col)
      c.fillStyle=col
      c.fillRect(-10,-2,20,4); c.fillRect(-2,-10,4,20)
    }
    c.restore()
  }
  return {paint,rim,bind}
})()
