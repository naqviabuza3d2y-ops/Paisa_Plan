export const TODAY = '2026-11-23'
export const MONTH = '2026-11'
export const PREVIOUS_MONTH = '2026-10'
export const STORAGE_KEY = 'paisaplan-demo-reference-v1'

export type EntryType = 'expense' | 'income'
export type Currency = 'PKR' | 'USD' | 'GBP'
export type Category = { id: string; name: string; icon: string; color: string; tint: string; archived?: boolean }
export type Entry = { id: string; kind: EntryType; title: string; amount: number; category: string; date: string; note?: string; receipt?: string }
export type Budget = { category: string; limit: number; threshold: number }
export type Goal = { id: string; name: string; target: number; saved: number; date?: string; icon: string }
export type SharedExpense = { id: string; name: string; amount: number; people: number; date: string; settled: boolean }
export type Upcoming = { id: string; name: string; amount: number; date: string; done: boolean }
export type DateFormat = 'dd/mm/yyyy' | 'mm/dd/yyyy' | 'yyyy-mm-dd'
export type SupportMessage = { id: string; topic: string; message: string; date: string }
export type Settings = {
  highContrast: boolean; largerText: boolean; reducedMotion: boolean; spoken: boolean; alertSound: boolean; vibration: boolean;
  budgetAlerts: boolean; dueAlerts: boolean; weeklyAlerts: boolean;
  currency: Currency; theme: 'light' | 'dark'; dateFormat: DateFormat;
}
export type DemoData = {
  entries: Entry[]; categories: Category[]; budgets: Budget[]; goals: Goal[]; shared: SharedExpense[];
  upcoming: Upcoming[]; supportMessages: SupportMessage[]; settings: Settings; monthlyBudget: number; readAlerts: string[];
}
export type BudgetState = 'on-track' | 'near' | 'at' | 'over'
export type Alert = { id: string; kind: 'budget' | 'due' | 'weekly'; title: string; body: string; target?: string; time: string; unread: boolean }

const rupees = (amount: number) => Math.round(amount * 100)

const categories: Category[] = [
  { id: 'food', name: 'Food', icon: 'food', color: '#18b95c', tint: '#f0f1ef' },
  { id: 'transport', name: 'Transport', icon: 'bus', color: '#2689f1', tint: '#f0f1ef' },
  { id: 'bills', name: 'Bills', icon: 'bolt', color: '#f3a52e', tint: '#f0f1ef' },
  { id: 'other', name: 'Other', icon: 'dots', color: '#a469f4', tint: '#f0f1ef' },
  { id: 'income', name: 'Freelance', icon: 'arrow-down-left', color: '#278552', tint: '#e6f6e8' },
]

