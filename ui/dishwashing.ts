import template from '../dishwashing-design/index.html?raw'
import renderer from '../dishwashing-design/screen.js?raw'
import { creditPay } from '../game/wallet.ts'
import { save, type Save, type DishProgress } from '../storage.ts'
import { money } from './shift.ts'

// Keep the prototype's fixed-size layout and runtime isolated. Resolve its
// relative paths through Vite so the same document works in dist/ too.
const assets=import.meta.glob(['../dishwashing-design/art/*.png','../fonts/*.woff2'],
  {eager:true,query:'?url',import:'default'}) as Record<string,string>
const documentText=template
  .replace(/(art\/[\w-]+\.png|\.\.\/fonts\/[\w-]+\.woff2)/g, path=>{
    const key=path.startsWith('art/') ? '../dishwashing-design/'+path : path
    return assets[key]
  })
  .replace('<script src="screen.js"></script>',()=>`<script>${renderer}</script>`)

export function dishwashing(root:HTMLElement, profile:Save, jobs:()=>void, home:()=>void) {
  root.innerHTML=`<section class="dish-shell">
    <header><div class="hub-bar"><button class="key primary jobs">← Restaurant</button>
      <strong role="status" aria-label="Wallet">${money(profile.wallet.balance)}</strong>
      <button class="key primary home-link">Home</button>
    </div></header>
    <iframe title="설거지 · Dishwashing"></iframe>
  </section>`
  const frame=root.querySelector('iframe')!
  const sounds=attachSounds(frame)
  let active=false
  frame.dataset.dishProgress=JSON.stringify(profile.dishes)
  frame.addEventListener('dish-start',()=>{active=true})
  frame.addEventListener('dish-finish',event=>{
    if (!active || !frame.isConnected) return
    active=false
    const {pay,progress}=(event as CustomEvent<{pay:number;progress:DishProgress}>).detail
    profile.dishes=structuredClone(progress)
    frame.dataset.dishProgress=JSON.stringify(profile.dishes)
    creditPay(profile.wallet,pay)
    save(profile)
    root.querySelector('strong')!.textContent=money(profile.wallet.balance)
  })
  const leave=(next:()=>void)=>{
    if (active && !confirm('Leave this shift? You won’t earn pay for this round.')) return
    void sounds?.close()
    next()
  }
  root.querySelector<HTMLButtonElement>('.jobs')!.onclick=()=>leave(jobs)
  root.querySelector<HTMLButtonElement>('.home-link')!.onclick=()=>leave(home)
  frame.srcdoc=documentText
}

function attachSounds(frame:HTMLIFrameElement) {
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
  frame.addEventListener('dish-finish',stopMusic)
  let voiceEnd=0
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
    const clip=await clips.get(cue)
    if (!clip || document.hidden || context.state==='closed') return
    if (context.state==='suspended') void context.resume()
    const source=context.createBufferSource()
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
