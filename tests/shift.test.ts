import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Shift, items } from '../game/shift.ts'
import { phrases, PhraseDeck, randomFromSeed } from '../game/phrases.ts'

test('all 48 lines require the exact ordered taps, and wrong taps retain progress', () => {
  assert.equal(phrases.length,48)
  for (const line of phrases) {
    for (const [index, expected] of line.answer.entries()) {
      for (const item of items) {
        const g = new Shift(1)
        const r = g.active!
        r.line = line
        for (const prefix of line.answer.slice(0,index)) g.tap(prefix)
        g.tap(item)
        if (item === expected) {
          assert.equal(r.progress,index+1)
          assert.equal(g.earned > 0,index+1 === line.answer.length)
        } else {
          assert.equal(r.progress,index)
          assert.equal(g.locked,1.5)
          g.tap(expected)
          assert.equal(r.progress,index)
          g.tick(1.5)
          g.tap(expected)
          assert.equal(r.progress,index+1)
        }
      }
    }
  }
})

test('subtitles affect only shift time once; fallback is free', () => {
  const g = new Shift(2)
  g.voiceEnded(g.active!.id)
  g.tick(3)
  const {remaining} = g.active!
  const arrival = g.nextArrival
  g.subtitle(); g.subtitle()
  assert.equal(g.left,112)
  assert.equal(g.nextArrival,arrival)
  assert.equal(g.active!.remaining,remaining)
  const f = new Shift(2)
  f.voiceEnded(f.active!.id,true); f.subtitle()
  assert.equal(f.left,120)
  assert.equal(f.review.size,0)
  g.active!.paidSubtitle = false; g.left = 5
  assert.equal(g.canSubtitle,false)
})

test('queue caps at five, records overflow, and shrinks one mood at a time', () => {
  const g = new Shift(3,{},false)
  for (let i=1;i<=6;i++) {
    g.tick(g.nextArrival)
    assert.equal(g.mood,Math.min(5,i))
  }
  assert.equal(g.walked,1)
  const people = [g.active!.person!,...g.waiting]
  for (let i=1;i<people.length;i++) assert.notEqual(people[i-1].character,people[i].character)
  for (let i=5;i>0;i--) {
    const next = g.waiting[0]
    g.active!.line.answer.forEach(item=>g.tap(item))
    assert.equal(g.active!.person,next)
    assert.equal(g.mood,i-1)
  }
})

test('opening empty counter refills within two seconds; pause freezes every game timer', () => {
  const g = new Shift(4)
  g.tap(g.active!.line.answer[0])
  g.tick(1.99); assert.equal(g.active,undefined)
  g.tick(.01); assert.ok(g.active)
  g.voiceEnded(g.active.id); g.tap('invalid')
  g.paused = true
  const before = JSON.stringify(g)
  g.tick(100); g.tap('bag'); g.subtitle()
  assert.equal(JSON.stringify(g),before)
})

test('two bosses wait for customer completion, pay exactly 1000 and preserve combo', () => {
  const g = new Shift(5)
  const first = g.active!
  g.tick(45)
  assert.equal(g.active,first)
  g.tap(first.line.answer[0])
  assert.equal(g.active!.line.boss,true)
  const combo = g.combo
  const earned = g.earned
  g.tap(g.active!.line.answer[0])
  assert.equal(g.earned,earned+1000); assert.equal(g.combo,combo)
  g.tick(40)
  g.active!.line.answer.forEach(item=>g.tap(item))
  assert.equal(g.active!.line.boss,true)
  g.voiceEnded(g.active!.id); g.tick(10)
  assert.equal(g.combo,0)
  assert.equal(g.events.filter(e=>e.kind==='boss').length,2)
})

test('missed line returns after three requests and is scheduled only once', () => {
  const deck = new PhraseDeck(randomFromSeed(1))
  const first = deck.next()
  deck.missed(first)
  for (let i=0;i<3;i++) assert.notEqual(deck.next().id,first.id)
  assert.equal(deck.next().id,first.id)
  deck.missed(first)
  for (let i=0;i<5;i++) assert.notEqual(deck.next().id,first.id)
})

test('unfinished request earns nothing at the 120 second boundary', () => {
  const g = new Shift(4)
  g.tick(119.99)
  assert.ok(g.active)
  g.tick(.01)
  assert.equal(g.left,0); assert.equal(g.active,undefined); assert.equal(g.earned,0)
})

test('speed, clean combos, tips and stars use the configured thresholds', () => {
  const g = new Shift(42,{},false)
  const serve = () => {
    if (!g.active) g.tick(g.nextArrival)
    g.active!.line.answer.forEach(i=>g.tap(i))
  }
  const pays = []
  for (let i=0;i<8;i++) {
    const before=g.earned
    serve()
    pays.push(g.earned-before)
  }
  assert.deepEqual(pays,[1100,1200,1300,1400,1500,1600,1600,1600])
  assert.equal(g.bestCombo,8); assert.equal(g.stars,2)
  g.tick(g.nextArrival)
  g.voiceEnded(g.active!.id)
  g.tick(10.01)
  g.tap('invalid'); g.tick(1.5)
  const before=g.earned
  serve()
  assert.equal(g.earned-before,800); assert.equal(g.combo,0)
  for (const [pay,stars] of [[4999,0],[5000,1],[10699,1],[10700,2],[17999,2],[18000,3]]) {
    g.earned=pay; assert.equal(g.stars,stars)
  }
})

