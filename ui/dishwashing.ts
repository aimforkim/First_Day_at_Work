export function attachSounds(frame:HTMLIFrameElement) {
  if (!window.AudioContext) return
  let context:AudioContext
  try {
    context=new AudioContext()
  } catch (error) {
    console.warn('Dishwashing audio unavailable',error)
    return
  }
  const clips=new Map<string,Promise<AudioBuffer|undefined>>()
  const effects=context.createGain()
  effects.connect(context.destination)
  // Stream the one-minute track through the same voice ducking as the effects.
  const music=new Audio('./dish-sfx/diner.mp3')
  const musicGain=context.createGain()
  musicGain.gain.value=0.58
  context.createMediaElementSource(music).connect(musicGain).connect(effects)
  let playing=false
  function syncMusic() {
    if (document.hidden || !playing) music.pause()
    else void music.play().catch(error=>{
      if (error.name!=='AbortError') console.warn('Could not play dish music',error)
    })
  }
  function stopMusic() {
    playing=false
    music.pause()
  }
  document.addEventListener('visibilitychange',syncMusic)
  let voiceEnd=0
  let paused=false
  let shift=0
  const sources=new Set<AudioBufferSourceNode>()
  frame.addEventListener('dish-pause',()=>{
    paused=true
    stopMusic()
    void context.suspend()
  })
  frame.addEventListener('dish-resume',()=>{
    paused=false
    void context.resume()
    playing=true
    syncMusic()
  })
  frame.addEventListener('dish-finish',()=>{
    stopMusic()
    if (!paused) return
    // Discard suspended sounds when a player abandons the shift.
    shift++
    for (const source of sources) source.stop()
    sources.clear()
    effects.gain.cancelScheduledValues(context.currentTime)
    effects.gain.value=1
    voiceEnd=0
    paused=false
  })
  for (const cue of ['boss-0','tap','full','earn','player','miss','clear','tick','boss-1','boss-2','boss-3']) {
    const loaded=fetch('./dish-sfx/'+cue+'.wav')
      .then(response=>{
        if (!response.ok) throw new Error('HTTP '+response.status)
        return response.arrayBuffer()
      })
      .then(bytes=>context.decodeAudioData(bytes))
      .catch(error=>{console.warn('Could not load dish sound',cue,error);return undefined})
    clips.set(cue,loaded)
  }
  // Resume on the player's start gesture, including the first tutorial start.
  frame.addEventListener('dish-start',()=>{
    void context.resume()
    music.currentTime=0
    playing=true
    syncMusic()
  })
  async function play(cue:string) {
    const currentShift=shift
    const clip=await clips.get(cue)
    if (!clip || currentShift!==shift || document.hidden || context.state==='closed') return
    if (!paused && context.state==='suspended') void context.resume()
    const source=context.createBufferSource()
    sources.add(source)
    source.onended=()=>sources.delete(source)
    source.buffer=clip
    if (cue.startsWith('boss-') || cue==='player') {
      // Let the splash start first. Keep speech separate even on consecutive swipes.
      const start=Math.max(context.currentTime+(cue==='player' ? 0.12 : 0),voiceEnd)
      effects.gain.setTargetAtTime(0.5,start,0.025)
      effects.gain.setTargetAtTime(1,start+clip.duration,0.08)
      voiceEnd=start+clip.duration+0.08
      source.connect(context.destination)
      source.start(start)
    } else {
      source.connect(effects)
      source.start()
    }
  }
  frame.addEventListener('dish-cue',event=>{
    const cue=(event as CustomEvent<string>).detail
    void play(cue)
    if (cue==='earn') void play('player')
  })
  return {
    close() {
      document.removeEventListener('visibilitychange',syncMusic)
      stopMusic()
      return context.close()
    }
  }
}
