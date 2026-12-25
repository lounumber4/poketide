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
  function layout(p,choices) {
    const m=p.signature,tracks=[]
    function track(name,mark,subtitle,note) {
      const cells=[]
      tracks.push({name,mark,subtitle,note,cells})
      return (label,owned,row)=>cells.push({label,owned,row})
    }
    const owned=(name,effect,count)=>({name,effect,count})
    if(m) {
      const sig=track('Signature',m.kind,m.name)
      const tier=i=>sig('T'+i,i<=m.lvl && owned(m.def.name,m.def.tiers[i-1].desc),
        i===m.lvl+1 && choices.find(r=>r.category==='MILESTONE'))
      tier(1)
      tier(2)
      for(const [i,b] of m.def.branches.entries())
        sig(i?'B':'A',m.branch===b && owned(b.name,b.t),choices.find(r=>r.branch===b))
      tier(3)
      sig('Evo',m.evolved && owned(m.name,G.LevelUp.evolutionText(p,true)))

      const items=Object.entries(p.items).map(([id,n])=>G.Items.BY[id].name+(n>1?' ×'+n:''))
      const relic=track('Relics','relic',items.length+' / 4 held',items.join(' · ')||'No relics equipped')
      for(const {id} of p.creature.relics) {
        const it=G.Items.BY[id]
        relic(it.paired?'Pair':'II',p.stacks(id) && owned(it.name,it.desc),choices.find(r=>r.item?.id===id))
      }
      const u=p.ultimate,ult=track('Ultimate','mastery',u.name,u.desc+(u.quick?' · +50% charge':''))
      ult('1',owned(u.name,u.desc))
      ult('2',u.quick && owned(u.name,'+50% charge per damage dealt'),choices.find(r=>r.category==='ULTIMATE'))
    }

    // Multiple new skills can roll for one lane. Each has its own rank-one
    // socket, followed by the shared ranks of the single skill learned there.
    const pool=G.Moves.poolFor(p.creature).filter(d=>!d.tiers)
    for(const lane of m?supportLanes:[1,2,3,4]) {
      const a=m?p.moves.find(x=>G.Moves.slot(x)===lane):p.moves[lane-1]
      const mark=({Strike:'melee',Cast:'summon',Power:'nova'})[lane]||'summon'
      const skill=track(m?lane:'Spell '+lane,mark,a?.name)
      const defs=m?pool.filter(d=>G.Moves.slot(d)===lane):pool
      for(const [i,def] of defs.entries()) {
        const row=!a && (m || lane===p.moves.length+1) && choices.find(r=>r.id===def.id)
        skill('1'+String.fromCharCode(65+i),a?.id===def.id && owned(def.name,def.desc),row)
      }
      const next=a && choices.find(r=>r.id===a.id)
      for(let i=2;i<=5;i++) skill(String(i),a?.lvl>=i && owned(a.def.name,a.def.ladder[i-2].t),
        a?.lvl===i-1 && next)
      skill('Asc',a?.ascended && owned(a.name,G.LevelUp.ascension(a.def)),a?.lvl===5 && next)
    }
    const training=track('Training','up')
    for(const {name,effect,count} of G.LevelUp.training(p,true)) {
      const row=choices.find(r=>r.mods && r.title===name)
      training(name,count && owned(name,effect+' per rank',count),row)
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

  const trainingIcons={hp:'heart',dmg:'sword',spd:'dash',atkSpd:'chain',armor:'buff',regen:'aura'}
  function offerIcon(row,mark) {
    if(row.branch) return 'branch'
    if(row.id) return G.Moves.BY_ID[row.id].kind
    if(row.mods) return trainingIcons[Object.keys(row.mods)[0]]||mark
    return mark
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
    element('span',intro,'? Unavailable')
    element('span',root,banning?'Tap a spell to ban':'Tap a gold tile to preview','tree-hint')

    const compact=matchMedia('(max-width: 900px)')
    const paths=layout(p,choices)
    const board=element('div',tree,null,'tree-board')
    const sheet=element('div',tree,null,'tree-sheet')
    sheet.setAttribute('aria-live','polite')
    element('h3',sheet,banning?'Ban a spell':'Choose an upgrade')
    const cards=choices.map(()=>element('div',sheet,null,'offer-detail'))
    sheet.dataset.count=cards.length
    const tiles=[]
    let selected
    function updateSelection() {
      tiles.forEach((tile,j)=>{
        if(compact.matches) tile.setAttribute('aria-pressed',selected===j)
        else tile.removeAttribute('aria-pressed')
        cards[j].classList.toggle('selected',selected===j)
      })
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
        const {label,owned,row}=c
        const cell=c.slot=element(row || owned?'div':'button',fork,null,'tree-slot')
        cell.dataset.slot=index+1
        if(row) {
          const i=choices.indexOf(row),info=cards[i]
          const mark=offerIcon(row,t.mark)
          const b=tiles[i]=button(cell,null,()=>{
            if(!compact.matches) return select(row)
            tree.querySelector('details[open]')?.removeAttribute('open')
            selected=i
            updateSelection()
          },null,'tree-node offered choice')
          b.dataset.category=info.dataset.category=row.category
          b.setAttribute('aria-keyshortcuts',i+1)
          b.setAttribute('aria-label',(i+1)+' · '+row.title)
          b.disabled=banning&&!row.id
          c.available=!b.disabled
          if(c.available) lane.classList.add('active')
          const badge=element('span',b,null,'node-badge')
          icon(badge,mark)
          element('kbd',badge,i+1)
          if(owned) element('span',badge,'✓','owned-mark')

          const [rank,values]=preview(p,row)
          const heading=element('div',info,null,'offer-label')
          icon(heading,mark)
          const title=element('div',heading)
          element('small',title,t.name+' · '+(row.branch?'Branch '+label:rank),'offer-rank')
          element('strong',title,row.title,row.title.length>20?'long-title':'')
          element('span',heading,i+1,'offer-number')
          const effect=row.category==='ULTIMATE'?row.hint:row.after
          const text=element('div',info,effect,'offer-effect')
          if(row.branch) element('span',text,' · Cost '+row.hint.split(' · ')[1],'trade')
          const change=element('div',info,null,'change')
          for(const [stat,from,to] of values) {
            const value=element('span',change,stat+' ')
            if(from==='None') value.className='initial'
            element('b',value,from,'before')
            element('i',value,' → ')
            element('b',value,to,'after')
          }
          if(row.item && row.hint) element('span',info,row.hint,'trade')
          const pick=button(info,banning?'Ban Spell':'Choose Upgrade',()=>select(row),null,'offer-pick')
          pick.setAttribute('aria-label',pick.textContent+' · '+row.title)
          pick.setAttribute('aria-keyshortcuts',i+1)
          pick.disabled=b.disabled
          // On desktop the corresponding tile and card highlight together.
          for(const [a,other] of [[b,info],[info,b]]) {
            a.onpointerenter=()=>other.classList.add('linked')
            a.onpointerleave=()=>other.classList.remove('linked')
          }
        } else if(owned) {
          const node=element('details',cell,null,'tree-node taken')
          node.name='owned-upgrade'
          const summary=element('summary',node)
          element('span',summary,'✓')
          element('span',summary,owned.name+' · '+(owned.count?'×'+owned.count:label),'node-name')
          const detail=element('div',node,null,'owned-facts')
          element('b',detail,summary.lastChild.textContent)
          element('span',detail,owned.effect)
        } else {
          // Keep mystery markup free of names, icons and future definitions.
          const slot=t.name==='Training'?index+1:label
          cell.disabled=true
          cell.setAttribute('aria-disabled','true')
          cell.setAttribute('aria-label',t.name+' '+slot+' unavailable')
          element('span',cell,'?','tree-node mystery')
        }
      }
      arrange(t)
    }
    selected=tiles.findIndex(b=>!b.disabled)
    connect(tree,root,board,paths,updateSelection)
  }
  return {live,progress,layout}
})()
