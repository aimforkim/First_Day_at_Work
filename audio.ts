import { phrases, type Phrase } from './game/phrases.ts'

export const noVoice = 'Korean voice not available on this device'

export class StoreAudio {
  private synth = window.speechSynthesis
  private voice?: SpeechSynthesisVoice
  private current?: SpeechSynthesisUtterance
  private watchdog = 0
  private failed = false
  private context?: AudioContext
  private tones = new Set<OscillatorNode>()
  private player = new Audio()
  private clips = new Map<string,string>()
  private unavailable = new Set<string>()
  private recording?: Phrase
  private playId = 0
  private blocked = false
  loading = true
  readonly ready: Promise<void>

  get available() { return this.loading || this.unavailable.size < phrases.length || this.hasVoice }
  private get hasVoice() { return !!this.voice && !this.failed }
  canPlay(line: Phrase) { return !this.unavailable.has(line.id) || this.hasVoice }
  get speaking() { return !!this.recording || !!this.current }
  get needsTap() { return this.blocked }

  constructor() {
    const voicesChanged = () => {
      const voices = this.synth?.getVoices() ?? []
      this.voice = voices.find(v => /^ko[-_]KR$/i.test(v.lang)) ?? voices.find(v => /^ko($|[-_])/i.test(v.lang))
    }
    voicesChanged()
    this.synth?.addEventListener('voiceschanged', voicesChanged)
    this.player.preload = 'auto'
    this.player.hidden = true
    document.body.append(this.player)
    this.ready = this.preload().finally(() => { this.loading = false })
  }

  private clipUrl(line: Phrase) { return import.meta.env.BASE_URL + line.audio }

  private async preload() {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    try {
      await Promise.all(phrases.map(async line => {
        if (!line.audio) { this.unavailable.add(line.id); return }
        try {
          const response = await fetch(this.clipUrl(line), {signal:controller.signal})
          if (response.ok) {
            const blob = await response.blob()
            this.clips.set(line.id, URL.createObjectURL(blob))
          }
        } catch { /* The media player can still fetch a clip directly on demand. */ }
      }))
    } finally { clearTimeout(timeout) }
  }

  unlock() {
    this.synth?.resume()
    try {
      const session = (navigator as Navigator & {audioSession?: {type:string}}).audioSession
      if (session && session.type !== 'playback') session.type = 'playback'
    } catch { /* Older browsers choose their own media session. */ }
    try {
      const Context = window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
      if (Context) this.context ??= new Context()
      if (this.context && this.context.state !== 'running') void this.context.resume().catch(()=>{})
    } catch { /* Sound effects are optional. Dialogue uses the native player. */ }
  }

  effect(name: 'correct'|'coin'|'wrong'|'full'|'boss'|'end'|'tick'|'timeout') {
    const ctx = this.context
    if (!ctx || ctx.state !== 'running') return
    const notes = { correct:[440,660], coin:[990,1320], wrong:[120,86], full:[330,196], timeout:[330,196],
      boss:[247,370,247], end:[523,392,262], tick:[660] }[name]
    notes.forEach((hz,i)=>{
      const start = ctx.currentTime + (name==='coin' ? .13 : 0) + i*.065
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = name === 'wrong' ? 'sawtooth' : 'square'
      osc.frequency.value = hz
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime(.024,start+.005)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.062)
      osc.connect(gain); gain.connect(ctx.destination)
      this.tones.add(osc)
      osc.onended=()=>{this.tones.delete(osc); osc.disconnect(); gain.disconnect()}
      osc.start(start); osc.stop(start+.065)
    })
  }

  silence() {
    this.stop()
    for (const osc of this.tones) { try { osc.stop() } catch { /* Already ended. */ } }
    this.tones.clear()
  }

  play(line: Phrase, done: (missing: boolean) => void, rate = 1) {
    this.stop()
    if (this.unavailable.has(line.id)) { this.speakFallback(line, done, rate); return }
    const clip = this.clips.get(line.id)
    const id = this.playId
    const player = this.player
    this.recording = line
    const finish = (error?: string) => {
      if (id !== this.playId || this.recording !== line) return
      this.stop()
      if (!error) { done(false); return }
      if (error === 'NotAllowedError' || error === 'timeout' || error === 'AbortError') {
        this.blocked = true
        done(true)
        return
      }
      if (clip) {
        // Some embedded players reject blob URLs. Retry the original MP3 once.
        this.clips.delete(line.id)
        URL.revokeObjectURL(clip)
        this.play(line, done, rate)
        return
      }
      this.unavailable.add(line.id)
      this.speakFallback(line, done, rate)
    }
    player.onended = () => { if (player.ended) finish() }
    player.onerror = () => { if (player.error) finish('media-error') }
    player.preservesPitch = true
    player.defaultPlaybackRate = rate
    player.src = clip ?? this.clipUrl(line)
    player.playbackRate = rate
    // Keep the request playable if an embedded browser never settles play().
    this.watchdog = window.setTimeout(() => finish('timeout'), 12000)
    try {
      const started = player.play()
      started?.catch(error => finish(error.name || 'media-error'))
    } catch { finish('media-error') }
  }

  private speakFallback(line: Phrase, done: (missing: boolean) => void, rate: number) {
    if (!this.hasVoice) { done(true); return }
    const utterance = new SpeechSynthesisUtterance(line.ko)
    this.current = utterance
    utterance.lang = 'ko-KR'
    utterance.rate = rate
    utterance.voice = this.voice!
    const end = (failed: boolean) => {
      if (this.current !== utterance) return
      clearTimeout(this.watchdog)
      this.current = undefined
      if (failed) { this.failed = true; this.synth.cancel() }
      done(failed)
    }
    utterance.onend = () => end(false)
    utterance.onerror = () => end(true)
    // Some mobile engines report a voice but never deliver speech events.
    this.watchdog = window.setTimeout(() => end(true), 12000)
    try { this.synth.speak(utterance) } catch { end(true) }
  }

  stop() {
    this.playId++
    this.blocked = false
    this.player.onended = null
    this.player.onerror = null
    if (this.recording) {
      this.recording = undefined
      this.player.pause()
    }
    clearTimeout(this.watchdog)
    if (this.current) {
      this.current = undefined
      this.synth?.cancel()
    }
  }
}
