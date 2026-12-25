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
    const drain=m.kind==='longbow' && m.evolved?1:m.drain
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

  // Route orthogonal edges through the gaps, using actual rendered positions
  // so font loading, wrapping, open details and rotation all reflow together.
  function connect(tree,root,tracks) {
    const ns='http://www.w3.org/2000/svg'
    const svg=document.createElementNS(ns,'svg')
    svg.classList.add('tree-lines')
    svg.setAttribute('aria-hidden','true')
    tree.prepend(svg)
    function draw() {
      const rect=tree.getBoundingClientRect()
      if(!rect.width) return
      const box=node=>{
        const b=node.getBoundingClientRect()
        const x=b.left-rect.left,y=b.top-rect.top
        return {x:x+b.width/2,y:y+b.height/2,left:x,top:y,bottom:y+b.height}
      }
      svg.replaceChildren()
      function line(path,active=false) {
        const edge=document.createElementNS(ns,'path')
        edge.setAttribute('d',path)
        if(active) edge.classList.add('active')
        svg.append(edge)
      }
      const r=box(root),phone=getComputedStyle(tree).getPropertyValue('--stack').trim()==='1'
      const active=tracks.filter(t=>t.offers.length)
      const last=tracks.at(-1)
      const rail=8
      if(last && (phone || !last.offers.length))
        line('M'+r.left+' '+r.y+' H'+rail+' V'+box(last.head).y)
      if(phone && active.length)
        line('M'+r.left+' '+r.y+' H'+rail+' V'+box(active.at(-1).head).y,true)
      if(!phone && active.length) {
        const y=r.bottom+16
        const first=box(active[0].head),end=box(active.at(-1).head)
        line('M'+r.x+' '+r.bottom+' V'+y+' M'+first.x+' '+y+' H'+end.x,true)
      }
      for(const {head,offers,tail} of tracks) {
        const h=box(head)
        if(phone || !offers.length) line('M'+rail+' '+h.y+' H'+h.left,!!offers.length)
        else line('M'+h.x+' '+(r.bottom+16)+' V'+h.top,true)
        if(!offers.length) continue
        const cards=offers.map(box)
        if(!phone && tail && cards.length>1) {
          const y=box(tail).top-7
          for(const b of cards) line('M'+b.x+' '+b.bottom+' V'+y)
          line('M'+cards[0].x+' '+y+' H'+cards.at(-1).x)
        }
        if(phone && cards.length>1) {
          const x=h.left+6
          line('M'+x+' '+h.bottom+' V'+cards.at(-1).y,true)
          for(const b of cards) line('M'+x+' '+b.y+' H'+b.left,true)
        } else {
          const y=h.bottom+10
          line('M'+h.x+' '+h.bottom+' V'+y+' M'+cards[0].x+' '+y+' H'+cards.at(-1).x,true)
          for(const b of cards) line('M'+b.x+' '+y+' V'+b.top,true)
        }
      }
    }
    const observer=new ResizeObserver(draw)
    for(const node of [tree,root,...tracks.flatMap(t=>[t.head,...t.offers])]) observer.observe(node)
    draw()
  }

  function progress(panel,p,choices,{element,icon,button,select,banning}) {
    const m=p.signature
    const tree=element('div',panel,null,'upgrade-tree')
    const root=element('div',tree,null,'tree-root')
    const img=element('img',root)
    img.alt=''
    img.src=G.Sprites.portraitSrc(p.dex)
    const title=element('div',root)
    element('h2',title,banning?'Ban a spell':'Level up · Lv '+p.level)
    element('strong',title,p.creature.name)
    const intro=element('div',tree,null,'tree-key')
    element('b',intro,banning?'Choose a spell to ban':'Choose one upgrade')
    element('span',intro,'Owned','taken')
    element('span',intro,'Available','offered')
    element('span',intro,'?  Locked')
    const paths=[]
    function path(name,mark,match,locked=0) {
      const rows=choices.filter(match)
      const track={name,mark,rows,locked,owned:[],offers:[]}
      paths.push(track)
      return track
    }
    function own(t,name,rank,effect,mark=t.mark) {
      t.owned.push({name,rank,effect,mark})
    }
    function moveInfo(a) {
      return facts(p,G.Stats.moveFor(p,a)).slice(0,3).map(([k,v])=>k+' '+v).join(' · ')
    }
    if(m) {
      const sig=path('Signature',m.kind,r=>r.category==='MILESTONE'||r.branch)
      own(sig,m.name,m.evolved?'Evolved':m.lvl+'/3',moveInfo(m))
      if(m.branch) own(sig,m.branch.name,'1/1',m.branch.t,'branch')
      // The fork unlocks at tier two but is optional for tier three.
      sig.tier=m.lvl+Number(sig.rows.some(r=>r.category==='MILESTONE'))
      sig.fork=m.branch?0:2-sig.rows.filter(r=>r.branch).length
      sig.locked=3-sig.tier+Number(!m.evolved)
    }
    for(const lane of m?G.Moves.slots:[1,2,3,4]) {
      const a=m?p.moves.find(a=>G.Moves.slot(a)===lane):p.moves[lane-1]
      const t=path(m?lane:'Spell '+lane,({Strike:'sword',Cast:'summon',Power:'mastery'})[lane]||'summon',
        r=>r.id && (a?r.id===a.id:m?G.Moves.slot(G.Moves.BY_ID[r.id])===lane:lane===p.moves.length+1))
      if(a) own(t,a.name,a.ascended?'Ascended':a.lvl+'/5',moveInfo(a))
      t.locked=a?.ascended?0:6-(a?.lvl||0)-Number(!!t.rows.length)
    }
    if(m) {
      const u=p.ultimate,t=path('Ultimate','mastery',r=>r.category==='ULTIMATE')
      own(t,u.name,u.quick?'2/2':'1/2',u.desc+' · '+(u.quick?'1.5×':'1×')+' charge')
      t.locked=Number(!u.quick&&!t.rows.length)
    }
    const items=Object.entries(p.items)
    if(m || items.length || choices.some(r=>r.item)) {
      const t=path('Relics','relic',r=>r.item)
      for(const [id,count] of items) {
        const it=G.Items.BY[id]
        own(t,it.name,count+'/'+it.max,it.desc)
      }
      t.locked=Math.max(0,4-items.length-Number(t.rows.some(r=>!p.stacks(r.item.id))))
    }
    const training=G.LevelUp.training(p)
    if(training.length || choices.some(r=>r.label==='Training')) {
      const t=path('Training','up',r=>r.label==='Training')
      for(const a of training) own(t,a.name,'×'+a.count,a.effect+' per rank')
    }

    const active=element('div',tree,null,'tree-crown')
    active.style.setProperty('--count',choices.length)
    const rest=element('div',tree,null,'tree-rest')
    // Display active tracks first, preserving the original hotkeys even if
    // two options for the same slot are separated in the random draw.
    const order=t=>t.rows.length?choices.indexOf(t.rows[0]):choices.length
    paths.sort((a,b)=>order(a)-order(b))
    for(const t of paths) {
      const open=!!t.rows.length
      const lane=element('div',open?active:rest,null,'tree-track'+(open?' active':''))
      if(open) lane.style.gridColumn='span '+t.rows.length
      lane.setAttribute('role','group')
      lane.setAttribute('aria-label',t.name)
      const head=t.head=element('div',lane,null,'track-head')
      const tag=element('div',head,t.name,'track-tag')
      if(!t.owned.length) icon(tag,t.mark)
      for(const a of t.owned) {
        const node=element('details',head,null,'tree-node taken')
        const summary=element('summary',node)
        summary.title=a.effect
        summary.setAttribute('aria-description',a.effect)
        icon(summary,a.mark)
        element('b',summary,a.name)
        element('span',summary,a.rank)
        element('div',node,a.effect,'owned-facts')
      }
      if(open) {
        const fork=element('div',lane,null,'tree-fork')
        fork.style.setProperty('--width',t.rows.length)
        for(const row of t.rows) {
          const i=choices.indexOf(row)+1
          const b=button(fork,null,()=>select(row),null,'tree-node offered choice')
          t.offers.push(b)
          b.dataset.category=row.category
          b.setAttribute('aria-keyshortcuts',i)
          b.disabled=banning&&!row.id
          const [rank,values]=preview(p,row)
          const label=element('span',b,null,'offer-label')
          element('kbd',label,i)
          element('small',label,row.branch?'Signature · Branch':t.name)
          element('b',label,rank,'offer-rank')
          const name=element('strong',b,row.title)
          icon(name,row.branch?'branch':t.mark)
          element('span',b,row.id?G.Moves.BY_ID[row.id].desc:row.category==='ULTIMATE'?row.hint:row.after,'offer-effect')
          const change=element('span',b,null,'change')
          for(const [stat,from,to] of values) {
            const value=element('span',change)
            element('span',value,stat)
            element('b',value,from,'before')
            element('i',value,' → ')
            element('b',value,to,'after')
          }
          if(row.branch) element('span',b,row.hint.replace(' · ',' · Cost '),'trade')
          else if(row.item && row.hint) element('span',b,row.hint,'trade')
        }
      }
      // No definition, attribute, preview or icon is ever bound to a future slot.
      if(t.locked || t.fork) {
        const tail=t.tail=element('div',lane,null,'tree-tail')
        const blank=parent=>element('span',parent,'?','tree-node mystery')
        for(let i=0;i<=t.locked;i++) {
          if(t.fork && i===Math.max(0,2-t.tier)) {
            const split=element('div',tail,null,'locked-fork')
            for(let j=0;j<t.fork;j++) blank(split)
          }
          if(i<t.locked) blank(tail)
        }
      }
    }
    connect(tree,root,paths)
  }
  return {live,progress}
})()