type EntrySeed = [string, string, string, number, string, EntryType?]
const transactions: EntrySeed[] = [
  ['groceries', 'Groceries', 'food', 1250, '2026-11-23'],
  ['bus', 'Bus fare', 'transport', 180, '2026-11-23'],
  ['project', 'Client project', 'income', 15000, '2026-11-22', 'income'],
  ['labour', 'Labour payment', 'other', 3500, '2026-11-21'],
  ['electricity', 'Electricity', 'bills', 3400, '2026-11-20'],
  ['earlier-food', 'Groceries and meals', 'food', 4000, '2026-11-17'],
  ['earlier-transit', 'Campus transport', 'transport', 3320, '2026-11-12'],
  ['earlier-bills', 'Utilities', 'bills', 1850, '2026-11-10'],
  ['allowance', 'Monthly allowance', 'income', 27500, '2026-11-01', 'income'],
  ['old-food', 'Groceries and meals', 'food', 5250, '2026-10-25'],
  ['old-train', 'Campus commute', 'transport', 2700, '2026-10-23'],
  ['old-bills', 'Utilities', 'bills', 5000, '2026-10-20'],
  ['old-supplies', 'Household supplies', 'other', 3250, '2026-10-10'],
]
export const seed = (): DemoData => ({
  entries: transactions.map(([id, title, category, amount, date, kind = 'expense']) => ({ id, title, category, amount: rupees(amount), date, kind })),
  categories: categories.map(category => ({ ...category })),
  budgets: [
    { category: 'food', limit: rupees(6000), threshold: 90 },
    { category: 'transport', limit: rupees(5000), threshold: 90 },
    { category: 'bills', limit: rupees(7500), threshold: 90 },
  ],
  monthlyBudget: rupees(30000),
  goals: [
    { id: 'laptop', name: 'Laptop', target: rupees(80000), saved: rupees(32000), date: '2027-03-31', icon: 'laptop' },
    { id: 'emergency', name: 'Emergency fund', target: rupees(50000), saved: rupees(7500), icon: 'shield' },
  ],
  shared: [{ id: 'hostel', name: 'Hostel groceries', amount: rupees(4000), people: 4, date: '2026-11-23', settled: false }],
  upcoming: [
    { id: 'next-electric', name: 'Electricity bill', amount: rupees(3500), date: '2026-11-30', done: false },
    { id: 'hostel-rent', name: 'Hostel rent', amount: rupees(12000), date: '2026-12-01', done: false },
    { id: 'phone', name: 'Phone package', amount: rupees(1200), date: '2026-12-05', done: false },
  ],
  settings: { highContrast: false, largerText: false, reducedMotion: false, spoken: false, alertSound: false, vibration: true, budgetAlerts: true, dueAlerts: true, weeklyAlerts: true, currency: 'PKR', theme: 'light', dateFormat: 'dd/mm/yyyy' },
  supportMessages: [],
  readAlerts: [],
})

export function readDemo(): DemoData {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as DemoData | null
    const initial = seed()
    if (stored && Array.isArray(stored.entries) && Array.isArray(stored.categories) &&
      Array.isArray(stored.budgets) && Array.isArray(stored.goals) && Array.isArray(stored.shared) &&
      Array.isArray(stored.upcoming) && Array.isArray(stored.readAlerts) && Number.isFinite(stored.monthlyBudget)) {
      return { ...initial, ...stored, settings: { ...initial.settings, ...stored.settings } }
    }
  } catch {
    // Browsers can block local storage. The current session still works.
  }
  return seed()
}

