import night from '../homepage-design/art/night.png'
import ghost from '../homepage-design/art/ghost.png'
import { attachSounds } from './dishwashing.ts'
import dishTemplate from '../dishwashing-design/index.html?raw'
import dishRenderer from '../dishwashing-design/screen.js?raw'
import kitchenTemplate from '../kitchen-design/index.html?raw'
import kitchenRenderer from '../kitchen-design/screen.js?raw'
import ordersTemplate from '../orders-design/index.html?raw'
import ordersRenderer from '../orders-design/screen.js?raw'
import { creditPay } from '../game/wallet.ts'
import { readService, save, type Save, type DishProgress, type ServiceProgress } from '../storage.ts'
import { money } from './shift.ts'

const assets = import.meta.glob(['../dishwashing-design/art/*.png', '../orders-design/art/*.png', '../kitchen-design/art/*.png',
  '../dishwashing-design/audio/*.wav', '../orders-design/sfx/*.mp3',
  '../kitchen-design/audio/*.wav', '../kitchen-design/sfx/*.{wav,mp3}', '../fonts/*.woff2'],
  { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const orderClips = import.meta.glob('../orders-design/{audio/*,slow/*,sfx}/*.wav',
  { eager: true, query: '?url', import: 'default' })
const orderAudio = JSON.stringify(Object.fromEntries(
  Object.entries(orderClips).map(([path, url]) => [path.slice('../orders-design/'.length), url])
))

function embed(template: string, folder: string, renderer: string) {
  return template
    .replace(/(art\/[\w-]+\.png|(?:audio|sfx)\/[\w-]+\.(?:wav|mp3)|\.\.\/fonts\/[\w-]+\.woff2)/g, path =>
      assets[path.startsWith('../') ? path : '../' + folder + '/' + path])
    .replace('<script src="screen.js"></script>', () => '<script>' + renderer + '</script>')
}

const documents = {
  dish: embed(dishTemplate, 'dishwashing-design', dishRenderer),
  kitchen: embed(kitchenTemplate, 'kitchen-design', kitchenRenderer),
  orders: embed(ordersTemplate, 'orders-design', ordersRenderer)
}

export type RestaurantJob = keyof typeof documents | 'bonus'
export function unlockRequirement(profile: Save, job: RestaurantJob) {
  if (job === 'bonus' && !profile.orders.clear[1]) return 'Clear 주문 받기 중급'
  if (job === 'kitchen' && !profile.dishes.clear[2]) return 'Clear 설거지 고급'
  if (job === 'orders' && !profile.kitchen.clear[2]) return 'Clear 주방 고급'
  return ''
}
const titles = { dish: '설거지 · Dishwashing', kitchen: '주방 · Kitchen', orders: '분식 주문 받기 · Taking snack orders' }
const exitPrompts = {
  dish: 'Leave this shift? You won’t earn pay for this round.',
  kitchen: 'Leave the kitchen? You keep pay for every finished dish.',
  orders: 'Leave this shift? You keep your share of every paid order.'
}

export function restaurantJob(root: HTMLElement, profile: Save, requested: RestaurantJob, jobs: () => void, home: () => void) {
  if (unlockRequirement(profile, requested)) { jobs(); return }
  const bonus = requested === 'bonus'
  const job = requested === 'bonus' ? 'orders' : requested

  root.innerHTML = `<section class="dish-shell">
    <header><div class="hub-bar"><button class="key primary jobs">← Restaurant</button>
      <strong role="status" aria-label="Wallet">${money(profile.wallet.balance)}</strong>
      <button class="key primary home-link">Home</button>
    </div></header>
    <iframe title="${bonus ? '야간 근무 · Night shift' : titles[job]}"></iframe>
  </section>`
  const frame = root.querySelector('iframe')!
  if (bonus) {
    frame.dataset.night = night
    frame.dataset.ghost = ghost
    frame.addEventListener('orders-back', jobs)
  }
  const sounds = job === 'dish' ? attachSounds(frame) : undefined
  const balance = root.querySelector('strong')!
  let active = false
  let credited = 0
  function persist() {
    frame.dataset[job + 'Progress'] = JSON.stringify(job === 'dish' ? profile.dishes : profile[job])
    save(profile)
    balance.textContent = money(profile.wallet.balance)
  }
  frame.dataset[job + 'Progress'] = JSON.stringify(job === 'dish' ? profile.dishes : profile[job])
  frame.addEventListener(job + '-start', () => { active = true; credited = 0 })
  if (job !== 'dish') {
    frame.addEventListener(job + '-pay', event => {
      if (!active || !frame.isConnected) return
      const { earned, progress } = (event as CustomEvent<{ earned: number; progress: ServiceProgress }>).detail
      if (!Number.isSafeInteger(earned) || earned <= credited) return
      creditPay(profile.wallet, earned - credited)
      credited = earned
      if (!bonus) profile[job] = readService(job, progress)
      persist()
    })
    frame.addEventListener(job + '-finish', event => {
      if (!active || !frame.isConnected) return
      active = false
      if (!bonus) profile[job] = readService(job, (event as CustomEvent<{ progress: ServiceProgress }>).detail.progress)
      persist()
    })
  } else {
    frame.addEventListener('dish-finish', event => {
      if (!active || !frame.isConnected) return
      active = false
      const { pay, progress } = (event as CustomEvent<{ pay: number; progress: DishProgress }>).detail
      profile.dishes = structuredClone(progress)
      creditPay(profile.wallet, pay)
      persist()
    })
  }
  const leave = (next: () => void) => {
    if (active && !confirm(exitPrompts[job])) return
    void sounds?.close()
    next()
  }
  root.querySelector<HTMLButtonElement>('.jobs')!.onclick = () => leave(jobs)
  root.querySelector<HTMLButtonElement>('.home-link')!.onclick = () => leave(home)
  if (job === 'orders') frame.dataset.orderAudio = orderAudio
  frame.srcdoc = documents[job]
}
