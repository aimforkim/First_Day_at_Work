import { Shift } from '../game/shift.ts'
import { phrases, type Phrase } from '../game/phrases.ts'
import { noVoice } from '../audio.ts'
import { money } from './shift.ts'

export function results(stage: HTMLElement, g: Shift, canPlay: (p: Phrase) => boolean, again: () => void, levels: () => void, home: () => void, play: (p: Phrase, label: HTMLButtonElement) => void) {
  const review = phrases.filter(p=>g.review.has(p.id))
  stage.innerHTML = `<div class="overlay"><section class="receipt panel">
    <h1>${g.stars>=2 ? 'Shift cleared!' : 'Shift over'}</h1>
    <div class="stars" aria-label="${g.stars} out of 3 stars">${[1,2,3].map(n=>`<i class="${n<=g.stars?'filled':''}"></i>`).join('')}</div>
    <dl><div class="total"><dt>Earned</dt><dd>${money(g.earned)}</dd></div>
    <div><dt>Customers served</dt><dd>${g.served}</dd></div><div><dt>Walked out</dt><dd>${g.walked}</dd></div><div><dt>Best combo</dt><dd>${g.bestCombo}</dd></div></dl>
    <h2>Phrases to review</h2><div class="review-list">${review.length ? review.map(p=>`<article><div><p lang="ko">${p.ko}</p><p class="small">${p.en}</p></div><button class="key play-line" data-id="${p.id}" aria-label="Play phrase ${p.id}">Play</button></article>`).join('') : '<p class="small">No missed phrases.</p>'}</div>
    <p class="small voice-note" ${review.some(p=>!canPlay(p)) ? '' : 'hidden'}>${noVoice}</p>
    <div class="result-actions"><button class="key primary again"><span lang="ko">다시 하기</span><span lang="en">Retry Lv.${g.level}</span></button><button class="key levels"><span lang="ko">난이도 고르기</span><span lang="en">Choose difficulty</span></button></div>
    <button class="key home-link">Home</button></section></div>`
  stage.querySelector<HTMLButtonElement>('.home-link')!.onclick=home
  stage.querySelector<HTMLButtonElement>('.levels')!.onclick=levels
  stage.querySelector<HTMLButtonElement>('.again')!.onclick=again
  stage.querySelectorAll<HTMLButtonElement>('.play-line').forEach(b=>{
    const phrase = review.find(p=>p.id===b.dataset.id)!
    b.disabled=!canPlay(phrase)
    b.dataset.missing=String(b.disabled)
    b.onclick=()=>play(phrase,b)
  })
}
