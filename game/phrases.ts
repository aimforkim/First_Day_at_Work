import lines from '../data/phrases.json' with { type: 'json' }

export const levels = [1,2,3,4] as const
export type Level = typeof levels[number]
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
  private readonly pool: Phrase[]
  private lastBoss?: string
  private recent: string[] = []
  private retries = new Map<string, number>()
  private scheduled = new Set<string>()
  private drawn = 0

  constructor(random: () => number, saved: Missed = {}, level: Level = 1) {
    this.pool = lines.filter(line => line.level === level)
    this.random = random
    this.weights = { ...saved }
  }

  missed(line: Phrase) {
    if (!line.boss && !this.scheduled.has(line.id)) {
      this.scheduled.add(line.id)
      this.retries.set(line.id, this.drawn + 3)
    }
  }

  next(boss = false): Phrase {
    let picked: Phrase | undefined
    if (!boss) {
      for (const [id, due] of this.retries) {
        if (this.drawn < due) continue
        picked = this.pool.find(line => line.id === id)
        this.retries.delete(id)
        break
      }
    }
    if (!picked) {
      const candidates = this.pool.filter(line => boss
        ? line.boss && line.id !== this.lastBoss
        : !line.boss && !this.recent.includes(line.id) && !this.retries.has(line.id))
      const weighted = candidates.flatMap(line => line.id in this.weights ? [line, line, line] : [line])
      picked = weighted[Math.floor(this.random() * weighted.length)]
    }
    this.drawn++
    if (boss) this.lastBoss = picked.id
    this.recent = [...this.recent.slice(-4), picked.id]
    return picked
  }
}
