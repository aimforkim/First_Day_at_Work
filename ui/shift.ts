import layout from '../art/people.json'
import { Shift, items, type Person, type Reaction } from '../game/shift.ts'
import { noVoice } from '../audio.ts'

const assets = import.meta.glob('../art/*.png', { eager: true, query:'?url', import:'default' }) as Record<string,string>
export const art = (name: string) => assets['../art/'+name+'.png']
export const money = (n: number) => '₩'+n.toLocaleString('en-US')
export const time = (n: number) => Math.floor(Math.ceil(n)/60)+':'+String(Math.ceil(n)%60).padStart(2,'0')
export function sprite(person: Person, index: number, mood: number) {
  const slot = Object.values(layout)[index]
  const w = slot.cellW*3, h = slot.cellH*3
  return `<i aria-hidden="true" class="person slot${index}" data-person="${person.id}" style="left:${slot.x*3}px;top:${slot.y*3}px;width:${w}px;height:${h}px;background-image:url('${art('people-slot'+index)}');background-position:${-mood*w}px ${-person.character*h}px;background-size:${w*6}px ${h*6}px"></i>`
}

interface Actions {
  tap: (item: string) => void
  repeat: () => void
  subtitle: () => void
  pause: () => void
  jump: () => void
}

const setText = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text }

