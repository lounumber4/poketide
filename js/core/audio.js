// Notes are scheduled on the audio clock. Nothing loads or plays before a gesture.
G.Audio = (() => {
  let ctx,sfxGain,musicGain,filter,score,beat=0,next=0,pick=0
  const get=key=>G.Settings.get(key)
  const last=new Map(),bed=new Set(),effects=new Set()
  function silence(voices) {
    for(const voice of voices) voice.stop()
    voices.clear()
  }
  function sync() {
    if(!ctx) return
    const sound=get('sound')
    const music=sound && G.Game?.active ? get('musicVolume') : 0
    sfxGain.gain.value=sound?get('sfxVolume'):0
    musicGain.gain.value=music
    if(!music) {
      silence(bed)
      next=0
    }
    if(!sound || !G.Game?.active) silence(effects)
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
      filter=ctx.createBiquadFilter()
      filter.type='lowpass'
      filter.Q.value=.35
      filter.connect(musicGain)
      sync()
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{})
  }
  if(typeof window!=='undefined' && window.addEventListener) {
    for(const event of ['pointerdown','keydown']) window.addEventListener(event,unlock,{capture:true})
  }
  function ready(kind,gap) {
    if(!ctx || !sfxGain.gain.value || ctx.currentTime-(last.get(kind)??-1)<gap) return false
    last.set(kind,ctx.currentTime)
    return true
  }
  function note(hz,length,volume,type='sine',delay=0,end=hz,attack=.009,bus=sfxGain) {
    if(!ctx || (bus===sfxGain && !sfxGain.gain.value) || !(volume>0 && hz>0 && length>0)) return
    const osc=ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime+delay
    osc.type=type
    osc.frequency.setValueAtTime(hz,t)
    if(end!==hz) osc.frequency.exponentialRampToValueAtTime(end,t+length)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(volume,t+Math.min(attack,length*.4))
    env.gain.exponentialRampToValueAtTime(.0001,t+length)
    osc.connect(env).connect(bus)
    const voices=bus===filter?bed:effects
    voices.add(osc)
    if(bus===filter) osc.envelope=env.gain
    osc.onended=()=>voices.delete(osc)
    osc.start(t)
    osc.stop(t+length)
  }
  function tone(hz,length=.16,volume=.035,type='sine') {
    note(hz,length,volume,type)
  }
  function phrase(notes,step=.09,length=.52,volume=.055,type='triangle') {
    notes.forEach((hz,i)=>note(hz,length,volume,type,i*step))
  }
  const roots={w:659,u:880,b:147,r:220,g:330,c:494}
  function cast(color='c') {
    if(!ready('cast',.07)) return
    const key=color.toLowerCase(),hz=roots[key]||440
    switch(key) {
      case 'w': note(hz,.48,.047); note(hz*2.01,.23,.014); break
      case 'u': note(hz,.32,.032,'sine',0,hz*1.015); note(1320,.32,.019,'sine',.04); break
      case 'b': note(hz,.44,.075,'triangle',0,123); note(294,.18,.027); break
      case 'r': note(330,.17,.053,'triangle',0,75,.022); note(125,.14,.046,'sine',.04,65); break
      case 'g': note(hz,.36,.06,'triangle'); note(660,.09,.021,'triangle',0,630); break
      default: note(hz,.28,.04); note(hz*2.71,.2,.014)
    }
  }
  function hit(color='c',crit=false) {
    if(!ready('hit',.055)) return
    const hz=160+(roots[color.toLowerCase()]||440)*.22
    note(hz,.085,.065,'triangle',0,69,.003)
    if(crit) phrase([784,1175],.018,.27,.038,'sine')
  }
  const cues={ward:[440,660],lifelink:[330,415],frost:[988,1319],burn:[247,147],
    deathtouch:[196,139],dodge:[740,494]}
  function keyword(kind) {
    if(cues[kind] && ready('keyword',.14)) phrase(cues[kind],.045,.21,.029,'sine')
  }
  function pickup(bonus) {
    if(!ready('pickup',.065)) return
    const hz=[523,587,659,784,880,1046][pick++%6]
    note(hz,.24,.031)
    if(bonus) note(hz*1.5,.32,.027,'sine',.025)
  }
  function ascend() {
    phrase([262,392,523,659],.045,1.35,.064)
    phrase([523,784,1047,1319],.045,.92,.025,'sine')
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
  function wash(cut,length,volume,attack=.02) {
    if(!noise) {
      noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const data=noise.getChannelData(0)
      let h=37
      for(let i=0;i<data.length;i++) {
        h=Math.imul(h,1664525)+1013904223|0
        data[i]=h/2147483648
      }
    }
    const source=ctx.createBufferSource(),band=ctx.createBiquadFilter(),gain=ctx.createGain()
    const now=ctx.currentTime
    source.buffer=noise
    band.type='bandpass'
    band.frequency.value=cut
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(volume,now+attack)
    gain.gain.exponentialRampToValueAtTime(.0001,now+length)
    source.connect(band).connect(gain).connect(sfxGain)
    effects.add(source)
    source.onended=()=>effects.delete(source)
    source.start(now)
    source.stop(now+length)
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
  function update(plane,st) {
    if(!ctx || !musicGain.gain.value || !plane?.music) return
    const live=st && G.EnemyMgr.list.filter(e=>e.boss&&!e.dead)
    const final=live?.some(e=>e.slot===4),rage=live?.some(e=>e.phase===2)
    const theme=st?.landing?'omen':live?.length?(final?'titan':'march')+(rage?2:1):
      st?.falls.length?'coda':themes[plane.music]
    if(!theme) return
    if(score!==theme || (st && st.score!==theme)) {
      // Release the old score without cutting a waveform at full amplitude.
      for(const voice of bed) {
        if(!voice.envelope.cancelAndHoldAtTime) {voice.stop();continue}
        voice.envelope.cancelAndHoldAtTime(ctx.currentTime)
        voice.envelope.linearRampToValueAtTime(0,ctx.currentTime+.085)
        voice.stop(ctx.currentTime+.09)
      }
      bed.clear()
      if(st) st.score=theme
      score=theme
      beat=next=0
      filter.frequency.value=score.cut??(rage?1700:1100)
    }
    const now=st?.time??ctx.currentTime
    if(now<next || theme==='coda') return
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
  return {unlock,sync,tone,update,environment,themes,sounds,cast,hit,keyword,pickup,ascend,ui,bossEntrance,bossPhase,
    warning,detonate,compass,locked,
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
    bossDefeat:final=>{
      phrase([196,294,392,494,587,784],.105,1.25,.065)
      if(final) phrase([392,494,587,784,988,1175,1568],.18,1.7,.055,'sine')
    },
    hurt:()=>note(123,.3,.12,'sine',0,39)}
})()
