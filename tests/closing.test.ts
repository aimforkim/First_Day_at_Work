import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../closing-design/index.html', import.meta.url), 'utf8')
const source = html.slice(html.indexOf('const LV ='), html.indexOf('start(class extends Component'))
function fixture(level = 0) {
  let now = 0
  const events: CustomEvent[] = []
  const frameElement = {
    hasAttribute: () => true, dataset: { basePay: '10700' },
    dispatchEvent: (event: CustomEvent) => events.push(event)
  }
  const noop = () => {}
  const { Component, IT, SPOTS } = new Function('DCLogic', 'window', 'document', 'performance',
    'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', source + '\nreturn {Component, IT, SPOTS}')(
    class { props = {level}; setState() {} }, {frameElement}, {addEventListener: noop},
    {now: () => now}, noop, noop, () => ({matches:false}))
  const game = new Component({level})
  const tick = (ms: number) => { now += ms; game.loop() }
  const tap = (x: number, y: number) => game.renderVals().down({
    clientX:x, clientY:y, currentTarget:{getBoundingClientRect:()=>({width:390,left:0,top:0})}
  })
  const hunt = () => { game.begin(); tick(3000); assert.equal(game.g.mode, 'hunt') }
  const find = () => { hunt(); game.g.light = game.g.spot; tick(300); assert.equal(game.g.mode, 'attack') }
  const hit = () => {
    const [x,y,w,h] = game.ghost()
    tap(x+w/2,y+h/2)
    assert.equal(game.g.mode, 'salted')
    tick(450)
    assert.equal(game.g.mode, 'clean')
  }
  return {game, events, tick, tap, hunt, find, hit, IT, SPOTS}
}

for (const [level, huntTime, approach, salt, target, tidy] of [[0,12,4,3,3,12],[1,10,3,3,5,10],[2,8,2,2,7,8]]) {
  test('closing shift ' + level + ' uses the correct limits and awards the clue only once', () => {
    const {game, events, tick, tap, hunt, hit, IT, SPOTS} = fixture(level)
    for (const spot of SPOTS) {
      hunt()
      const g = game.g
      assert.equal(g.t,huntTime)
      assert.equal(g.salt,salt)
      g.spot = spot
      // Drag from the middle to each target, including the bottom corners.
      tap(195,390)
      const move = game.renderVals().move
      for (let y=0; y<=772; y++) {
        move({clientX:spot[0],clientY:y,currentTarget:{getBoundingClientRect:()=>({width:390,left:0,top:0})}})
        if (game.dist() < 2) break
      }
      assert.ok(game.dist() < 2)
      tick(299)
      assert.equal(g.mode,'hunt')
      game.pause()
      tick(9000)
      game.resume()
      tick(1)
      assert.equal(g.t,approach)
      tap(0,0)
      assert.equal(g.salt,salt-1)
      hit()
      assert.equal(g.t,tidy)
      assert.equal(new Set(g.messy).size,target)
      const items = game.renderVals().items
      const index = (id:string) => IT.findIndex(([key]:string[]) => key===id)
      items[IT.findIndex(([key]:string[]) => !g.messy.includes(key))].tap()
      assert.equal(game.renderVals().count,'0/'+target)
      for (const id of [...g.messy].reverse()) items[index(id)].tap()
      assert.equal(g.mode,'won')
      assert.equal(g.first,spot===SPOTS[0])
      assert.equal(game.renderVals().reward,'₩21,400')
      assert.equal(events.at(-1)?.detail.won,true)
    }
    assert.equal(events.filter(e=>e.type==='bonus-finish').length, SPOTS.length)
  })
}

test('each timeout and the last missed throw end the round without rewards', () => {
  const {game, events, hunt, find, hit, tick, tap} = fixture(2)
  hunt(); tick(8000)
  assert.equal(game.g.mode,'lost')
  find(); tick(2000)
  assert.equal(game.g.mode,'lost')
  find(); tap(0,0); tap(0,0)
  assert.equal(game.g.mode,'lost')
  find(); hit(); tick(8000)
  assert.equal(game.g.mode,'lost')
  assert.deepEqual(events.filter(e=>e.type==='bonus-finish').map(e=>e.detail.won),[false,false,false,false])
  assert.equal(game.receipt,false)
})

test('night audio follows the round, including pause, misses, cleanup and retry', () => {
  const {game, tick, tap, hit, IT} = fixture()
  const cues: string[] = []
  game.audio = {
    start: () => cues.push('music'), pause: () => cues.push('pause'), resume: () => cues.push('resume'),
    play: (name: string) => cues.push(name), stop: (name: string) => cues.push('-'+name)
  }
  game.begin()
  tick(1950)
  game.pause()
  tick(5000)
  game.resume()
  tick(1050)
  game.g.light = game.g.spot
  tick(300)
  tap(0,0)
  hit()
  for (const id of [...game.g.messy]) game.fix(IT.find(([key]:string[]) => key === id))
  game.begin()
  tick(3000)
  tick(12000)
  assert.deepEqual(cues, [
    'music','lights','pause','resume','found','ghost','salt','salt','-ghost','poof',
    'tidy','tidy','tidy','-music','-ghost','win','music','lights','-music','-ghost','fail'
  ])
})
