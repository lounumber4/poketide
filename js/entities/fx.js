G.FX = (() => {
  const list=[]
  function add(x,y,life,paint) {
    if (list.length>180) list.shift()
    list.push({x,y,life,age:0,paint})
  }
  function ring(x,y,a,b,color,time=.25,width=3) {
    add(x,y,time,(c,k)=>{
      c.strokeStyle=color
      c.lineWidth=width
      c.beginPath()
      c.arc(0,0,a+(b-a)*k,0,Math.PI*2)
      c.stroke()
    })
  }
  function line(x,y,u,v,color,width) {
    add(x,y,.23,(c,k)=>{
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
  function sheet(x,y,name) {
    add(x,y,G.FXSheets.duration(name),(c,k)=>G.FXSheets.draw(c,name,k*G.FXSheets.frames(name),0,0,{scale:1}))
  }
  function dmgText(x,y,text,color) {
    add(x,y,.65,(c,k)=>{
      c.font='bold 18px Pixel'
      c.textAlign='center'
      c.strokeStyle='#14122e'
      c.lineWidth=4
      c.strokeText(text,0,-k*38)
      c.fillStyle=color
      c.fillText(text,0,-k*38)
    })
  }
  function tick(dt) {
    for(let i=list.length-1;i>=0;i--) if((list[i].age+=dt)>=list[i].life) list.splice(i,1)
  }
  function draw(c) {
    for(const fx of list){
      c.save()
      c.translate(fx.x,fx.y)
      const k=fx.age/fx.life
      c.globalAlpha=Math.min(1,(1-k)*2)
      fx.paint(c,k)
      c.restore()
    }
  }
  return {ring,line,dmgText,sheet,draw,tick,clear:()=>list.length=0}
})()
