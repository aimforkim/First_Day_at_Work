import { sprite } from './shift.ts'

export function title(stage: HTMLElement, start: () => void, help: () => void) {
  stage.innerHTML = `<div class="shop-stripe"></div>
    <h1 class="store-sign">First Day</h1>
    <div class="scene">${sprite({id:0,character:0},0,0)}</div>
    <div class="title-actions"><button class="key primary" id="start">Start shift</button><button class="key" id="help">How to play</button></div>`
  stage.querySelector<HTMLButtonElement>('#start')!.onclick = start
  stage.querySelector<HTMLButtonElement>('#help')!.onclick = help
}
