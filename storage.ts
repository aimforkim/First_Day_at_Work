import { levels, phrases, type Missed } from './game/phrases.ts'
import { readWallet, type Wallet } from './game/wallet.ts'

const key = 'first-day.v1'
export interface DishProgress { best: number[]; clear: boolean[]; taught: boolean }
export interface ServiceProgress { best: number[]; clear: boolean[]; hints: string[] }
export interface Save { receipt: boolean; wallet: Wallet; kitchen: ServiceProgress; orders: ServiceProgress; dishes: DishProgress; scores: number[]; played: number; best: number; taught: boolean; missed: Missed }
const empty = (): Save => ({receipt:false, wallet:readWallet(), kitchen:readService('kitchen'), orders:readService('orders'), dishes:readDishes(), scores:levels.map(()=>0), played:0, best:0, taught:false, missed:{}})
const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0

function readDishes(raw?: Partial<DishProgress>): DishProgress {
  return {
    best: [0,1,2].map(i=>count(raw?.best?.[i])),
    clear: [0,1,2].map(i=>raw?.clear?.[i]===true),
    taught: raw?.taught===true
  }
}

const hintNames = { kitchen: ['one','pair','chain'], orders: ['food','number','enter','place','pay'] }

export function readService(job: keyof typeof hintNames, raw?: Partial<ServiceProgress>): ServiceProgress {
  const { best, clear } = readDishes(raw)
  const hints = hintNames[job].filter(hint => Array.isArray(raw?.hints) && raw.hints.includes(hint))
  return { best, clear, hints }
}

export function load(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    const missed: Missed = {}
    for (const {id} of phrases) if (raw.missed?.[id] === 0 || raw.missed?.[id] === 1) missed[id] = raw.missed[id]
    return {receipt:raw.receipt === true, wallet:readWallet(raw.wallet), kitchen:readService('kitchen',raw.kitchen), orders:readService('orders',raw.orders), dishes:readDishes(raw.dishes), scores:levels.map((_,i)=>count(raw.scores?.[i])), played:count(raw.played), best:count(raw.best), taught:raw.taught === true, missed}
  } catch { return empty() }
}
export function save(data: Save) {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* Keep playing with the in-memory save. */ }
}
