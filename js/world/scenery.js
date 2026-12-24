// Small original terrain sprites, cached at two world units per pixel.
G.Scenery=(()=>{
  const ink='#171322',tau=Math.PI*2,cache=new Map()
  const {sin,cos,round}=Math
  function surface(size) {
    const cv=document.createElement('canvas')
    cv.width=cv.height=size
    return cv
  }

  // Cache shelf heights once. Repaint the waterline only on a tide step.
  const palette=['173957','193e62','16304e','214d72','226780','297c89',
    '369597','5dbcb2','b4efcd','f6e4ac','d6b071','cba06a','ad7952',
    '759391','55707b','375268','468b99','9cdad3'].map(hex=>{
      const n=parseInt(hex,16)
      return (255<<24)|((n&255)<<16)|(n&65280)|(n>>16)
    })
  function coast(x,y,size,seed) {
    const n=size/4,cv=surface(n),ctx=cv.getContext('2d')
    const image=ctx.createImageData(n,n),pixels=new Uint32Array(image.data.buffer)
    const height=new Int16Array(n*n),rock=new Uint8Array(n*n),pattern=new Uint8Array(n*n)
    for(let j=0,k=0;j<n;j++) for(let i=0;i<n;i++,k++) {
      const u=x+i*4+2,v=y+j*4+2,s=G.Routes.shelf(u,v)
      height[k]=G.Routes.cleared(u,v)?-100:round(s.distance)
      rock[k]=s.rock
      pattern[k]=G.U.hash(Math.floor(u/13),v,seed)*255
    }
    let last
    return (c,level)=>{
      if(level!==last) {
        for(let k=0;k<n*n;k++) {
          const h=height[k]+level,b=pattern[k]
          let index
          if(h>55) index=b<4?16:b<18?3:h>80?2:b<90?0:1
          else if(h>14) index=b<6?17:h>46?4:b<39?6:5
          else if(h>0) index=h<4 || b<28?8:h<9?7:6
          else if(rock[k] && height[k]>-100) index=h>-7?15:b<36?14:13
          else index=h>-5?9:h>-11?12:b<12?9:b<83?11:10
          pixels[k]=palette[index]
        }
        ctx.putImageData(image,0,0)
        last=level
      }
      c.drawImage(cv,x,y,size,size)
    }
  }

  function sprite(kind,variant,pose,awake,links=0) {
    const id=[kind,variant,pose,awake,links].join()
    if(cache.has(id)) return cache.get(id)
    const cv=surface(60),pen=cv.getContext('2d')
    pen.translate(30,48)
    function box(col,x,y,w=1,h=w) {
      pen.fillStyle=col
      pen.fillRect(round(x),round(y),w,h)
    }
    function line(col,x,y,u,v,w=1) {
      const n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y)))||1
      for(let i=0;i<=n;i++) box(col,x+(u-x)*i/n-w/2+.5,y+(v-y)*i/n-w/2+.5,w)
    }
    function oval(col,x,y,rx,ry) {
      for(let i=-ry;i<=ry;i++) {
        const r=round(rx*Math.sqrt(1-(i/(ry+.16))**2))
        box(col,x-r,y+i,2*r+1,1)
      }
    }
    if(kind!=='pool') oval('#100d19a0',0,4,10,4)
    if(kind==='rock' || kind==='bog-rock') {
      const [shade,face,top,light]=kind==='rock'?
        ['#57414a','#987057','#cda572','#ffe2a1']:['#42344f','#716180','#a398b8','#e3d6ef']
      // Low, stepped facets. Keep the shoulder and foot on the tile edge.
      const h=9+variant
      oval('#0b0814b0',1,6,9,3)
      box(ink,-8,-4,16,9);box(ink,-6,-7,13,14);box(ink,-4,-h,9,16)
      box(ink,-6,-h+2,12,4);box(ink,-7,-6,14,11)
      box(shade,-6,-4,13,8);box(shade,-5,3,11,3)
      box(face,-7,-4,10,7);box(face,-5,-6,10,7);box(face,-5,2,5,2)
      box(top,-6,-5,9,4);box(top,-5,-h+3,10,h-5);box(top,-3,1-h,7,4)
      box(light,-3,1-h,6,1);box(light,-5,3-h,2,1);box(light,-6,-4,1,3)
      line(shade,3-variant,-1,1-variant,1);box(shade,1-variant,1,1,3)
      box(face,-3,-h+4,3,1);box(top,-5,0,2,1)
      if(variant!==1) {
        box(ink,2,2,6,4);box(ink,3,1,4,6)
        box(face,3,3,4,2);box(top,4,2,2,2);box(light,3,3)
      }
    } else if(kind==='pool') {
      // Join adjacent water tiles. Continue the recessed lip around inside
      // corners where the two side neighbours meet a dry diagonal.
      for(let j=0;j<16;j++) for(let i=0;i<16;i++) {
        const edges=[15-i,15-j,i,j]
        let depth=16
        for(let k=0;k<4;k++) {
          const next=(k+1)%4,d=edges[k]+edges[next]
          if(!(links&1<<k)) {
            depth=Math.min(depth,edges[k])
            if(!(links&1<<next)) depth=Math.min(depth,d-3)
          } else if((links&1<<next) && !(links&16<<k)) depth=Math.min(depth,d)
        }
        if(depth<0) continue
        const fleck=(7*i+3*j+variant)%9
        const col=depth===0?'#0c0a16':depth===1?(fleck<3?'#76a992':'#b7d7a8'):
          depth===2?(j>8?'#549789':'#27213a'):depth===3?'#1c2943':'#2d5365'
        box(col,i-8,j-8)
      }
      box('#58979b',-4,2-variant,5,1);box('#a6dfc9',-3,2-variant,2,1)
      box('#72afb3',1,-3+variant,3,1)
      if(variant===1) {
        oval('#161329',-1,1,3,2);oval('#669867',-1,0,3,2)
        box('#c6db76',-3,-1,3,1);box('#223446',1,0,2,1)
      } else if(variant===2) {
        line(ink,-5,-3,-6,-8,2);line(ink,-4,-3,-3,-7,2)
        line('#81a964',-5,-3,-6,-8);line('#c7d588',-4,-3,-3,-7)
      }
    } else if(kind==='ruin' || kind==='pillar') {
      const pillar=kind==='pillar',h=pillar?26:8+variant*2
      box(ink,-9,-7,18,13);box('#8d735b',-8,-6,16,11)
      box('#c5a77b',-8,-6,16,6);box('#f4de9c',-8,-6,16,1)
      box(ink,-7,-h,14,h+1);box('#886c59',-6,-h+1,12,h-1)
      box('#daba86',-6,-h+1,8,h-1);box('#f7daa1',-6,-h+2,2,h-2)
      if(pillar) {
        for(const i of [-3,1,4]) box('#705749',i,-h+3,1,h-5)
        box(ink,-8,-5,16,5);box('#b28961',-7,-4,14,3);box('#f9df9a',-7,-4,14,1)
        box(ink,0,-h-4,7,6);box('#ffe7a9',1,-h-3,5,5)
        box('#bb956c',2,-h-2,4,3)
      }
      box('#ffe5ae',-6,-h,10,3);box('#ad885e',-4,-h+2,4,1)
      if(variant!==1) {
        line('#534141',-1,-h+3,-3,-h+5);line('#534141',-3,-h+5,0,-h+8)
      } else {
        box('#af9362',-5,-h+3,7,2);box('#564038',-4,-h+4,4,1)
      }
      if(variant===2) {
        box(ink,3,-h,4,3);box('#ccaf7e',3,-h+3,3,2)
        box('#8b8944',-6,-h-1,5,2)
      }
      for(let i=0;i<3;i++) box('#b8a454',-7+i*2,round(5-i%2),2,2)
    } else if(kind==='fissure' || kind==='obsidian') {
      oval(ink,0,0,10,7)
      const directions=[[1,0],[0,1],[-1,0],[0,-1]]
      for(const [color,width] of [[ink,11],['#782d31',8],['#cb3916',5],['#ff801b',3],['#ffdf5b',1]]) {
        for(const [i,[dx,dy]] of directions.entries()) {
          if(!(links&1<<i)) continue
          const bend=(i+variant)%2===0?2:-2
          const a=dx*4-dy*bend,b=dy*4+dx*bend
          line(color,0,0,a,b,width);line(color,a,b,dx*8,dy*8,width)
        }
        if(!links) line(color,-5,3,5,-3,width)
      }
      for(const [x,y,h] of [[-6,-2,6],[5,4,4],[0,0,kind==='obsidian'?25+variant*4:0]]) {
        for(let i=0;i<h;i++) {
          const r=Math.ceil((h-i)/h*(h>10?7:4)),u=x+round(i*.14)
          box(ink,u-r,y-i,r*2+1,1)
          box('#50475f',u-r+1,y-i,r,1)
          box('#96859d',u-r+1,y-i,1)
          box('#2d233c',u+1,y-i,r-1,1)
          if(i<4 || i<h*.53 && h>10) box('#f36832',u+r-1,y-i)
        }
      }
    } else if(kind==='coral' || kind==='reef') {
      for(const [x,y,h] of [[0,0,8],[-5,3,4],[6,4,5]]) {
        oval('#0a2034',x,y,6,h);oval('#26526a',x-1,y-2,5,h-1)
        oval('#488e9e',x-1,y-h+1,4,2);box('#88cbbe',x-3,y-h,4,1)
      }
      if(kind==='coral' || variant===1) for(const s of [-1,1]) {
        const h=kind==='coral'?20:12
        for(const [col,w] of [['#392342',4],['#ef7268',2]]) {
          line(col,0,-5,4*s,-h,w)
          line(col,2*s,-h*.6,7*s,-h*.72,w)
          line(col,7*s,-h*.72,8*s,-h*.93,w)
        }
        box('#ffd59a',4*s,-h,2);box('#ffd59a',8*s,-h*.93,2)
      }
    } else if(kind==='bramble') {
      box(ink,-8,-14,16,20)
      for(const s of [-1,1]) {
        for(const [col,w] of [[ink,6],['#ae482e',4],['#ffbc54',2]])
          line(col,-7*s,-15,7*s,4,w)
        for(let i=0;i<4;i++) line('#ffe5a2',(-6+i*4)*s,-14+i*5,(-1+i*4)*s,-16+i*5)
      }
    } else {
      const swamp=kind==='corrupt' || kind==='roots',tall=kind==='corrupt' || kind==='trunk'
      const bark=swamp?'#55374f':'#68432d',edge=swamp?'#aa6683':'#b87d46'
      const branch=(x,y,u,v,w)=>{
        line(ink,x,y,u,v,w+2);line(bark,x,y,u,v,w);line(edge,x-1,y-1,u-1,v-1)
      }
      for(const s of [-1,1]) {
        branch(0,-6,s*7,4,4)
        branch(0,0,s*8,-3,3)
        if(tall) {
          branch(0,0,s*2,-20,7)
          const dx=swamp?pose+s*2:0
          branch(s*2,-18,s*13,-25+dx,4)
          branch(s*13,-25+dx,s*12,-34+dx,2)
          branch(s*12,-25+dx,s*20,-28+dx,2)
          branch(s*20,-28+dx,s*21,-33+dx,1)
          branch(s*2,-18,s*5,-34+dx,4)
          branch(s*5,-34+dx,s*2,-40+dx,2)
          if(swamp) {
            branch(s*14,-25+dx,s*23,-23+dx,2)
            branch(s*23,-23+dx,s*25,-18+dx,1)
            branch(s*5,-34+dx,s*11,-39+dx,1)
            branch(s*3,-8,s*12,-3,3)
            for(let i=0;i<4;i++) line('#778953',s*(13+i*2),-25+dx,s*(13+i*2),-20+dx+i%3*2)
          } else {
            line('#412633',s*3,-13,s*3,-5)
            line('#cf9461',s*2,-15,s,-11)
          }
        }
      }
      if(swamp) {
        for(let i=0;i<4;i++) {
          const x=round(7*sin(i*4+variant)),y=round(3*cos(i*2))-5
          box('#96bd67',x,y,3,2);box('#e7e99a',x+1,y-1)
        }
        if(tall) {
          oval(ink,0,-15,6,9);oval('#42203e',0,-16,5,7)
          for(const s of [-1,1]) {
            line(awake?'#ff402e':'#cd66ff',s,-17,s*5,-19,3)
            line(awake?'#fff9a9':'#ffe9ff',s,-17,s*4,-18)
            line(ink,s,-11,s*3,-13,3)
            box('#f6d69c',s*3,-14,1,2)
            for(let i=0;i<3;i++) box('#69506b',s*(14+2*i),-28+pose,1,9-i*2)
          }
          box(awake?'#ff7636':'#db77ff',-1,-30+pose,3,6)
          box('#ffeac0',0,-29+pose,1,4)
        }
      } else {
        const h=tall?26:9
        for(const [x,y,r] of [[-6,2,6],[6,1,6],[0,-4,8]]) {
          const a=y-h+variant
          oval(ink,x,a,r+1,r);oval('#14553c',x,a,r,r-1)
          oval('#298151',x-1,a-2,r-1,r-3)
          for(let i=0;i<14;i++) {
            const u=x+round(sin(i*17+variant)*(r-1)),v=a+round(cos(i*3+variant)*(r-2))
            box(v<a-2?'#77b84e':v<a+2?'#3f9541':'#175336',u,v,2,2)
          }
          box('#76b655',x-3,a-r+1,5,2);box('#b7d45e',x-2,a-r,2)
        }
      }
    }
    cache.set(id,cv)
    return cv
  }

  function draw(c,x,y,w,h,time,seed) {
    const env=G.Environment,reduced=G.Settings.get('reduceMotion'),plane=G.Game.st.plane.id
    const blocks=G.Routes.nearby(x+w/2,y+h/2,Math.max(w,h)/2+82)
    blocks.push(...env.walls.values())
    blocks.sort((a,b)=>a.y-b.y)
    for(const b of blocks) {
      if(b.hp || b.y<y-24 || b.y>y+h+90 ||
         b.x<x-50 || b.x>x+w+50) continue
      if((b.kind==='rock' || b.kind==='pool') && plane!=='plains' && plane!=='bog') continue
      const variant=Math.floor(G.U.hash(b.x,b.y,seed)*3),tree=b.kind==='corrupt'
      const lash=tree && env.lashes.find(l=>l.x===b.x && l.y===b.y && l.age<l.wind+.16)
      const pose=tree && !reduced?round(2*sin(time*(lash?12:3)+variant)):0
      let links=0
      if(b.kind==='pool' || b.kind==='fissure' || b.kind==='obsidian') {
        const i=Math.floor(b.x/32),j=Math.floor(b.y/32)
        const dirs=[[1,0],[0,1],[-1,0],[0,-1]]
        if(b.kind==='pool') dirs.push([1,1],[-1,1],[-1,-1],[1,-1])
        for(const [n,[u,v]] of dirs.entries()) {
          const kind=G.Routes.obstacle(i+u,j+v)?.kind
          if(b.kind==='pool'?kind==='pool':kind==='fissure' || kind==='obsidian') links|=1<<n
        }
      }
      const kind=plane==='bog' && b.kind==='rock'?'bog-rock':b.kind
      c.drawImage(sprite(kind,variant,pose,!!lash,links),b.x-60,b.y-96,120,120)
    }
    for(const b of env.walls.values()) if(b.hp) {
      c.drawImage(sprite('bramble',0,0,false),b.x-60,b.y-96,120,120)
      c.fillStyle=ink;c.fillRect(b.x-20,b.y-47,40,10)
      c.fillStyle='#ffba60'
      for(let k=0;k<b.hp;k++) c.fillRect(b.x-17+k*12,b.y-44,10,4)
    }
  }
  function ground(c) {
    const reduced=G.Settings.get('reduceMotion')
    for(const z of G.Environment.embers) G.HazardArt.paint(c,z,reduced)
    for(const l of G.Environment.lashes) if(l.age<=l.wind+.18) {
      c.beginPath();c.moveTo(l.x,l.y);c.arc(l.x,l.y,l.r,l.angle-l.arc,l.angle+l.arc)
      c.fillStyle=G.Danger.crimson+'54';c.fill()
    }
    for(const t of G.Environment.traps) {
      if(t.armed && !t.solid) {
        if(t.to) {
          c.beginPath();c.moveTo(t.x,t.y);c.lineTo(t.to.x,t.to.y)
          c.strokeStyle=G.Hazards.themes[t.key].color+'80'
          c.lineWidth=t.r*2;c.lineCap='round';c.stroke();c.lineCap='butt'
        }
        if(t.type==='sapling') c.drawImage(sprite('corrupt',0,0,true),t.x-45,t.y-72,90,90)
        else G.HazardArt.paint(c,{...t,age:t.age%1,wind:1},reduced)
        continue
      }
      if(!t.armed) continue
      c.fillStyle=ink
      c.beginPath();c.arc(t.x,t.y,t.r*.78,0,tau);c.fill()
      c.fillStyle=G.Hazards.themes[t.key].color
      for(let i=0;i<12;i++) {
        const a=i*tau/12,d=t.r*(.34+.28*(i%2))
        c.fillRect(round(t.x+cos(a)*d)-3,round(t.y+sin(a)*d)-3,6,6)
      }
      if(t.solid) c.drawImage(sprite(t.type==='standard'?'pillar':'hedge',0,0,false),t.x-60,t.y-96,120,120)
    }
  }
  function danger(c) {
    const {crimson,amber,light,violet}=G.Danger
    c.save()
    for(const l of G.Environment.lashes) {
      if(l.age>l.wind+.18) continue
      const k=Math.min(1,l.age/l.wind)
      c.save()
      c.translate(l.x,l.y);c.rotate(l.angle)
      c.beginPath();c.moveTo(0,0);c.arc(0,0,l.r,-l.arc,l.arc);c.closePath()
      G.Danger.outline(c,amber,4)
      c.beginPath();c.arc(0,0,l.r-8,-l.arc,l.arc*(2*k-1))
      G.Danger.outline(c,light,3)
      if(l.hit) {
        const sweep=G.Settings.get('reduceMotion')?0:(l.age-l.wind)/.09-1
        c.rotate(l.arc*sweep)
        c.beginPath();c.moveTo(0,0);c.lineTo(65,-13);c.lineTo(123,0)
        G.Danger.outline(c,crimson,11)
        c.strokeStyle=light;c.lineWidth=3;c.stroke()
      }
      c.restore()
    }
    for(const t of G.Environment.traps) {
      c.save();c.translate(t.x,t.y)
      c.beginPath()
      if(t.to) {
        c.rotate(Math.atan2(t.to.y-t.y,t.to.x-t.x))
        c.roundRect(-t.r,-t.r,88+2*t.r,2*t.r,t.r)
      } else if(t.armed) c.arc(0,0,t.r,0,tau)
      else {
        // Keep a stationary warning under a fallen foe without a countdown ring.
        c.moveTo(0,-t.r);c.lineTo(t.r,0);c.lineTo(0,t.r);c.lineTo(-t.r,0);c.closePath()
      }
      c.fillStyle=violet+'22';c.fill()
      G.Danger.outline(c,violet,3)
      const tint=G.Hazards.themes[t.key].color
      if(t.to) {
        for(let x=32;x<=88;x+=18) {
          c.beginPath();c.moveTo(x-7,-8);c.lineTo(x,0);c.lineTo(x-7,8)
          G.Danger.outline(c,tint,3)
        }
      } else if(t.role===5) {
        for(let i=0;i<8;i++) {
          c.rotate(tau/8)
          c.beginPath();c.moveTo(-6,t.r-9);c.lineTo(0,t.r-24);c.lineTo(6,t.r-9)
          G.Danger.outline(c,tint,3)
        }
      } else if(t.role===1) {
        c.beginPath();c.moveTo(0,-19);c.lineTo(14,0);c.lineTo(0,19);c.lineTo(-14,0);c.closePath()
        G.Danger.outline(c,tint,3)
      }
      c.restore()
      if(!t.armed) continue
      const progress=(t.life-t.age)/(t.life-t.wind)
      c.beginPath();c.arc(t.x,t.y,t.r-6,-tau/4,tau*(progress-.25))
      G.Danger.outline(c,amber,2)
    }
    c.restore()
  }
  return {coast,draw,ground,danger}
})()