export function money(paisa: number, currency: Currency = 'PKR'): string {
  const rates = { PKR: 1, USD: 280, GBP: 360 }
  const prefixes = { PKR: 'Rs. ', USD: '$', GBP: '£' }
  const amount = Math.abs(paisa) / 100 / rates[currency]
  const digits = currency !== 'PKR' || paisa % 100 !== 0 ? 2 : 0
  return (paisa < 0 ? '−' : '') + prefixes[currency] +
    amount.toLocaleString('en-PK', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function readAmount(value: string): number | null {
  const input = value.trim().replaceAll(',', '')
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(input)) return null
  const result = Math.round(Number(input) * 100)
  return result > 0 ? result : null
}

export function parseOptionalAmount(value: string): number | null {
  return value.trim() === '' || /^0+(\.0{1,2})?$/.test(value.trim()) ? 0 : readAmount(value)
}

export const amountInput = (amount: number) => Number((amount / 100).toFixed(2)).toString()
export const id = () => globalThis.crypto.randomUUID()

export function formatDate(value: string, options: Intl.DateTimeFormatOptions | DateFormat = { day: 'numeric', month: 'short' }) {
  if (typeof options === 'string') {
    const [year, month, day] = value.split('-')
    if (options === 'yyyy-mm-dd') return value
    return options === 'dd/mm/yyyy' ? `${day}/${month}/${year}` : `${month}/${day}/${year}`
  }
  return new Intl.DateTimeFormat('en-PK', { ...options, timeZone: 'UTC' }).format(new Date(value + 'T12:00:00Z'))
}

export const forMonth = (entries: Entry[], month = MONTH) => entries.filter(entry => entry.date.startsWith(month))
export const sortEntries = (entries: Entry[]) => [...entries].sort((a, b) => b.date.localeCompare(a.date))

export function monthlyTotals(data: DemoData, month = MONTH) {
  const entries = forMonth(data.entries, month)
  const income = entries.reduce((sum, entry) => sum + (entry.kind === 'income' ? entry.amount : 0), 0)
  const spent = entries.reduce((sum, entry) => sum + (entry.kind === 'expense' ? entry.amount : 0), 0)
  return { income, spent, balance: income - spent, remaining: data.monthlyBudget - spent, pct: data.monthlyBudget > 0 ? spent / data.monthlyBudget * 100 : 0 }
}

export function categoryFor(data: DemoData, category: string) {
  return data.categories.find(item => item.id === category) ?? data.categories.find(item => item.id === 'other') ?? categories[3]
}

export function categorySpend(data: DemoData, category: string, month = MONTH) {
  return forMonth(data.entries, month).reduce((sum, entry) => sum + (entry.kind === 'expense' && entry.category === category ? entry.amount : 0), 0)
}

export function budgetProgress(data: DemoData, budget: Budget) {
  const spent = categorySpend(data, budget.category)
  const percentage = budget.limit > 0 ? spent / budget.limit * 100 : 0
  const status: BudgetState = spent > budget.limit ? 'over' : spent === budget.limit ? 'at' : percentage >= budget.threshold ? 'near' : 'on-track'
  return { spent, percentage, remaining: budget.limit - spent, status }
}

export function breakdown(data: DemoData, month = MONTH) {
  return data.categories.map(category => ({ ...category, amount: categorySpend(data, category.id, month) }))
    .filter(category => category.amount > 0)
}

export function weeklySpending(data: DemoData, offset = 0) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(TODAY + 'T12:00:00Z')
    day.setUTCDate(day.getUTCDate() - 6 - offset * 7 + i)
    const date = day.toISOString().slice(0, 10)
    const amount = data.entries.reduce((sum, entry) => sum + (entry.kind === 'expense' && entry.date === date ? entry.amount : 0), 0)
    return { date, amount, day: formatDate(date, { weekday: 'short' }).slice(0, 2) }
  })
}

export function daysUntil(date: string) {
  return Math.round((Date.parse(date) - Date.parse(TODAY)) / 86400000)
}

export function shares(amount: number, people: number) {
  const quotient = Math.floor(amount / people)
  return Array.from({ length: people }, (_, index) => quotient + (index < amount % people ? 1 : 0))
}

export function getAlerts(data: DemoData): Alert[] {
  const alerts: Omit<Alert, 'unread'>[] = []
  if (data.settings.budgetAlerts) {
    for (const budget of data.budgets) {
      const { status, percentage } = budgetProgress(data, budget)
      if (status === 'on-track') continue
      const category = categoryFor(data, budget.category)
      const suffix = status === 'over' ? 'is over its limit' : status === 'at' ? 'reached its limit' : 'is near its limit'
      alerts.push({ id: MONTH + '-' + category.id + '-' + status, kind: 'budget', title: category.name + ' budget ' + suffix, body: Math.round(percentage) + '% of this category budget is used.', target: category.id, time: 'Now' })
    }
  }
  if (data.settings.dueAlerts) {
    for (const item of data.upcoming) {
      const days = daysUntil(item.date)
      if (item.done || days < 0 || days > 3) continue
      alerts.push({ id: 'due-' + item.id, kind: 'due', title: item.name + ' is due soon', body: 'Due ' + formatDate(item.date, data.settings.dateFormat) + '.', target: item.id, time: 'Today' })
    }
  }
  if (data.settings.weeklyAlerts) {
    alerts.push({ id: 'weekly-' + TODAY, kind: 'weekly', title: 'Your spending summary is ready', body: 'See where your money went this month.', time: 'Today' })
  }
  return alerts.map(alert => ({ ...alert, unread: !data.readAlerts.includes(alert.id) }))
}
