import { money, sprite } from './shift.ts'
import { levels, type Level } from '../game/phrases.ts'
import { starsFor } from '../game/shift.ts'

const labels = [
  ['Beginner','Basic requests'],
  ['Elementary','Daily expressions'],
  ['Intermediate','Listen for context'],
  ['Advanced','Tricky requests']
]

export function title(stage: HTMLElement, scores: number[], start: (level: Level) => void, help: () => void, back: () => void) {
  stage.innerHTML = `<div class="shop-stripe"></div>
    <h1 class="store-sign">First Day <small>AT WORK</small></h1>
    <div class="scene welcome">${sprite({id:0,character:0},0,0)}</div>
    <section class="selector">
      <h2>Select your level</h2>
      ${levels.map((level,i)=>{
        const stars=starsFor(scores[i])
        return `<button class="key level" data-level="${level}">
          <span class="badge">LV<strong>${level}</strong></span>
          <span>${labels[i][0]}<small>${labels[i][1]}</small></span>
          <span class="record"><span class="stars" role="img" aria-label="${stars} out of 3 stars">${[1,2,3].map(n=>`<i class="${n<=stars?'filled':''}"></i>`).join('')}</span>
          <small>${scores[i] ? money(scores[i]) : '—'}</small></span>
        </button>`
      }).join('')}
      <div class="result-actions"><button class="key" id="jobs">Workplaces</button><button class="key primary" id="help">How to play</button></div>
    </section>`
  levels.forEach(level=>{
    stage.querySelector<HTMLButtonElement>(`[data-level="${level}"]`)!.onclick=()=>start(level)
  })
  stage.querySelector<HTMLButtonElement>('#help')!.onclick = help
  stage.querySelector<HTMLButtonElement>('#jobs')!.onclick = back
}
