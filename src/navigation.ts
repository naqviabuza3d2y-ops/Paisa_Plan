import type { Entry, EntryType } from './finance'
import type { Tab } from './ui'

export type View = Tab | 'entry-form' | 'entry-detail' | 'entry-success' | 'voice' | 'voice-review' | 'budget-detail' |
  'budget-form' | 'monthly-limit' | 'category-form' | 'goal-form' | 'goal-detail' | 'goal-add' |
  'alerts' | 'reports' | 'shared' | 'shared-form' | 'upcoming' | 'upcoming-form' | 'settings' |
  'accessibility' | 'reminders' | 'currency' | 'help' | 'lock' | 'splash' | 'intro' | 'setup'

export type Route = {
  view: View; id?: string; kind?: EntryType; category?: string; query?: string;
  filter?: 'all' | EntryType; period?: string; date?: string; returnDepth?: number; draft?: Partial<Entry>
}

export type Open = (route: Route) => void
export type Transact = (change: (previous: import('./finance').DemoData) => import('./finance').DemoData, message?: string, action?: { label: string; run: () => void }) => void
