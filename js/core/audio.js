// Notes are scheduled on the audio clock. Nothing loads or plays before a gesture.
G.Audio = (() => {
  let ctx,sfxGain,musicGain,filter,score,beat=0,next=0,pick=0
  const get=key=>G.Settings.get(key)
  const last=new Map(),bed=new Set(),effects=new Set(),paws=new Map()
  let pressure
  function silence(voices) {
    for(const voice of voices) cancel(voice)
    voices.clear()
  }
  function sync() {
    if(!ctx) return
    const sound=get('sound')
    const music=sound && !globalThis.document?.hidden && (G.Game?.active || G.UI?.choosingReward) ? get('musicVolume') : 0
    sfxGain.gain.value=sound?get('sfxVolume'):0
    musicGain.gain.value=music
    if(!music) {
      stopDecks()
      beat=next=0
    }
    if(!sfxGain.gain.value || !G.Game?.active || globalThis.document?.hidden) silence(effects)
    const d=G.Game?.st?.encounter
    if(G.Game?.active && d && !d.owner && !d.announced) {d.announced=true;d.sound('enter')}
  }
  function unlock() {
    if(typeof window==='undefined' || typeof AudioContext==='undefined' ||
       typeof navigator==='undefined' || navigator.userActivation?.hasBeenActive===false) return
    if(!ctx) {
      ctx=new AudioContext()
      const master=ctx.createDynamicsCompressor()
      master.threshold.value=-17
      master.knee.value=12
      master.ratio.value=4
      master.connect(ctx.destination)
      sfxGain=ctx.createGain()
      musicGain=ctx.createGain()
      sfxGain.connect(master)
      musicGain.connect(master)
      ctx.addEventListener?.('statechange',()=>{
        if(ctx.state==='suspended') {stopDecks();silence(effects)}
        else sync()
      })
      sync()
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{})
  }
  if(typeof window!=='undefined' && window.addEventListener) {
    window.document?.addEventListener?.('visibilitychange',sync)
    for(const event of ['pointerdown','keydown']) window.addEventListener(event,unlock,{capture:true})
  }
  function ready(kind,gap) {
    if(!ctx || !sfxGain.gain.value || ctx.currentTime-(last.get(kind)??-1)<gap) return false
    last.set(kind,ctx.currentTime)
    return true
  }
  // Sources carry their routing and generation. A cancelled delayed note must
  // never become audible when the user unmutes or resumes the game.
  const scores=new Map(),gates=new Map()
  let deck,tail,pumpId,generation=0,lastCue,peak=0
  const fade=.16
  function cancel(source,at=ctx.currentTime) {
    if(source.cancelled) return
    source.cancelled=true
    source.stop(at)
    if(at<=ctx.currentTime) source.onended?.()
  }
  function voice({kind='sfx',bus=sfxGain,owner,deck:d,pan,priority=0},t,hz,end,length,volume,type,attack,band) {
    const music=kind==='music',voices=music?bed:effects
    if(!ctx||!(volume>0&&length>0)||(!music&&!sfxGain.gain.value)) return
    const max=music?(tail?24:16):limit
    if(voices.size>=max) {
      const victim=[...voices].find(v=>v.priority<priority)||
        (music && !d?.music && voices.values().next().value)
      if(!victim) return
      cancel(victim)
    }
    const nodes=[],source=band?ctx.createBufferSource():ctx.createOscillator(),env=ctx.createGain()
    nodes.push(source,env)
    if(band) {
      source.buffer=noiseBuffer()
      const f=ctx.createBiquadFilter()
      nodes.push(f)
      f.type='bandpass';f.frequency.value=band;f.Q.value=1.2
      source.connect(f).connect(env)
    } else {
      source.type=type==='pulse'?'square':type
      source.frequency.setValueAtTime(hz,t)
      if(end!==hz) source.frequency.exponentialRampToValueAtTime(end,t+length)
      source.connect(env)
    }
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(volume,t+Math.min(attack,length*.4))
    env.gain.exponentialRampToValueAtTime(.0001,t+length)
    if(pan && ctx.createStereoPanner) {
      const stereo=ctx.createStereoPanner()
      stereo.pan.value=Math.max(-.65,Math.min(.65,pan))
      nodes.push(stereo)
      env.connect(stereo).connect(bus)
    } else env.connect(bus)
    Object.assign(source,{priority,owner,starts:t,generation:d?.generation})
    if(music) source.envelope=env.gain
    voices.add(source)
    source.onended=()=>{
      voices.delete(source)
      for(const n of nodes) n.disconnect()
      source.onended=null
      if(d?.retired && ![...bed].some(v=>v.generation===d.generation)) disconnect(d)
    }
    source.start(t)
    source.stop(t+length+.005)
    if(music) peak=Math.max(peak,voices.size)
    return source
  }
  function note(hz,length,volume,type='sine',delay=0,end=hz,attack=.009,route=sfxGain) {
    if(!ctx||hz<=0) return
    return voice(route?.kind==='music'?route:{bus:route},ctx.currentTime+delay,hz,end,length,volume,type,attack)
  }
  function cancelBoss(owner) {
    for(const source of effects) if(source.owner===owner) cancel(source)
    gates.delete(owner)
  }
  const waves={tri:'triangle',sin:'sine',saw:'sawtooth',sqr:'square'}
  function playBossSfx(bossId,cue,context={}) {
    if(!ctx||ctx.state==='suspended'||globalThis.document?.hidden||!G.Game?.active||!get('sound')||!sfxGain.gain.value) return
    const {owner=bossId,run,eventId,impact,x}=context
    if(run && (run!==G.Game.st||run.encounter?.id!==owner||run.encounter.generation!==context.generation)) return
    const recipe=cue==='break'?'tri 620>930/160':G.EncounterProfiles[bossId]?.sfxProfile[cue]?.recipe
    if(!recipe) return
    const now=ctx.currentTime,token=[cue,eventId,context.generation,!!impact].join('/')
    let gate=gates.get(owner)
    if(!gate) gates.set(owner,gate={tokens:new Set(),last:-1,impact:-1})
    if(impact&&now-gate.impact<.1 || eventId!=null&&gate.tokens.has(token) ||
       eventId==null&&gate.lastCue===cue&&now-gate.last<.1) return
    if(gate.tokens.size>=32) gate.tokens.delete(gate.tokens.values().next().value)
    gate.tokens.add(token)
    gate.last=now;gate.lastCue=cue
    if(impact) gate.impact=now
    const layers=recipe.split(' + ').map(part=>{
      const [,delay,type,start,end,band,length]=part.match(/^(?:@(\d+) )?(?:(tri|sin|saw|sqr) (\d+)>(\d+)|N(\d+))\/(\d+)$/)
      return {delay:(+delay||0)/1000,type:waves[type],start:+start,end:+end,band:+band,length:+length/1000}
    })
    const transients=impact?[{...layers.find(l=>l.type),length:.1},{band:layers.find(l=>l.band)?.band||1800,length:.07}]:layers
    for(const l of transients) {
      const gain=l.band?.075:['square','sawtooth'].includes(l.type)?.027:.055
      const f=impact?.5:1,pan=x==null?0:(x-G.Game.player.x)/400
      voice({owner,priority:impact?2:3,pan},now+(impact?0:l.delay),l.start*f,l.end*f,l.length,
        gain*(impact?.55:1),l.type,Math.min(.006,l.length/4),l.band)
    }
    if(deck && !impact) {
      const a=deck.duck.gain
      a.cancelScheduledValues(now)
      a.setValueAtTime(.708,now)
      a.linearRampToValueAtTime(1,now+.18)
    }
    return lastCue={bossId,cue,owner,impact:!!impact,recipe}
  }
  function compile(dex,phase) {
    const key=dex+'-'+phase
    if(scores.has(key)) return scores.get(key)
    const m=G.EncounterProfiles[dex].musicProfile,{scale,synth,stepsPerBar:n}=m
    const shift=phase===2?m.phase2:null,L=scale.length
    const root=m.rootMidi+(shift?.transpose||0),bpm=m.bpm+(shift?.bpmDelta||0)
    const pitch=(i,o=0)=>440*2**((root+12*(o+Math.floor(i/L))+scale[(i%L+L)%L]-69)/12)
    const layer={octave:L,third:2,fifth:4}[shift?.layer]
    const steps=Array.from({length:4*n},(_,i)=>{
      const j=i%n,bar=Math.floor(i/n),bass=m.bassPattern[bar]
      const a=m.motifSequence[(j+(bar===1?2:0))%n]
      const lead=a!=null&&!(bar===3&&j>=6)
      const arp=bar===3?(j===6?m.arp:[]):[1,3,6].includes(j)?[m.arp[[1,3,6].indexOf(j)]]:[]
      return {lead:lead&&pitch(a),harmony:lead&&layer&&pitch(a+layer),
        bass:j%4===0&&pitch(bass,j?-1:-2),bounce:!!j,arp:arp.map(v=>pitch(bass+v,-1)),stab:bar===3,
        drum:m.drumPattern[j]}
    })
    const result={bpm,root,step:30/bpm,synth,steps,sting:m.sting.map(i=>pitch(i)),
      cut:synth.lowpassHz*(shift?1.25:1),hats:!!shift?.doubleTime,kit:pitch(0)/330}
    scores.set(key,result)
    return result
  }
  function disconnect(d) {
    for(const n of d.nodes) n.disconnect()
    d.nodes.length=0
    if(tail===d) tail=null
  }
  function retire(d,t,fast=false) {
    const now=ctx.currentTime,until=t+(fast?.012:fade)
    const a=d.gain.gain
    d.retired=true
    if(a.cancelAndHoldAtTime) a.cancelAndHoldAtTime(t)
    else {
      a.cancelScheduledValues(t)
      a.setValueAtTime(Math.min(1,Math.max(0,(t-d.start)/fade)),t)
    }
    a.linearRampToValueAtTime(0,until)
    for(const s of bed) if(s.generation===d.generation) {
      if(s.starts>=t) cancel(s,now)
      else s.stop(until+.005)
    }
    if(![...bed].some(v=>v.generation===d.generation)) disconnect(d)
  }
  function stopDecks() {
    clearInterval(pumpId)
    pumpId=null
    if(deck?.d && !deck.sting) deck.d.musicStep=deck.index
    silence(bed)
    if(deck) disconnect(deck)
    if(tail) disconnect(tail)
    deck=tail=filter=score=null
  }
  function handoff(key,t,cut,d,arriving=false) {
    const now=ctx.currentTime
    if(tail) retire(tail,now,true)
    tail=deck
    if(tail) retire(tail,t)
    const gain=ctx.createGain(),duck=ctx.createGain(),low=ctx.createBiquadFilter()
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(1,t+fade)
    low.type='lowpass'
    low.Q.value=.55
    low.frequency.value=Math.min(cut,ctx.sampleRate*.45)
    low.connect(duck).connect(gain).connect(musicGain)
    deck={key,d,sting:arriving,generation:++generation,start:t,next:t,index:d?.musicStep||0,
      gain,duck,low,nodes:[low,gain,duck],lanes:{}}
    filter={kind:'music',bus:low,deck,priority:3}
    for(const lane of ['lead','bass','arp','kit','noise']) {
      const node=ctx.createGain()
      deck.lanes[lane]=node
      deck.nodes.push(node)
      node.connect(lane==='noise'?duck:low)
    }
  }
  function pulse(b,t) {
    const m=b.music,{step,synth}=m
    const {lead,harmony,bass,bounce,arp,stab,drum}=m.steps[b.index%32]
    function sound(lane,priority,type,f,vol,len,attack,end=f,delay=0,band=0) {
      voice({kind:'music',bus:b.lanes[lane],deck:b,owner:b.d.id,priority},t+delay,f,end,len,vol,type,attack,band)
    }
    if(lead) {
      sound('lead',4,synth.lead,lead,.04,1.6*step,.005)
      if(harmony) sound('lead',3,synth.lead,harmony,.018,1.6*step,.005)
      sound('lead',0,synth.lead,lead*2**(synth.detuneCents/1200),.012,1.6*step,.005)
    }
    if(bass) sound('bass',4,synth.bass,bass,.054,(bounce?1.5:3.7)*step,.012)
    for(const f of arp) sound('arp',2,synth.lead,f,.018,(stab?1.2:.9)*step,.003)
    const band=Math.max(.65,Math.min(1.35,m.cut/2200))
    const hiss=(hz,len,delay=0)=>sound('noise',delay?1:3,null,0,.065,len,.003,0,delay,hz*band)
    if(drum==='K') sound('kit',3,'sine',142*m.kit,.065,.18,.003,42*m.kit)
    if(drum==='T') sound('kit',3,'triangle',185*m.kit,.065,.14,.003,76*m.kit)
    if(drum==='S') {hiss(1900,.105);sound('kit',3,'sine',174*m.kit,.065,.06,.003)}
    if(drum==='h'||drum==='H') hiss(6400,drum==='h'?.042:.125)
    if(m.hats) hiss(6400,.042,step/2)
  }
  function pump() {
    if(!deck?.music||deck.sting) return
    if(ctx.state==='suspended'||!musicGain.gain.value||(!G.Game.active&&!G.UI?.choosingReward)) return stopDecks()
    const now=ctx.currentTime,b=deck,step=b.music.step
    if(now-b.next>step) {
      const skip=Math.ceil((now-b.next)/step)
      b.index+=skip
      b.next+=skip*step
    }
    while(b.next<now+.1) {
      pulse(b,b.next)
      b.next+=step
      b.d.musicStep=b.index=(b.index+1)%32
    }
  }
  function bossScore(d) {
    const arriving=!d.owner,phase=d.phase
    const key='boss-'+d.dex+'-'+d.id+'-'+(arriving?'enter':phase)
    if(deck?.key===key && deck.d===d) return
    const m=compile(d.dex,phase)
    const same=deck?.d===d && !deck.sting
    const at=same?Math.max(ctx.currentTime,deck.next):ctx.currentTime+.03
    handoff(key,at,m.cut,d,arriving)
    deck.music=m
    d.st.score=score=key
    if(arriving) {
      if(!d.stingPlayed) {
        d.stingPlayed=true
        m.sting.forEach((hz,i)=>voice(filter,at+[0,.11,.23][i],hz,hz,.22,.048,m.synth.lead,.005))
      }
    } else {
      pump()
      pumpId??=setInterval(pump,25)
    }
  }
  function tone(hz,length=.16,volume=.035,type='sine') {
    note(hz,length,volume,type)
  }
  function phrase(notes,step=.09,length=.52,volume=.055,type='triangle',bus=sfxGain) {
    notes.forEach((hz,i)=>note(hz,length,volume,type,i*step,hz,.009,bus))
  }
  // [wave, start Hz, end Hz, seconds, noise band Hz, overtone ratio].
  // Short transients stay clear of the sustained notes on the music bus.
  const timbres={
    longbow:['triangle',970,248,.11,4100,1.5],
    breath:['sawtooth',182,57,.38,850,.5],
    scythe:['triangle',330,71,.25,2100,1.414],
    sword:['triangle',538,124,.16,3250,2.73],
    backhand:['triangle',724,282,.13,4380,2.08],
    sunwheel:['triangle',244,66,.32,1560,3.18],
    radiantWave:['sine',586,1172,.26,0,1.51],
    channel:['sine',392,784,.44,0,2.01],
    projectile:['triangle',620,255,.095,0,2],
    boomerang:['sine',330,656,.22,1380,1.5],
    cone:['sawtooth',285,100,.165,1710,.75],
    melee:['triangle',193,65,.14,2460,2.58],
    dash:['square',350,112,.1,1610,1.5],
    beam:['sine',494,1046,.23,0,1.505],
    chain:['square',1280,148,.078,5300,1.87],
    meteor:['triangle',490,60,.36,540,.5],
    mine:['sine',185,360,.15,0,3.1],
    turret:['square',415,196,.09,0,1.33],
    orbit:['sine',659,987,.28,0,1.25],
    aura:['sine',165,220,.32,0,2.02],
    nova:['triangle',146,588,.27,2900,1.5],
    buff:['sine',523,523,.34,0,1.5],
    trail:['triangle',277,138,.12,1150,1.2],
    block:['sine',1080,1050,.23,3900,2.76],
    soul:['triangle',105,420,.39,610,1.49],
    drain:['sine',330,494,.22,0,1.25],
    blink:['sine',1174,587,.16,0,1.5],
    hit:['triangle',208,68,.078,0,2.4],
    crit:['triangle',412,72,.12,4500,2.85]
  }
  const tuning={w:1.12,u:1.06,b:.84,r:.94,g:1,c:1.19}
  const limit=48
  let latest=null
  function profile(move,event='cast') {
    const m=typeof move==='string'?{type:move.toLowerCase()}:move
    const kind=timbres[event]?event:timbres[m.kind]?m.kind:'projectile'
    const [wave,start,end,life,band,partial]=timbres[kind]
    const harmony=m.def?.learn?.[1]?.toLowerCase()
    const branch=m.branch?(m.branch===m.def.branches[0]?'A':'B'):''
    const evolved=!!(m.evolved||m.ascended)
    const ult=event==='ult',accent=ult||event==='ascend'||evolved
    const rate=(branch==='A'?1.25:branch==='B'?.8:1)*(evolved?1.122:1)*(ult?.667:1)
    const pitch=rate*(tuning[m.type]||1)
    return {key:[event,m.kind,m.type,harmony,branch,evolved?'evolved':''].filter(Boolean).join('.'),
      kind,wave,hz:start*pitch,end:end*pitch,length:life/rate,band:band*pitch,
      partial:harmony?partial*1.5*tuning[harmony]:partial,accent,ult,
      gap:ult?.48:kind==='hit'?.065:kind==='crit'?.09:(event==='cast'||m.kind==='sword')?.095:.18}
  }
  function play(move,event) {
    if(!ctx || !sfxGain.gain.value) return
    const v=profile(move,event)
    // Leave headroom for the ult, an incoming strike and encounter warnings.
    const budget=v.ult || event==='block' || event==='ascend'?limit:limit-12
    const count=2+Number(!!v.band)+Number(v.accent)+Number(v.ult)
    if(effects.size+count>budget || !ready(v.key,v.gap)) return
    const {wave,hz,end,length,band,partial}=v
    const gain=wave==='square'?.021:wave==='sawtooth'?.032:.054
    note(hz,length,gain,wave,0,end,.003)
    const ring=v.kind==='block' || v.kind==='crit' || v.kind==='sword' || v.kind==='backhand'
    const delay=v.kind==='chain'?.045:ring?.008:length*.14
    note(hz*partial,ring?.245:length*.65,ring?.034:.019,'sine',delay,ring?hz*partial:end*partial,.004)
    if(band) {
      const sweep=move.kind==='sword'
      const duration=ring && !sweep ? .25 : .87
      wash(band,length*duration,v.kind==='breath'?.15:sweep?.12:.083,sweep?.018:.004)
    }
    if(v.accent) note(hz*1.5,length+.09,.027,'triangle',.052,end*2,.012)
    if(v.ult) note(126,.42,.087,'sine',0,39,.004)
    latest=v
    return v.key
  }
  function cast(move='c',event='cast') {return play(move,event)}
  function hit(color='c',crit=false) {return play(color,crit?'crit':'hit')}
  function cue(event) {return play('c',event)}
  function inspect() {
    return {last:latest && {...latest},voices:effects.size,limit,lastCue,musicVoices:bed.size,peak,
      decks:[tail,deck].filter(Boolean).map(b=>({key:b.key,bpm:b.music?.bpm,root:b.music?.root,
        step:b.index,generation:b.generation,start:b.start,retired:!!b.retired})),fade,pumping:pumpId!=null,
      sfx:sfxGain?.gain.value||0,music:musicGain?.gain.value||0}
  }
  const cues={ward:[440,660],frost:[988,1319],burn:[247,147],
    deathtouch:[196,139],dodge:[740,494]}
  function keyword(kind) {
    if(kind==='lifelink') return cue('drain')
    if(cues[kind] && ready('keyword.'+kind,.2)) phrase(cues[kind],.045,.21,.026,'sine')
  }
  function pickup(bonus) {
    if(!ready('pickup',.065)) return
    const hz=[523,587,659,784,880,1046][pick++%6]
    note(hz,.24,.031)
    if(bonus) note(hz*1.5,.32,.027,'sine',.025)
  }
  function ascend(move) {
    if(!ready('ascension',.35)) return
    if(move) play(move,'ascend')
    phrase([262,392,523,659],.045,1.1,.046)
    phrase([523,784,1047,1319],.045,.85,.019,'sine')
  }
  function roar(root) {
    for(const ratio of [1,1.025,1.49,2.03]) {
      const hz=root*ratio
      note(hz*.58,.21,.052,'sawtooth',0,hz,.07)
      note(hz,.91,.046,'sawtooth',.13,hz*.37,.025)
    }
  }
  function bossEntrance(final) {
    roar(final?77:103)
    if(final) phrase([440,587,880,1175],.14,1.8,.044,'sine')
    for(const hz of [73.4,110,147]) note(hz,1.65,.086,'triangle',0,hz*.98,.18)
    note(55,1.9,.1,'sine',0,38,.34)
  }
  // Paired effects share the voice ceiling and coalesce simultaneous summons.
  function rite(dex,beat,pan=0) {
    const tones={step:124,glass:1210,key1:293,key2:370,key3:440,wrong:122,
      ice:1100,thunder:96,bolt:740,ember:182,stone:77,sun:392,wind:523,cloth:312,
      chain1:311,chain2:392,chain3:466,chain4:587,scrape:243,snap:861,return:745,
      bubble:183,pop:638,surf:132,breach:112,quarter0:392,quarter1:494,quarter2:587,quarter3:784,gavel:221}
    const hz=tones[beat]||({215:148,216:858,217:93,218:323,219:886,220:208,221:491,222:82,223:349,224:212,225:174,226:137,227:660,228:812,229:106,230:293,231:71})[dex]
    if(!hz || !ready('rite'+dex+beat,.16)) return
    if(dex===228 && beat!=='fall') {
      if(beat!=='wood') note(hz,.26,.038,'sine',0,1170)
      note(346,.12,.043,'triangle',beat==='wood'?0:.21,148)
      return
    }
    if(dex===229 && beat!=='fall') {
      if(beat==='howl') return note(138,.83,.05,'triangle',0,286,.17)
      if(pan && ctx.createStereoPanner && !paws.has(pan)) {
        const node=ctx.createStereoPanner()
        node.pan.value=pan;node.connect(sfxGain)
        paws.set(pan,node)
      }
      const bus=paws.get(pan)||sfxGain
      note(beat==='bark'?267:115,.18,.052,'triangle',0,48,.009,bus)
      note(79,.09,.044,'sine',.12,42,.009,bus)
      return
    }
    if(dex===230 && beat!=='fall') {
      note(beat==='hiss'?1620:730,.16,.028,'triangle',0,211)
      note(beat==='forge'?124:407,.25,.042,'sine',.02,92)
      return
    }
    if(dex===231) {
      if(beat.startsWith('moon')) return note([392,587,784][+beat.at(-1)],.29,.044)
      if(beat==='tick' || beat==='shift') return note(beat==='tick'?617:1032,.14,.034)
      if(!pressure) {
        pressure=ctx.createBiquadFilter()
        pressure.type='lowpass';pressure.frequency.value=132
        pressure.connect(sfxGain)
      }
      note(91,.84,.061,'sine',0,36,.18,pressure)
      note(69,.65,.032,'triangle',0,31,.14,pressure)
      return
    }
    if(beat==='break') return note(720,.23,.043,'triangle',0,138)
    if(beat==='loot') return note(1120,.18,.026,'sine',0,1410)
    if(beat==='bubble' || beat==='pop') return note(hz,.14,.046,'sine',0,hz*2.4)
    if(beat==='surf' || beat==='breach') {
      note(hz,.75,.056,'sine',0,44)
      note(hz*1.4,.57,.023,'triangle',.07,64)
      return
    }
    if(beat==='scrape' || beat.startsWith('chain') || beat==='gavel') {
      note(hz,.13,.042,'triangle',0,hz*.62)
      note(hz*2.47,.08,.022,beat==='scrape'?'sawtooth':'sine',.052,hz)
      return
    }
    if(dex>=219 && beat!=='fall') {
      const horn=beat==='wind'||beat==='sun'
      const snap=['step','bolt','cloth','ember','stone'].includes(beat)
      note(hz,horn?.44:.15,.046,beat==='ember'?'sawtooth':'triangle',0,hz*(snap?.28:.97))
      if(!snap) note(hz*(horn?1.5:1.94),.19,.022,'sine',beat==='glass'?.11:.025,hz*1.5)
      return
    }
    const end=beat==='fall'?hz*.32:beat==='pulse'?hz*1.7:hz*.84
    note(hz,dex===216?.13:.52,.041,dex===217?'sawtooth':'triangle',0,end)
    note(hz*(dex===215?2.7:1.04),.39,.023,'sine',dex===216?.17:.05,end*1.5)
  }
  function bossPhase() {
    roar(126)
    phrase([123,130],0,.55,.09)
    note(98,1.1,.1,'triangle',.22)
    note(147,1.1,.082,'triangle',.22)
  }
  function warning() {
    if(ready('warning',.24)) phrase([784,622],.1,.32,.038,'sine')
  }
  function detonate() {
    if(!ready('detonate',.12)) return
    note(196,.33,.11,'triangle',0,46,.004)
    note(740,.15,.046,'sine',0,130,.003)
  }
  function unleash(hz) {
    if(!ready('unleash',.2)) return
    // A low impact, rising sweep and two detuned glass partials.
    note(hz*.7,.28,.07,'triangle',0,55)
    note(hz*.52,.34,.046,'sine',.025,hz*2)
    for(const ratio of [2,2.036]) note(hz*ratio,.72,.024,'sine',.17,hz*ratio*1.07,.035)
  }
  function compass() {
    if(ready('compass',.35)) phrase([880,1320,1760],.075,.42,.032,'sine')
  }
  function locked() {
    if(ready('locked',1.5)) phrase([392,330],.07,.25,.029,'sine')
  }
  const uiNotes={click:[523],back:[494,330],confirm:[523,784],upgrade:[523,659,988],summon:[330,494,659,988]}
  function ui(kind='click') {
    const rich=kind==='upgrade'||kind==='summon'
    phrase(uiNotes[kind]||uiNotes.click,rich ? .075 : .035,rich ? .6 : .145,rich ? .05 : .033,'sine')
  }

  // A short, filtered noise envelope gives natural textures without samples.
  let noise
  function noiseBuffer() {
    if(!noise) {
      noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const data=noise.getChannelData(0)
      let h=37
      for(let i=0;i<data.length;i++) {
        h=Math.imul(h,1664525)+1013904223|0
        data[i]=h/2147483648
      }
    }
    return noise
  }
  function wash(cut,length,volume,attack=.02) {
    if(ctx) voice({},ctx.currentTime,0,0,length,volume,null,attack,cut)
  }
  const sounds={
    wind(){wash(590,1.94,.055,.72)},
    sandDrift(){wash(2850,.6,.08);note(212,.22,.045,'triangle',0,96)},
    creak(){note(117,.75,.038,'triangle',0,153,.21);wash(390,1,.08,.16)},
    treeLash(){wash(1250,.36,.16);note(346,.19,.084,'sawtooth',0,48,.003)},
    wade(){wash(1350,.42,.104);note(228,.15,.05,'sine',.055,480)},
    bubbles(){for(let i=0;i<3;i++) note(405+i*107,.14,.037,'sine',i*.16,880+i*135)},
    gasp(){wash(920,.68,.12,.13);note(234,.46,.043,'triangle',0,96)},
    heartbeat(){for(const delay of [0,.18]) note(112,.2,.12,'sine',delay,48)},
    rumble(){wash(115,1.66,.19,.34);note(62,1.6,.084,'sine',0,37,.34)},
    lavaSizzle(){wash(3560,.77,.12);note(98,.48,.111,'triangle',0,35)},
    rustle(){wash(4400,.9,.049,.18);wash(2300,.46,.038)},
    brambleSnap(){wash(1840,.14,.17,.004);note(580,.082,.065,'triangle',0,104,.002)}
  }
  function environment(id) {
    if(!sounds[id] || !ready(id,.22)) return
    sounds[id]()
    return id
  }

  // Each phrase pairs a modal melody with one bass degree per measure.
  // Negative entries are rests. Instrument envelopes share the music bus.
  const themes={
    sunroad:{root:147,mode:[0,2,4,5,7,9,11],step:.34,cut:1860,bar:4,bass:[0,3,5,4],
      tune:[7,9,11,-1,10,9,7,5,4,7,9,11,8,-1,4,-1]},
    blueCurrent:{root:196,mode:[0,2,4,6,7,9,11],step:.41,cut:2400,bar:6,bass:[0,1,4,0],
      tune:[4,-1,7,10,-1,11,12,8,-1,5,4,-1,8,-1,11,12,11,-1,10,9,7,-1,4,-1]},
    hollowBell:{root:82.4,mode:[0,1,3,5,7,8,10],step:.55,cut:830,bar:4,bass:[0,1,0,6],
      tune:[7,-1,-1,8,9,-1,8,-1,4,5,-1,4,1,-1,0,-1]},
    ironRain:{root:110,mode:[0,2,3,5,7,8,10],step:.23,cut:1580,bar:4,bass:[0,0,5,6],
      tune:[7,7,-1,11,10,-1,7,4,5,5,7,-1,6,8,6,4]},
    leafsong:{root:165,mode:[0,2,4,5,7,9,10],step:.365,cut:1480,bar:5,bass:[0,6,3,0],
      tune:[11,12,14,-1,13,11,10,-1,8,-1,10,11,12,14,15,14,-1,11,7,-1]}
  }
  function phraseStep(key,i,boss=false) {
    const {root,mode,step,tune,bar,bass}=themes[key]
    const degree=tune[i%tune.length],beat=i%bar
    const pitch=n=>root*2**(mode[n%7]/12+Math.floor(n/7))
    const low=pitch(bass[Math.floor(i/bar)%bass.length])/2
    function voice(hz,beats,vol,type='sine',attack=.01,end=hz) {
      note(hz,beats*step,vol*(boss?.46:1),type,0,end,attack,filter)
    }
    if(!beat && !boss) voice(low,bar*1.32,.062,'sine',.14)
    if(key==='ironRain' && beat%2===0) voice(153,1.25,.104,'sine',.003,44)
    if(key==='leafsong' && (beat===0 || beat===3)) voice(138,.66,.062,'sine',.004,69)
    if(degree<0) return
    const f=pitch(degree)
    switch(key) {
      case 'sunroad': // Picked strings, with a soft horn on the downbeat.
        voice(f,2.6,.052,'triangle',.005)
        voice(f*2.01,1.2,.017)
        if(!beat) voice(low*3,4,.021,'sawtooth',.19)
        break
      case 'blueCurrent': // Marimba partial and ringing harp.
        voice(f,1.46,.052)
        voice(f*3.99,.46,.019)
        if(beat%3===0) voice(f*.5,4.5,.037,'triangle',.04)
        break
      case 'hollowBell': // Reed and a long, slightly inharmonic bell.
        voice(f,2.6,.058,'triangle',.16)
        if(!beat) for(const k of [2,3.01,4.16]) voice(f*k,4,.044/k)
        break
      case 'ironRain': // Short brass calls and an offbeat anvil.
        voice(f,1.64,.036,'sawtooth',.05)
        if(beat===1) for(const k of [5,7.74]) voice(f*k,1.45,.019,'sine',.002)
        break
      case 'leafsong': // Breath attack over a softly detuned choir.
        voice(f,2,.049,'sine',.084,f*1.004)
        if(!beat) for(const k of [2,3.01]) voice(low*k,6,.024,'triangle',.34)
    }
  }
  // Eight-beat march in D minor. The low strings double in the second
  // phase. The Titans add a descending answer over the brass.
  function march(i,rage,final) {
    const step=rage ? .184 : .232,bar=i>>3&3,pulse=i%8
    const hz=n=>73.416*2**(n/12)
    const bass=[0,-4,-2,-5][bar]
    function play(n,duration,gain,type='triangle',attack=.014) {
      note(hz(n),duration*step,gain,type,0,hz(n),attack,filter)
    }
    if(pulse===0 || pulse===4 || (rage && pulse===7))
      note(144,.36,.16,'sine',0,39,.005,filter)
    if(!(pulse%2) || rage) play(bass+[0,12,7,12,0,12,7,19][pulse],1.7,.082)
    if(!pulse) {
      play(bass+12,8,.052,'sawtooth',.11)
      play(bass+19,8,.039,'triangle',.14)
    }
    const call=[24,31,29,27,27,26,22,24,29,31,34,33,31,26,25,21]
    if(pulse%2===0) play(call[i%32>>1],pulse%4?2:4,.063,'triangle',.055)
    if(final && pulse%4===0) {
      const high=[43,41,39,38,41,39,37,33][i%32>>2]
      play(high,7,.04,'sine',.13)
      play(high-12,6,.034,'triangle',.08)
    }
    return step
  }
  function switchTheme(theme,st,rage=false) {
    if(score===theme && (!st || st.score===theme)) return
    clearInterval(pumpId)
    pumpId=null
    handoff(theme,ctx.currentTime,theme.cut??(rage?1700:1100))
    if(st) st.score=theme
    score=theme
    beat=next=0
  }
  // Route the game's victory phrases through the score, independent of the
  // combat voice cap. Simultaneous kills share a sting and one Titan layer.
  const victory=[196,294,392,494,587,784]
  function bossDefeat(final) {
    if(!ctx || !musicGain.gain.value) return
    const st=G.Game.st,hits=st.falls.filter(f=>f.age===0)
    switchTheme('coda',st)
    if(hits.length===1) {
      phrase(victory,.105,1.25,.065,'triangle',filter)
      next=st.time+.64
    }
    if(final && hits.filter(f=>f.boss.slot===4).length===1) {
      phrase([392,494,587,784,988,1175,1568],.18,1.7,.055,'sine',filter)
      next=st.time+1.16
    }
  }
  function update(plane,st,pausedDt=0) {
    if(!ctx || !musicGain.gain.value || !plane?.music) return
    if(st?.encounter && (st.landing || !st.falls.length || score!=='coda' ||
        st.falls.every(f=>f.age>=.64))) return bossScore(st.encounter)
    const live=st && G.EnemyMgr.list.filter(e=>e.boss&&!e.dead&&!e.encounter?.parked)
    const final=live?.some(e=>e.slot===4),rage=live?.some(e=>e.phase===2)
    const theme=st?.falls.some(f=>!f.boss?.encounter?.parked)?'coda':st?.landing?'omen':
      live?.length?(final?'titan':'march')+(rage?2:1):st?.echo?'omen':themes[plane.music]
    if(!theme) return
    switchTheme(theme,st,rage)
    const now=st?.time??ctx.currentTime
    // Only the music clock advances while choosing a reward.
    next-=pausedDt
    if(now<next) return
    if(theme==='coda') {
      phrase(victory,.32,1.25,.034,'sine',filter)
      next=now+victory.length*.32
      return
    }
    if(theme==='omen') {
      note(110,.88,.09,'triangle',0,55,.02,filter)
      note(36.7,1.25,.1,'sine',0,41,.18,filter)
      next=now+1
      return
    }
    if(live?.length) {
      if(beat%4===0) phraseStep(plane.music,beat>>2,true)
      next=now+march(beat++,rage,final)
      return
    }
    phraseStep(plane.music,beat++)
    next=now+score.step
  }
  return {unlock,sync,tone,update,playBossSfx,cancelBoss,environment,themes,sounds,cast,hit,keyword,pickup,ascend,ui,bossEntrance,bossPhase,rite,
    warning,detonate,compass,locked,cue,inspect,profile,unleash,
    heal:boss=>{
      if(ready('heal',.09)) phrase(boss?[659,988,1319]:[659,988],.075,.38,.033,'sine')
    },
    levelUp:()=>phrase([392,494,587]),
    chest:()=>phrase([587,880,1175],.07,.58,.038,'sine'),
    relic:()=>phrase([659,988,1319],.06,.46,.04,'sine'),
    bossChest:()=>{
      note(181,.24,.095,'triangle',0,68)
      phrase([294,440,587,740,880,1175,1480],.067,1.1,.058,'sine')
    },
    bossDefeat,
    hurt:()=>note(123,.3,.12,'sine',0,39)}
})()
