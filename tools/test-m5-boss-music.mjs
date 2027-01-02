// node tools/test-m5-boss-music.mjs [output-directory]
// Render the production graph to memory. No speaker output or recorded samples.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

const out=process.argv[2],rate=22050
const tracks=[
  ['plains',220,'bronnekar','D major',50,.34],
  ['tides',226,'rillovar','G Lydian',55,.41],
  ['bog',225,'kezrath','E Phrygian',40,.55],
  ['peaks',56,'sunforge-phoenix','A Aeolian',45,.23],
  ['wilds',69,'oakrun-packlord','E Mixolydian',52,.365]
]
if(out) mkdirSync(out,{recursive:true})

async function render(id,dex,rate,createAudio) {
  const plane=G.Regions.BY[id],theme=G.Audio.themes[plane.music],{step,tune}=theme
  const profile=G.EncounterProfiles[dex],titan=dex===114,phoenix=dex===56
  const check=(x,msg)=>{if(!x) throw Error(id+' '+dex+' '+msg)}
  check(profile.musicProfile.theme===(titan?'current':plane.music),'wrong arrangement')
  const cycle=step*tune.length,arrival=cycle-.18,land=arrival+profile.warning
  const second=land+cycle,third=second+cycle,death=third+(phoenix?cycle:0)
  const duration=death+cycle+1,ctx=new OfflineAudioContext(1,Math.ceil(rate*duration),rate)
  // Stop the renderer every 50 ms, well inside the scheduler lookahead.
  // Offline suspensions are test checkpoints, not game pause/visibility events.
  const clock={sampleRate:rate,destination:ctx.destination,state:'running',get currentTime(){return ctx.currentTime}}
  for(const name of ['createBuffer','createBufferSource','createGain','createBiquadFilter','createDynamicsCompressor'])
    clock[name]=ctx[name].bind(ctx)
  const notes=[]
  clock.createOscillator=()=>{
    const o=ctx.createOscillator(),set=o.frequency.setValueAtTime.bind(o.frequency)
    o.frequency.setValueAtTime=(hz,t)=>{
      notes.push({hz,t,o})
      return set(hz,t)
    }
    return o
  }
  const st={plane,time:0,falls:[]},Game={active:true,st},UI={}
  const settings={sound:true,musicVolume:.45,sfxVolume:0}
  let pump
  const audio=createAudio({Game,UI,Settings:{get:k=>settings[k]},EncounterProfiles:G.EncounterProfiles,
    EnemyMgr:{list:[]}},function(){return clock},{},{},fn=>{pump=fn;return 1},()=>{pump=null})
  const d={dex,id:1,phase:1,announced:true},marks={}
  const deck=()=>audio.inspect().decks[0]
  audio.unlock()
  audio.update(plane,st)
  const first=deck()
  function mark(name) {
    const b=deck(),tick=(b.change-first.start)/step
    check(Math.abs(tick-Math.round(tick))<1e-5,name+' off grid')
    marks[name]=b.change
  }
  // Combat normally banks these rewards. Exercise the same frozen-world
  // contract for each screen with a living boss and the timer alone.
  let frozen
  function tick(t) {
    if(t>=arrival && !marks.arrival) {
      st.landing=st.encounter=d
      audio.update(plane,st)
      mark('arrival')
    }
    if(t>=land && !d.owner) {
      st.landing=null
      d.owner={}
      audio.update(plane,st)
      mark('fight')
    }
    if(t>=second && d.phase===1) {
      d.phase=2
      audio.update(plane,st)
      mark('second')
    }
    if(phoenix && t>=third && d.phase===2) {
      d.phase=3
      audio.update(plane,st)
      mark('third')
    }
    if(t>=death && st.encounter) {
      st.encounter=null
      st.falls=[{age:0,boss:{slot:titan?4:0}}]
      audio.bossDefeat(titan)
      mark('return')
      check(audio.inspect().fade===step*2,'release')
    }
    if(t>=death+(titan?2.45:1.95)) st.falls=[]
    const screen=t>=land+.45 && t<land+1.85?'levelup':t>=second+.45 && t<second+1.85?'relics':null
    if(screen!==UI.screen) {
      if(frozen) check(st.time===frozen.time&&deck().next>frozen.next+step&&notes.length>frozen.count,
        'stalled during '+UI.screen)
      frozen=screen && {time:st.time,next:deck().next,count:notes.length}
      UI.screen=screen
      UI.choosingReward=!!screen
      Game.active=!screen
      audio.sync()
    }
    if(Game.active) {
      st.time+=.05
      audio.update(plane,st)
    } else pump()
    const b=deck()
    check(b?.generation===first.generation && b.theme===plane.music && b.bpm===30/step &&
      b.root===theme.rootMidi && audio.inspect().pumping,'transport changed')
    check(Math.abs(audio.inspect().music-.45)<1e-6,'volume changed')
    if(st.encounter) check(b.phase===(d.owner?d.phase:0),'wrong phase')
  }
  const stops=[]
  for(let i=1;i*.05<duration-.01;i++) stops.push(ctx.suspend(i*.05))
  const rendering=ctx.startRendering()
  for(const stop of stops) {
    await stop
    tick(ctx.currentTime)
    await ctx.resume()
  }
  const samples=(await rendering).getChannelData(0)
  check(st.score===audio.themes[plane.music] && !deck().phase,'return')
  const hz=n=>theme.root*2**(theme.mode[n%7]/12+Math.floor(n/7))
  const has=(t,f,wave,priority)=>notes.some(n=>Math.abs(n.t-t)<.0001&&Math.abs(n.hz-f)<.001&&
    n.o.type===wave&&n.o.priority===priority)
  for(let i=0;first.start+i*step<duration-.1;i++) {
    const n=tune[i%tune.length]
    if(n>=0) check(has(first.start+i*step,hz(n),theme.lead,4),'missing plane melody at step '+i)
  }
  if(titan) [0,null,2,3,4,null,6,null].forEach((n,j)=>{
    if(n!=null) check(has(marks.arrival+j*step,hz(n+7),'triangle',3),'missing Titan note '+j)
  })
  check(audio.inspect().peak<=24,'voice cap')
  const pcm=new Int16Array(samples.length)
  for(let i=0;i<samples.length;i++) {
    check(Number.isFinite(samples[i])&&Math.abs(samples[i])<1,'clipping')
    pcm[i]=Math.round(samples[i]*32767)
  }
  const bytes=new Uint8Array(pcm.buffer)
  let binary=''
  for(let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return {key:theme.keyMode,root:first.root,bpm:first.bpm,marks,peakVoices:audio.inspect().peak,pcm:btoa(binary)}
}

function wave(pcm) {
  const h=Buffer.alloc(44)
  h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8)
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22)
  h.writeUInt32LE(rate,24);h.writeUInt32LE(rate*2,28)
  h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40)
  return Buffer.concat([h,pcm])
}
function levels(pcm,marks) {
  const n=pcm.length/2,energy=new Float64Array(n+1),window=rate/10
  let peak=0,min=Infinity
  for(let i=0;i<n;i++) {
    const x=pcm.readInt16LE(2*i)/32768
    peak=Math.max(peak,Math.abs(x))
    energy[i+1]=energy[i]+x*x
    if(i+1>=window) min=Math.min(min,(energy[i+1]-energy[i+1-window])/window)
  }
  const db=x=>+(10*Math.log10(x)).toFixed(2)
  const segments={}
  let last=0,section='plane'
  for(const [name,t] of Object.entries({...marks,end:n/rate})) {
    const at=Math.round(t*rate)
    segments[section]=db((energy[at]-energy[last])/(at-last))
    last=at
    section=name
  }
  return {seconds:+(n/rate).toFixed(2),peak:db(peak*peak),rms:db(energy[n]/n),min100ms:db(min),segments}
}

