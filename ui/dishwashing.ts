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
    if (!active || confirm('Leave this shift? You won’t earn pay for this round.')) next()
  }
  root.querySelector<HTMLButtonElement>('.jobs')!.onclick=()=>leave(jobs)
  root.querySelector<HTMLButtonElement>('.home-link')!.onclick=()=>leave(home)
  frame.srcdoc=documentText
}
