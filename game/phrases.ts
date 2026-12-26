import lines from '../data/phrases.json' with { type: 'json' }
import config from '../data/config.json' with { type: 'json' }

export type Phrase = (typeof lines)[number]
export const phrases = lines
export type Missed = Record<string, number>

export function randomFromSeed(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export class PhraseDeck {
  private readonly random: () => number
  private readonly weights: Missed
  private recent: string[] = []
  private retries = new Map<string, number>()
  private scheduled = new Set<string>()
  private drawn = 0

  constructor(random: () => number, saved: Missed = {}) {
    this.random = random
    this.weights = { ...saved }
  }

  missed(line: Phrase) {
    if (line.level !== 'boss' && !this.scheduled.has(line.id)) {
      this.scheduled.add(line.id)
      this.retries.set(line.id, this.drawn + 3)
    }
  }

  next(elapsed: number, boss = false): Phrase {
    let picked: Phrase | undefined
    if (!boss) {
      for (const [id, due] of this.retries) {
        if (this.drawn < due) continue
        picked = lines.find(line => line.id === id)
        this.retries.delete(id)
        break
      }
    }
    if (!picked) {
      const pool = lines.filter(line => (line.level === 'boss') === boss &&
        !this.recent.includes(line.id) && !this.retries.has(line.id))
      let candidates = pool
      if (!boss) {
        let levels = [1]
        for (const [start, allowed] of config.levelsByElapsed) {
          if (Number(start) <= elapsed) levels = allowed as number[]
        }
        const available = levels.filter(level => pool.some(p => p.level === level))
        const third = available.includes(3) && this.random() < config.level3ShareAfter80
        const lower = available.filter(level => level !== 3)
        const level = third || !lower.length ? 3 : lower[Math.floor(this.random() * lower.length)]
        candidates = pool.filter(line => line.level === level)
      }
      const weighted = candidates.flatMap(line => line.id in this.weights ? [line, line, line] : [line])
      picked = weighted[Math.floor(this.random() * weighted.length)]
    }
    this.drawn++
    this.recent = [...this.recent.slice(-4), picked.id]
    return picked
  }
}