// Force the two real modal pages in a disposable local session. Restore the
// normal combat lock immediately after opening each one, before waiting.
async function rewards() {
  const {Game:g,UI,Audio,BossEncounter:rules}=G
  g.frameStep=()=>{}
  g.start(1001,G.Regions.BY.plains)
  const {st,player:p}=g
  Audio.unlock()
  p.invuln=p.signature.t=999
  st.spawn=999
  st.landing=G.BossCombat.warn(G.getCreature(220),0,p,0)
  for(let i=0;i<180&&!st.encounter.owner;i++) g.tick(1/60,[0,0])
  const {encounter:d,time}=st
  if(!d.owner||!rules.locked(st)) throw Error('expected a live fight')
  const {music,decks:[first]}=Audio.inspect()
  for(const screen of ['levelup','relics']) {
    const locked=rules.locked,before=Audio.inspect().decks[0].next
    try {
      rules.locked=()=>false
      if(screen==='levelup') UI.level()
      else {
        st.bossChests++
        UI.shop(true)
      }
    } finally {rules.locked=locked}
    await new Promise(resolve=>setTimeout(resolve,950))
    const info=Audio.inspect(),b=info.decks[0]
    if(g.active||!UI.choosingReward||UI.screen!==screen||st.time!==time||st.encounter!==d||
      !info.musicVoices||info.music!==music||!info.pumping||b.generation!==first.generation||
      b.phase!==1||b.next<=before+Audio.themes.sunroad.step) throw Error('interrupted boss score in '+screen)
    UI.resume()
  }
  g.active=false
  if(Audio.inspect().pumping||Audio.inspect().musicVoices) throw Error('pause did not stop music')
}

const source=readFileSync('js/core/audio.js','utf8')
const factory='(G,AudioContext,window,navigator,setInterval,clearInterval)=>{'+source+'\nreturn G.Audio}'
const rows=[]
await browser(async({evaluate})=>{
  for(const [id,resident,name,key,root,step] of tracks) for(const dex of [resident,114]) {
    const file=(dex===114?'firmament-titan-'+id:name)+'.wav'
    const data=await evaluate('('+render+')("'+id+'",'+dex+','+rate+','+factory+')')
    assert.deepEqual([data.key,data.root,data.bpm],[key,root,30/step])
    const pcm=Buffer.from(data.pcm,'base64'),stats=levels(pcm,data.marks)
    assert(stats.peak<0 && stats.min100ms>-70,file+' gap or clipping '+JSON.stringify(stats))
    assert(stats.segments.fight>stats.segments.plane && stats.segments.second>stats.segments.plane,
      file+' missing intensity')
    if(out) writeFileSync(join(out,file),wave(pcm))
    rows.push({file,...stats,marks:data.marks,peakVoices:data.peakVoices})
    console.log('PASS',file,stats.seconds+'s',stats.peak,'peak',stats.rms,'RMS',stats.min100ms,'quietest 100 ms (dBFS)')
  }
  await evaluate('('+rewards+')()')
  console.log('PASS live boss | level-up and chest pages keep music moving with combat frozen')
})
if(out) writeFileSync(join(out,'music-levels.json'),JSON.stringify(rows,null,2)+'\n')
