export function paused(stage: HTMLElement, resume: () => void, quit: () => void) {
  const dialog = document.createElement('div')
  dialog.className='overlay pause-screen'
  dialog.innerHTML = '<section class="panel" role="dialog" aria-modal="true" aria-labelledby="pause-title"><h1 id="pause-title">Paused</h1><button class="key primary">Resume</button><button class="key">Quit</button></section>'
  stage.append(dialog)
  const [yes,no] = dialog.querySelectorAll('button')
  yes.onclick=resume; no.onclick=quit
  yes.focus()
}
