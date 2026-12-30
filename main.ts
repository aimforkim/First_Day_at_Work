import type { Level } from './game/phrases.ts'
import './style.css'
import { Shift } from './game/shift.ts'
import { StoreAudio, noVoice } from './audio.ts'
import { load, save } from './storage.ts'
import { shiftView } from './ui/shift.ts'
import { title } from './ui/title.ts'
import { help } from './ui/help.ts'
import { paused } from './ui/paused.ts'
import { results } from './ui/results.ts'
import { home, workplaces } from './ui/home.ts'
import roomTrack from './homepage-design/room.mp3'
import { restaurantJob, type RestaurantJob } from './ui/restaurant.ts'
import { creditPay } from './game/wallet.ts'

const stage = document.querySelector<HTMLElement>('#stage')!
let sound: StoreAudio
const storeOpen = false
const profile = load()
const debug = new URLSearchParams(location.search).get('debug') === '1'
let selected: Level = 1
let game: Shift
let draw: ReturnType<typeof shiftView>
let screen: 'hub'|'title'|'help'|'shift'|'paused'|'results' = 'hub'
let spokenId = 0, frameId = 0, last = 0
let interrupted = false
let currentRate = 1
let voiceWasAvailable = false
let savedSnapshot = ''

function size() {
  if (screen==='hub') {
    stage.style.transform=''
    // Keep cards legible on short phones and let the menu scroll within the safe area.
    const {width,height}=stage.getBoundingClientRect()
    const style=getComputedStyle(stage)
    const available=height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)
    const menuScale=Math.min(1,width/450)
    stage.style.setProperty('--menu-scale',String(menuScale))
    stage.style.setProperty('--menu-height',Math.min(890,Math.floor(available/menuScale))+'px')
    stage.style.setProperty('--room-scale',String(Math.min(1,width/450,available/800)))
    return
  }
  const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight
  stage.style.transform = 'scale('+Math.min(w/390,h/844)+')'
}
window.addEventListener('resize',size)
size()

// Keep the final start tap synchronous, including when media preloading took time.
function enableAfterPreload(button: HTMLButtonElement) {
  if (!sound.loading) return
  const label = button.textContent
  button.disabled=true
  button.textContent='Loading audio…'
  void sound.ready.then(()=>{
    button.disabled=false
    button.textContent=label
  })
}

function openHub() {
  sound?.silence()
  screen='hub'
  stage.classList.add('hub')
  stage.scrollTop=0
  size()
}
const roomMusic = new Audio(roomTrack)
roomMusic.loop = true
function syncRoomMusic() {
  if (document.hidden || !stage.querySelector('.room, .workplaces')) {
    roomMusic.pause()
  } else if (roomMusic.paused) {
    void roomMusic.play().catch(error => {
      if (!['NotAllowedError','AbortError'].includes(error.name)) console.warn('Could not play room music', error)
    })
  }
}
// Mobile browsers may require a gesture before the first playback.
stage.addEventListener('click', syncRoomMusic)
document.addEventListener('visibilitychange', syncRoomMusic)
window.addEventListener('pagehide', () => roomMusic.pause())
window.addEventListener('pageshow', syncRoomMusic)

function showHome() {
  openHub()
  home(stage,profile,()=>showJobs())
  syncRoomMusic()
}
function showJobs(restaurantOpen=false) {
  openHub()
  workplaces(stage,profile,showHome,showRestaurantJob,showTitle,storeOpen,restaurantOpen)
  syncRoomMusic()
}
function showRestaurantJob(job: RestaurantJob) {
  roomMusic.pause()
  openHub()
  restaurantJob(stage,profile,job,()=>showJobs(true),showHome)
}
function showTitle() {
  roomMusic.pause()
  screen = 'title'
  stage.classList.remove('hub')
  size()
  sound ??= new StoreAudio()
  sound.silence()
  title(stage,profile.scores,level=>{
    selected=level
    if (profile.taught) start()
    else showHelp(true)
  },()=>showHelp(false),()=>showJobs())
  if (profile.taught && sound.loading) {
    const buttons=stage.querySelectorAll<HTMLButtonElement>('[data-level]')
    buttons.forEach(b=>b.disabled=true)
    void sound.ready.then(()=>buttons.forEach(b=>b.disabled=false))
  }
}
function showHelp(beforeShift: boolean) {
  screen = 'help'
  help(stage,!sound.available,()=>{
    profile.taught=true
    save(profile)
    if (beforeShift) start()
    else showTitle()
  })
  if (beforeShift) enableAfterPreload(stage.querySelector<HTMLButtonElement>('.help button')!)
}
function start() {
  sound.silence()
  sound.unlock()
  screen='shift'
  game = new Shift(Date.now(),profile.missed,true,selected)
  profile.played++
  save(profile)
  spokenId=0
  draw=shiftView(stage,{
    tap:item=>act(()=>game.tap(item)),
    repeat:rate=>act(()=>{
      if (game.active && !sound.speaking && sound.canPlay(game.active.line)) {
        sound.unlock()
        speak(rate)
      }
    }),
    subtitle:()=>act(()=>game.subtitle()),
    pause,
    jump:()=>act(()=>{ game.setTimeLeft(Math.min(30,game.left)) })
  },debug)
  last=performance.now()
  update()
  if (document.hidden) pause()
  else frameId=requestAnimationFrame(frame)
}

