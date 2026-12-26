import config from '../data/config.json' with { type: 'json' }
import { PhraseDeck, randomFromSeed, type Phrase, type Level, type Missed } from './phrases.ts'

export const items = ['microwave','bag','chopsticks','straw','receipt','card','mop','restock'] as const
export interface Person { id: number; character: number }
export interface Request {
  id: number; person?: Person; line: Phrase; limit: number; remaining: number
  started: boolean; wrong: boolean; paidSubtitle: boolean; automaticSubtitle: boolean; progress: number
}
export type Reaction = { kind: 'correct' | 'tick' | 'wrong' | 'timeout' | 'full' | 'boss' | 'end'; pay?: number; person?: Person; boss?: boolean }

export const starsFor = (pay: number) => config.stars.filter(cut => pay >= cut).length

export class Shift {
  left = config.shiftSeconds
  nextArrival = config.arrivals.baseByElapsed[0][1]
  locked = 0
  waiting: Person[] = []
  active?: Request
  earned = 0
  served = 0
  walked = 0
  combo = 0
  bestCombo = 0
  paused = false
  readonly review = new Set<string>()
  readonly saved: Missed
  readonly events: Reaction[] = []
  readonly deck: PhraseDeck
  private random: () => number
  private bossTimes: number[]
  private customersArrived = 0
  private requestId = 0

  readonly level: Level
  constructor(seed = Date.now(), saved: Missed = {}, withBoss = true, level: Level = 1) {
    this.level = level
    this.random = randomFromSeed(seed)
    this.saved = { ...saved }
    this.deck = new PhraseDeck(this.random, saved, level)
    this.bossTimes = withBoss ? config.boss.windows.map(([a,b]) => a + this.random() * (b-a)) : []
    this.waiting.push(this.newPerson())
    this.advance()
  }

  get elapsed() { return config.shiftSeconds - this.left }
  get stars() { return starsFor(this.earned) }
  get canInput() { return !this.paused && this.left > 0 && !!this.active }
  get mood() { return this.waiting.length }
  private get rushStarted() { return this.customersArrived >= config.arrivals.rush.afterCustomers }
  private get finalMinute() { return this.left <= config.arrivals.finalMinute.startsWithSecondsLeft }
  get canSubtitle() {
    return this.canInput && !this.active!.paidSubtitle && !this.active!.automaticSubtitle && this.left > config.subtitleCostSeconds
  }

  private newPerson(): Person {
    const ahead = this.waiting.at(-1) ?? this.active?.person
    let character = Math.floor(this.random() * (ahead ? 5 : 6))
    if (ahead && character >= ahead.character) character++
    return { id: ++this.customersArrived, character }
  }

  private advance() {
    if (this.active || this.left <= 0) return
    const boss = this.bossTimes.length > 0 && this.elapsed + 1e-8 >= this.bossTimes[0]
    if (!boss && !this.waiting.length) {
      if (!this.finalMinute) {
        const idleDelay = this.rushStarted ? config.arrivals.rush.whenNobodyLeft : config.arrivals.whenNobodyLeft
        this.nextArrival = Math.min(this.nextArrival, idleDelay)
      }
      return
    }
    if (boss) {
      this.bossTimes.shift()
      this.events.push({kind:'boss'})
    }
    const limit = boss ? config.boss.answerSeconds : config.patienceSeconds
    this.active = {
      id: ++this.requestId, person: boss ? undefined : this.waiting.shift(),
      line: this.deck.next(boss), limit, remaining: limit, started: false,
      wrong: false, paidSubtitle: false, automaticSubtitle: false, progress: 0
    }
  }

  voiceEnded(id: number, missing = false) {
    if (!this.canInput || this.active!.id !== id) return
    this.active!.started = true
    if (missing) this.active!.automaticSubtitle = true
  }

  setTimeLeft(seconds: number) {
    const enteringFinalMinute = !this.finalMinute && seconds <= config.arrivals.finalMinute.startsWithSecondsLeft
    this.left = seconds
    if (enteringFinalMinute && this.nextArrival > 1e-8) {
      this.nextArrival = config.arrivals.finalMinute.intervalSeconds
    }
  }

