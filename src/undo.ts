import type { DemoData } from './finance'

type Row = { id?: string; category?: string }
const keyOf = (item: Row) => item.id ?? item.category
const collections = ['entries', 'categories', 'budgets', 'goals', 'shared', 'upcoming', 'supportMessages'] as const

// Another mockup may have edited the shared ledger since this confirmation.
function revertFields<T extends object>(current: T, before: T, after: T): T {
  const result = { ...current }
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (before[key] !== after[key] && current[key] === after[key]) result[key] = before[key]
  }
  return result
}

function revertRows<T extends Row>(current: T[], before: T[], after: T[]): T[] {
  const oldRows = new Map(before.map(row => [keyOf(row), row]))
  const newRows = new Map(after.map(row => [keyOf(row), row]))
  const rows = current.flatMap(row => {
    const key = keyOf(row)
    const oldRow = oldRows.get(key)
    const newRow = newRows.get(key)
    if (!oldRow && newRow === row) return []
    return [oldRow && newRow && oldRow !== newRow ? revertFields(row, oldRow, newRow) : row]
  })
  for (const [index, row] of before.entries()) {
    const key = keyOf(row)
    if (!newRows.has(key) && !rows.some(item => keyOf(item) === key)) rows.splice(Math.min(index, rows.length), 0, row)
  }
  return rows
}

export function undoChange(current: DemoData, before: DemoData, after: DemoData): DemoData {
  const restored = { ...current }
  for (const key of collections) {
    if (before[key] !== after[key]) Object.assign(restored, { [key]: revertRows<Row>(current[key], before[key], after[key]) })
  }
  if (before.settings !== after.settings) restored.settings = revertFields(current.settings, before.settings, after.settings)
  if (current.monthlyBudget === after.monthlyBudget) restored.monthlyBudget = before.monthlyBudget
  if (before.readAlerts !== after.readAlerts) {
    const added = after.readAlerts.filter(id => !before.readAlerts.includes(id))
    const removed = before.readAlerts.filter(id => !after.readAlerts.includes(id))
    restored.readAlerts = [...new Set([...current.readAlerts.filter(id => !added.includes(id)), ...removed])]
  }
  return restored
}
