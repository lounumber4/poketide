// Notes are scheduled on the audio clock. Nothing loads or plays before a gesture.
G.Audio = (() => {
  let ctx,sfxGain,musicGain,score,pick=0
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
    if(!music) stopMusic()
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
        if(ctx.state==='suspended') {stopMusic();silence(effects)}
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
  // Sources carry their routing and priority. A cancelled delayed note must
  // never become audible when the user unmutes or resumes the game.
  const gates=new Map(),positions=new WeakMap()
  let deck,pumpId,generation=0,lastCue,peak=0
  function cancel(source) {
    if(source.cancelled) return
    source.cancelled=true
    source.stop(ctx.currentTime)
    source.onended?.()
  }
  function voice({kind='sfx',bus=sfxGain,owner,sustain,pan,priority=0},t,hz,end,length,volume,type,attack,band) {
    const music=kind==='music',voices=music?bed:effects
    if(!ctx||!(volume>0&&length>0)||(!music&&!sfxGain.gain.value)) return
    const max=music?(score==='coda'?24:16):limit
    if(voices.size>=max) {
      const victim=[...voices].find(v=>v.priority<priority)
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
    if(sustain) env.gain.exponentialRampToValueAtTime(volume*.16,t+length*.68)
    env.gain.exponentialRampToValueAtTime(.0001,t+length)
    if(pan && ctx.createStereoPanner) {
      const stereo=ctx.createStereoPanner()
      stereo.pan.value=Math.max(-.65,Math.min(.65,pan))
      nodes.push(stereo)
      env.connect(stereo).connect(bus)
    } else env.connect(bus)
    Object.assign(source,{priority,owner})
    if(music) source.envelope=env.gain
    voices.add(source)
    source.onended=()=>{
      voices.delete(source)
      for(const n of nodes) n.disconnect()
      source.onended=null
    }
    source.start(t)
    source.stop(t+length+.005)
    if(music) peak=Math.max(peak,voices.size)
    return source
  }
  function note(hz,length,volume,type='sine',delay=0,end=hz,attack=.009,route=sfxGain) {
    if(!ctx||hz<=0) return
    return voice({bus:route},ctx.currentTime+delay,hz,end,length,volume,type,attack)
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
  // The plane owns the transport, including during warnings, combat and loot.
  // Only the accompaniment has a fader. Notes already ringing on the plane
  // bus never need to be copied, stopped, or restarted at a transition.
  function stopMusic() {
    clearInterval(pumpId)
    pumpId=null
    if(deck?.layer && !deck.layer.until) {
      const {boss,offset}=deck.layer
      positions.set(boss,{index:deck.index,offset})
    }
    silence(bed)
    if(deck) for(const n of [deck.low,deck.duck,deck.extra]) n.disconnect()
    deck=score=null
  }
  function openPlane(key) {
    stopMusic()
    const theme=themes[key],start=ctx.currentTime+.015
    const low=ctx.createBiquadFilter(),duck=ctx.createGain(),extra=ctx.createGain()
    low.type='lowpass'
    low.Q.value=.55
    low.frequency.value=Math.min(theme.cut,ctx.sampleRate*.45)
    extra.gain.value=0
    extra.connect(low).connect(duck).connect(musicGain)
    const arrangement=Object.values(G.EncounterProfiles).find(p=>p.musicProfile.theme===key).musicProfile
    deck={key,theme,arrangement,start,next:start,index:0,generation:++generation,low,duck,extra}
    pumpId=setInterval(pump,25)
  }
  function ramp(target,t,duration) {
    const a=deck.extra.gain
    if(deck.change==null || t>=deck.change+deck.fade-1e-6) {
      // Anchor the new ramp here, not at the previous phase's last event.
      a.setValueAtTime(deck.target??0,t)
    } else if(a.cancelAndHoldAtTime) a.cancelAndHoldAtTime(t)
    else {
      a.cancelScheduledValues(t)
      a.setValueAtTime(a.value,t)
    }
    a.linearRampToValueAtTime(target,t+duration)
    deck.target=target
    deck.change=t
    deck.fade=duration
  }
  function setScore(key,st,boss,phase) {
    if(st) st.score=key
    if(score===key) return
    score=key
    const b=deck,t=b.next,{step}=b.theme
    if(boss) {
      const motif=G.EncounterProfiles[boss.dex]?.musicProfile.motifSequence
      // Only a true pause or mute tears down the clock. Resume both the
      // plane and the Titan call together, never across a practice rematch.
      const saved=b.index===0 && positions.get(boss)
      if(saved) {
        b.index=saved.index
        b.start=t-b.index*step
        positions.delete(boss)
      }
      const offset=b.layer?.boss===boss?b.layer.offset:saved?.offset??b.index
      b.layer={boss,phase,motif,offset}
      ramp([.65,1,1.16,1.32][phase],t,step)
    } else if(b.layer && !b.layer.until) {
      b.layer.until=t+2*step
      ramp(0,t,2*step)
    }
  }
  function pump() {
    if(!deck) return
    if(ctx.state==='suspended'||!musicGain.gain.value||(!G.Game.active&&!G.UI?.choosingReward)) return stopMusic()
    const now=ctx.currentTime,b=deck,{step}=b.theme
    // Keep the original grid across long frames without replaying a backlog.
    if(now-b.next>step) {
      const skip=Math.ceil((now-b.next)/step)
      b.index+=skip
      b.next+=skip*step
    }
    while(b.next<now+.1) {
      if(b.layer?.until<=b.next+1e-6) b.layer=null
      phraseStep(b,b.index,b.next)
      b.index++
      b.next=b.start+b.index*step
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
      decks:deck?[{key:score,theme:deck.key,bpm:30/deck.theme.step,root:deck.theme.rootMidi,
        step:deck.index%deck.theme.tune.length,generation:deck.generation,start:deck.start,next:deck.next,
        phase:deck.layer?.phase,change:deck.change}]:[],fade:deck?.fade,pumping:pumpId!=null,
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
    sunroad:{keyMode:'D major',rootMidi:50,lead:'triangle',attack:.005,tom:186,
      root:147,mode:[0,2,4,5,7,9,11],step:.34,cut:1860,bar:4,bass:[0,3,5,4],
      tune:[7,9,11,-1,10,9,7,5,4,7,9,11,8,-1,4,-1]},
    blueCurrent:{keyMode:'G Lydian',rootMidi:55,lead:'sine',attack:.01,tom:224,
      root:196,mode:[0,2,4,6,7,9,11],step:.41,cut:2400,bar:6,bass:[0,1,4,0],
      tune:[4,-1,7,10,-1,11,12,8,-1,5,4,-1,8,-1,11,12,11,-1,10,9,7,-1,4,-1]},
    hollowBell:{keyMode:'E Phrygian',rootMidi:40,lead:'triangle',attack:.16,tom:124,
      root:82.4,mode:[0,1,3,5,7,8,10],step:.55,cut:830,bar:4,bass:[0,1,0,6],
      tune:[7,-1,-1,8,9,-1,8,-1,4,5,-1,4,1,-1,0,-1]},
    ironRain:{keyMode:'A Aeolian',rootMidi:45,lead:'sawtooth',attack:.05,tom:192,
      root:110,mode:[0,2,3,5,7,8,10],step:.23,cut:1580,bar:4,bass:[0,0,5,6],
      tune:[7,7,-1,11,10,-1,7,4,5,5,7,-1,6,8,6,4]},
    leafsong:{keyMode:'E Mixolydian',rootMidi:52,lead:'sine',attack:.084,tom:138,
      root:165,mode:[0,2,4,5,7,9,10],step:.365,cut:1480,bar:5,bass:[0,6,3,0],
      tune:[11,12,14,-1,13,11,10,-1,8,-1,10,11,12,14,15,14,-1,11,7,-1]}
  }
  // One tune index is an eighth note. Keep the plane's actual oscillator
  // tuning (including rounded Hz) for the bass, harmony and wandering call.
  function pitch(theme,n) {
    return theme.root*2**(theme.mode[(n%7+7)%7]/12+Math.floor(n/7))
  }
  function phraseStep(b,i,t) {
    const {theme,key}=b,{step,tune,bar,bass,lead,attack}=theme
    const degree=tune[i%tune.length],beat=i%bar,base=bass[Math.floor(i/bar)%bass.length]
    const low=pitch(theme,base)/2
    const route={kind:'music',bus:b.low,priority:4}
    function play(hz,beats,vol,type='sine',attack=.01,end=hz) {
      voice(route,t,hz,end,beats*step,vol,type,attack)
    }
    if(!beat) voice({...route,sustain:true},t,low,low,bar*1.32*step,.062,'sine',.14)
    if(key==='ironRain' && beat%2===0) play(153,1.25,.104,'sine',.003,44)
    if(key==='leafsong' && (beat===0 || beat===3)) play(138,.66,.062,'sine',.004,69)
    if(degree>=0) {
      const f=pitch(theme,degree)
      switch(key) {
        case 'sunroad': // Picked strings, with a soft horn on the downbeat.
          play(f,2.6,.052,lead,attack)
          play(f*2.01,1.2,.017)
          if(!beat) play(low*3,4,.021,'sawtooth',.19)
          break
        case 'blueCurrent': // Marimba partial and ringing harp.
          play(f,1.46,.052,lead,attack)
          play(f*3.99,.46,.019)
          if(beat%3===0) play(f*.5,4.5,.037,'triangle',.04)
          break
        case 'hollowBell': // Reed and a long, slightly inharmonic bell.
          play(f,2.6,.058,lead,attack)
          if(!beat) for(const k of [2,3.01,4.16]) play(f*k,4,.044/k)
          break
        case 'ironRain': // Short brass calls and an offbeat anvil.
          play(f,1.64,.036,lead,attack)
          if(beat===1) for(const k of [5,7.74]) play(f*k,1.45,.019,'sine',.002)
          break
        case 'leafsong': // Breath attack over a softly detuned choir.
          play(f,2,.049,lead,attack,f*1.004)
          if(!beat) for(const k of [2,3.01]) play(low*k,6,.024,'triangle',.34)
      }
    }
    if(b.layer) accompany(b,i,t,beat,base,degree)
  }
  function accompany(b,i,t,beat,base,degree) {
    const {theme,arrangement:m,layer}=b,{step,lead,attack}=theme
    const {phase,motif,offset}=layer,elapsed=i-offset
    const route={kind:'music',bus:b.extra,priority:2}
    function part(hz,beats,volume,type=lead,delay=0,onset=attack,priority=2) {
      voice({...route,priority},t+delay*step,hz,hz,beats*step,volume,type,onset)
    }
    // Octave and modal fifth pulses follow the same four bass changes.
    const low=pitch(theme,base+m.bassPattern[beat])/2
    part(low,1.52,.062,'sine',0,.012,3)
    if(phase>=2 && beat%2===0) part(low*2,.62,.04,'sine',.5,.005)
    if(degree>=0) {
      part(pitch(theme,degree+m.harmony),1.9,lead==='sawtooth'?.018:.031)
      if(phase===3) part(pitch(theme,degree+7),1.3,.017,'sawtooth',.5,.024)
    }
    // The Titan's rising five-note call crosses the local bar lines. Leave
    // the following eight steps open for the plane melody to answer.
    if(motif) {
      const n=motif[elapsed%(2*motif.length)]
      if(n!=null) {
        const f=pitch(theme,n+7)
        part(f,2.8,.047,'triangle',0,.05,3)
        if(phase>=2) part(f*2,2,.024,'sine',0,.07)
      }
    } else if(!elapsed && !phase) {
      theme.tune.filter(n=>n>=0).slice(0,3).forEach((n,j)=>part(pitch(theme,n),1.4,.035,lead,j/2))
    }
    const drums=phase===3&&m.finale?m.finale:phase>=2?m.drive:m.drums
    for(let j=0;j<2;j++) {
      const hit=drums[2*beat+j],at=t+j*step/2
      const drum=(hz,end,len,vol,type='sine',band)=>voice(route,at,hz,end,len,vol,type,.004,band)
      if(hit==='K') drum(152,41,.24,.107)
      if(hit==='T') drum(theme.tom,theme.tom*.44,.21,.078,'triangle')
      if(hit==='S') {
        drum(theme.tom,theme.tom*.74,.105,.071)
        drum(0,0,.14,.133,null,1860)
      }
      if(hit==='h') drum(0,0,.07,.103,null,theme.cut*1.25)
    }
  }
  // Resolve the existing victory figures in the local mode over the fading
  // rhythm. Simultaneous kills share one cadence and one Titan answer.
  function bossDefeat(final) {
    if(!ctx || !musicGain.gain.value) return
    const st=G.Game.st,hits=st.falls.filter(f=>f.age===0)
    if(deck?.key!==st.plane.music) openPlane(st.plane.music)
    setScore('coda',st)
    const b=deck,theme=b.theme
    function cadence(notes,spacing,volume,type) {
      notes.forEach((n,j)=>{
        const hz=pitch(theme,n)
        voice({kind:'music',bus:b.low,priority:3},b.next+j*spacing*theme.step,hz,hz,
          3*theme.step,volume,type,.009)
      })
    }
    if(hits.length===1) cadence([0,4,7,9,11,14],.5,.043,'triangle')
    if(final && hits.filter(f=>f.boss.slot===4).length===1)
      cadence([7,9,11,14,16,18,21],.75,.032,'sine')
  }
  function update(plane,st) {
    if(!ctx || !musicGain.gain.value || !themes[plane?.music] || ctx.state==='suspended') return
    if(deck?.key!==plane.music) openPlane(plane.music)
    const d=st?.encounter
    if(d && (st.landing || !st.falls.length || score!=='coda' || st.falls.every(f=>f.age>=.64))) {
      const phase=d.owner?d.phase:0
      setScore('boss-'+d.dex+'-'+d.id+'-'+(phase||'enter'),st,d,phase)
    } else {
      const live=st && G.EnemyMgr.list.filter(e=>e.boss&&!e.dead&&!e.encounter?.parked)
      const final=live?.find(e=>e.slot===4),phase=live?.some(e=>e.phase===2)?2:1
      if(st?.falls.some(f=>!f.boss?.encounter?.parked)) setScore('coda',st)
      else if(st?.landing) setScore('omen',st)
      else if(live?.length) setScore((final?'titan':'march')+phase,st,final||live[0],phase)
      else setScore(st?.echo?'omen':deck.theme,st)
    }
    pump()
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
