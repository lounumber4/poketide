// Headless fixture with production scripts, a seeded RNG and no audio context.
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'

export function harness(read=f=>readFileSync(f,'utf8')) {
  const G={},math=Object.create(Math)
  // No open dialogs or dev panel in a headless run. A truthy placeholder
  // for those selectors would block actual boss-item activations.
  const field={getContext:()=>({})}
  const doc={documentElement:{lang:'en'},querySelector:s=>s==='#field'?field:null,querySelectorAll:()=>[]}
  let seed=1
  math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const [,file] of read('index.html').matchAll(/<script defer src="(js\/[^"?]+)/g)) {
    if(['js/core/input.js','js/main.js','js/core/auth.js','js/dev-panel.js','js/records-ui.js'].includes(file)) continue
    compileFunction(read(file),['G','Math','document'],{filename:file})(G,math,doc)
  }
  const game=G.Game
  G.UI={
    screen:'run',
    resume(){game.active=true},
    level(){G.LevelUp.offer(game.player)[0].apply()},
    shop(free,ch){
      if(!free && !G.Chests.claim(ch,game.player,game.st)) return
      const [id]=G.RunItems.roll(game.player,1,free?{boost:2,minTier:2}:ch.tier)
      if(id) G.RunItems.add(game.player,id)
    },
    end(){}
  }
  function start(plane=0,depth=3,hero=0,time=40,rng=177) {
    seed=rng
    G.DB.replace({onboardingSeen:true})
    game.start(G.STARTERS[hero].dex,G.Regions.ALL[plane])
    const p=game.player,st=game.st
    st.time=time
    while(G.BossEncounter.dueAt(st,st.boss)<time) st.boss++
    G.World.reset(st.plane,rng)
    G.Chests.reset(st.plane)
    p.x=(depth-.5)*G.Chests.levelSize
    while(!G.World.floor(p.x,p.y)) p.y+=32
    return {p,st}
  }
  return {G,start,seed:n=>seed=n}
}