function tick() {
  const now=performance.now()
  game.tick((now-last)/1000)
  last=now
}
function act(action: () => void) {
  if (screen!=='shift') return
  const previous = game.active?.id
  tick()
  if (previous===game.active?.id && game.left>0) action()
  update()
}
function speak(rate = 1) {
  const r=game.active
  if (!r) return
  currentRate = rate
  sound.play(r.line,missing=>{
    if (screen!=='shift' || game.active?.id!==r.id) return
    tick()
    game.voiceEnded(r.id,missing)
  },rate)
}
function update() {
  const events=game.events.splice(0)
  for (const e of events) {
    sound.effect(e.kind)
    if (e.kind==='correct') sound.effect('coin')
  }
  const snapshot=JSON.stringify(game.saved)
  if (savedSnapshot!==snapshot) {
    profile.missed={...game.saved}
    savedSnapshot=snapshot
    save(profile)
  }
  if (game.left<=0) { finish(); return }
  const id=game.active?.id ?? 0
  const available = game.active ? sound.canPlay(game.active.line) : sound.available
  const voiceJustLoaded = !voiceWasAvailable && available
  voiceWasAvailable = available
  if (spokenId!==id || (voiceJustLoaded && game.active?.automaticSubtitle)) {
    spokenId=id
    sound.stop()
    speak()
  }
  draw(game,!available,sound.speaking,events,sound.needsTap)
}
function frame() {
  if (screen!=='shift') return
  tick()
  update()
  if (screen==='shift') frameId=requestAnimationFrame(frame)
}

function pause() {
  if (screen!=='shift') return
  tick()
  if (!game.left) { update(); return }
  interrupted=sound.speaking || (!!game.active && !game.active.started)
  game.paused=true
  screen='paused'
  cancelAnimationFrame(frameId)
  sound.silence()
  stage.classList.add('is-paused')
  stage.querySelector<HTMLElement>('#shift')!.inert=true
  paused(stage,()=>{
    if (screen!=='paused' || document.hidden) return
    sound.unlock()
    stage.querySelector('.pause-screen')!.remove()
    stage.querySelector<HTMLElement>('#shift')!.inert=false
    stage.classList.remove('is-paused')
    game.paused=false
    screen='shift'
    last=performance.now()
    if (interrupted && spokenId===game.active?.id) speak(currentRate)
    update()
    frameId=requestAnimationFrame(frame)
  },finish)
}

function finish() {
  if (screen!=='shift' && screen!=='paused') return
  if (game.left<=0) creditPay(profile.wallet,game.earned)
  screen='results'
  stage.classList.remove('is-paused')
  cancelAnimationFrame(frameId)
  sound.stop()
  profile.scores[selected-1]=Math.max(profile.scores[selected-1],game.earned)
  profile.best=Math.max(profile.best,game.earned)
  profile.missed={...game.saved}
  save(profile)
  results(stage,game,line=>sound.canPlay(line),start,showTitle,showHome,(line,button)=>{
    sound.unlock()
    stage.querySelectorAll<HTMLButtonElement>('.play-line').forEach(b=>b.disabled=b.dataset.missing==='true')
    button.disabled=true
    sound.play(line,missing=>{
      button.disabled=false
      if (missing) {
        stage.querySelector<HTMLElement>('.voice-note')!.hidden=false
        stage.querySelector<HTMLElement>('.voice-note')!.textContent = sound.needsTap ? 'Tap Play to retry audio.' : noVoice
        button.dataset.missing=String(!sound.canPlay(line))
        button.disabled=!sound.canPlay(line)
      }
    })
  })
}

function background() {
  if (screen==='shift') pause()
  else {
    sound?.silence()
    stage.querySelectorAll<HTMLButtonElement>('.play-line').forEach(b=>b.disabled=b.dataset.missing==='true')
  }
}
document.addEventListener('visibilitychange',()=>{if (document.hidden) background()})
window.addEventListener('pagehide',background)
// Keep previously shared playtest links as shortcuts to the level selector.
if (new URLSearchParams(location.search).get('preview')==='dish-sounds') showRestaurantJob('dish')
else showHome()
