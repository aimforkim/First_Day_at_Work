import closingTemplate from '../closing-design/index.html?raw'
import closingRenderer from '../closing-design/screen.js?raw'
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

const assets = import.meta.glob(['../closing-design/art/*.png', '../dishwashing-design/art/*.png', '../orders-design/art/*.png', '../kitchen-design/art/*.png',
  '../closing-design/sfx/*.wav', '../dishwashing-design/audio/*.wav', '../orders-design/sfx/*.mp3',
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

const basePay = 10700
const documents = {
  bonus: embed(closingTemplate, 'closing-design', closingRenderer),
  dish: embed(dishTemplate, 'dishwashing-design', dishRenderer),
  kitchen: embed(kitchenTemplate, 'kitchen-design', kitchenRenderer),
  orders: embed(ordersTemplate, 'orders-design', ordersRenderer)
}

export type RestaurantJob = keyof typeof documents
export function unlockRequirement(profile: Save, job: RestaurantJob) {
  if (job === 'bonus' && !profile.orders.clear[1]) return 'Clear 주문 받기 중급'
  if (job === 'kitchen' && !profile.dishes.clear[2]) return 'Clear 설거지 고급'
  if (job === 'orders' && !profile.kitchen.clear[2]) return 'Clear 주방 고급'
  return ''
}
const titles = { bonus: '식당 마감 · Night shift', dish: '설거지 · Dishwashing', kitchen: '주방 · Kitchen', orders: '분식 주문 받기 · Taking snack orders' }
const exitPrompts = {
  bonus: 'Leave the night shift? Finish tidying to earn double pay.',
  dish: 'Leave this shift? You won’t earn pay for this round.',
  kitchen: 'Leave the kitchen? You keep pay for every finished dish.',
  orders: 'Leave this shift? You keep your share of every paid order.'
}

export function restaurantJob(root: HTMLElement, profile: Save, job: RestaurantJob, jobs: () => void, home: () => void) {
  if (unlockRequirement(profile, job)) { jobs(); return }

  root.innerHTML = `<section class="dish-shell">
    <header><div class="hub-bar"><button class="key primary jobs">← Restaurant</button>
      <strong role="status" aria-label="Wallet">${money(profile.wallet.balance)}</strong>
      <button class="key primary home-link">Home</button>
    </div></header>
    <iframe title="${titles[job]}"></iframe>
  </section>`
  const frame = root.querySelector('iframe')!
  const sounds = job === 'dish' ? attachSounds(frame) : undefined
  const balance = root.querySelector('strong')!
  let active = false
  let credited = 0
  function persist() {
    syncProgress()
    save(profile)
    balance.textContent = money(profile.wallet.balance)
  }
  function syncProgress() {
    if (job === 'bonus') {
      frame.dataset.basePay = String(basePay)
      frame.dataset.receipt = String(profile.receipt)
    } else {
      frame.dataset[job + 'Progress'] = JSON.stringify(job === 'dish' ? profile.dishes : profile[job])
    }
  }
  syncProgress()
  frame.addEventListener(job + '-start', () => { active = true; credited = 0 })
  if (job === 'bonus') {
    frame.addEventListener('bonus-back', jobs)
    frame.addEventListener('bonus-finish', event => {
      if (!active || !frame.isConnected) return
      active = false
      if ((event as CustomEvent).detail?.won !== true) return
      creditPay(profile.wallet, basePay * 2)
      profile.receipt = true
      persist()
    })
  } else if (job !== 'dish') {
    frame.addEventListener(job + '-pay', event => {
      if (!active || !frame.isConnected) return
      const { earned, progress } = (event as CustomEvent<{ earned: number; progress: ServiceProgress }>).detail
      if (!Number.isSafeInteger(earned) || earned <= credited) return
      creditPay(profile.wallet, earned - credited)
      credited = earned
      profile[job] = readService(job, progress)
      persist()
    })
    frame.addEventListener(job + '-finish', event => {
      if (!active || !frame.isConnected) return
      active = false
      profile[job] = readService(job, (event as CustomEvent<{ progress: ServiceProgress }>).detail.progress)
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
    if (job === 'bonus') frame.dispatchEvent(new Event('bonus-leave'))
    void sounds?.close()
    next()
  }
  root.querySelector<HTMLButtonElement>('.jobs')!.onclick = () => leave(jobs)
  root.querySelector<HTMLButtonElement>('.home-link')!.onclick = () => leave(home)
  if (job === 'orders') frame.dataset.orderAudio = orderAudio
  frame.srcdoc = documents[job]
}
