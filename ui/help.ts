import { art } from './shift.ts'

export function help(stage: HTMLElement, missing: boolean, next: () => void) {
  stage.innerHTML = `<div class="overlay"><section class="panel help"><h1>How to play</h1>
    <img src="${art('item-bag')}" width="84" height="69" alt="">
    <p>Listen to the customer.</p><p>Tap what they need.</p>
    <p class="small">${missing ? 'Korean voice not available on this device. English subtitles are free.' : 'Stuck? Repeat is free. English subtitles cost 5 seconds.'}</p>
    <button class="key primary">Got it</button></section></div>`
  stage.querySelector('button')!.onclick = next
}
