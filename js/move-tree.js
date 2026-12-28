// A paused snapshot uses the same effective moves as the next combat tick.
// Never instantiate a future upgrade just to populate a tree position.
G.MoveTree=(()=>{
  const n=x=>String(+x.toFixed(2))
  const pct=x=>n(100*x)+'%'
  const branchName=m=>m.def.branches[0]===m.branch?'A':'B'
  const ink=(box,c)=>box.style.setProperty('--ink',c.palette.primary)
  function facts(p,m) {
    const s=p.S,pair=G.Signatures.drainPair(p),damage=m.dmg*p.atk
    const rows=[]
    function add(label,value){rows.push([label,value])}
    if(m.dmg) add('Damage',m.kind==='channel'?n(damage)+'–'+n(damage*3.1):n(damage))
    add(m.kind==='orbit'?'Rehit':'Cooldown',n(m.cd)+'s')
    if(m.range) add('Range',n(m.sweepRange??m.range))
    if(m.radius) add(['beam','dash','boomerang'].includes(m.kind)?'Range':m.kind==='chain'?'Jump':'Radius',n(m.radius))
    if(m.life && m.speed) add('Range',n(m.life*m.speed))
    if(m.width) add('Width',n(m.width))
    if(m.size) add('Diameter',n(2*m.size))
    if(m.arc) add('Arc',n(m.arc*180/Math.PI)+'°')
    if(m.count) add(m.kind==='chain'?'Targets':'Count',m.count)
    if(m.pierce) add('Pierce',m.pierce)
    if(m.dur) add('Duration',n(m.dur)+'s')
    if(m.rate) add('Interval',n(m.rate)+'s')
    if(m.amount) add('Guard',pct(m.amount)+' × '+m.stacks)
    if(m.guard) add('Guard',pct(m.guard)+' · 1.25s')
    if(m.kind==='longbow') {
      add('Arrows',m.lvl>=2?'1 + 2 split':'1 piercing')
      if(m.lvl===3) add('5th shot','5 · root 1.5s')
    }
    if(m.kind==='breath') {
      add('Pulses',m.evolved?5:3)
      if(m.lvl>=2) add('Trail',n(damage*.48)+' / tick')
    }
    if(m.kind==='channel') {
      add('Beams',(m.evolved?3:m.lvl>1?2:1)+' × 7 hits')
      if(m.lvl>1) add('Fork damage',m.evolved?'72%':'53%')
    }
    if(m.kind==='sword') {
      add('Knockback',n(m.knock))
      add('Block',(pair?.blockCooldown??6)+'s')
      if(m.thrustWidth) add('Thrust',n(m.range)+' × '+n(m.thrustWidth))
      if(m.lvl>=2) add('Backhand',n(damage*m.backhand))
      if(m.lvl===3) add('Every 3rd swing','360° · '+n(m.knock*m.spinKnock)+' knockback')
      if(m.evolved) {
        const evo=m.def.evolution
        add('Wave damage',n(m.waveDamage*p.atk))
        add('Wave range × width',n(m.waveRange)+' × '+n(m.waveWidth))
        add('Ward',n(pair?.volleyWard??evo.wardDuration)+'s every '+n(evo.wardCooldown)+'s')
      }
    }
    if(m.kind==='scythe' && m.lvl>=2) {
      add('Wisps',p.wisps.length+' / 6')
      if(m.lvl===3) add('Soul nova',n(damage*.8)+' · R182')
    }
    const {drain}=m
    if(drain) {
      const amount=drain*Math.sqrt(p.atk)*p.healFactor()
      add('Drain',n(amount)+' HP · 35% after hit 2')
      add('Shared cap',n(p.drainLimit)+' HP/s')
      if(pair?.bossDrain) add('Boss drain',n(amount*pair.bossDrain)+' HP')
    }
    if(m.burn) add('Burn',n(3*m.burn*s.burnPower*Math.sqrt(p.atk))+' / tick · 3s')
    if(m.poison) add('Poison',n(2*m.poison*s.poisonPower*Math.sqrt(p.atk))+' / tick · 4s')
    if(m.slow) add('Slow',pct(Math.min(.85,m.slow*s.slowPower))+' · 1.2s')
    if(m.execute) add('Execute',pct(Math.min(1,m.execute+s.execute)))
    if(m.hex) add('Hex',n(m.hex)+'×')
    return rows
  }
  function live(panel,p,{element,icon,color}) {
    const s=p.S,m=p.signature,pair=G.Signatures.drainPair(p)
    const body=element('div',panel,null,'move-body')
    const intro=element('div',body,null,'move-hero')
    const img=element('img',intro)
    img.alt=''
    img.src=G.Sprites.portraitSrc(p.dex)
    const title=element('div',intro)
    element('strong',title,p.creature.name+' · Lv '+p.level)
    element('div',title,'Damage per hit before enemy modifiers','move-note')
    const stats=element('div',intro,null,'move-stats')
    const modifiers=[['Attack',n(p.atk)+'×'],['Cast speed',n(s.atkSpd)+'×'],
      ['Crit',pct(G.U.clamp(s.crit+.05,0,1))+' · '+n(1.75*s.critDmg)+'×']]
    for(const key of ['lifesteal','burn','poison','slow','stun']) if(s[key]) modifiers.push([key,pct(s[key])])
    function metrics(box,rows) {
      for(const [label,value] of rows) {
        const cell=element('span',box,label+' ')
        element('b',cell,value)
      }
    }
    metrics(stats,modifiers)
    const tree=element('div',body,null,'live-tree')
    function card(parent,move,tag,name,rows,desc,mark) {
      const box=element('div',parent,null,'live-node')
      ink(box,color(move.def.color))
      const head=element('div',box,null,'node-head')
      icon(head,mark)
      const title=element('div',head)
      element('small',title,tag)
      element('strong',title,name)
      if(desc) element('div',box,desc,'move-note')
      metrics(element('div',box,null,'move-stats'),rows)
      return box
    }
    if(m) {
      const top=element('div',tree,null,'live-core')
      const move=G.Stats.moveFor(p,m)
      const tag='Signature · '+m.lvl+'/3'+(m.evolved?' · Evolved':'')
      const detail=m.evolved?G.LevelUp.evolutionText(p,true):m.def.tiers[m.lvl-1].desc
      const root=card(top,m,tag,m.name,facts(p,move),detail,m.kind)
      if(m.branch) element('div',root,'Branch '+branchName(m)+' · '+m.branch.name+' · '+m.branch.t,'branch-note')
      const u=p.ultimate,{damage,radius,hits,blast}=G.Signatures.ultStats(move)
      const rows=[['Damage',n(damage*p.atk)],['Radius',radius],['Hits',hits]]
      if(blast) rows.push(['Blast radius',blast])
      rows.push(['To ready',Math.ceil((1-u.charge)*G.Signatures.ultCost(p))+' damage'])
      card(top,m,'Ultimate · '+Math.floor(u.charge*100)+'%'+(u.quick?' · +50% charge':''),u.name,rows,u.desc,'summon')
      if(pair) {
        const support=p.moves.find(a=>a.id===pair.drainSupport)
        element('div',tree,'✦  '+m.name+' + '+support.name,'synergy')
      }
    }
    const skills=p.moves.filter(a=>a!==m)
    if(skills.length) {
      const row=element('div',tree,null,'live-skills')
      for(const a of skills) {
        const rank=G.Moves.slot(a)+' · Rank '+a.lvl+'/5'+(a.ascended?' · Ascended':'')
        card(row,a,rank,a.name,facts(p,G.Stats.moveFor(p,a)),null,'summon')
      }
    }
    const relics=element('div',body,null,'live-relics')
    const blessing=G.Game.st.plane.blessing
    for(const [name,desc] of [[blessing.name,blessing.desc],...Object.entries(p.items).map(([id,count])=>{
      const it=G.Items.BY[id]
      return [it.name+(count>1?' ×'+count:'')+(it.paired?' · Paired':''),it.desc]
    })]) {
      const row=element('div',relics)
      icon(row,'relic')
      element('b',row,name)
      element('span',row,desc)
    }
  }

  // Only preview available choices. Work on a copy so viewing a card can
  // never spend a level, invalidate a combat cache or trigger a proc.
  function preview(p,row) {
    if(row.category==='ULTIMATE') return ['Lv 1 → 2',[['Charge rate','1×','1.5×']]]
    if(row.item || row.mods) {
      const group=row.item?'items':'cards',mods=row.mods||row.item.stats
      const next=Object.create(p)
      next.mods={...p.mods,[group]:G.Stats.add({...p.mods[group]},mods)}
      next.refreshStats()
      const labels={hp:'Max HP',spd:'Move speed',atkSpd:'Cast speed',armor:'Armor',regen:'HP / sec',
        dmg:'Damage',range:'Reach',area:'Area',burnPower:'Burn damage',slowPower:'Chill strength',
        crit:'Crit chance',contactLess:'Contact damage'}
      const values=Object.keys(mods).map(key=>{
        function value(player) {
          const s=player.S
          if(key==='hp') return player.maxHp
          if(key==='armor' || key==='regen') return n(s[key])
          if(key==='crit') return pct(Math.min(1,s.crit+.05))
          return pct(s[key])
        }
        return [labels[key],value(p),value(next)]
      })
      const rank=row.item?p.stacks(row.item.id):G.LevelUp.training(p).find(r=>r.name===row.title)?.count
      return [rank?'Lv '+rank+' → '+(rank+1):'NEW',values]
    }
    const a=row.id?p.moves.find(m=>m.id===row.id):p.signature
    const copy=a?{...a,_eff:null}:G.Moves.instance(row.id)
    if(row.branch) G.Moves.specialize(copy,row.branch)
    else if(a) G.Moves.levelUp(copy)
    const before=a && G.Stats.moveFor(p,{...a,_eff:null}),after=G.Stats.moveFor(p,copy)
    const values=[]
    function diff(key,label,format=n) {
      if(after[key]!=null && (!a || before[key]!==after[key]))
        values.push([label,a?format(before[key]??0):'None',format(after[key])])
    }
    diff('dmg','Damage',v=>n(v*p.atk))
    diff('amount','Guard',pct)
    diff('cd',copy.kind==='orbit'?'Rehit':'Cooldown',v=>n(v)+'s')
    if(a) {
      diff('count',copy.kind==='chain'?'Targets':'Count')
      diff('pierce','Pierce')
      diff('range',after.thrustWidth?'Thrust reach':'Range')
      if(copy.kind==='sword') {
        diff('knock','Knockback')
        if(a.lvl===1 && copy.lvl===2) values.push(['Swings','1','2'])
        if(a.lvl===2 && copy.lvl===3) values.push(['3rd swing',n(before.arc*180/Math.PI)+'°','360°'])
      }
      diff('radius',['beam','dash','boomerang'].includes(copy.kind)?'Reach':'Radius')
      diff('size','Diameter',v=>n(v*2))
      diff('width','Width')
      diff('arc','Arc',v=>n(Math.min(360,v*180/Math.PI))+'°')
      diff('speed','Speed')
      diff('life','Lifetime',v=>n(v)+'s')
      diff('rate','Interval',v=>n(v)+'s')
      diff('stacks','Stacks')
      diff('dur','Duration',v=>n(v)+'s')
      diff('spread','Spread',v=>n(v*180/Math.PI)+'°')
      diff('drain','Drain',v=>n(v*Math.sqrt(p.atk)*p.healFactor())+' HP')
    }
    const rank=!a || row.branch?'NEW':copy.ascended?'Lv 5 → Ascended':'Lv '+a.lvl+' → '+copy.lvl
    return [rank,values]
  }

  // The catalog defines the coordinates. An offer can light an existing
  // socket, but never inserts, removes or moves one. Keep draw order for keys.
  const supportLanes=[...G.Moves.slots].sort()
  const trainingIcons={hp:'heart',dmg:'sword',spd:'dash',atkSpd:'chain',armor:'buff',regen:'aura'}
  function layout(p,choices) {
    const m=p.signature,tracks=[]
    function track(name,mark,subtitle,note) {
      const cells=[]
      tracks.push({name,mark,subtitle,note,cells})
      // Detail is descriptive only. A real draw is the sole source of a claim.
      return (label,detail,held,row)=>cells.push({label,detail,owned:held && detail,row})
    }
    const notDrawn='Not offered this level.'
    const requires=(text,ready)=>'Requires '+text+'.'+(ready?' '+notDrawn:'')
    if(m) {
      const sig=track('Signature',m.kind,m.name)
      const tier=i=>sig('T'+i,{
        name:m.def.name,rank:'Lv '+i,effect:m.def.tiers[i-1].desc,
        stats:i>1?'+15% signature damage':null,
        unlock:i===3?requires('Signature Lv 2 and champion Lv 5',m.lvl>=2 && p.level>=5):
          requires('champion Lv 2',p.level>=2)
      },i<=m.lvl,i===m.lvl+1 && choices.find(r=>r.category==='MILESTONE'))
      tier(1)
      tier(2)
      for(const [i,b] of m.def.branches.entries()) {
        const label=i?'B':'A'
        sig(label,{name:b.name,rank:'Branch '+label,mark:'branch',effect:b.desc,stats:b.t,
          unlock:m.branch?'Already chose '+m.branch.name+'.':requires('Signature Lv 2',m.lvl>=2)},
          m.branch===b,choices.find(r=>r.branch===b))
      }
      tier(3)
      const pair=G.Items.BY[p.creature.relics[0].id]
      sig('Evo',{name:m.def.evolution.name,rank:'Evolution',effect:G.LevelUp.evolutionText(p),
        stats:'+20% signature damage',
        unlock:'Requires Signature Lv 3 and '+pair.name+' at the second boss chest or later.'},m.evolved)

      const items=Object.entries(p.items).map(([id,n])=>G.Items.BY[id].name+(n>1?' ×'+n:''))
      const relic=track('Relics','relic',items.length+' / 4 held',items.join(' · ')||'No relics equipped')
      for(const {id} of p.creature.relics) {
        const it=G.Items.BY[id]
        relic(it.paired?'Pair':'II',{name:it.name,rank:it.paired?'Paired':'Champion',effect:it.desc,
          stats:it.paired?'Pairs with Signature for Evolution':null,
          unlock:!G.RunItems.canAdd(p,it)?'Requires an open relic slot.':
            it.paired?notDrawn:requires('Signature Lv 3 for a level-up offer',m.lvl===3)},
          p.stacks(id),choices.find(r=>r.item?.id===id))
      }
      const u=p.ultimate,ult=track('Ultimate','mastery',u.name,u.desc+(u.quick?' · +50% charge':''))
      ult('1',{name:u.name,rank:'Lv 1',effect:u.desc},true)
      ult('2',{name:u.name,rank:'Lv 2',effect:u.desc,stats:'+50% charge per damage dealt',
        unlock:requires('Signature Lv 3',m.lvl===3)},u.quick,choices.find(r=>r.category==='ULTIMATE'))
    }

    // Starter sockets have fixed identities. While the lane is empty, show
    // the possible effects at each shared rank without assuming a pick.
    const pool=G.Moves.poolFor(p.creature).filter(d=>!d.tiers)
    for(const lane of m?supportLanes:[1,2,3,4]) {
      const a=m?p.moves.find(x=>G.Moves.slot(x)===lane):p.moves[lane-1]
      const mark=({Strike:'melee',Cast:'summon',Power:'nova'})[lane]||'summon'
      const skill=track(m?lane:'Spell '+lane,mark,a?.name)
      const defs=m?pool.filter(d=>G.Moves.slot(d)===lane):pool
      for(const [i,def] of defs.entries()) {
        const row=!a && (m || lane===p.moves.length+1) && choices.find(r=>r.id===def.id)
        const unlock=p.banned.has(def.id)?'Banned for this run.':a?'Lane filled by '+a.name+'.':
          !m && lane>p.moves.length+1?'Fill the previous spell slot first.':notDrawn
        skill('1'+String.fromCharCode(65+i),{name:def.name,rank:'Rank 1',mark:def.kind,effect:def.desc,unlock},
          a?.id===def.id,row)
      }
      const next=a && choices.find(r=>r.id===a.id)
      for(let i=2;i<=6;i++) {
        const asc=i===6,rank=asc?'Ascension':'Rank '+i
        const effect=d=>asc?G.LevelUp.ascension(d):d.ladder[i-2].t
        const detail=a?{
          name:asc?a.def.ascended.name:a.def.name,rank,mark:a.kind,effect:effect(a.def),
          unlock:p.banned.has(a.id)?'Banned for this run.':requires(a.def.name+' rank '+(i-1),a.lvl===i-1)
        }:{
          name:asc?'Ascend a skill':'Upgrade a skill',rank,
          unlock:'Learn a skill in this lane first.'+(i>2?' Requires rank '+(i-1)+'.':''),
          options:defs.map(d=>[asc?d.name+' → '+d.ascended.name:d.name,effect(d)])
        }
        skill(asc?'Asc':String(i),detail,asc?a?.ascended:a?.lvl>=i,a?.lvl===i-1 && next)
      }
    }
    const training=track('Training','up')
    for(const {name,effect,count,mods} of G.LevelUp.training(p,true)) {
      const row=choices.find(r=>r.mods && r.title===name)
      training(name,{name,count,effect:effect+' per rank',rank:count?'Rank '+count:'Stat boost',
        mark:trainingIcons[Object.keys(mods)[0]],unlock:'Offered when there are spare upgrade slots.'},count,row)
    }
    return tracks
  }

  // Coordinate each fork from its permanent slots, never from the roll.
  // Alternative starting spells share a junction before the five rank steps.
  function arrange(track) {
    const cells=track.cells
    const starts=cells.filter(c=>/^1[A-Z]$/.test(c.label)).length
    const split=track.name==='Signature'
    const cols=starts?Math.ceil(starts/2)+5:split?5:cells.length
    track.fork.style.setProperty('--cols',cols)
    track.lane.classList.toggle('split',!!starts || split)
    cells.forEach(({slot},i)=>{
      let col=i,line=0
      if(starts) {
        if(i<starts) {
          const first=Math.ceil(starts/2)
          col=i<first?i:i-first+(starts%2)/2
          line=i<first?1:2
        } else col=cols-5+i-starts
      } else if(split) {
        if(i===2 || i===3) line=i-1
        if(i>=3) col--
      }
      // Half columns keep an odd number of starters centered in two rows.
      slot.style.gridColumn=(2*col+1)+' / span 2'
      slot.style.gridRow=line || '1 / 3'
    })
    track.starts=starts
  }

  function connect(tree,root,board,tracks,updateSelection) {
    const ns='http://www.w3.org/2000/svg'
    const svg=document.createElementNS(ns,'svg')
    svg.classList.add('tree-lines')
    svg.setAttribute('aria-hidden','true')
    tree.prepend(svg)
    function draw() {
      const rect=tree.getBoundingClientRect()
      if(!rect.width) return
      updateSelection()
      svg.replaceChildren()
      function point(node) {
        const b=node.getBoundingClientRect()
        return {x:b.left-rect.left+b.width/2,y:b.top-rect.top+b.height/2,left:b.left-rect.left}
      }
      function line(d,state) {
        const path=document.createElementNS(ns,'path')
        path.setAttribute('d',d)
        if(state) path.classList.add(state)
        svg.append(path)
      }
      const top=root.getBoundingClientRect().bottom-rect.top
      for(const {head,cells,starts,lane,name} of tracks) {
        const {left,x,y}=point(head)
        const active=lane.classList.contains('active')?'active':''
        const points=cells.map(c=>point(c.slot))
        const state=i=>cells[i].available?'active':cells[i].owned?'owned':''
        const lead=point(lane).left
        const spine=lead/2
        line('M'+spine+' '+top+' V'+y+' H'+left,active)
        line('M'+spine+' '+(y-3)+' l3 3 -3 3 -3 -3 Z',active)
        const start=x*2-left
        function link(x,i) {
          const end=points[i]
          line('M'+x+' '+y+' L'+end.x+' '+end.y,state(i))
        }
        let prev=start
        for(let i=0;i<points.length;i++) {
          const a=points[i]
          if(i<starts) {
            line('M'+a.x+' '+y+' V'+a.y,state(i))
            if(i===starts-1) {
              prev=(points[starts].x+points[Math.ceil(starts/2)-1].x)/2
              line('M'+start+' '+y+' H'+prev,active)
            }
          } else if(name==='Signature' && i===2) {
            const join=(a.x+points[4].x)/2
            const fork=(prev+a.x)/2
            line('M'+prev+' '+y+' H'+fork)
            for(const j of [2,3]) {
              link(fork,j)
              line('M'+a.x+' '+points[j].y+' L'+join+' '+y,cells[j].owned?'owned':'')
            }
            prev=join
            i++
          } else {
            link(prev,i)
            prev=a.x
          }
        }
      }
    }
    const observer=new ResizeObserver(draw)
    observer.observe(board)
    observer.observe(tracks[0].fork)
    draw()
  }

  // Prefer a side that leaves the other gold tiles visible. When neither
  // side does, try below and above, keeping the header clear where possible.
  function position(sheet,node,board) {
    const r=node.getBoundingClientRect(),{width:w,height:h}=sheet.getBoundingClientRect()
    const gap=12,edge=10
    const maxX=innerWidth-w-edge,maxY=innerHeight-h-edge
    const top=board.getBoundingClientRect().top,minY=top<=maxY?Math.max(edge,top):edge
    const x=G.U.clamp((r.left+r.right-w)/2,edge,maxX)
    const y=G.U.clamp((r.top+r.bottom-h)/2,minY,maxY)
    const placements=[[r.right+gap,y],[r.left-gap-w,y],[x,r.bottom+gap],[x,r.top-gap-h]]
      .filter(([l,t])=>l>=edge && l<=maxX && t>=minY && t<=maxY)
    const offers=[...board.querySelectorAll('.choice')].map(b=>b.getBoundingClientRect())
    const clear=([l,t])=>offers.every(b=>b.right<=l || b.left>=l+w || b.bottom<=t || b.top>=t+h)
    const [left,above]=placements.find(clear)||placements[0]||[x,y]
    sheet.style.left=Math.round(left)+'px'
    sheet.style.top=Math.round(above)+'px'
  }

  function progress(panel,p,choices,{element,icon,button,select,banning}) {
    const tree=element('div',panel,null,'upgrade-tree')
    tree.style.setProperty('--mana',G.U.TYPE_COLOR[p.creature.types[0]])
    const root=element('div',tree,null,'tree-root')
    const img=element('img',root)
    img.alt=''
    img.src=G.Sprites.portraitSrc(p.dex)
    const title=element('div',root)
    element('h2',title,banning?'Ban a spell':'Level '+p.level)
    element('strong',title,p.creature.name)
    const intro=element('div',root,null,'tree-key')
    element('span',intro,'✓ Owned','taken')
    element('span',intro,'✦ Available','offered')
    icon(element('span',intro,'Locked'),'lock')
    element('span',root,banning?'Tap a spell to ban':'Tap a tile to preview','tree-hint')
    const actions=element('div',root,null,'tree-actions')

    const paths=layout(p,choices)
    const board=element('div',tree,null,'tree-board')
    const sheet=element('div',tree,null,'tree-sheet')
    sheet.id='upgrade-preview'
    sheet.hidden=true
    const compact=matchMedia('(max-width: 900px), (hover: none), (pointer: coarse)')
    let touch,active
    function hide() {
      active?.node.removeAttribute('aria-describedby')
      active?.node.removeAttribute('aria-pressed')
      active=null
      sheet.hidden=true
      sheet.replaceChildren()
    }
    function show(c) {
      if(!c || active===c) return
      hide()
      active=c
      const {node,detail,row,available,owned,mark,lane,key}=c
      if(touch) node.setAttribute('aria-pressed','true')
      else node.setAttribute('aria-describedby',sheet.id)
      const state=available?'offered':owned?'taken':'locked'
      const info=element('div',sheet,null,'offer-detail selected '+state)
      const heading=element('div',info,null,'offer-label')
      icon(heading,mark)
      const title=element('div',heading)
      const [rank,values]=available?preview(p,row):[detail.rank,[]]
      element('small',title,[lane,row?.branch?detail.rank:rank].filter(Boolean).join(' · '),'offer-rank')
      const name=available?row.title:detail.name
      if(name) element('strong',title,name,name.length>20?'long-title':'')
      if(available) {
        info.dataset.category=row.category
        element('span',heading,key,'offer-number')
      } else {
        const status=element('span',heading,owned?'✓ Owned':'Locked','offer-status')
        if(!owned) icon(status,'lock')
      }

      const effect=available?(row.category==='ULTIMATE'?row.hint:row.after):detail.effect
      if(effect) element('div',info,effect,'offer-effect')
      if(available) {
        const change=element('div',info,null,'change')
        for(const [stat,from,to] of values) {
          const value=element('span',change,stat+' ')
          if(from==='None') value.className='initial'
          element('b',value,from,'before')
          element('i',value,' → ')
          element('b',value,to,'after')
        }
        if(row.branch) element('span',info,'Cost '+row.hint.split(' · ')[1],'trade')
        if(row.item && row.hint) element('span',info,row.hint,'trade')
        if(touch) {
          const pick=button(info,banning?'Ban Spell':'Choose Upgrade',()=>{
            if(touch && active===c) select(row)
          },null,'offer-pick')
          pick.setAttribute('aria-label',pick.textContent+' · '+row.title)
          pick.setAttribute('aria-keyshortcuts',key)
        }
      } else {
        if(detail.stats) element('div',info,detail.stats,'offer-stats')
        if(!owned) element('div',info,row?'Only spells can be banned.':detail.unlock,'offer-unlock')
        if(detail.options) {
          const list=element('div',info,null,'offer-options')
          for(const [name,text] of detail.options) {
            const line=element('div',list)
            element('b',line,name+' ')
            element('span',line,text)
          }
        }
      }
      sheet.hidden=false
      if(!touch) position(sheet,node,board)
    }

    for(const t of paths) {
      const lane=t.lane=element('div',board,null,'tree-track')
      lane.setAttribute('role','group')
      lane.setAttribute('aria-label',t.name)
      const head=t.head=element('div',lane,null,'track-head')
      const tag=element('div',head,t.name,'track-tag')
      icon(tag,t.mark)
      if(t.subtitle) element('span',head,t.subtitle)
      const fork=t.fork=element('div',lane,null,'tree-fork')
      if(t.note) element('span',lane,t.note,'track-note')
      for(const [index,c] of t.cells.entries()) {
        const {label,owned,row,detail}=c
        const cell=c.slot=element('div',fork,null,'tree-slot')
        cell.dataset.slot=index+1
        c.lane=t.name
        c.mark=detail.mark||t.mark
        c.available=!!row && (!banning || !!row.id)
        if(c.available) {
          lane.classList.add('active')
          const b=c.node=button(cell,null,()=>touch?show(c):select(row),null,'tree-node offered choice')
          b.dataset.category=row.category
          c.key=choices.indexOf(row)+1
          b.setAttribute('aria-keyshortcuts',c.key)
          b.setAttribute('aria-label',c.key+' · '+row.title)
          const badge=element('span',b,null,'node-badge')
          icon(badge,c.mark)
          element('kbd',badge,c.key)
          if(owned) element('span',badge,'✓','owned-mark')
        } else {
          // Focusable for inspection, with no route to select() or a shortcut.
          const b=c.node=element('button',cell,null,'tree-node '+(owned?'taken':'locked'))
          b.setAttribute('aria-disabled','true')
          b.setAttribute('aria-label',[t.name,detail.rank,owned?'Owned':'Locked',detail.name].join(' · '))
          const badge=element('span',b,null,'node-badge')
          if(owned) badge.textContent='✓'
          else if(label==='Evo' || label==='Asc') badge.textContent='✦'
          else if(/^(T?\d|A|B)$/.test(label)) badge.textContent=label
          else icon(badge,c.mark)
          b.onclick=()=>{if(touch) show(c)}
        }
        const b=c.node
        b.onpointerenter=e=>{
          if(e.pointerType==='mouse') {
            syncMode(false)
            if(!touch) show(c)
          }
        }
        b.onpointerleave=()=>{if(!touch && active===c) hide()}
        b.onfocus=()=>{if(!touch || b.matches(':focus-visible')) show(c)}
        b.onblur=()=>{if(!touch && active===c) hide()}
      }
      arrange(t)
    }
    const first=paths.flatMap(t=>t.cells).filter(c=>c.available).sort((a,b)=>a.key-b.key)[0]
    // A hybrid laptop can switch from mouse to touch without resizing.
    let tapped=false
    function syncMode(usingTouch=tapped) {
      tapped=usingTouch
      const next=compact.matches || tapped
      if(next!==touch) {
        hide()
        touch=next
        tree.classList.toggle('touch',touch)
        sheet.setAttribute('role',touch?'region':'tooltip')
        sheet.setAttribute('aria-live',touch?'polite':'off')
        if(touch) show(first)
      } else if(active && !touch) position(sheet,active.node,board)
    }
    board.onpointerdown=e=>syncMode(e.pointerType==='touch')
    connect(tree,root,board,paths,syncMode)
    return actions
  }
  return {live,progress,layout}
})()
