import {readFileSync} from 'node:fs'
import {budget} from './budget.mjs'
export const pairs='WU UB BR RG GW WB UR BG RW GU'.split(' ')
const ids=[...'WUBRGC']
const hex=v=>/^#[0-9a-f]{6}$/i.test(v)
const text=v=>typeof v==='string' && v.trim().length>0
const slug=v=>/^[a-z][a-z0-9-]*$/.test(v) && text(v)
const range=(v,min,max)=>Number.isFinite(v) && v>=min && v<=max
const int=(v,min,max)=>Number.isInteger(v) && range(v,min,max)
const list=(v,test=text)=>Array.isArray(v) && v.length>0 && v.every(x=>test(x))
const unique=v=>new Set(v).size===v.length
const positive=v=>Number.isFinite(v) && v>0
const kinds={
  projectile:'speed size count life', melee:'radius arc', beam:'radius width', orbit:'count radius speed size',
  nova:'count speed life size', aura:'radius', buff:'amount dur stacks', boomerang:'speed count radius size',
  chain:'count radius', mine:'count radius dur', meteor:'count radius', turret:'rate range speed size count dur',
  dash:'radius width', trail:'radius dur', cone:'count arc speed life size'
}
export const roles='chase charger ranged tank healer shielder bomber summoner beamer zoner fan jumper'.split(' ')
const statKeys='dmg atkSpd spd area dur critDmg gold xp pickup heal hpPct cdr reduce orbCost contactLess crit luck dodge armor regen hp proj thorns lifesteal burn poison slow stun choices'.split(' ')
const hooks='levels revive superDmg calm reserve smoke sash restore unripe burnBlast slowBlast barb reaper'.split(' ')
const icons='heart fist boot clock shield sprout magnet book coin cards star up ban spark flag vault'.split(' ')
export function load(){
  const read=name=>{
    const file='content/'+name+'.json'
    try{return JSON.parse(readFileSync(file,'utf8'))}
    catch(e){throw Error(file+' '+e.message)}
  }
  const {colors,guilds}=read('colors'), creatures=read('creatures'), spells=read('spells')
  const artifacts=read('artifacts'), upgrades=read('upgrades'), world=read('planes'), bosses=read('bosses')
  const profiles=read('boss-encounters')
  const encounters=read('encounters').concat(profiles)
  const champions=read('champions'),foes=read('foes')
  const {planes,startOpen,unlockLevels,waves}=world
  function require(ok,file,id,field) {
    if(!ok) throw Error('content/'+file+'.json ['+id+'] invalid or missing '+field)
  }
  function rows(file,rows,validate){
    require(list(rows,v=>v&&typeof v==='object'),file,'root','records')
    const keys=new Set(), names=new Set()
    for(const [index,x] of rows.entries()){
      const key=x.id??x.dex
      const check=(ok,field)=>require(ok,file,key??index,field)
      check(!keys.has(key) && (file==='colors'?ids.includes(key):['creatures','champions','bosses','foes'].includes(file)?int(key,1,2147483647):slug(key)),'unique id or dex')
      check(text(x.name)&&!names.has(x.name.toLowerCase()),'unique name')
      keys.add(key);names.add(x.name.toLowerCase())
      validate(x,check,index)
    }
  }
  const worldCheck=(valid,field)=>require(valid,'planes','root',field)
  worldCheck(waves.RINGS.length===4 && waves.RINGS.every((r,i)=>r.from===1+3*i && positive(r.scale)) &&
    waves.RINGS.flatMap(r=>r.tiers).join(',')==='0,1,2,3,4,5','depth rings')
  rows('planes',planes,(p,check,i)=>{
    check(ids.includes(p.color),'color')
    check(['forest','coast','rivers','garden','crater','ruins','snow','streets','courts'].includes(p.shape),'shape')
    check(['ruin','reef','dead','basalt','tree'].includes(p.prop),'prop')
    check(text(p.flavor),'flavor')
    check(list(p.landmarks,slug)&&unique(p.landmarks)&&p.landmarks.length>=3,'landmarks')
    check(list(p.ambient,slug)&&unique(p.ambient)&&p.ambient.length===2,'ambient')
    const b=p.blessing
    check(text(b?.name)&&text(b.desc)&&b.stats&&Object.keys(b.stats).length>=2,'blessing')
    for(const [k,v] of Object.entries(b.stats))
      check([...statKeys,'range','burnPower','poisonPower','slowPower'].includes(k)&&positive(v),'blessing.'+k)
    for(const k of ['floor','dirt']) check(list(p[k],hex)&&p[k].length===3,k)
    for(const k of ['stone','grass','water','detail'])
      check(list(p.terrain?.[k],hex)&&p.terrain[k].length===3,'terrain.'+k)
    for(const k of ['grass','tree']) check(range(p[k],0,1),k)
    check(hex(p.card?.sky)&&text(p.card?.feature),'card')
    check(int(unlockLevels?.[i],0,1000),'unlockLevels')
  })
  worldCheck(int(startOpen,1,planes.length)&&unlockLevels.length===planes.length,'unlock settings')
  worldCheck(waves?.TIERS?.length===6 && waves.TIERS[0].from===0,'waves.TIERS')
  worldCheck(list(waves.BOSS_SLOTS,x=>positive(x.at))&&waves.BOSS_SLOTS.length===5,'waves.BOSS_SLOTS')
  for(const [k,rows] of Object.entries(waves)){
    if(k==='RINGS') continue
    const time=k==='TIERS'?'from':'at'
    rows.forEach((x,i)=>{
      for(const key of ['hp','dmg','xp','spd',...(time==='from'?['cast']:[])]) worldCheck(positive(x[key]),k+'['+i+'].'+key)
      worldCheck(list(x.bst,positive)&&x.bst.length===2&&x.bst[0]<=x.bst[1],k+'['+i+'].bst')
      worldCheck(!i||x[time]>rows[i-1][time],k+'['+i+'].'+time)
    })
  }
  const affinity=id=>planes.some(p=>p.id===id)
  rows('colors',colors,(c,check,i)=>{
    check(colors.length===6&&c.id===ids[i],'wheel order')
    for(const k of ['primary','secondary','accent','dark']) check(hex(c.palette?.[k]),'palette.'+k)
    for(const k of ['mana','tagline','glyph']) check(text(c[k]),k)
    check(list(c.keywords),'keywords')
    check(i===5?c.plane===null:affinity(c.plane),'plane')
    const edges=i===5?[]:[ids[(i+1)%5],ids[(i+2)%5]]
    check(c.strong && Object.keys(c.strong).length===edges.length && edges.every(id=>text(c.strong[id])),'strong edges')
  })
  require(list(guilds,g=>pairs.includes(g?.id)&&text(g.name)&&text(g.motto)&&text(g.mechanic)) &&
    guilds.length===pairs.length && unique(guilds.map(g=>g.id)) && unique(guilds.map(g=>g.name)),'colors','guilds','ten distinct pairs, names, mottos and mechanics')
  const spellNames=spells.flatMap(s=>[s.name,s.ascended?.name])
  require(unique(spellNames),'spells','root','unique base and ascended names')
  rows('spells',spells,(s,check)=>{
    check(list(s.colors,x=>ids.includes(x)) && (s.colors.length===1||pairs.includes(s.colors.join(''))) &&
      s.color===s.colors[0] && JSON.stringify(s.colors)===JSON.stringify(s.learn),'colors / primary color / learn')
    check(Object.hasOwn(kinds,s.kind),'kind')
    check(text(s.desc)&&text(s.ascended?.name),'description or ascended name')
    const fields=['cd',...kinds[s.kind].split(' ')]
    if(s.kind!=='buff') fields.push('dmg')
    else check(s.params?.stat==='def','params.stat')
    for(const k of fields) check(positive(s.params?.[k]),'params.'+k)
    for(const [k,v] of Object.entries(s.params)) if(k!=='stat'){
      check((fields.includes(k)||'spread pierce knock slow drain guard poison burn execute hex'.split(' ').includes(k)) &&
        range(v,0,10000),'params.'+k)
      if(['pierce','count','stacks'].includes(k)) check(Number.isInteger(v),'integer '+k)
      if(['slow','execute','guard'].includes(k)) check(v<1,'fraction '+k)
    }
    check(list(s.ladder,l=>text(l?.t))&&s.ladder.length===4,'ladder')
    for(const [i,mods] of [...s.ladder.map(l=>l.m),s.ascended.mods].entries()){
      check(mods && Object.keys(mods).length,'modifiers '+i)
      for(const [k,v] of Object.entries(mods)) check(positive(v)&&Number.isFinite(s.params[k]),'modifiers '+i+'.'+k)
    }
  })
  for(const id of ids) require(spells.filter(x=>x.color===id).length>=3,'spells',id,'pool size')
  for(const kind in kinds) require(spells.some(s=>s.kind===kind),'spells',kind,'coverage')
  const slugs=new Set()
  rows('creatures',creatures,(c,check)=>{
    check(slug(c.slug)&&!slugs.has(c.slug),'unique slug')
    slugs.add(c.slug)
    for(const k of ['title','archetype','flavor']) check(text(c[k]),k)
    for(const k of ['keywords','creatureTypes']) check(list(c[k]),k)
    check(list(c.colors,x=>ids.includes(x))&&unique(c.colors)&&c.colors.length<=2&&(!c.colors.includes('C')||c.colors.length===1),'colors')
    check(int(c.rarity,1,5)&&int(c.bst,1,1500),'rarity or bst')
    for(const [k,low,high] of [['hp',1,600],['spd',20,350],['atk',.1,6]]) check(range(c.stats?.[k],low,high),'stats.'+k)
    check(typeof c.starter==='boolean'&&typeof c.hovering==='boolean'&&int(c.shadow,0,2),'starter / hovering / shadow')
    check(c.legendary===undefined||typeof c.legendary==='boolean','legendary')
    check(roles.includes(c.role),'role')
    check(int(c.tier,0,5)&&range(c.bst,...waves.TIERS[c.tier].bst),'tier / bst bounds')
    check(typeof c.boss==='boolean' && c.boss===(c.rarity===5),'rarity-5 boss flag')
    if(c.starter){
      // First forms can trade durability for speed or power within a shared budget.
      const {hp,spd,atk}=c.stats
      check(int(hp,85,125)&&int(spd,90,120)&&range(atk,1.05,1.2)&&range(hp+spd+100*atk,305,335),'starter budget')
    }
    if(c.dex>10){
      const expected=budget(c.rarity,c.role,c.tier,c.boss&&c.colors[0]==='C')
      if(!c.starter) for(const [k,v] of Object.entries(expected.stats)) check(c.stats[k]===v,'budget stats.'+k+' (expected '+v+')')
      check(c.bst===expected.bst,'budget bst (expected '+expected.bst+')')
    }
    check(list(c.planes,affinity)&&unique(c.planes),'planes')
    const identity=c.colors.join('')
    check(c.colors.length===2?pairs.includes(identity)&&c.guild===identity:c.guild===undefined,'guild')
    if(c.guild) for(const id of c.colors)
      check(colors.find(x=>x.id===id).keywords.some(k=>c.keywords.includes(k)),'guild keyword from '+id)
    const spell=spells.find(s=>s.id===c.starterSpell)
    check(spell && spell.colors.join('')===identity && spell.kind!=='buff','matching damaging starterSpell')
    const chain=c.ascension
    check(list(chain,Number.isInteger)&&unique(chain)&&chain.length<=3&&chain.includes(c.dex)&&
      chain.every(id=>JSON.stringify(creatures.find(x=>x.dex===id)?.ascension)===JSON.stringify(chain)),'reciprocal ascension chain')
    check(chain.every(id=>creatures.find(x=>x.dex===id).colors.join('')===identity),'ascension colors')
    check(!c.starter||(chain[0]===c.dex&&identity.length===1&&identity!=='C'),'first-stage mono starter')
    check(['placeholder','bespoke'].includes(c.art?.source),'art.source')
    if(c.art.source==='placeholder'){
      check(c.art.palette===c.colors[0],'art.palette')
      check(['small','large'].includes(c.art.size)&&text(c.art.silhouette),'art.size / silhouette')
    } else {
      const {sheets,options:o}=c.art
      check(['small','large'].includes(c.art.size),'art.size')
      check(int(o?.paletteSize,8,32)&&int(o.frame,24,128)&&o.frame%8===0,'art.options paletteSize / frame')
      check(o.subjectSize==null||int(o.subjectSize,12,o.frame),'art.options.subjectSize')
      check(o.motion==null||['standard','flight','feathers','spread','membrane','swept','necks','fin-left','fin-right',
        'bound','scuttle','bough','roots','heavy','coil','orrery','channel','converge'].includes(o.motion),'art.options.motion')
      if(o.motion==='converge') check(!o.flare&&!o.bow&&o.bodyHeight>=20,'art.options.converge')
      check(o.strideRange==null||(list(o.strideRange,x=>int(x,0,o.frame+2))&&o.strideRange.length===2&&
        o.strideRange[0]<o.strideRange[1]),'art.options.strideRange')
      const [start,stop]=o.strideRange??[0,o.frame+2]
      check(o.legSplits==null?o.motion!=='scuttle':list(o.legSplits,x=>int(x,start+1,stop-1))&&
        o.legSplits.length===3&&o.legSplits.every((x,i,a)=>!i||a[i-1]<x),'art.options.legSplits')
      check(o.neckSplits==null||(o.motion==='necks'&&list(o.neckSplits,x=>int(x,1,o.frame+1))&&o.neckSplits.length===3&&
        o.neckSplits[0]<o.neckSplits[1]&&o.neckSplits[2]<o.bodyHeight*.5),'art.options.neckSplits')
      check(o.bow==null||(list(o.bow,x=>int(x,0,o.frame+1))&&o.bow.length===6&&o.bow[0]>=2&&o.bow[0]<o.bow[2]&&
        o.bow[2]<o.bow[5]&&o.bow[3]<o.bow[1]&&o.bow[1]<o.bow[4]&&o.bow[4]<o.bodyHeight),'art.options.bow')
      check(o.flare==null||(!o.bow&&o.motion!=='roots'&&list(o.flare,x=>int(x,0,o.frame+1))&&o.flare.length===2&&
        o.flare[1]<o.bodyHeight),'art.options.flare')
      check(o.exposure==null||range(o.exposure,.75,1.5),'art.options.exposure')
      check(o.bodyHeight==null||int(o.bodyHeight,1,o.frame+2),'art.options.bodyHeight')
      if(o.details) for(const [part,marks] of Object.entries(o.details)){
        const max=part==='body'?o.frame+2:38
        check(['body','portrait'].includes(part)&&list(marks,m=>Array.isArray(m)&&m.length===3&&
          int(m[0],0,max-1)&&int(m[1],0,max-1)&&list(m[2],line=>/^[.#*+!-]+$/.test(line)&&
          line.length+m[0]<=max)&&m[2].length+m[1]<=max),'art.options.details.'+part)
      }
      check(int(o.minPixels,1,1e8)&&typeof o.flip==='boolean'&&typeof o.outline==='boolean','art.options minPixels / flip / outline')
      check(o.key===null||hex(o.key),'art.options.key')
      check(o.portraitBox===null||(list(o.portraitBox,x=>range(x,0,1))&&o.portraitBox.length===4&&
        o.portraitBox[0]<o.portraitBox[2]&&o.portraitBox[1]<o.portraitBox[3]),'art.options.portraitBox')
      check(c.art.fl===undefined,'right-facing art must mirror')
      for(const [name,lo,hi] of [['Idle',4,6],['Walk',6,6],['Attack',6,6],['Hurt',2,3],['Faint',5,5]]){
        const a=sheets?.[name]
        check(a?.r===1&&int(a.n,lo,hi)&&int(a.w,o.frame,512)&&int(a.h,o.frame,512),'art.sheets.'+name)
      }
    }
    check(c.art.fl===undefined||c.art.fl===0,'art.fl')
  })
  require(unique(creatures.filter(c=>c.starter).map(c=>[c.stats.hp,c.stats.spd,c.stats.atk].join('/'))),'creatures','root','distinct starter stats')
  rows('bosses',bosses,(b,check)=>{
    const c=creatures.find(c=>c.dex===b.dex)
    check(c?.boss&&b.color===c.colors[0],'boss and color')
    check(slug(b.encounter)&&encounters.some(p=>p.dex===b.dex && p.plan===b.encounter),'encounter plan')
    if(b.weight!==undefined) check(positive(b.weight),'encounter weight')
    if(b.timing) {
      const t=b.timing
      check(positive(t.opening)&&positive(t.interval)&&positive(t.volleyInterval),'cast timing')
      for(const key of ['wind','figure','pursuit'])
        check(list(t[key],positive)&&t[key].length===2&&t[key][1]<t[key][0],'timing.'+key)
      check(t.wind[1]>=.8&&t.figure[1]>=.8,'minimum telegraph')
    }
    for(const key of ['hpMult','damageMult','pursuitMult'])
      if(b[key]!==undefined) check(range(b[key],.5,2),key)
    check(b.threshold===.5,'threshold')
    for(const k of ['phase1','phase2']) check(list(b[k],text)&&new Set(b[k]).size>=2,k)
    check(b.phase2.some(id=>!b.phase1.includes(id)),'phase change')
  })
  require(unique(encounters.map(p=>p.dex)),'encounters','root','unique dex')
  const tracks=encounters.map(p=>p.musicProfile.theme)
  require(unique(tracks)&&planes.every(p=>tracks.includes(p.music))&&tracks.includes('current'),
    'encounters','root','one arrangement per plane and one wandering motif')
  for(const p of encounters) {
    const check=(ok,key)=>require(ok,profiles.includes(p)?'boss-encounters':'encounters',p.dex,key)
    check(slug(p.plan)&&bosses.some(b=>b.dex===p.dex && b.encounter===p.plan),'owner')
    check(int(p.bodyCount,1,3)&&list(p.tags,slug)&&positive(p.warning)&&positive(p.exposed)&&list(p.gaps,positive)&&p.gaps.length===2,'timeline')
    const m=p.musicProfile
    if(m.theme==='current') {
      check(p.plan==='last-sky'&&list(m.motifSequence,x=>x===null||int(x,0,14))&&
        m.motifSequence.length===8&&m.motifSequence.some(x=>x!==null),'wandering motif')
    } else {
      const beats={sunroad:4,blueCurrent:6,hollowBell:4,ironRain:4,leafsong:5}[m.theme]
      const pattern=s=>text(s)&&s.length===2*beats&&/^[KTSh.]+$/.test(s)
      check(list(m.bassPattern,n=>int(n,0,7))&&m.bassPattern.length===beats&&
        int(m.harmony,-4,4)&&m.harmony!==0,'accompaniment')
      check(pattern(m.drums)&&pattern(m.drive)&&m.drive!==m.drums,'percussion')
      if(p.plan==='solar-forge') check(pattern(m.finale)&&m.finale!==m.drive,'final flight')
    }
    for(const cue of ['enter','a','b','phase2']) {
      const v=p.sfxProfile[cue]
      check(text(v?.action)&&text(v.label)&&v.recipe.split(' + ').every(r=>
        /^(?:@[0-9]+ )?(?:N|(?:sin|tri|sqr|saw) [0-9]+>)[0-9]+\/[0-9]+$/.test(r)),cue)
    }
  }
  require(bosses.length===creatures.filter(c=>c.boss).length,'bosses','root','coverage')
  for(const id of ids.slice(0,5)) require(creatures.some(c=>c.starter&&c.colors[0]===id),'creatures',id,'starter')
  for(const p of planes) require(creatures.some(c=>c.planes.includes(p.id)),'planes',p.id,'summoning pool')
  rows('artifacts',artifacts,(a,check)=>{
    check(['artifact','enchantment','relic'].includes(a.type),'type')
    check(['common','uncommon','rare','epic','legendary'].includes(a.rarity),'rarity')
    check(int(a.max,1,100)&&text(a.desc)&&text(a.flavor),'max / desc / flavor')
    if(a.oncePerRun!==undefined) check(a.oncePerRun===true && a.max===1,'oncePerRun')
    if(a.offerChance!==undefined) check(positive(a.offerChance) && a.offerChance<=1,'offerChance')
    check(a.stats && typeof a.stats==='object','stats')
    if(a.colors!==undefined) check(!a.stats.typeDmg && list(a.colors,id=>ids.includes(id)) &&
      unique(a.colors) && (a.colors.length===1 || !a.colors.includes('C')),'colors')
    for(const [k,v] of Object.entries(a.stats)) check(k==='typeDmg'?
      Object.entries(v).every(([id,n])=>ids.includes(id.toUpperCase())&&positive(n)):
      statKeys.includes(k)&&Number.isFinite(v),'stats.'+k)
    check(!a.hook||hooks.includes(a.hook),'hook')
    const fields={revive:['revive'],levels:['levels'],calm:['step','cap','every'],smoke:['chance','dur','cap'],
      superDmg:['superDmg'],reserve:['every','below','heal'],restore:['every','heal'],sash:['chance','every'],
      barb:['dps','radius','tick'],reaper:['kills','cap','per'],unripe:['armorK','hpK']}
    for(const k of fields[a.hook]||[]) check(positive(a[k]),k)
    if(a.hook?.endsWith('Blast')) for(const k of ['base','perLevel','lockout','radius']) check(positive(a.blast?.[k]),'blast.'+k)
    if(a.locked) check(text(a.locked.stat)&&positive(a.locked.n)&&positive(a.locked.shards),'locked')
  })
  for(const hook of hooks) {
    const sources=artifacts.filter(a=>a.hook===hook)
    require(sources.length>0&&(hook==='revive'||sources.length===1),'artifacts',hook,'hook count')
  }
  const expected='hp atk spd cd def regen magnet xp coins moves crit reroll ban luck skip choice4 revive archive'.split(' ')
  for(const id of expected) require(upgrades.some(u=>u.id===id),'upgrades',id,'required perk')
  rows('upgrades',upgrades,(u,check)=>{
    check(expected.includes(u.id),'perk id')
    check(icons.includes(u.icon),'icon')
    check(text(u.unit)&&positive(u.base)&&u.grow>=1&&int(u.max,1,100),'unit / price / max')
  })
  const shapes={longbow:['size','speed'],breath:['arc','burn'],scythe:['arc','drain'],
    sword:['arc','knock','backhand','spinKnock'],channel:['slow']}
  rows('champions',champions,(c,check)=>{
    check(int(c.dex,1000,2147483647)&&!creatures.some(x=>x.dex===c.dex),'reserved champion ID')
    check(slug(c.slug)&&[c.title,c.flavor,c.archetype,c.identity].every(text),'profile')
    check(c.colors.length===1&&ids.slice(0,5).includes(c.colors[0]),'mono color')
    check(['hp','spd','atk'].every(k=>positive(c.stats[k])),'stats')
    if(c.stats.hpGrowthLevels!=null) check(Number.isSafeInteger(c.stats.hpGrowthLevels) && c.stats.hpGrowthLevels>0,'HP growth levels')
    check(Object.entries(c.bonuses).every(([k,v])=>['range','contactLess','dmg'].includes(k)&&positive(v)),'bonuses')
    const m=c.signature
    check(slug(m.id)&&text(m.name)&&text(m.desc)&&Object.hasOwn(shapes,m.kind),'signature')
    check(['cd','dmg','range',...shapes[m.kind]].every(k=>positive(m.params[k])),'signature parameters')
    check(m.tiers?.length===3 && m.tiers.every(t=>text(t.desc)),'milestones')
    check([m.evolution,c.ultimate].every(a=>text(a?.name)&&text(a.desc)),'evolution and ultimate')
    if(m.kind==='sword') {
      check(positive(m.branches[0].thrustWidth),'thrust width')
      check(['waveRange','waveWidth','waveSpeed','waveDamage','wardDuration','wardCooldown','volleyWard','blockCooldown']
        .every(k=>positive(m.evolution[k])) && spells.some(s=>s.id===m.evolution.drainSupport),'sword evolution')
    }
    check(m.branches?.length===2 && m.branches.every(b=>text(b.name)&&text(b.desc)&&text(b.t)&&
      Object.entries(b.mods).every(([k,v])=>positive(m.params[k])&&positive(v)) &&
      Object.keys(b.mods).length>=2),'branch modifiers')
    check(c.relics?.length===2 && c.relics.every(r=>slug(r.id)&&text(r.name)&&text(r.desc)&&
      Object.entries(r.stats).every(([k,v])=>[...statKeys,'range','burnPower','slowPower'].includes(k)&&positive(v))),
      'paired and secondary relics')
    check(c.art.source==='bespoke'&&c.art.palette===c.colors[0]&&c.art.options.outline,'art')
  })
  require(champions.length===5&&unique(champions.map(c=>c.colors.join('')))&&
    unique(champions.map(c=>c.signature.kind))&&unique([...spells,...champions.map(c=>c.signature)].map(m=>m.id)),
    'champions','root','five colors and distinct signatures')
  require(unique([...artifacts,...champions.flatMap(c=>c.relics)].map(r=>r.id)),'champions','root','unique relics')
  rows('foes',foes,(c,check)=>{
    const home=planes[Math.floor((c.dex-115)/20)]
    check(int(c.dex,115,214)&&c.enemyOnly===true&&!c.boss&&!c.starter,'enemy-only reservation')
    check(c.planes?.length===1 && c.planes[0]===home.id && c.colors.join('')===home.color,'home')
    check(slug(c.slug)&&!slugs.has(c.slug)&&c.art.source==='bespoke','bespoke slug')
    slugs.add(c.slug)
    check(roles.includes(c.role)&&hex(c.tint)&&typeof c.miniBoss==='boolean','role and tint')
    check(c.hpFactor==null || range(c.hpFactor,.5,2),'foe health multiplier')
    check(list(c.mechanics,m=>slug(m.kind)&&positive(m.reach)&&positive(m.recover)&&
      (c.slug==='deepwater-selkie' && m.kind==='leap'?m.wind===0:range(m.wind,.9,1.2))),'mechanics')
    if(c.miniBoss) {
      check(int(c.minDepth,3,99)&&text(c.short)&&c.art.options.paletteSize===32,'hunter')
      check(c.art.box.length===4&&c.art.box.every(x=>int(x,0,48))&&c.art.box[3]===45,'foot bounds')
    } else check(int(c.ring,0,3),'regular ring')
  })
  return {colors,guilds,creatures,foes,champions,spells,artifacts,upgrades,world,bosses,encounters}
}
