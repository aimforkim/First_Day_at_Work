import { bills, billSummary, payBill, type Bill } from '../game/wallet.ts'
import { save, type Save } from '../storage.ts'
import { unlockRequirement, type RestaurantJob } from './restaurant.ts'
import { money } from './shift.ts'
import restaurant from '../homepage-design/art/shop-restaurant.png'
import mystery from '../homepage-design/art/shop-mystery.png'
import lock from '../homepage-design/art/lock.png'
import ghost from '../homepage-design/art/ghost.png'
import hero from '../homepage-design/art/hero-back.png'
import heroTurn from '../homepage-design/art/hero-turn.svg'
import './home.css'

export function home(root: HTMLElement, profile: Save, work: () => void) {
  const wallet=profile.wallet
  const {remaining,gap,percent}=billSummary(wallet)
  root.innerHTML=`<section class="room">
    <header><div class="hub-bar"><h1>My wallet<br><span lang="ko">지갑</span></h1>
      <strong class="balance">${money(wallet.balance)}</strong></div></header>
    <div class="room-art">
      ${bills.map(b=>`<button class="bill ${b.id}" data-bill="${b.id}">
        <strong lang="ko">${b.ko}</strong>${b.en}
        <b>${wallet.paid.includes(b.id) ? 'Paid' : money(b.amount)}</b>
      </button>`).join('')}
      <button class="room-hero" type="button" aria-label="Turn around">
        <span><img src="${hero}" alt=""><img src="${heroTurn}" alt=""><i></i><i></i></span>
      </button>
    </div>
    <footer><div class="room-actions">
      <div class="key funds"><div>Bills left <span>${money(remaining)}</span></div>
        <div class="fund-meter"><div style="width:${percent}%"></div></div>
        ${!remaining ? 'All bills paid!' : gap ? money(gap)+' still to earn' : 'You can cover every bill'}
      </div>
      <button class="key primary go"><img src="${restaurant}" alt=""><span><strong>Go to work</strong>Stages and levels</span></button>
    </div></footer>
    <div class="paid-note" role="status"></div>
  </section><dialog class="panel bill-dialog" aria-labelledby="bill-name"></dialog>`
  root.querySelector<HTMLButtonElement>('.go')!.onclick=work
  const character=root.querySelector<HTMLButtonElement>('.room-hero')!
  const frames=character.querySelector('span')!
  character.onclick=()=>{
    if (frames.getAnimations().length) return
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    // The first frame is the original back view, followed by profile, front and smile.
    const poses=reduced ? [[0,2]] : [[0,0],[.06,1],[.14,2],[.35,3],[.66,2],[.86,1],[.95,0]]
    frames.animate(poses.map(([offset,frame])=>({
      offset, transform:`translateX(${-100*frame}%)`, easing:'steps(1, end)'
    })),1600)
    if (!reduced) character.animate([
      {offset:0,transform:'none'}, {offset:.04,transform:'translateY(3px)'},
      {offset:.12,transform:'translateY(-12px)'}, {offset:.21,transform:'none'},
      {offset:.27,transform:'translateY(-3px)'}, {offset:.32,transform:'none'},
      {offset:.82,transform:'none'}, {offset:.9,transform:'translateY(-6px)'},
      {offset:1,transform:'none'}
    ],{duration:1600,easing:'linear'})
  }
  for (const bill of bills) {
    const button=root.querySelector<HTMLButtonElement>(`[data-bill="${bill.id}"]`)!
    button.onclick=()=>detail(bill,button)
  }

  function detail(b: Bill, button: HTMLButtonElement) {
    const dialog=root.querySelector<HTMLDialogElement>('dialog')!
    const paid=wallet.paid.includes(b.id)
    const after=wallet.balance-b.amount
    dialog.innerHTML=`<h2 id="bill-name" lang="ko">${b.ko}</h2>
      <p>${b.en} bill</p>
      <div><strong>${money(b.amount)}</strong>${paid ? 'Paid' : 'Due in '+b.days+' days'}</div>
      <p>${paid ? 'This bill is paid.' : after<0 ? 'You need '+money(-after)+' more.' : 'Wallet after paying '+money(after)}</p>
      ${!paid && after>=0 ? '<button class="key primary pay">Pay bill</button>' : ''}
      <button class="key close">Close</button>`
    dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close()
    const pay=dialog.querySelector<HTMLButtonElement>('.pay')
    if (pay) pay.onclick=()=>{
      if (!payBill(wallet,b)) return
      save(profile)
      dialog.close()
      home(root,profile,work)
      root.querySelector<HTMLButtonElement>(`[data-bill="${b.id}"]`)!.focus({preventScroll:true})
      const note=root.querySelector<HTMLElement>('.paid-note')!
      note.textContent='−'+money(b.amount)
      const balance=root.querySelector<HTMLElement>('.balance')!
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const start=performance.now()
      function count(now:number) {
        if (!balance.isConnected) return
        const t=Math.min(1,(now-start)/1500)
        balance.textContent=money(after+100*Math.round(b.amount*(1-t)**2/100))
        if (t<1) requestAnimationFrame(count)
      }
      count(start)
    }
    dialog.showModal()
    dialog.onclose=()=>button.focus({preventScroll:true})
  }
}

