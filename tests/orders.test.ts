import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../orders-design/', import.meta.url)
const page = readFileSync(new URL('index.html', root), 'utf8')
const source = page.slice(page.indexOf('class Component'), page.lastIndexOf('start(Component)'))
const Orders = new Function('DCLogic', 'window', source + '\nreturn Component')(
  class { props = {} }, {}
)

test('Intermediate unlocks Night shift on payment five, including on saved games', () => {
  const restaurant = readFileSync(new URL('../ui/restaurant.ts', root), 'utf8')
  const rules = restaurant.split('export function unlockRequirement')[1].split('const titles')[0]
  const gate = new Function('profile', 'job', rules.slice(rules.indexOf('{')))
  const game = new Orders()
  game.g = game.fresh(1)
  game.speak = () => {}
  for (let i = 0; i < 5; i++) {
    assert.ok(gate({ orders: game.save }, 'bonus'))
    game.g.done = game.g.order.items
    game.g.placed = true
    game.pay(game.g.order.card)
  }
  assert.equal(gate({ orders: structuredClone(game.save) }, 'bonus'), '')
  assert.equal(game.save.clear[2], false)
})

test('Night shift doubles order pay without changing normal best scores or clears', () => {
  const frameElement = { matches: () => true, dataset: { night: 'night.png', ghost: 'ghost.png' } }
  const Night = new Function('DCLogic', 'window', source + '\nreturn Component')(
    class { props = {} }, { frameElement }
  )
  const game = new Night()
  assert.equal(game.g.mode, 'ready')
  assert.equal(game.g.left, 60)
  assert.equal(game.renderVals().share, 40)
  assert.equal(new Orders().renderVals().share, 20)
  game.speak = game.tell = () => {}
  game.g.mode = 'play'
  let expected = 0
  for (let i = 0; i < 5; i++) {
    game.g.done = game.g.order.items
    expected += game.total() * 0.4
    game.g.placed = true
    game.pay(game.g.order.card)
  }
  assert.equal(game.g.earned, expected)
  assert.deepEqual(game.save.best, [0, 0, 0])
  assert.deepEqual(game.save.clear, [false, false, false])
  assert.equal(game.renderVals().nextEnglish, 'Play again')
})

test('every order has a single speaker covering all quantities, corrections and payment', () => {
  const game = new Orders()
  const ids = Object.keys(game.MENU)
  const foods = ids.flatMap(id => [1, 2, 3, 4].map(n => [id, n]))
  const orders = foods.flatMap(a => [[a], ...foods.filter(b => b[0] !== a[0]).map(b => [a, b])])
  const used = new Set<string>()
  for (const items of orders) {
    const voice = game.speakerFor(items)
    assert.ok(voice)
    for (const [speaker, lines] of Object.entries<string[]>(game.scripts)) {
      if (!items.every(([id, n]) => lines.includes(game.MENU[id].ko + ' ' + game.MENU[id].say[n] + ' 주세요.'))) {
        assert.notEqual(voice, speaker)
        continue
      }
      game.g = game.fresh(2)
      game.g.order = { items, voice: speaker }
      const check = (text: string) => {
        for (const path of game.segments(text, speaker)) used.add(path)
      }
      game.speak = check
      for (const out of [false, true]) {
        game.g.order.out = out
        check(game.lines().join(' '))
      }
      game.where(true)
      for (const id of ids) {
        game.food(id)
        game.number(5)
        game.enter()
        game.cancel()
      }
      for (const [id, n] of items) {
        game.food(id)
        game.number(n)
        game.enter()
        if (game.g.done.length < items.length) game.where(true)
      }
      for (const out of [true, false]) {
        game.g.order.out = out
        game.where(!out)
      }
      game.where(false)
      for (const card of [true, false]) {
        game.g.order.card = card
        check(game.lines()[0])
        game.pay(!card)
      }
    }
  }
  assert.equal(used.size, 133)
  for (const path of used) {
    for (const file of [path, path.replace('audio/', 'slow/')]) {
      assert.equal(readFileSync(new URL(file, root)).toString('ascii', 8, 12), 'WAVE', file)
    }
  }
})

test('replay uses the current line without changing the order or timer', () => {
  const game = new Orders()
  game.g = game.fresh(2)
  const before = structuredClone(game.g)
  const calls: unknown[] = []
  game.speak = (...args: unknown[]) => calls.push(args)
  game.replay(1)
  game.replay(.75)
  assert.deepEqual(game.g, before)
  game.g.talk = { a: '더 있어요!' }
  game.replay(.75)
  game.g.mode = 'pause'
  game.replay(1)
  const order = game.lines().join(' ')
  assert.deepEqual(calls, [[order, 1], [order, .75], ['더 있어요!', .75]])
})

test('each Tip food, quantity and phrase plays a distinct clip before play and while paused', () => {
  const game = new Orders()
  game.draw = () => {}
  for (const level of [0, 1, 2]) {
    for (const mode of ['ready', 'pause']) {
      game.g = game.fresh(level)
      game.g.mode = 'tip'
      game.g.from = mode
      const clips = new Set<string>()
      game.hearTip = (path: string) => {
        assert.equal(readFileSync(new URL(path, root)).toString('ascii', 8, 12), 'WAVE', path)
        clips.add(path)
      }
      const view = game.renderVals()
      for (const food of view.tipFoods) food.hear()
      for (const row of view.counts) for (const word of row.words) word.hear()
      for (const phrase of view.phrases) phrase.hear()
      assert.equal(clips.size, 17 + 2 * level)
      assert.equal(game.g.mode, 'tip')
    }
  }
})
