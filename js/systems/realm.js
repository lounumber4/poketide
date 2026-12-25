// Solo only. The bracket is a preview of eligibility, never authorization.
// A future shared realm would have to validate both players on its server.
G.Realm = {
  threshold:10,
  get wildernessDepth(){return this.threshold},
  pvpEnabled:false,addonUnlocked:false,
  isWilderness(depth){return depth>this.threshold},
  bracketForDepth(depth){return this.isWilderness(depth)?depth-this.threshold:0},
  canAttack(depth,level,target,addonUnlocked=this.addonUnlocked) {
    return this.pvpEnabled===true && addonUnlocked===true &&
      [depth,level,target].every(n=>Number.isSafeInteger(n) && n>0) &&
      this.isWilderness(depth) && Math.abs(level-target)<=this.bracketForDepth(depth)
  },
  get label(){return 'Lv. '+(this.threshold+1)+'+'},
  get reignLabel(){return 'Reign ('+this.label+')'}
}

G.Records = (() => {
  const metrics={depth:'depth',score:'score',survival:'survivalSec',bosses:'bossesSlain'}
  const store=()=>G.DB.save
  function init(st,pl) {
    Object.assign(st,{championId:pl.dex,runScore:0,bossesSlain:0,puzzleChestsSolved:0,
      timeAboveThreshold:0,scoreAboveThreshold:0,deepestDepth:1,longestReignSec:0,
      reign:0,wardsUsed:0,highestEndlessWave:0,firstClear:false,alerts:[],wardStock:{},wards:{}})
    if(!store().onboardingSeen) {
      st.tipsUntil=16
      store().onboardingSeen=true
      G.DB.commit()
    }
  }
  function notify(st,text) {
    if(st.alerts.length<24) st.alerts.push(text)
  }
  function depth(st,level,dt) {
    st.deepestDepth=Math.max(st.deepestDepth,level)
    if(!G.Realm.isWilderness(level)) {st.reign=0;return}
    if(!st.crossed) {
      st.crossed=true
      st.tipsUntil=0
      st.crossingUntil=st.time+8
    }
    st.timeAboveThreshold+=dt
    st.reign+=dt
    st.longestReignSec=Math.max(st.longestReignSec,st.reign)
  }
  function score(st,pl,value) {
    const points=Math.round(value)
    st.runScore+=points
    if(G.Realm.isWilderness(G.Chests.depthLevel(Math.hypot(pl.x,pl.y)))) st.scoreAboveThreshold+=points
  }
  function achievements() {
    const threshold=G.Realm.threshold
    return [
      ['first','First boss','Defeat a boss',1,'bossesSlain'],
      ['hunter','Boss hunter','Defeat 5 bosses in one run',5,'bossesSlain'],
      ['slayer','Titan slayer','Defeat 15 bosses in one run',15,'bossesSlain'],
      ['depth5','Pathfinder','Reach Depth Lv. 5',5,'deepestDepth'],
      ['cross'+threshold,'Into the wild','Cross Depth Lv. '+threshold,threshold+1,'deepestDepth'],
      ['deep'+threshold,'Beyond the veil','Reach Depth Lv. '+(threshold+10),threshold+10,'deepestDepth'],
      ['far'+threshold,'Far wanderer','Reach Depth Lv. '+(threshold+25),threshold+25,'deepestDepth'],
      ['seal','Puzzle breaker','Crack a sealed chest',1,'puzzleChestsSolved'],
      ['ward','Color ward','Use a protection ward',1,'wardsUsed'],
      ['clear','First clear','Defeat the scripted bosses',1,'firstClear'],
      ['survive','Endless survivor','Survive 10 minutes',600,'time'],
      ['veteran','Unbroken','Survive 20 minutes',1200,'time'],
      ['reign'+threshold,'Reign of the Deep','Stay above Lv. '+threshold+' for 60s',60,'longestReignSec'],
      ['planes','Master of five planes','Reach Depth Lv. 5 on each plane',5,'planes'],
      ...G.STARTERS.map(c=>['hero'+c.dex,c.name.split(' ')[0].replace(',','')+' mastery',
        'Defeat 3 bosses in one run',3,'bossesSlain',c.dex])
    ]
  }
  function check(st,force=false) {
    if(!force && st.nextCheck>st.time) return
    st.nextCheck=st.time+.5
    const s=store(),progress=s.achievements
    const planes=G.Regions.ALL.filter(p=>s.bestDepthByPlane[p.id]>=5).length
    let earned=false
    for(const [id,name,,goal,key,hero] of achievements()) {
      if(hero && hero!==st.championId) continue
      const value=key==='planes'?planes:Math.floor(st[key])
      if((progress[id]||0)>=value || progress[id]>=goal) continue
      progress[id]=Math.min(goal,value)
      if(value>=goal) {
        earned=true
        if(id!=='clear') notify(st,'Achievement · '+name)
      }
    }
    if(earned) G.DB.commit()
  }
  function summary(st,pl) {
    return {championId:st.championId,planeId:st.plane.id,score:st.runScore,depth:st.deepestDepth,
      survivalSec:Math.floor(st.time),bossesSlain:st.bossesSlain,puzzleChests:st.puzzleChestsSolved,
      playerLevel:pl.level,reignSec:Math.floor(st.longestReignSec),buildVersion:'3.0'}
  }
  function settle(st,pl) {
    st.reign=0
    check(st,true)
    if(st.devSandbox || G.DevMode.sandbox) return
    const row=summary(st,pl),{mastery,localRecords}=store()
    const best=localRecords.bests??={}
    for(const key of ['timeAboveThreshold','scoreAboveThreshold','deepestDepth','bossesSlain','longestReignSec'])
      best[key]=Math.max(best[key]||0,st[key])
    if(!G.STARTERS.some(c=>c.dex===row.championId)) return
    const hero=mastery[row.championId]??={planes:{}}
    const plane=(hero.planes??={})[row.planeId]??={}
    for(const record of [hero,plane]) {
      for(const key of ['depth','score','survivalSec','reignSec'])
        record[key]=Math.max(record[key]||0,row[key])
      for(const key of ['bossesSlain','puzzleChests']) record[key]=(record[key]||0)+row[key]
      record.highestEndlessWave=Math.max(record.highestEndlessWave||0,st.highestEndlessWave)
    }
    // Retain at most four complete runs per champion and plane, so each
    // offline ranking displays the actual build that set that record.
    const runs=(localRecords[row.planeId]??={})[row.championId]??={}
    st.personalBest=[]
    for(const key of Object.values(metrics)) {
      if(!runs[key] || row[key]>runs[key][key]) {
        runs[key]=row
        if(row[key]>0) st.personalBest.push(key)
      }
    }
    return row
  }
  function local(plane,metric) {
    const key=metrics[metric],records=store().localRecords
    return G.Regions.ALL.filter(p=>plane==='all'||plane===p.id)
      .flatMap(p=>G.STARTERS.map(c=>records[p.id]?.[c.dex]?.[key])).filter(Boolean)
      .sort((a,b)=>b[key]-a[key]).map((row,i)=>({...row,displayName:'You',rank:i+1}))
  }
  return {init,depth,score,check,achievements,notify,summary,settle,local,metrics}
})()