  subtitle() {
    if (!this.canSubtitle) return
    const r = this.active!
    r.paidSubtitle = true
    this.setTimeLeft(this.left - config.subtitleCostSeconds)
    this.markMiss(r)
  }

  private markMiss(r: Request) {
    this.saved[r.line.id] = 0
    this.review.add(r.line.id)
    this.deck.missed(r.line)
  }

  tap(item: string) {
    const r = this.active
    if (!this.canInput || !r || this.locked > 0) return
    if (item !== r.line.answer[r.progress]) {
      r.wrong = true
      this.combo = 0
      this.markMiss(r)
      this.locked = config.wrongTapLockSeconds
      this.events.push({kind:'wrong'})
    } else if (++r.progress === r.line.answer.length) {
      this.finish(true)
    } else {
      this.events.push({kind:'tick'})
    }
  }

  private finish(success: boolean) {
    const r = this.active!
    let pay = 0
    if (!success) {
      this.markMiss(r)
      this.combo = 0
      if (r.person) this.walked++
    } else {
      if (!r.wrong && !r.paidSubtitle && r.line.id in this.saved) {
        if (++this.saved[r.line.id] >= 2) delete this.saved[r.line.id]
      }
      if (r.person) {
        this.served++
        if (!r.wrong) this.combo++
        this.bestCombo = Math.max(this.bestCombo, this.combo)
        pay = r.line.answer.length === 1 ? config.pay.oneItem : config.pay.twoItems
        if (r.limit-r.remaining <= config.pay.speedTipWithinSeconds + 1e-8) pay += config.pay.speedTip
        pay += Math.min(config.pay.comboMax, Math.max(0, this.combo-1) * config.pay.comboStep)
      } else pay = config.boss.bonus
      this.earned += pay
    }
    this.events.push({kind:success ? 'correct' : 'timeout', pay, person:r.person, boss:!r.person})
    this.active = undefined
    this.advance()
  }

  private arrive() {
    const person = this.newPerson()
    if (this.waiting.length >= config.maxWaiting) {
      this.walked++
      this.events.push({kind:'full', person})
    } else this.waiting.push(person)
    this.advance()
    if (this.finalMinute) {
      this.nextArrival = config.arrivals.finalMinute.intervalSeconds
      return
    }
    let base = config.arrivals.baseByElapsed[0][1]
    for (const [at, seconds] of config.arrivals.baseByElapsed) if (this.elapsed >= at) base = seconds
    if (this.rushStarted) base -= config.arrivals.rush.secondsSooner
    this.nextArrival = Math.max(config.arrivals.minimum, base - config.arrivals.minusPerPersonBeyondFirst * Math.max(0,this.waiting.length-1))
  }

  tick(seconds: number) {
    if (this.paused) return
    const epsilon = 1e-8
    while (seconds > epsilon && this.left > 0) {
      const r = this.active
      const untilBoss = !r && this.bossTimes.length ? Math.max(0,this.bossTimes[0]-this.elapsed) : Infinity
      const untilFinalMinute = this.finalMinute ? Infinity : this.left - config.arrivals.finalMinute.startsWithSecondsLeft
      const dt = Math.min(seconds,this.left,this.nextArrival,r?.started ? r.remaining : Infinity,untilBoss,untilFinalMinute)
      this.nextArrival -= dt
      this.setTimeLeft(Math.max(0,this.left-dt))
      this.locked = Math.max(0,this.locked-dt)
      if (this.locked < epsilon) this.locked = 0
      if (r?.started) r.remaining -= dt
      seconds -= dt
      if (this.left < epsilon) {
        this.left = 0
        this.active = undefined
        this.events.push({kind:'end'})
        break
      }
      if (r?.started && r.remaining <= epsilon) this.finish(false)
      this.advance()
      if (this.nextArrival <= epsilon) this.arrive()
    }
  }
}
