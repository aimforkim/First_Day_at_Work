import { art } from './shift.ts'

export function help(stage: HTMLElement, missing: boolean, next: () => void) {
  stage.innerHTML = `<div class="overlay"><section class="panel help"><h1>How to play</h1>
    <img src="${art('item-bag')}" width="84" height="69" alt="">
    <p>Listen to the customer or boss.</p><p>Tap what they ask for.</p>
    <p class="small">When you see <span class="tap-count">Tasks 0/2</span>, tap both items in the order requested.</p>
    <p class="small">${missing ? 'Korean voice not available on this device. English subtitles are free.' : 'Repeat and Slow are free. The clock keeps running. English subtitles cost 5 seconds.'}</p>
    <p class="small">Some Korean voices are AI-generated with Supertonic 3.</p>
    <button class="key primary">Got it</button></section></div>`
  stage.querySelector('button')!.onclick = next
}
