// The score and effects use only local Web Audio oscillators.
G.Audio = (() => {
  let ctx, beat=0, next=0
  function unlock() {
    if (!G.Settings.get('sound') || !window.AudioContext || navigator.userActivation?.hasBeenActive===false) return
    ctx ??= new AudioContext()
    if (ctx.state==='suspended') ctx.resume()
  }
  function tone(hz,length=.16,volume=.035,type='sine') {
    if(!ctx || !G.Settings.get('sound')) return
    const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime
    osc.frequency.value=hz
    osc.type=type
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.exponentialRampToValueAtTime(volume,t+.012)
    gain.gain.exponentialRampToValueAtTime(.0001,t+length)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t+length)
  }
  function update(plane) {
    if(!ctx || ctx.currentTime<next || !plane.music) return
    next=ctx.currentTime+.48
    const root=110*2**(G.Regions.ALL.indexOf(plane)/12)
    tone(root*[1,2,3,4.5,1.5,3,4,2.25][beat++%8],1.3,.018,'triangle')
  }
  return {unlock,tone,update}
})()
