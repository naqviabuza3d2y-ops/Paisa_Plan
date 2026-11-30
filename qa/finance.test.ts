import assert from 'node:assert/strict'
import test from 'node:test'
import { breakdown, budgetProgress, getAlerts, monthlyTotals, readAmount, seed, shares, TODAY, weeklySpending } from '../src/finance.ts'

test('dashboard and report totals derive from the same seeded entries', () => {
  const demo = seed()
  const result = monthlyTotals(demo)
  assert.equal(result.balance, 2500000)
  assert.equal(result.remaining, 1250000)
  assert.equal(breakdown(demo).reduce((sum, category) => sum + category.amount, 0), result.spent)
  assert.equal(weeklySpending(demo).at(-1)?.date, TODAY)
})

test('adding one lunch crosses the Food threshold and removing it withdraws the alert', () => {
  const demo = seed()
  assert.equal(budgetProgress(demo, demo.budgets[0]).status, 'on-track')
  demo.entries.push({ id: 'test-lunch', title: 'Campus lunch', kind: 'expense', amount: 35000, category: 'food', date: TODAY })
  assert.equal(monthlyTotals(demo).balance, 2465000)
  assert.equal(monthlyTotals(demo).remaining, 1215000)
  assert.equal(budgetProgress(demo, demo.budgets[0]).spent, 560000)
  assert.equal(getAlerts(demo).filter(alert => alert.kind === 'budget').length, 1)
  demo.entries = demo.entries.filter(entry => entry.id !== 'test-lunch')
  assert.equal(getAlerts(demo).filter(alert => alert.kind === 'budget').length, 0)
})

test('amount parsing uses integer paisa and rejects malformed or nonpositive input', () => {
  assert.equal(readAmount('1,250.05'), 125005)
  for (const input of ['0', '-6', '1e4', '2.000', '', '12a', '123456789']) assert.equal(readAmount(input), null)
})

test('shared splits allocate every paisa', () => {
  assert.deepEqual(shares(100000, 3), [33334, 33333, 33333])
  assert.equal(shares(43, 7).reduce((sum, amount) => sum + amount, 0), 43)
})