export function shiftView(stage: HTMLElement, actions: Actions, debug: boolean) {
  stage.innerHTML = `<div id="shift">
  <header class="hud"><button class="clock-button" aria-label="Pause shift">TIME LEFT <span aria-hidden="true">Ⅱ</span><strong id="clock"></strong></button><div>IN LINE<strong id="count"></strong></div><div>EARNED<strong id="pay"></strong></div></header>
  <div class="scene"><div id="people"></div><img id="lunch" src="${art('lunchbox')}" alt=""><div id="reactions"></div>
    <div id="boss" hidden><img src="${art('boss-waiting')}" alt=""><span id="boss-time"></span></div></div>
  <div id="notice" hidden>${noVoice}</div>
  <section class="bubble"><div class="sound-row"><i class="speaker" aria-hidden="true"></i><span class="wave" aria-hidden="true">${[3,6,4,9,3,7,4,5,2,8,4,2,3].map(h=>`<i style="height:${h*3}px"></i>`).join('')}</span><div class="patience" role="meter" aria-label="Patience" aria-valuemin="0" aria-valuemax="10">${'<i></i>'.repeat(10)}</div></div><div id="line"></div></section>
  <div class="objects">${items.map(id=>`<button data-item="${id}"><img src="${art('item-'+id)}" alt="">${id[0].toUpperCase()+id.slice(1)}</button>`).join('')}</div>
  <footer class="actions"><button class="key" id="repeat">Repeat</button><button class="key primary" id="sub">Subtitles <span>-5s</span></button></footer>
  ${debug ? '<aside class="debug"><output></output><button class="key">Jump to 0:30</button></aside>' : ''}</div>`
  const get = <T extends HTMLElement = HTMLElement>(id: string) => stage.querySelector<T>('#'+id)!
  const buttons = [...stage.querySelectorAll<HTMLButtonElement>('[data-item]')]
  buttons.forEach(b => b.onclick = () => actions.tap(b.dataset.item!))
  const repeat = get<HTMLButtonElement>('repeat'), sub = get<HTMLButtonElement>('sub')
  repeat.onclick=actions.repeat; sub.onclick=actions.subtitle
  stage.querySelector<HTMLButtonElement>('.clock-button')!.onclick=actions.pause
  if (debug) stage.querySelector<HTMLButtonElement>('.debug button')!.onclick=actions.jump
  const blocks = [...stage.querySelectorAll<HTMLElement>('.patience i')]
  let peopleKey = ''
  let slots = new Map<number,number>()
  let lastBlocks = -1
  const remember = new Map<HTMLElement,number>()

  function reaction(event: Reaction, g: Shift) {
    const graphic = document.createElement('div')
    graphic.className = 'feedback '+event.kind
    if (event.kind === 'correct' || event.kind === 'timeout') {
      if (event.boss) graphic.innerHTML = `<img class="boss-reaction" src="${art(event.kind==='correct'?'boss-pleased':'boss-furious')}" alt="">`
      else if (event.person) graphic.innerHTML = sprite(event.person,0,g.mood)
      graphic.insertAdjacentHTML('beforeend',`<b>${event.pay ? '+'+money(event.pay) : event.boss ? 'Time up' : 'Walked out'}</b>`)
    } else if (event.kind === 'full' && event.person) {
      graphic.innerHTML = sprite(event.person,5,5)+'<b>Walked out</b>'
    } else if (event.kind === 'wrong') graphic.innerHTML='<b>Wrong object</b>'
    else if (event.kind === 'tick') graphic.innerHTML='<b>1 of 2</b>'
    else return
    get('reactions').append(graphic)
    remember.set(graphic,g.elapsed)
  }

  return (g: Shift, missing: boolean, speaking: boolean, events: Reaction[], needsTap: boolean) => {
    const r = g.active
    setText(get('clock'),time(g.left))
    get('clock').classList.toggle('low',g.left <= 30)
    setText(get('count'),String(g.waiting.length))
    setText(get('pay'),money(g.earned))
    get('notice').hidden = !missing && !needsTap
    setText(get('notice'),needsTap ? 'Tap Repeat to hear this line.' : noVoice)
    const people = [r?.person,...g.waiting]
    const key = people.map(p=>p?.id).join(',')+'-'+g.mood
    if (key !== peopleKey) {
      const nextSlots = new Map<number,number>()
      get('people').innerHTML = people.map((p,i)=>{
        if (!p) return ''
        nextSlots.set(p.id,i)
        return sprite(p,i,g.mood)
      }).reverse().join('')
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const sheets = Object.values(layout)
        for (const [id,newSlot] of nextSlots) {
          const old = slots.get(id)
          if (old === undefined || old === newSlot) continue
          const dx = (sheets[old].x-sheets[newSlot].x)*3, dy = (sheets[old].y-sheets[newSlot].y)*3
          const node = stage.querySelector<HTMLElement>(`[data-person="${id}"]`)!
          node.style.setProperty('--dx',dx+'px'); node.style.setProperty('--dy',dy+'px')
          node.classList.add('slide')
        }
      }
      slots = nextSlots
      peopleKey = key
    }
    get('shift').classList.toggle('speaking',speaking)
    get('shift').classList.toggle('locked',g.locked>0)
    get('lunch').hidden = !r?.person
    const boss = !!r && !r.person
    get('boss').hidden = !boss
    if (boss) setText(get('boss-time'),'BOSS '+Math.ceil(r!.remaining)+'s')
    stage.querySelector('.bubble')!.classList.toggle('boss-line',boss)
    const line = get('line')
    const subtitle = r && (r.paidSubtitle || r.automaticSubtitle)
    setText(line,subtitle ? r.line.en : r ? 'Listen...' : 'Waiting...')
    line.classList.toggle('subtitle', Boolean(subtitle))
    const full = r ? Math.ceil(10*r.remaining/r.limit) : 0
    if (lastBlocks !== full) {
      blocks.forEach((b,i) => b.style.background = i>=full ? '' : full>6 ? '#5eab8c' : full>3 ? '#edb748' : '#df593c')
      stage.querySelector('.patience')!.setAttribute('aria-valuenow',String(full))
      lastBlocks = full
    }
    buttons.forEach(b=>b.disabled = !g.canInput || g.locked > 0)
    repeat.disabled = !g.canInput || speaking || missing
    sub.disabled = !g.canSubtitle
    setText(sub.querySelector('span')!,missing || r?.automaticSubtitle ? 'Free' : '-5s')
    events.forEach(event=>reaction(event,g))
    for (const [el,at] of remember) if (g.elapsed-at > .65) { el.remove(); remember.delete(el) }
    if (debug) setText(stage.querySelector('output')!,`Elapsed ${g.elapsed.toFixed(1)}s · Arrival ${g.nextArrival.toFixed(1)}s · ${r?.line.answer.join(' → ') ?? 'Waiting'}`)
  }
}
