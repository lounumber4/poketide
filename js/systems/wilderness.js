G.Wilderness = (() => {
  const colors=G.Colors.filter(c=>'WUBRG'.includes(c.id))
  const state=()=>G.Game.st
  function colorsOf(origin) {
    if(!origin) return []
    if(origin.planeHazard) return [origin.key||state().plane.color]
    return origin.types||origin.c?.types||[origin.key||origin.manaColor||origin.color]
  }
  function guards(origin) {
    const st=state()
    if(!st?.warded || !origin) return
    for(const id of colorsOf(origin)) {
      const key=id?.toUpperCase?.()
      if(st.wards[key]>st.time) return key
    }
  }
  function protectedHit(pl,origin) {
    const color=guards(origin)
    if(!color) return false
    G.FX.callout(pl.x,pl.y-pl.bodyH,'PROTECTED',G.U.TYPE_COLOR[color.toLowerCase()])
    return true
  }
  function use(id) {
    const st=state()
    if(!G.Game.active || !st.wardStock[id] || st.wards[id]>st.time) return false
    st.wardStock[id]=0
    st.wards[id]=st.time+10
    st.warded=true
    st.wardsUsed++
    G.Records.check(st,true)
    return true
  }
  function drop(ch,st) {
    const depth=G.Chests.depthLevel(ch.dist)
    if(!ch.sealed && Math.random()>=Math.min(.7,.22+.028*depth)) return
    return grantWard(st)
  }
  function grantWard(st) {
    const free=colors.filter(c=>!st.wardStock[c.id])
    if(!free.length) {
      G.Records.notify(st,'All five ward slots are full')
      return
    }
    const c=G.U.pick(free)
    st.wardStock[c.id]=1
    G.Records.notify(st,'Protection from '+c.name+' · Tap to use')
    return c.id
  }
  function halo(c,p,st) {
    if(!st.warded) return
    const active=colors.filter(k=>st.wards[k.id]>st.time)
    if(!active.length) {st.warded=false;return}
    c.save()
    c.globalAlpha*=G.Settings.get('effectOpacity')
    c.translate(p.x,p.y-p.bodyH*.44)
    const tau=Math.PI*2,t=G.Settings.get('reduceMotion')?0:st.time
    c.rotate(t)
    for(const k of active) {
      const angle=tau/active.length
      c.strokeStyle=c.shadowColor=k.palette.primary
      c.shadowBlur=12
      c.lineWidth=3
      c.beginPath();c.arc(0,0,44,0,angle);c.stroke()
      for(let j=0;j<6;j++) {
        c.rotate(angle/6)
        c.fillStyle=k.palette.primary
        c.fillRect(38,-2,10,4)
        c.fillStyle='#fff'
        c.fillRect(42,-5,2,10)
      }
    }
    c.restore()
  }

  const riddles=[
    ['I am spent to cast a spell. What am I?','Mana','Armor','A crown','A tomb'],
    ['I return the fallen to the fight. What am I?','Revival','A curse','Frost','Venom'],
    ['I protect a knight without a shield. What am I?','A ward','An arrow','A wound','A torch'],
    ['No legs, no wings, yet I follow every mage in sunlight.','Shadow','Raven','Dragon','Steed']
  ]
  function cipher(kind) {
    if(kind===0) {
      const [prompt,...answers]=G.U.pick(riddles)
      return {title:'Riddle',prompt,tiles:G.U.pickN(answers,4),code:[answers[0]]}
    }
    if(kind===1) {
      const tiles=['✦','☾','▲','◈'],code=G.U.pickN(tiles,3)
      code.push(G.U.pick(tiles))
      return {title:'Rune sequence',prompt:'Repeat   '+code.join('   '),tiles,code}
    }
    const tiles=colors.map(c=>c.name)
    const keys=['Sun','Sea','Night','Flame','Leaf']
    const order=G.U.pickN([0,1,2,3,4],3)
    return {title:'Mana cipher',prompt:order.map(i=>keys[i]).join('  →  '),tiles,code:order.map(i=>tiles[i])}
  }
  function open(ch,pl,st) {
    if(st.puzzle || !ch.sealed || !G.Chests.canOpen(ch,pl,st)) return
    ch.cipher??=cipher(ch.kind)
    st.puzzle={ch,x:pl.x,y:pl.y,step:0,...ch.cipher}
    hold(pl,st.puzzle)
    G.Audio.chest()
  }
  function hold(p,q) {
    p.rush=null
    p.x=q.x;p.y=q.y
    p.vx=p.vy=0
  }
  function cancel() {
    const st=state()
    if(!st?.puzzle) return false
    st.puzzle.ch.cooldown=st.time+1.8
    st.puzzle=null
    return true
  }
  function answer(tile) {
    const st=state(),p=G.Game.player,q=st.puzzle
    if(!q || !G.Game.active || p.dead) return
    q.wrong=tile!==q.code[q.step]
    if(q.wrong) {q.step=0;return}
    if(++q.step<q.code.length) return
    if(!G.Chests.claim(q.ch,p,st)) return cancel()
    st.puzzle=null
    st.puzzleChestsSolved++
    const scale=G.Spawner.scale(q.ch.dist)
    const points=Math.round(2000*scale.goldMult)
    G.Records.score(st,p,points)
    p.earnGold(120*scale.goldMult)
    p.xp+=p.need*.3*scale.reward
    const [relic]=G.RunItems.roll(p,1,{boost:3,minTier:3})
    if(relic) G.RunItems.add(p,relic)
    else G.ChestBoons.vitality(p,q.ch.tier.boost)
    G.FX.ascend(p.x,p.y,'UNSEALED!')
    G.Audio.relic()
    G.Records.notify(st,'+'+points+' score · '+(relic?G.Items.BY[relic].name:'Vitality Surge'))
    G.Records.check(st,true)
  }
  return {colors,colorsOf,guards,protected:protectedHit,use,drop,grantWard,halo,open,hold,cancel,answer}
})()
