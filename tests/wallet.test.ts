import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bills, readWallet, payBill, billSummary, creditPay } from '../game/wallet.ts'
import {load, save} from '../storage.ts'

test('paying bills is permanent and cannot overdraw or charge twice',()=>{
  const w=readWallet()
  const [rent,power,phone]=bills
  assert.equal(w.balance,32100)
  assert.equal(billSummary(w).gap,54900)
  assert.equal(payBill(w,rent),false)
  assert.equal(payBill(w,phone),true)
  assert.equal(payBill(w,phone),false)
  assert.equal(payBill(w,power),true)
  assert.equal(w.balance,5100)
  creditPay(w,54900)
  assert.equal(payBill(w,rent),true)
  assert.deepEqual(billSummary(w),{remaining:0,gap:0,percent:100})
  assert.equal(readWallet(w).balance,0)
})

test('an existing profile keeps its records through wallet and restaurant saves',t=>{
  let value=JSON.stringify({scores:[21400,23800,18100,4800],missed:{p01:1},taught:true})
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>value,setItem:(_key:string,v:string)=>{value=v}
  }})
  t.after(()=>{
    if(previous) Object.defineProperty(globalThis,'localStorage',previous)
    else Reflect.deleteProperty(globalThis,'localStorage')
  })
  const p=load()
  assert.equal(p.wallet.balance,32100)
  payBill(p.wallet,bills[1])
  creditPay(p.wallet,7700)
  assert.equal(p.receipt,false)
  p.receipt=true
  p.dishes.best[0]=7700
  p.dishes.clear[0]=true
  save(p)
  assert.deepEqual(load(),p)
  assert.deepEqual(load().scores,[21400,23800,18100,4800])
  assert.equal(load().wallet.balance,27800)
  assert.deepEqual(load().missed,{p01:1})
})