test('seeded shifts replay; saved lines have triple weight and clear after two clean answers', () => {
  const trace = (seed: number) => {
    const deck=new PhraseDeck(randomFromSeed(seed),{p01:0},2)
    return Array.from({length:120},()=>deck.next().id)
  }
  assert.deepEqual(trace(23),trace(23))
  assert.notDeepEqual(trace(23),trace(24))
  let normal=0, weighted=0
  for (let seed=1;seed<=6000;seed++) {
    const normalDeck=new PhraseDeck(randomFromSeed(seed),{},2)
    const savedDeck=new PhraseDeck(randomFromSeed(seed),{p01:0},2)
    if(normalDeck.next().id==='p01') normal++
    if(savedDeck.next().id==='p01') weighted++
  }
  // Three copies in a pool of 12 vs one copy in a pool of 10.
  assert.ok(weighted/normal>2.4 && weighted/normal<2.6)
  const g=new Shift(1,{p01:0},false,2)
  for(let i=0;i<2;i++){
    if(!g.active)g.tick(g.nextArrival)
    g.active!.line=phrases[0]
    g.tap('microwave')
    assert.equal(g.saved.p01,i===0 ? 1 : undefined)
  }
})

test('boss timeouts start only after speech and arrivals continue during a boss request', () => {
  const g=new Shift(8)
  g.tick(45)
  g.tap(g.active!.line.answer[0])
  const boss=g.active!
  const waiting=g.waiting.length
  g.tick(g.nextArrival)
  assert.equal(g.waiting.length,waiting+1)
  assert.equal(boss.remaining,10)
  g.voiceEnded(boss.id); g.tick(4); g.voiceEnded(boss.id)
  assert.equal(boss.remaining,6)
  g.tick(6)
  assert.notEqual(g.active?.id,boss.id)
})

test('opening rush follows the original schedule until the clock reaches one minute', () => {
  const g = new Shift(3,{},false)
  for (const [elapsed,delay] of [[15,15],[30,8],[38,6],[44,6],[50,6],[56,6]]) {
    g.tick(g.nextArrival)
    assert.equal(g.elapsed,elapsed)
    assert.equal(g.nextArrival,delay)
  }
  g.tick(4)
  assert.equal(g.left,60)
  assert.equal(g.nextArrival,3)
  const walked=g.walked
  for (let i=1;i<=19;i++) {
    g.tick(3)
    assert.equal(g.left,60-3*i)
    assert.equal(g.nextArrival,3)
    assert.equal(g.walked,walked+i)
  }
  g.tick(3)
  assert.equal(g.left,0)
  assert.equal(g.walked,walked+19)
})

test('clearing the counter shortens the opening gaps but preserves the final-minute cadence', () => {
  const g = new Shift(3,{},false)
  for (const delay of [2,2,1,1]) {
    g.active!.line.answer.forEach(item=>g.tap(item))
    assert.equal(g.nextArrival,delay)
    g.tick(delay)
  }
  g.setTimeLeft(60)
  for (let i=0;i<4;i++) {
    g.tick(.25)
    g.active!.line.answer.forEach(item=>g.tap(item))
    assert.equal(g.active,undefined)
    assert.equal(g.nextArrival,2.75)
    g.tick(2.75)
    assert.ok(g.active)
  }
})

test('a subtitle crossing 1:00 starts the new cadence without spawning an arrival', () => {
  const g=new Shift(9,{},false)
  g.setTimeLeft(63)
  g.subtitle()
  assert.equal(g.left,58)
  assert.equal(g.waiting.length,0)
  assert.equal(g.nextArrival,3)
  g.tick(3)
  assert.equal(g.waiting.length,1)
})

test('each level keeps ten customers and two distinct boss visits across the shift', () => {
  assert.equal(new Set(phrases.map(p=>p.id)).size,48)
  for (const level of [1,2,3,4] as const) {
    const pool=phrases.filter(p=>p.level===level)
    assert.equal(pool.filter(p=>!p.boss).length,10)
    assert.equal(pool.filter(p=>p.boss).length,2)
    const deck=new PhraseDeck(randomFromSeed(4),{p01:0,b01:1},level)
    const bosses=new Set<string>()
    for(let i=0;i<120;i++){
      const boss=i===40 || i===80
      const line=deck.next(boss)
      assert.equal(line.level,level)
      assert.equal(line.boss,boss)
      if(boss) bosses.add(line.id)
      else if(i%5===0) deck.missed(line)
    }
    assert.equal(bosses.size,2)
  }
})
