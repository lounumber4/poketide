G.UI = (() => {
  const $=s=>document.querySelector(s)
  const main=$('main'), hud=$('#hud'), credits=$('#credits')
  const save=G.DB.save, game=G.Game
  let screen, previews=[], bossPanel
  const color=id=>G.Colors.find(x=>x.id===id)
  const icons={heart:'♥',fist:'✊',boot:'➤',clock:'◷',shield:'⬟',sprout:'♧',magnet:'∩',book:'▤',coin:'◉',cards:'▥',star:'★',up:'↑',ban:'⊘',spark:'✦',flag:'⚑',vault:'▣'}
  const element=(tag,parent,text,cls)=>{
    const e=document.createElement(tag)
    if(cls) e.className=cls
    if(text!=null) e.textContent=text
    parent.append(e)
    return e
  }
  function button(parent,label,fn,id,cls='') {
    const b=element('button',parent,label,cls)
    if(id) b.id=id
    b.onclick=()=>{G.Audio.unlock(); G.Audio.tone(440,.1); fn()}
    return b
  }
  function page(id,title,back=menu) {
    screen=id
    game.active=false
    main.hidden=false
    main.className=id
    main.replaceChildren()
    main.scrollTop=0
    hud.hidden=true
    previews=[]
    const panel=element('section',main)
    if(back) button(panel,'← Back',back,'back','back')
    if(title) element('h2',panel,title)
    return panel
  }
  function portrait(parent,c,scale=1) {
    const cv=element('canvas',parent)
    cv.width=96; cv.height=96
    // Leave room for the Seraph's highest wing beat in the 96 px preview.
    const foot=c.art.source==='bespoke' ? 88 : 81
    previews.push({cv,foot,anim:new G.Sprites.Animator(c.dex,scale,save.foil.includes(c.dex))})
  }
  function animate(dt) {
    for(const {cv,foot,anim} of previews){
      const ctx=cv.getContext('2d')
      ctx.clearRect(0,0,96,96)
      ctx.imageSmoothingEnabled=false
      anim.update(dt)
      G.Sprites.drawShadow(ctx,anim.dex,48,Math.min(foot,85),anim.scale)
      anim.draw(ctx,48,foot,{color:G.U.TYPE_COLOR[G.getCreature(anim.dex).types[0]]})
    }
  }
  function balance(parent) {element('p',parent,'✦ '+save.shards+' Mana Shards','gold')}
  function menu() {
    $('#field').hidden=true
    const p=page('menu',null,null)
    element('small',p,'✦   FIVE COLOURS   ·   ONE QUEST   ✦')
    element('h1',p,'ManaTide')
    const cast=element('div',p,null,'cast')
    for(const id of G.FIRST_PARTNER) portrait(cast,G.getCreature(id))
    button(p,'Play locally',pick,'play','primary')
    const nav=element('nav',p)
    for(const [id,fn] of Object.entries({best,summon,sanctum,missions,settings,credits:()=>credits.showModal()}))
      button(nav,G.L(id),fn,id)
    balance(p)
  }
  function champion(parent,c,fn,still=false) {
    const b=element(fn?'button':'article',parent)
    if(fn) b.onclick=fn
    b.dataset.dex=c.dex
    b.style.setProperty('--ink',color(c.colors[0]).palette.primary)
    element('small',b,c.colors.map(id=>color(id).name).join(' / ')+' · '+c.role)
    if(still){
      const img=element('img',b,null,'portrait')
      img.alt=''
      img.decoding='async'
      img.src=G.Sprites.portraitSrc(c.dex,save.foil.includes(c.dex))
    } else portrait(b,c,c.art.size==='large' ? .85 : 1)
    element('strong',b,c.name)
    element('span',b,c.title)
    element('p',b,G.Moves.BY_ID[c.starterSpell].name)
    if(fn) element('span',b,G.Moves.BY_ID[c.starterSpell].desc)
    if(fn) element('small',b,c.hp+' HP · '+c.spd+' speed · ×'+c.atk)
    traits(b,c)
    return b
  }
  function traits(parent,c) {
    const group=element('div',parent,null,'traits')
    for(const k of c.keywords) {
      const row=element('div',group)
      element('b',row,k+' ')
      row.append(G.Keywords.traits[k].summary)
    }
  }
  function pick(offsets=G.STARTER_POOLS.map(pool=>G.U.randInt(0,pool.length-1))) {
    const p=page('pick',G.L(save.owned.length?'pick':'choose'))
    button(p,'Cycle starters',()=>pick(offsets.map(i=>i+1)),'cycle')
    const grid=element('div',p,null,'grid')
    const ids=G.STARTER_POOLS.map((pool,i)=>pool[offsets[i]%pool.length])
    for(const id of ids) champion(grid,G.getCreature(id),()=>planes(id))
    button(grid,'✦ Draw lots',()=>planes(G.U.pick(G.STARTERS.filter(c=>!ids.includes(c.dex))).dex),'random')
    const owned=save.owned.filter(id=>!ids.includes(id)&&G.getCreature(id))
    if(owned.length){
      element('h3',p,'Allied champions')
      const extra=element('div',p,null,'grid')
      for(const id of owned) champion(extra,G.getCreature(id),()=>planes(id),true)
    }
    element('p',p,G.L('hint'))
  }
  function planes(id) {
    const p=page('planes',G.L('plane'),pick)
    element('p',p,G.getCreature(id).name+' · Survive the final wave at 15 minutes.')
    const grid=element('div',p,null,'grid')
    G.Regions.ALL.forEach((plane,i)=>{
      const b=button(grid,null,()=>{
        if(!save.owned.includes(id)) save.owned.push(id)
        G.DB.commit()
        game.start(id,plane)
      },plane.id)
      const card=element('img',b)
      card.alt=''
      card.src='assets/regions/'+plane.id+'.png'
      b.disabled=!G.Regions.open(i)
      b.style.setProperty('--ink',color(plane.color).palette.primary)
      element('strong',b,plane.name)
      element('span',b,plane.flavor)
      element('small',b,plane.blessing.name)
      element('span',b,plane.blessing.desc)
      element('span',b,b.disabled?'Reach level '+G.Planes.unlockLevels[i]+' in '+G.Regions.ALL[i-1].name:'Enter')
    })
  }
  function best() {
    const p=page('bestiary',G.L('best'))
    const bar=element('div',p,null,'filters')
    const select=element('select',bar)
    select.setAttribute('aria-label','Colour or guild')
    select.add(new Option('All colours and guilds',''))
    for(const c of G.Colors) select.add(new Option(c.name,c.id))
    for(const g of G.Guilds) select.add(new Option(g.id+' · '+g.name,g.id))
    const tally=element('small',bar)
    tally.setAttribute('aria-live','polite')
    const note=element('p',p)
    const grid=element('div',p,null,'grid')
    function render(){
      const id=select.value,guild=G.GUILD_BY[id]
      const rows=G.DEX.filter(c=>!id||c.colors.includes(id)||c.guild===id)
      tally.textContent=rows.filter(c=>save.owned.includes(c.dex)).length+' / '+rows.length+' unlocked'
      note.textContent=guild?'“'+guild.motto+'” '+guild.mechanic:'Recruit champions through battle, ascension or summoning.'
      const frag=document.createDocumentFragment()
      for(const c of rows){
        const unlocked=save.owned.includes(c.dex)
        const b=champion(frag,c,null,true)
        b.className=unlocked?'owned':'locked'
        b.prepend(element('small',b,'#'+String(c.dex).padStart(3,'0')+' · '+(unlocked?'Unlocked':'Locked')))
        b.title=c.creatureTypes.join(' / ')+' · '+c.hp+' HP · '+c.spd+' speed · '+c.atk+' power'
        element('span',b,c.creatureTypes.join(' · '))
        if(c.guild) element('small',b,G.GUILD_BY[c.guild].name)
        element('em',b,c.flavor)
        element('span',b,'Rank '+c.rarity+' · '+c.planes.map(id=>G.Regions.BY[id].name).join(' / '))
      }
      grid.replaceChildren(frag)
      main.scrollTop=0
    }
    select.onchange=render
    render()
  }
  function summon() {
    const p=page('pools',G.L('summon'))
    balance(p)
    element('p',p,'Summon for 60 shards. Duplicates return 25. Each plane guarantees rank 4 or higher within 8 pulls.')
    for(const [i,plane] of G.Regions.ALL.entries()) {
      if(!G.Regions.open(i)) continue
      button(p,plane.name+' · '+(G.Summon.guarantee-(save.pity[plane.id]||0))+' to guarantee',()=>{
        const r=G.Summon.pull(plane)
        if(!r) return
        const view=page('reveal',r.foil?'Foil champion':r.duplicate?'Champion echo · +25':'New champion',summon)
        champion(view,r.creature,()=>planes(r.creature.dex))
        element('p',view,'Choose this champion to enter a plane.')
        balance(view)
      },'summon-'+plane.id).disabled=save.shards<G.Summon.price
    }
  }
  function sanctum() {
    const p=page('upgrades',G.L('sanctum'))
    balance(p)
    button(p,'Relic archive',archive,'archive')
    const grid=element('div',p,null,'grid')
    for(const u of G.Upgrades.LIST){
      const n=save.levels[u.id]||0,cost=G.Upgrades.cost(u.id,n)
      const b=button(grid,null,()=>{
        G.Eco.spend(cost,()=>save.levels[u.id]=n+1)
        sanctum()
      },'upgrade-'+u.id)
      element('strong',b,icons[u.icon]+' '+u.name)
      element('span',b,u.unit)
      element('small',b,n+'/'+u.max+' · '+(n>=u.max?'Complete':cost+' shards'))
      b.disabled=n>=u.max || save.shards<cost
    }
  }
  function archive() {
    const p=page('archiveView','Relic archive',sanctum)
    balance(p)
    const cap=G.Upgrades.perks(save.levels).archive
    element('p',p,'Exclude relics from your runs · '+save.archive.length+' / '+cap+' slots')
    const grid=element('div',p,null,'grid')
    for(const it of G.Items.LIST){
      const l=it.locked, locked=!G.RunItems.unlocked(save,it), held=save.archive.includes(it.id)
      const b=button(grid,null,()=>{
        if(locked) G.Eco.spend(l.shards,()=>save.itemsUnlocked[it.id]=true)
        else if(held) save.archive=save.archive.filter(id=>id!==it.id)
        else save.archive.push(it.id)
        G.DB.commit()
        archive()
      })
      const glyph=element('img',b)
      glyph.alt=''
      glyph.src='assets/items/'+it.id+'.png'
      element('strong',b,it.name)
      element('span',b,it.desc)
      element('em',b,it.flavor)
      const counter=locked?({runs:'Runs',orbsOpened:'Orbs',totalKills:'Foes',bestTime:'Seconds',bestLevel:'Level',ascensions:'Ascensions',burned:'Burns',slowed:'Slows',bossesTotal:'Bosses',wins:'Wins'})[l.stat]:''
      element('small',b,locked?counter+' ' +Math.floor(save.stats[l.stat]||0)+'/'+l.n+' · '+l.shards+' shards':held?'Restore':'Archive')
      b.disabled=locked?!(save.stats[l.stat]>=l.n && save.shards>=l.shards):!held&&save.archive.length>=cap
    }
  }
  function missions() {
    const p=page('goals',G.L('missions'))
    element('p',p,'Complete these local achievements to earn Mana Shards.')
    balance(p)
    for(const [title,key,n,award] of G.Eco.goals){
      const objective={runs:'runs',totalKills:'foes defeated',ascensions:'ascensions',bossesTotal:'bosses defeated',orbsOpened:'Soul Orbs',wins:'victories'}[key]
      const done=save.claimed.includes(title)
      const b=button(p,title+' · '+Math.min(save.stats[key]||0,n)+' / '+n+' · '+(done?'Claimed':'+'+award),()=>{
        save.shards+=award; save.claimed.push(title); G.DB.commit(); missions()
      })
      b.disabled=done||!(save.stats[key]>=n)
    }
  }
  function settings() {
    const p=page('options',G.L('settings'))
    for(const [key,label] of [['sound','Sound'],['reduceMotion','Reduce motion']])
      button(p,label+' · '+(G.Settings.get(key)?'On':'Off'),()=>{G.Settings.toggle(key); settings()},key)
    element('p',p,G.L('hint'))
    element('small',p,'ManaTide 0.2 · Local saves · English')
    button(p,G.L('credits'),()=>credits.showModal())
  }
  function resume() {
    screen='run'
    previews=[]
    G.Input.reset()
    main.hidden=true
    main.replaceChildren()
    hud.hidden=false
    hud.replaceChildren()
    const vitals=element('div',hud,null,'vitals')
    element('b',vitals)
    element('div',vitals)
    const plane=game.st.plane
    const blessing=element('small',vitals,color(plane.color).glyph+' '+plane.blessing.name)
    blessing.style.color=color(plane.color).palette.primary
    blessing.title=plane.blessing.desc
    bossPanel=null
    button(hud,'',()=>shop(false),'shop')
    button(hud,'Ⅱ Pause',pause,'pause')
    game.active=true
  }
  function price(){
    const n=game.st.orbs
    return Math.ceil((12+8*n+1.35*n*n)*game.player.S.orbCost)
  }
  function bossHud() {
    // When encounters overlap, announce the newcomer and return to the closest threat.
    let focus,score=Infinity
    for(const e of G.EnemyMgr.list) if(e.signature && !e.dead){
      const d=e.age<2.6?e.age-3:G.U.dist(e.x,e.y,game.player.x,game.player.y)
      if(d<score){score=d;focus=e}
    }
    if(focus!==bossPanel?.boss) {
      bossPanel?.box.remove()
      bossPanel=null
      if(!focus) return
      const box=element('div',hud,null,'boss-hud')
      box.style.setProperty('--accent',focus.accent)
      const img=element('img',box)
      img.alt=''
      img.src=G.Sprites.portraitSrc(focus.dex,false)
      const text=element('div',box,null,'boss-title')
      element('strong',text,focus.c.name)
      element('span',text,focus.signature.name)
      const badge=element('small',box)
      const track=element('div',box,null,'boss-track')
      element('i',track)
      const pip=element('b',track,color(focus.signature.color).glyph)
      pip.title=color(focus.signature.color).name
      bossPanel={box,badge,boss:focus}
    }
    if(!focus) return
    const {box,badge}=bossPanel
    const entering=focus.age<2.6
    box.classList.toggle('entrance',entering&&!G.Settings.get('reduceMotion'))
    box.classList.toggle('enraged',focus.phase===2)
    const label=focus.phase===2?'PHASE II':entering?'BOSS ARRIVAL':'PHASE I'
    if(badge.textContent!==label) badge.textContent=label
    const hp=focus.hp/focus.maxHp
    box.style.setProperty('--life',100*hp+'%')
    box.style.setProperty('--trail',100*Math.max(hp,focus.trail)+'%')
  }
  function updateHud() {
    if(!game.active) return
    const p=game.player
    const box=$('.vitals')
    box.firstChild.textContent=p.creature.name+' · Lv '+p.level
    box.children[1].textContent='♥ '+Math.ceil(p.hp)+' / '+p.maxHp+' · '+G.U.mmss(game.st.time)+' · '+p.kills+' foes'
    box.style.setProperty('--hp',100*p.hp/p.maxHp+'%')
    box.style.setProperty('--xp',Math.min(100,100*p.xp/p.need)+'%')
    $('#shop').textContent='Soul Orb · '+p.gold+' / '+price()
    $('#shop').disabled=p.gold<price()
    bossHud()
  }
  function pause() {
    const panel=page('paused',G.L('pause'),null)
    element('p',panel,game.st.plane.name+' · '+G.U.mmss(game.st.time))
    const blessing=game.st.plane.blessing
    element('strong',panel,blessing.name)
    element('p',panel,blessing.desc)
    element('strong',panel,game.player.creature.name)
    traits(panel,game.player.creature)
    button(panel,'Resume',resume,'resume','primary')
    button(panel,'End run',()=>game.finish(),'retire')
    for(const m of game.player.moves) element('p',panel,m.name+' · '+m.lvl)
    for(const [id,n] of Object.entries(game.player.items)) element('span',panel,G.Items.BY[id].name+' ×'+n+' ')
  }
  function level(choices=G.LevelUp.offer(game.player),banning=false) {
    const pl=game.player, panel=page('levelup',banning?'Ban a spell':G.L('level',pl.level),null)
    const grid=element('div',panel,null,'grid')
    for(const row of choices) {
      const b=button(grid,null,()=>{
        if(banning) {pl.banned.add(row.id); pl.bans--; level()}
        else {row.apply(); resume()}
      },null,'choice')
      b.disabled=banning&&!row.id
      if(row.color) b.style.setProperty('--ink',color(row.color).palette.primary)
      element('small',b,row.label)
      element('strong',b,row.title)
      element('span',b,row.desc)
    }
    if(pl.rerolls) button(panel,'Reroll · '+pl.rerolls,()=>{pl.rerolls--; level()})
    if(pl.skips) button(panel,'Skip · '+pl.skips,()=>{pl.skips--; resume()})
    if(pl.bans && choices.some(c=>c.id)) button(panel,banning?'Cancel':'Ban · '+pl.bans,()=>level(choices,!banning))
  }
  function shop(free) {
    const pl=game.player, panel=page('relics',free?'Boss Relic Chest':G.L('shop'),null)
    element('p',panel,free?game.st.slain+' defeated · Choose one free relic':'Ivelle offers a Soul Orb for '+price()+' gold.')
    const grid=element('div',panel,null,'grid')
    const choices=G.RunItems.roll(pl,3+pl.S.choices,free?{boost:2,minTier:2}:{})
    if(free && !choices.length) {
      button(grid,'All rare relics claimed · Take 100 gold',()=>{pl.earnGold(100);resume()})
    }
    for(const id of choices){
      const it=G.Items.BY[id]
      const b=button(grid,null,()=>{
        if(!free) {pl.gold-=price(); game.st.orbs++; G.Eco.count('orbsOpened')}
        G.RunItems.add(pl,id)
        resume()
      })
      element('small',b,it.rarity+' '+it.type)
      const glyph=element('img',b)
      glyph.alt=''
      glyph.src='assets/items/'+it.id+'.png'
      element('strong',b,it.name)
      element('span',b,it.desc)
    }
    button(panel,'Leave',resume)
  }
  function end(win,reward) {
    const p=page('end',G.L(win?'win':'over'),null)
    portrait(p,game.player.creature)
    element('p',p,G.U.mmss(game.st.time)+' · '+game.player.kills+' defeated · +'+reward+' Mana Shards')
    button(p,'Main menu',menu,'home','primary')
  }
  function escape() {
    if(game.active) pause()
    else if(screen==='paused') resume()
    else $('#back')?.click()
  }
  credits.onclick=e=>{if(e.target===credits) credits.close()}
  return {menu,pause,resume,escape,level,shop,end,animate,hud:updateHud,get screen(){return screen}}
})()
G.UI.menu()
let lastTime=performance.now()
function frame(now) {
  const dt=G.U.clamp((now-lastTime)/1000,0,.065)
  lastTime=now
  const axis=G.Input.axis(G.Input.pad())
  if(G.Game.active) {
    for(let left=dt;left>0;left-=1/60) G.Game.tick(Math.min(1/60,left),axis)
    G.Game.draw()
  }
  G.UI.animate(dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if ('serviceWorker' in navigator && location.protocol!=='file:') {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{
    document.body.dataset.cache='unavailable'
  })
}
