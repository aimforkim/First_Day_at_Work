export const bills = [
  { id: 'rent', ko: '월세', en: 'Rent', amount: 60000, days: 9 },
  { id: 'power', ko: '전기요금', en: 'Electricity', amount: 12000, days: 5 },
  { id: 'phone', ko: '통신비', en: 'Phone', amount: 15000, days: 2 }
] as const
export type Bill = typeof bills[number]
export interface Wallet { balance: number; paid: Bill['id'][] }

export function creditPay(wallet: Wallet, amount: number) {
  if (Number.isSafeInteger(amount) && amount > 0 && Number.isSafeInteger(wallet.balance + amount)) {
    wallet.balance += amount
  }
}

export function readWallet(raw?: Partial<Wallet>): Wallet {
  const balance = raw?.balance
  return {
    balance: typeof balance === 'number' && Number.isSafeInteger(balance) && balance >= 0 ? balance : 32100,
    paid: bills.map(b=>b.id).filter(id=>Array.isArray(raw?.paid) && raw.paid.includes(id))
  }
}

export function payBill(wallet: Wallet, bill: Bill) {
  if (wallet.paid.includes(bill.id) || wallet.balance < bill.amount) return false
  wallet.balance -= bill.amount
  wallet.paid.push(bill.id)
  return true
}

export function billSummary(wallet: Wallet) {
  const total = bills.reduce((n,b)=>n+b.amount,0)
  const remaining = bills.reduce((n,b)=>wallet.paid.includes(b.id) ? n : n+b.amount,0)
  const gap = Math.max(0, remaining-wallet.balance)
  return {remaining, gap, percent: Math.round((total-gap)*100/total)}
}
