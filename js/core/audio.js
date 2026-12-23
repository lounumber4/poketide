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

  // Semitones above the tonic, with a different pulse and envelope per plane.
  const themes={
    plains:{root:147,mode:[0,2,3,5,7,9,10],step:.65,cut:1300,attack:.026,wave:'triangle'}, // Dorian
    tides: {root:196,mode:[0,2,4,6,7,9,11],step:.79,cut:2100,attack:.21,wave:'sine'}, // Lydian
    bog:   {root:82.4,mode:[0,1,3,5,7,8,10],step:.94,cut:380,attack:.13,wave:'triangle'}, // Phrygian
    peaks: {root:110,mode:[0,2,3,5,7,8,10],step:.56,cut:540,attack:.08,wave:'triangle'}, // Aeolian
    wilds: {root:165,mode:[0,2,4,5,7,9,10],step:.72,cut:940,attack:.018,wave:'triangle'} // Mixolydian
  }
  const melody=[0,4,7,9,5,4,2,null,0,7,8,6,4,3,1,null]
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
    const theme=st?.landing?'omen':st?.falls.length?'coda':live?.length?
      (final?'titan':'march')+(rage?2:1):themes[plane.id]
    if(!theme) return
    if(score!==theme || (st && st.score!==theme)) {
      silence(bed)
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
      next=now+march(beat++,rage,final)
      return
    }
    const {root,mode,step,wave,attack}=score
    next=now+step
    const i=beat++%melody.length,degree=melody[i]
    if(degree===null) return
    const hz=root*2**(mode[degree%7]/12+Math.floor(degree/7))
    note(hz,step*3,.045,wave,0,hz,attack,filter)
    if(i%4===0) note(root/2,step*5,.042,'sine',0,root/2,.24,filter)
    if(plane.id==='peaks' || plane.id==='tides' || i%3===0) {
      const overtone=hz*(plane.id==='peaks'?1.5:2)
      note(overtone,step*2,.016,'sine',.02,overtone,attack,filter)
    }
  }
  return {unlock,sync,tone,update,cast,hit,keyword,pickup,ascend,ui,bossEntrance,bossPhase,
    warning,detonate,compass,locked,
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