export function workplaces(root: HTMLElement, profile: Save, back:()=>void, play:(job: RestaurantJob)=>void, store:()=>void, storeOpen:boolean, restaurantOpen=false) {
  const shops=[['식당','Restaurant'],['편의점','Convenience store'],['???','Secret job'],['???','Secret job']]
  const jobs = [['dish','설거지','Dishwashing'],['kitchen','주방','Kitchen'],['orders','분식 주문 받기','Taking snack orders']] as const
  root.innerHTML=`<section class="workplaces">
    <header><div class="hub-bar"><button class="key primary home-link">Home</button>
      <h1>Workplaces</h1><strong>${money(profile.wallet.balance)}</strong></div></header>
    <div class="shops">${shops.map(([ko,en],i)=>{
      const locked=i>0 && !(i===1 && storeOpen)
      return `<button class="shop" ${locked?'disabled':''}>
        <img width="84" height="69" src="${i===0?restaurant:mystery}" alt="">
        <strong lang="ko">${ko}</strong>Stage ${i+1}<br>${en}
        ${locked?`<img class="lock" src="${lock}" alt="Locked">`:''}
      </button>`
    }).join('')}</div>
    <div class="job-list"></div>
  </section>`
  root.querySelector<HTMLButtonElement>('.home-link')!.onclick=back
  const cards=root.querySelectorAll<HTMLButtonElement>('.shop')
  const list=root.querySelector<HTMLElement>('.job-list')!
  function showJobs(open:boolean) {
    cards[0].setAttribute('aria-expanded',String(open))
    if (!open) {
      list.innerHTML=`<h2>How to play</h2><ol>
        <li><strong>Pick a workplace</strong>Tap a shop above to see its levels.</li>
        <li><strong>Choose a level</strong>Learn the Korean used on the job.</li>
        <li><strong>Earn your pay</strong>Use it to pay the bills at home.</li>
      </ol>`
      return
    }
    const bonusLocked = !!unlockRequirement(profile, 'bonus')
    list.innerHTML=`<h2><span lang="ko">식당</span> Restaurant</h2>
      ${jobs.map(([job,ko,en],i)=>{
        const requirement = unlockRequirement(profile, job)
        return `<button class="job key" ${requirement ? 'disabled' : ''}>
        <span class="badge">LV<strong>${i+1}</strong></span>
        <span><strong lang="ko">${ko}</strong>${en}</span>
        <b>${requirement || 'Play'}</b>
      </button>`}).join('')}
      <button class="job key bonus" ${bonusLocked ? 'disabled' : ''}><img src="${ghost}" alt="" width="42">
        <span><strong>${bonusLocked ? 'Bonus: ???' : '야간 알바 · 식당 마감'}</strong>${bonusLocked ? 'Clear Snack Orders · Intermediate' : 'Closing shift · 2x pay'}</span>
        <b>${bonusLocked ? '<img src="'+lock+'" width="20" alt="Locked">2x pay' : 'Play'}</b></button>`
    list.querySelectorAll<HTMLButtonElement>('button').forEach((button, i) => {
      if (!button.disabled) button.onclick = () => play(button.classList.contains('bonus') ? 'bonus' : jobs[i][0])
    })
  }
  cards[0].onclick=()=>showJobs(cards[0].getAttribute('aria-expanded')!=='true')
  if(storeOpen) cards[1].onclick=store
  showJobs(restaurantOpen)
}
