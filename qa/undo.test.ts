import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, formatDate } from '../src/finance.ts'
import { undoChange } from '../src/undo.ts'

test('undo restores a deleted category and budget without reverting later data', () => {
  const before = seed()
  const after = { ...before, categories: before.categories.map(c => c.id === 'food' ? {...c, archived:true} : c),
    budgets: before.budgets.filter(b => b.category !== 'food') }
  const current = { ...after, goals: [], settings: {...after.settings, largerText:true} }
  const restored = undoChange(current, before, after)
  assert.equal(restored.categories.find(c => c.id === 'food')?.archived, undefined)
  assert.deepEqual(restored.budgets, before.budgets)
  assert.deepEqual(restored.entries, before.entries)
  assert.deepEqual(restored.goals, [])
  assert.equal(restored.settings.largerText, true)
})

test('undo preserves later edits to the same setting and unrelated fields', () => {
  const before = seed()
  const after = {...before, settings: {...before.settings, dateFormat: 'yyyy-mm-dd' as const}}
  const current = {...after, settings: {...after.settings, theme: 'dark' as const, dateFormat: 'mm/dd/yyyy' as const}}
  assert.deepEqual(undoChange(current, before, after).settings, current.settings)
})

test('date preferences preserve the stored calendar day', () => {
  assert.equal(formatDate('2028-02-29', 'mm/dd/yyyy'), '02/29/2028')
  assert.equal(formatDate('2028-02-29', 'dd/mm/yyyy'), '29/02/2028')
  assert.equal(formatDate('2028-02-29', 'yyyy-mm-dd'), '2028-02-29')
})
