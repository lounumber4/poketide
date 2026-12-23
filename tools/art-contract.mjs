import {dimensions,validate} from './check-sprites.mjs'

// Share timing and world measurements with the base species. Only source
// rectangles and their foot anchors are expressed in double-resolution pixels.
export function bossVariant(boss,creature) {
  const dex='boss-'+boss.dex
  const slug=dex+'-'+boss.name.toLowerCase().replaceAll(' ','-')
  const sheets={}
  for(const [name,m] of Object.entries(creature.art.sheets)){
    sheets[name]={...m,w:m.w*2,h:m.h*2,ax:m.ax*2,ay:m.ay*2}
  }
  return {...creature,dex,slug,baseDex:boss.dex,art:{...creature.art,sheets,foil:false}}
}

export function sheetsFor(art){
  if(art.source==='bespoke') return art.sheets
  const w=art.size==='large'?48:32
  const durations={Idle:[12,10,12,10],Walk:[6,6,6,6],Attack:[4,4,5,4,5],Hurt:[5,6],Faint:[7,7,8,10]}
  return Object.fromEntries(Object.entries(durations).map(([name,d])=>[name,
    {w,h:w,n:d.length,r:1,ax:w/2,ay:w-3,d}]))
}
export function metadata(c) {
  function measure(sheets,dir) {
    const out={}
    for(const [name,s] of Object.entries(sheets)){
      if(!['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].includes(name)) throw Error('Unknown animation '+name)
      const [width,height]=dimensions('assets/creatures/'+c.dex+'/'+dir+name+'.png')
      const n=s.n??s.d?.length,r=s.r??1,w=width/n,h=height/r
      if((s.w!=null&&w!==s.w)||(s.h!=null&&h!==s.h)) throw Error(name+' frame dimensions')
      out[name]={w,h,n,r,d:s.d,ax:s.ax,ay:s.ay}
    }
    return out
  }
  try {
    const a=measure(sheetsFor(c.art),'')
    const meta={s:c.shadow,hv:c.hovering,a,fl:c.art.fl,sh:!!c.art.foil}
    if(c.signature || c.baseDex) meta.portraitSize=96
    if(c.baseDex) meta.density=2
    if(c.art.source==='bespoke'){
      meta.paletteSize=c.art.options.paletteSize
      meta.bodySize=c.art.size==='large'?48:32
      meta.bodyHeight=(c.art.options.bodyHeight??c.art.options.frame-8+(c.art.options.outline?2:0))+(c.hovering?3:0)
    }
    if(meta.sh){
      meta.sa=measure(c.art.foil,'s/')
      meta.sm=Object.keys(a).filter(name=>!meta.sa[name])
    }
    validate(c.dex,meta)
    return meta
  } catch(e) {throw Error('content/creatures.json ['+c.dex+'] art '+e.message)}
}
