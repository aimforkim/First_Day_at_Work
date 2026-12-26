import { levels, phrases, type Missed } from './game/phrases.ts'

const key = 'first-day.v1'
interface Save { scores: number[]; played: number; best: number; taught: boolean; missed: Missed }
const empty = (): Save => ({scores:levels.map(()=>0), played:0, best:0, taught:false, missed:{}})
const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0

export function load(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    const missed: Missed = {}
    for (const {id} of phrases) if (raw.missed?.[id] === 0 || raw.missed?.[id] === 1) missed[id] = raw.missed[id]
    return {scores:levels.map((_,i)=>count(raw.scores?.[i])), played:count(raw.played), best:count(raw.best), taught:raw.taught === true, missed}
  } catch { return empty() }
}
export function save(data: Save) {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* Keep playing with the in-memory save. */ }
}
