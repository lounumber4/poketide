G.FX = (() => {
  const procs=[],other=[],primary=[],impacts=[],hostile=[],labels=[],numbers=[],cooldown=new Map(),tau=Math.PI*2
  const queues=[procs,other,primary,impacts,hostile,numbers,labels]
  const maxBursts=24,maxParticles=72,maxNumbers=10
  let particles=0
  const reduced=()=>G.Settings.get('reduceMotion')
  let clock=0,nextCast=0,flash=0,power=0,age=0,ux=0,uy=0
  // Only transient artwork goes into these queues. Attack hitboxes, pending
  // warnings and damaging projectiles live in the simulation until resolved.
  function add(group,x,y,life,paint,count=0) {
    if(group.length>=maxBursts) return
    particles+=count
    group.push({x:Math.round(x),y:Math.round(y),life,age:0,paint,count})
  }
  function ring(group,x,y,a,b,color,time=.25,width=3) {
    add(group,x,y,time,(c,k)=>{
      c.strokeStyle=color
      c.lineWidth=width
      c.beginPath()
      c.arc(0,0,a+(b-a)*k,0,tau)
      c.stroke()
    })
  }
  function line(group,x,y,u,v,color,width) {
    add(group,x,y,.23,(c,k)=>{
      // A narrow core and stepped edges show a wide beam's full footprint
      // without painting a solid block across the terrain.
      if(group!==impacts && width>=16) {
        const length=Math.hypot(u-x,v-y),r=width*(1-k)/2
        c.rotate(Math.atan2(v-y,u-x))
        const band=c.createLinearGradient(0,-r,0,r)
        for(const [pos,tint] of [[0,color],[.06,color],[.06,color+'42'],[.32,color+'42'],
          [.32,color+'99'],[.43,color],[.46,'#fff'],[.54,'#fff'],[.57,color],[.68,color+'99'],
          [.68,color+'42'],[.94,color+'42'],[.94,color],[1,color]]) band.addColorStop(pos,tint)
        c.fillStyle=band
        c.beginPath()
        c.moveTo(0,0); c.lineTo(r,-r); c.lineTo(length-r,-r)
        c.lineTo(length,0); c.lineTo(length-r,r); c.lineTo(r,r); c.closePath()
        c.fill()
        return
      }
      c.strokeStyle=color
      c.lineWidth=width*(1-k)
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(u-x,v-y)
      c.stroke()
      c.strokeStyle='#fff'
      c.lineWidth=2
      c.stroke()
    })
  }
  const shapes=group=>({ring:ring.bind(null,group),line:line.bind(null,group)})
  const mainWeapon=shapes(primary),extraWeapon=shapes(other)
  function sheet(x,y,name) {
    add(procs,x,y,G.FXSheets.duration(name),(c,k)=>G.FXSheets.draw(c,name,k*G.FXSheets.frames(name),0,0,{scale:1}))
  }
  // Each burst uses one effect slot and never consumes a gameplay random roll.
  function sparks(x,y,color,count=7,speed=155,group=procs) {
    if(reduced()) {count=Math.ceil(count/2); speed*=.5}
    count=Math.min(16,count,maxParticles-particles)
    if(!count) return
    const phase=(x+y+clock)%tau
    add(group,x,y,.32,(c,k)=>{
      const distance=speed*.32*k*(2-k)
      for(let i=0;i<count;i++) {
        const a=i*tau/count+phase,d=distance*(1-(i*7%5)*.085)
        const dx=Math.cos(a)*d,dy=Math.sin(a)*d
        const px=Math.round(dx),py=Math.round(dy)
        c.fillStyle=color
        c.fillRect(Math.round(dx*.81)-1,Math.round(dy*.81)-1,3,3)
        c.fillRect(px-2,py-2,5,5)
        c.fillStyle='#fff9da'
        c.fillRect(px-1,py-1,3,3)
      }
    },count)
  }
  function castRing(x,y,color,radius=65) {
    if(clock<nextCast) return false
    nextCast=clock+.15
    if(reduced()) radius*=.65
    add(procs,x,y,.34,(c,k)=>{
      const r=16+(radius-16)*(1-(1-k)**2)
      c.scale(1,.65)
      c.strokeStyle=color
      c.lineWidth=3
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
      c.strokeStyle='#fff7cf'
      c.lineWidth=1.5
      for(let i=0;i<8;i++) {
        const a=i*tau/8
        c.beginPath();c.arc(0,0,r-5,a,a+.42);c.stroke()
        c.fillStyle=color
        c.fillRect(Math.round(Math.cos(a)*r)-3,Math.round(Math.sin(a)*r)-4,6,8)
      }
    })
    return true
  }
  function text(c,k,value,color,rise,size,crit=false) {
    c.font=(crit?'900 ':'700 ')+size+'px Pixel'
    c.textAlign='center'
    c.lineJoin='round'
    c.strokeStyle='#090812'
    c.lineWidth=crit?7:5
    const dy=Math.round(-k*rise)
    c.strokeText(value,0,dy)
    // Pixel has a single weight. Thicken the face as well as the shadow.
    if(crit) {
      c.strokeStyle=color
      c.lineWidth=1.2
      c.strokeText(value,0,dy)
    }
    c.fillStyle=color
    c.fillText(value,0,dy)
  }
  function dmgText(x,y,value,color,target,crit=false) {
    const rise=reduced()?10:34
    if(typeof value!=='number') return callout(x,y,value,color)
    if(value<=0) return
    // Fold same-target pellets into one total. A later crit promotes the
    // whole number, even if the screen is already full of smaller hits.
    const priority=target && target===G.Game?.player?3:crit?2:value>=50?1:0
    const recent=target && numbers.find(t=>t.target===target && t.age<.24)
    if(recent) {
      recent.value+=value
      if(priority>recent.priority) Object.assign(recent,{priority,color})
      return
    }
    const overlap=numbers.find(t=>Math.abs(t.x-x)<44 && Math.abs(t.y-y-rise*t.age/t.life)<20)
    if(overlap && overlap.priority>=priority) return
    if(overlap) numbers.splice(numbers.indexOf(overlap),1)
    else if(numbers.length>=maxNumbers) {
      const lowest=numbers.reduce((a,b)=>a.priority<=b.priority?a:b)
      if(priority<=lowest.priority) return
      numbers.splice(numbers.indexOf(lowest),1)
    }
    const number={x:Math.round(x),y:Math.round(y),value,target,priority,color,age:0,life:.48,
      paint:(c,k)=>text(c,k,Math.ceil(number.value),number.color,rise,
        number.priority===2?26:number.priority?20:17,number.priority===2)}
    numbers.push(number)
  }
  function damage(target,amount,crit=false) {
    const incoming=target===G.Game?.player
    const y=incoming?target.y-target.bodyH-23:target.boss || target.hp<=0?target.y-target.bodyH:target.barY()-5
    dmgText(target.x,y,amount,incoming?'#ff515e':crit?'#88ff53':'#4bff89',target,crit)
  }
  function heal(p,gain,boss) {
    const green='#76ff9d'
    ring(procs,p.x,p.y-10,12,boss?82:48,green,.43,4)
    sparks(p.x,p.y-22,green,boss?14:7,108)
    callout(p.x,p.y-p.bodyH,'+'+Math.max(1,Math.round(gain)),'#7cfaff',true)
  }
  function callout(x,y,label,color,healing=false) {
    if(!healing && clock<cooldown.get(label)) return false
    const major=healing || label==='ASCENDED!' || label==='EVOLVED!' || label==='PHASE II'
    if(labels.length>=6) {
      if(!major) return false
      labels.shift()
    }
    // Keep stacked status effects clear of damage numbers and each other.
    y-=32
    if(numbers.some(t=>t.target===G.Game?.player && Math.abs(t.x-x)<72 && Math.abs(t.y-y)<26)) y-=28
    for(let row=0;labels.some(t=>Math.abs(x-t.x)<108 && Math.abs(y-t.y)<26);row++){
      if(row===2 && !major) return false
      y-=27
    }
    if(!healing) cooldown.set(label,clock+.55)
    const rise=reduced()?4:26
    labels.push({x:Math.round(x),y:Math.round(y),label,age:0,life:major?.95:.55,
      paint:(c,k)=>text(c,k,label,color,rise,major?24:18)})
    return true
  }
  function shake(strength,dx=0,dy=1) {
    if(reduced() || strength<power) return
    const length=Math.hypot(dx,dy)
    ux=length?dx/length:0
    uy=length?dy/length:1
    power=Math.min(8,strength)
    age=0
  }
  function offset() {
    if(!power || reduced()) return [0,0]
    const k=power*Math.cos(age*70)
    return [ux*k,uy*k]
  }
  function ascend(x,y,label='ASCENDED!') {
    const gold='#ffda74'
    ring(procs,x,y,22,reduced()?80:166,gold,.62,5)
    sparks(x,y-34,gold,28,345)
    callout(x,y-85,label,gold)
    shake(4,.35,-1)
    if(!reduced()) flash=.22
  }
  function tick(dt) {
    clock+=dt
    if(cooldown.size>64) for(const [key,until] of cooldown) if(until<=clock) cooldown.delete(key)
    age+=dt
    power*=Math.exp(-10*dt)
    if(reduced() || power<.05) power=0
    flash=reduced()?0:Math.max(0,flash-dt)
    for(const group of queues) {
      for(let i=group.length-1;i>=0;i--) if((group[i].age+=dt)>=group[i].life) {
        particles-=group[i].count||0
        group.splice(i,1)
      }
    }
  }
  function draw(c,group=procs) {
    for(const fx of group){
      c.save()
      c.translate(fx.x,fx.y)
      const k=fx.age/fx.life
      c.globalAlpha*=Math.min(1,(1-k)*2)
      fx.paint(c,k)
      c.restore()
    }
  }
  function clear() {
    for(const group of queues) group.length=0
    particles=clock=nextCast=flash=power=age=0
    cooldown.clear()
  }
  return {...shapes(procs),impact:shapes(impacts),dmgText,damage,sheet,draw,tick,clear,sparks,castRing,callout,heal,shake,offset,ascend,
    weapon(main){return main?mainWeapon:extraWeapon},
    drawWeapon(c,main){draw(c,main?primary:other)},
    hostile:{ring:ring.bind(null,hostile),sparks:(x,y,color,count,speed)=>sparks(x,y,color,count,speed,hostile)},
    drawHostile(c){draw(c,hostile)},
    drawImpacts(c){draw(c,impacts)},
    drawLabels(c){draw(c,numbers);draw(c,labels)},get flash(){return reduced()?0:flash},
    get count(){return queues.reduce((n,q)=>n+q.length,0)},get particles(){return particles},
    get callouts(){return labels.map(t=>t.label)}}
})()
