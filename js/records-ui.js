G.RecordsUI = ({element,button,page,color,portrait,menu}) => {
  const number=n=>n.toLocaleString('en-US')
  const time=G.U.mmss
  const metrics={depth:'Best Depth',score:'High Score',survival:'Longest Run',bosses:'Bosses'}
  const planes={all:'Overall',...Object.fromEntries(G.Regions.ALL.map(p=>[p.id,p.name]))}
  function tabs(panel,labels,cls,select) {
    const bar=element('div',panel,null,'record-tabs '+cls)
    for(const [id,label] of Object.entries(labels)) {
      const b=button(bar,label,()=>{
        for(const tab of bar.children) tab.setAttribute('aria-pressed',tab===b)
        select(id)
      })
      b.dataset.key=id
      b.setAttribute('aria-pressed',b===bar.firstChild)
      if(planes[id] && id!=='all') b.style.setProperty('--ink',color(G.Regions.BY[id].color).palette.primary)
    }
  }
  function face(parent,c) {
    const img=element('img',parent)
    img.alt=c.name
    img.src=G.Sprites.portraitSrc(c.dex)
    parent.style.setProperty('--ink',color(c.colors[0]).palette.primary)
  }
  function leaderboards() {
    const panel=page('leaderboards','Leaderboards')
    let plane='all',metric='depth',version=0
    tabs(panel,planes,'planes-bar',id=>{plane=id;load()})
    tabs(panel,metrics,'metrics-bar',id=>{metric=id;load()})
    const status=element('p',panel,null,'board-status')
    status.setAttribute('role','status')
    const grid=element('div',panel,null,'board')
    async function load() {
      const token=++version
      status.textContent='Loading runs…'
      grid.replaceChildren()
      let entries,ownBest,offline=false
      try {
        const result=await G.Auth.leaderboard(plane,metric)
        if(!Array.isArray(result.entries)) throw Error()
        entries=result.entries
        ownBest=result.ownBest
      } catch {
        offline=true
        entries=G.Records.local(plane,metric)
      }
      if(token!==version || !panel.isConnected) return
      // Old records can refer to retired actors. Keep the published ranks
      // on valid rows and show the empty state when none can be displayed.
      if(ownBest && !G.getCreature(ownBest.championId)) ownBest=null
      if(ownBest && ownBest.rank>entries.length) entries=entries.concat(ownBest)
      entries=entries.filter(entry=>G.getCreature(entry.championId))
      status.textContent=offline?'Leaderboards offline — showing local records':
        (ownBest?'Your best · #'+ownBest.rank+'   /   ':'')+planes[plane]+' · '+metrics[metric]
      if(!entries.length) {
        element('p',grid,'No records yet. Finish a run on this plane to set the first mark.')
        return
      }
      const head=element('div',grid,null,'board-row board-head')
      for(const label of ['Rank','Champion','Plane','Depth','Score','Time','Bosses']) element('span',head,label)
      const column=Object.keys(metrics).indexOf(metric)+3
      for(const entry of entries) {
        const c=G.getCreature(entry.championId)
        const row=element('div',grid,null,'board-row')
        const own=entry.rank===ownBest?.rank
        if(own) row.classList.add('own')
        element('b',row,'#'+entry.rank)
        const who=element('div',row,null,'board-player')
        face(who,c)
        const text=element('div',who,entry.displayName+(own?' · You':''))
        element('small',text,c.name)
        element('span',row,planes[entry.planeId])
        for(const v of ['Lv. '+entry.depth,number(entry.score),time(entry.survivalSec),entry.bossesSlain])
          element('span',row,v)
        row.title='Lv. '+entry.playerLevel+' · '+entry.puzzleChests+' puzzles · '+G.Realm.reignLabel+' '+time(entry.reignSec)
      }
      for(const row of grid.children) row.children[column].classList.add('ranked')
    }
    load()
  }
  function stat(panel,label,value) {
    const row=element('div',panel)
    element('span',row,label)
    element('b',row,value)
  }
  function mastery() {
    const panel=page('mastery','Mastery')
    tabs(panel,planes,'planes-bar',render)
    const cast=element('div',panel,null,'mastery-cast')
    function render(plane) {
      cast.replaceChildren()
      for(const c of G.STARTERS) {
        const m=G.DB.save.mastery[c.dex]
        const rec=(plane==='all'?m:m?.planes?.[plane])||{}
        const card=element('article',cast,null,'mastery-card')
        const ink=color(c.colors[0])
        face(card,c)
        element('small',card,ink.glyph+' '+ink.name)
        element('strong',card,c.name)
        element('span',card,c.title)
        const values=element('div',card,null,'mastery-values')
        stat(values,'Best depth',rec.depth?'Lv. '+rec.depth:'—')
        stat(values,'Best score',number(rec.score||0))
        stat(values,'Longest run',time(rec.survivalSec||0))
        stat(values,'Bosses slain',rec.bossesSlain||0)
        stat(values,'Puzzles cracked',rec.puzzleChests||0)
        stat(values,'Endless wave',rec.highestEndlessWave||0)
        stat(values,G.Realm.reignLabel,time(rec.reignSec||0))
      }
    }
    render('all')
    const list=G.Records.achievements(),earned=G.DB.save.achievements
    const count=list.filter(([id,,,goal])=>earned[id]>=goal).length
    element('h3',panel,'Achievements   ·   '+count+' / '+list.length)
    const grid=element('div',panel,null,'achievements')
    for(const [id,name,hint,goal] of list) {
      const value=earned[id]||0,done=value>=goal
      const row=element('article',grid,null,done?'earned':'')
      element('b',row,done?'✦ Earned':value+' / '+goal)
      element('strong',row,name)
      element('span',row,hint)
      const progress=element('progress',row)
      progress.max=goal
      progress.value=value
      progress.setAttribute('aria-label',name)
    }
    const best=G.DB.save.localRecords.bests||{}
    element('h3',panel,'Deep Wilderness · Lifetime bests')
    const crown=element('div',panel,null,'run-totals')
    stat(crown,G.Realm.reignLabel,time(best.longestReignSec||0))
    stat(crown,'Total time above Lv. '+G.Realm.threshold,time(best.timeAboveThreshold||0))
    stat(crown,'Score above Lv. '+G.Realm.threshold,number(best.scoreAboveThreshold||0))
    stat(crown,'Bosses in one run',best.bossesSlain||0)
  }
  function end(_win,reward) {
    const {st,player:p}=G.Game
    const panel=page('end',st.surrendered?'Surrendered':'Your champion has fallen',null)
    if(!st.surrendered && p.lastDamageSource) element('small',panel,'Defeated by '+p.lastDamageSource)
    const row=G.Records.summary(st,p)
    portrait(panel,p.creature)
    element('strong',panel,p.creature.name+' · '+st.plane.name)
    const stats=element('div',panel,null,'run-totals')
    stat(stats,'Final score',number(row.score))
    stat(stats,'Best depth','Lv. '+row.depth)
    stat(stats,'Survival time',time(row.survivalSec))
    stat(stats,'Bosses slain',row.bossesSlain)
    stat(stats,'Player level',row.playerLevel)
    stat(stats,'Puzzle chests cracked',row.puzzleChests)
    stat(stats,G.Realm.reignLabel,time(row.reignSec))
    stat(stats,'Endless wave',st.highestEndlessWave)
    if(st.firstClear) element('small',panel,'✦ First Clear Achieved')
    const sandbox=st.devSandbox || G.DevMode.sandbox
    element('p',panel,sandbox?'Dev Mode · Not saved':
      (st.personalBest?.length?'✦ New personal record':'No new personal record')+'   ·   +'+number(reward)+' Mana Shards','gold')
    const result=element('p',panel,null,'submission')
    result.setAttribute('role','status')
    const posting=!sandbox && st.entry && G.Auth.submitRun(st.entry)
    if(posting) {
      result.textContent='Submitting to leaderboard…'
      posting.then(({rank})=>result.textContent='Submitted to leaderboard · Plane depth rank #'+rank)
        .catch(()=>result.textContent='Leaderboard offline · Saved locally')
    } else result.textContent='Leaderboard · Not submitted'
    button(panel,'Main menu',menu,'home','primary')
  }
  return {leaderboards,mastery,end}
}
