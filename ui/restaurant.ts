import { attachSounds } from './dishwashing.ts'
import dishTemplate from '../dishwashing-design/index.html?raw'
import dishRenderer from '../dishwashing-design/screen.js?raw'
import kitchenTemplate from '../kitchen-design/index.html?raw'
import kitchenRenderer from '../kitchen-design/screen.js?raw'
import { creditPay } from '../game/wallet.ts'
import { readKitchen, save, type Save, type DishProgress, type KitchenProgress } from '../storage.ts'
import { money } from './shift.ts'

const assets = import.meta.glob(['../dishwashing-design/art/*.png', '../kitchen-design/art/*.png',
  '../kitchen-design/audio/*.wav', '../kitchen-design/sfx/*.{wav,mp3}', '../fonts/*.woff2'],
  { eager: true, query: '?url', import: 'default' }) as Record<string, string>

function embed(template: string, folder: string, renderer: string) {
  return template
    .replace(/(art\/[\w-]+\.png|(?:audio|sfx)\/[\w-]+\.(?:wav|mp3)|\.\.\/fonts\/[\w-]+\.woff2)/g, path =>
      assets[path.startsWith('../') ? path : '../' + folder + '/' + path])
    .replace('<script src="screen.js"></script>', () => '<script>' + renderer + '</script>')
}

const documents = {
  dish: embed(dishTemplate, 'dishwashing-design', dishRenderer),
  kitchen: embed(kitchenTemplate, 'kitchen-design', kitchenRenderer)
}

export function restaurantJob(root: HTMLElement, profile: Save, job: keyof typeof documents, jobs: () => void, home: () => void) {
  const kitchen = job === 'kitchen'
  if (kitchen && !profile.dishes.clear[2]) { jobs(); return }

  root.innerHTML = `<section class="dish-shell">
    <header><div class="hub-bar"><button class="key primary jobs">← Restaurant</button>
      <strong role="status" aria-label="Wallet">${money(profile.wallet.balance)}</strong>
      <button class="key primary home-link">Home</button>
    </div></header>
    <iframe title="${kitchen ? '주방 · Kitchen' : '설거지 · Dishwashing'}"></iframe>
  </section>`
  const frame = root.querySelector('iframe')!
  const sounds = kitchen ? undefined : attachSounds(frame)
  const balance = root.querySelector('strong')!
  let active = false
  let credited = 0
  function persist() {
    frame.dataset[job + 'Progress'] = JSON.stringify(kitchen ? profile.kitchen : profile.dishes)
    save(profile)
    balance.textContent = money(profile.wallet.balance)
  }
  frame.dataset[job + 'Progress'] = JSON.stringify(kitchen ? profile.kitchen : profile.dishes)
  frame.addEventListener(job + '-start', () => { active = true; credited = 0 })
  if (kitchen) {
    frame.addEventListener('kitchen-pay', event => {
      if (!active || !frame.isConnected) return
      const { earned, progress } = (event as CustomEvent<{ earned: number; progress: KitchenProgress }>).detail
      if (!Number.isSafeInteger(earned) || earned <= credited) return
      creditPay(profile.wallet, earned - credited)
      credited = earned
      profile.kitchen = readKitchen(progress)
      persist()
    })
    frame.addEventListener('kitchen-finish', event => {
      if (!active || !frame.isConnected) return
      active = false
      profile.kitchen = readKitchen((event as CustomEvent<{ progress: KitchenProgress }>).detail.progress)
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
    if (active && !confirm(kitchen ? 'Leave the kitchen? You keep pay for every finished dish.' : 'Leave this shift? You won’t earn pay for this round.')) return
    void sounds?.close()
    next()
  }
  root.querySelector<HTMLButtonElement>('.jobs')!.onclick = () => leave(jobs)
  root.querySelector<HTMLButtonElement>('.home-link')!.onclick = () => leave(home)
  frame.srcdoc = documents[job]
}
