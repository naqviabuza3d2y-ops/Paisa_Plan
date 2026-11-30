import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Launcher } from './launcher'
import { budgetTone, vibratePhone } from './feedback'
import { undoChange } from './undo'
import { StatusBar } from './art'
import { Home, IntroSplash, Onboarding, Reports } from './dashboard'
import { BudgetDetail, BudgetForm, Budgets, CategoryForm, EntryDetail, EntryForm, EntrySuccess, History, LimitForm, VoiceFlow } from './ledger'
import { Alerts, CurrencyScreen, ExpensePlanForm, GoalDetail, GoalForm, Goals, Help, MoreMenu, Preferences, SettingsScreen, Shared, UpcomingScreen } from './planning'
import { Button, Empty, IconButton, PhoneHost, Sheet, TabBar, tabs } from './ui'
import type { Tab } from './ui'
import { money, forMonth, getAlerts, id, monthlyTotals, TODAY } from './finance'
import type { Alert, Budget, DemoData, Entry, Goal } from './finance'
import type { Route } from './navigation'
import type { ChangeDemo } from './workspace'

type Motion = 'forward' | 'back' | 'tab' | 'reveal'
type Nav = { stack: Route[]; key: string; motion: Motion }
type Toast = { text: string; action?: { label: string; run: () => void }; link?: { label: string; run: () => void } }
type Confirm = { destructive?: boolean; title: string; text: string; button: string; run: () => void }
const preferenceLabels: Partial<Record<keyof DemoData['settings'], string>> = { highContrast: 'High contrast', largerText: 'Larger text', reducedMotion: 'Reduced motion', spoken: 'Spoken status', alertSound: 'Budget alert sound', vibration: 'Vibration', budgetAlerts: 'Budget limit reminders', dueAlerts: 'Upcoming expense reminders', weeklyAlerts: 'Spending summary' }
const freshNav = (view: Route['view'] = 'home'): Nav => ({ stack: [{ view }], key: id(), motion: 'reveal' })
const draftViews = new Set(['entry-form', 'voice-review', 'budget-form', 'monthly-limit', 'category-form', 'goal-form', 'goal-add', 'upcoming-form', 'shared-form', 'setup', 'currency', 'help'])
const moreViews = new Set(['reports', 'shared', 'upcoming', 'settings'])
const noDock = new Set(['lock', 'entry-form', 'entry-detail', 'entry-success', 'voice', 'voice-review', 'intro', 'splash', 'setup', 'budget-form', 'category-form', 'monthly-limit', 'goal-form', 'goal-add', 'shared-form', 'upcoming-form', 'budget-detail', 'goal-detail', 'accessibility', 'reminders', 'currency', 'help'])

function speakStatus(text: string) {
  if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function') {
    const speech = new SpeechSynthesisUtterance(text)
    speech.lang = 'en-PK'
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(speech)
    return true
  }
  return false
}

function draftValues(element: HTMLElement | null) {
  return JSON.stringify(Array.from(element?.querySelectorAll<HTMLInputElement>('input, textarea, select, form .choice-value, form button[aria-pressed], form [data-draft-value]') ?? [], node => {
    if (node.matches('button[aria-pressed]')) return node.getAttribute('aria-pressed')
    if (node.matches('.choice-value, [data-draft-value]')) return node.textContent
    if (node.type === 'checkbox' || node.type === 'radio') return node.checked
    return node.value
  }))
}

export function App({ data, getData, changeDemo }: { data: DemoData; getData: () => DemoData; changeDemo: ChangeDemo }) {
  const [nav, setNav] = useState(() => freshNav('lock'))
  const [toast, setToast] = useState<Toast | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [moreMenu, setMoreMenu] = useState(false)
  const navRef = useRef(nav)
  const scroller = useRef<HTMLDivElement>(null)
  const phone = useRef<HTMLDivElement>(null)
  const dirty = useRef(false)
  const baseline = useRef('[]')
  const pendingAlert = useRef<Alert | undefined>(undefined)
  const firstFocus = useRef(true)
  const route = nav.stack.at(-1)!
  const current = tabs.find(tab => tab.id === route.view)?.id ?? nav.stack[0].view as Tab
  const activeTab = moreMenu || moreViews.has(route.view) ? 'more' : tabs.some(tab => tab.id === current) ? current : 'home'
  const intro = route.view === 'intro' || route.view === 'splash'
  const showDock = !noDock.has(route.view)

  useLayoutEffect(() => { baseline.current = draftValues(scroller.current) }, [nav.key])

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (hasDraft()) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
    if (firstFocus.current) { firstFocus.current = false; return }
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement
      if (active === document.body || phone.current?.contains(active)) phone.current?.querySelector<HTMLElement>('h1[tabindex="-1"]')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [nav.key])

  useEffect(() => {
    if (!toast || toast.action || toast.link) return
    const expire = window.setTimeout(() => setToast(null), 4400)
    return () => window.clearTimeout(expire)
  }, [toast])

  function update(next: Nav) {
    if (next.key !== navRef.current.key) dirty.current = false
    navRef.current = next
    setNav(next)
  }

  function open(next: Route) {
    const previous = navRef.current
    update({ stack: [...previous.stack, next], key: id(), motion: 'forward' })
  }

  function replaceRoute(next: Route, remount = true) {
    const previous = navRef.current
    update({ stack: [...previous.stack.slice(0, -1), next], key: remount ? id() : previous.key, motion: remount ? 'reveal' : previous.motion })
  }

  function selectTab(tab: Tab) {
    if (tab === 'more') { setMoreMenu(true); return }
    const previous = navRef.current
    if (previous.stack.length === 1 && previous.stack[0].view === tab) {
      scroller.current?.scrollTo({ top: 0 })
      return
    }
    update({ stack: [{ view: tab }], key: id(), motion: 'tab' })
  }

  function finishIntro() {
    const alert = pendingAlert.current
    pendingAlert.current = undefined
    update(freshNav())
    if (alert) openAlert(alert)
  }

  function goBack(count = 1) {
    const previous = navRef.current
    if (previous.stack.length > 1) {
      update({ stack: previous.stack.slice(0, Math.max(1, previous.stack.length - count)), key: id(), motion: 'back' })
    } else if (previous.stack[0].view === 'intro' || previous.stack[0].view === 'splash') finishIntro()
    else selectTab('home')
  }

  function announce(text: string, action?: Toast['action'], link?: Toast['link']) {
    setToast({ text, action, link })
    if (getData().settings.spoken) speakStatus(text)
  }

  function commit(change: (previous: DemoData) => DemoData, message?: string) {
    const { previous, next, saved } = changeDemo(change)
    if (previous === next) return
    const settings = next.settings
    const old = previous.settings
    const ledgerChanged = previous.entries !== next.entries || previous.budgets !== next.budgets
    const oldAlertIds = ledgerChanged ? new Set(getAlerts(previous).map(item => item.id)) : null
    const alert = oldAlertIds && getAlerts(next).find(item => item.kind === 'budget' && !oldAlertIds.has(item.id))
    if (old.alertSound !== settings.alertSound) budgetTone(settings.alertSound)
    else if (old.budgetAlerts !== settings.budgetAlerts) budgetTone(settings.budgetAlerts)
    else if (alert && settings.alertSound) budgetTone(true)
    if (settings.vibration && (!old.vibration || alert)) vibratePhone(phone.current, settings.reducedMotion)
    if (!message) return
    const status = [message, alert?.title, saved ? '' : 'Saved for this session only.'].filter(Boolean).join(' ')
    announce(status, { label: 'Undo', run: () => {
      const undone = changeDemo(current => undoChange(current, previous, next))
      const active = navRef.current.stack.at(-1)
      if (active?.view === 'entry-success' && !undone.next.entries.some(item => item.id === active.id)) goBack(active.returnDepth ?? 1)
      if (active?.view === 'entry-detail' && !undone.next.entries.some(item => item.id === active.id)) goBack(2)
      announce(undone.saved ? 'Change undone.' : 'Change undone for this session.')
    } }, alert ? { label: 'View', run: () => openAlert(alert) } : undefined)
  }

  function ask(title: string, text: string, button: string, run: () => void, destructive = false) {
    setConfirm({ title, text, button, run, destructive })
  }

  function hasDraft() {
    const view = navRef.current.stack.at(-1)?.view
    if (!view || !draftViews.has(view)) return false
    if (view === 'help') return Boolean(scroller.current?.querySelector<HTMLTextAreaElement>('textarea')?.value.trim())
    if (view === 'entry-form' && navRef.current.stack.at(-1)?.draft) return true
    return dirty.current || baseline.current !== draftValues(scroller.current)
  }

  function guardLeave(leave: () => void) {
    if (hasDraft()) ask('Discard changes?', 'Your edits on this screen haven’t been saved.', 'Discard', leave, true)
    else leave()
  }

  function saveAndReturn(title: string, text: string, change: (previous: DemoData) => DemoData, message: string) {
    ask(title, text, 'Confirm', () => { commit(change, message); goBack() })
  }

  function changeSetting<K extends keyof DemoData['settings']>(key: K, value: DemoData['settings'][K], label: string) {
    if (getData().settings[key] === value) return
    ask('Change ' + label.toLowerCase() + '?', typeof value === 'boolean' ? 'Turn ' + label.toLowerCase() + (value ? ' on?' : ' off?') : 'Use ' + value + ' in PaisaPlan?', 'Confirm', () => {
      commit(previous => ({ ...previous, settings: { ...previous.settings, [key]: value } }), label + ' updated.')
    })
  }

  function removeGoal(goal: Goal) {
    ask('Delete goal?', 'Remove ' + goal.name + ' and its recorded savings progress?', 'Delete goal', () => {
      commit(previous => ({ ...previous, goals: previous.goals.filter(item => item.id !== goal.id) }), 'Goal deleted.')
      if (route.view === 'goal-detail') goBack()
    }, true)
  }

  function removeCategory(category: string) {
    const item = data.categories.find(value => value.id === category)
    if (!item || category === 'income') return
    ask('Delete category?', 'Remove ' + item.name + ' from new expenses and budgets? Past transactions keep their category.', 'Delete category', () => {
      commit(previous => ({ ...previous, categories: previous.categories.map(value => value.id === category ? { ...value, archived: true } : value),
        budgets: previous.budgets.filter(value => value.category !== category) }), 'Category deleted.')
      if (route.view === 'budget-detail') goBack()
    }, true)
  }

  function openAlert(alert: Alert) {
    commit(previous => ({ ...previous, readAlerts: [...new Set([...previous.readAlerts, alert.id])] }))
    const destination: Route = alert.kind === 'budget' ? { view: 'budget-detail', category: alert.target } :
      alert.kind === 'due' ? { view: 'upcoming', id: alert.target } : { view: 'reports' }
    open(destination)
  }

  function persistEntry(entry: Entry) {
    const before = getData().entries.find(item => item.id === entry.id)
    commit(previous => ({
      ...previous,
      entries: before ? previous.entries.map(item => item.id === entry.id ? entry : item) : [entry, ...previous.entries],
    }), before ? 'Transaction updated.' : 'Transaction saved.')
    const entryViews = new Set(['entry-form', 'voice', 'voice-review'])
    const depth = navRef.current.stack.findLastIndex(item => !entryViews.has(item.view))
    const returnDepth = navRef.current.stack.length - 1 - depth
    if (before) goBack(returnDepth)
    else replaceRoute({ view: 'entry-success', id: entry.id, returnDepth })
  }

  function removeEntry(entry: Entry) {
    setConfirm({
      destructive: true, title: 'Delete transaction?', text: 'This removes “' + entry.title + '” and updates your totals.', button: 'Delete transaction',
      run: () => {
        commit(previous => ({ ...previous, entries: previous.entries.filter(item => item.id !== entry.id) }), 'Transaction deleted.')
        goBack()
      },
    })
  }

  function saveBudget(budget: Budget) {
    const before = getData().budgets.some(item => item.category === budget.category)
    commit(previous => ({
      ...previous, budgets: before ? previous.budgets.map(item => item.category === budget.category ? budget : item) : [...previous.budgets, budget],
    }), before ? 'Budget updated.' : 'Budget created.')
    goBack()
  }

  function saveGoal(goal: Goal) {
    const before = getData().goals.some(item => item.id === goal.id)
    commit(previous => ({ ...previous, goals: before ? previous.goals.map(item => item.id === goal.id ? goal : item) : [goal, ...previous.goals] }),
      route.view === 'goal-add' ? 'Savings added.' : before ? 'Goal updated.' : 'Goal created.')
    goBack()
  }

  const entry = data.entries.find(item => item.id === route.id)
  const budget = data.budgets.find(item => item.category === route.category)
  const goal = data.goals.find(item => item.id === route.id)
  const back = () => guardLeave(() => goBack())
  const saveEntry = (value: Entry) => ask('Save ' + value.kind + '?', value.title + ' · ' + money(value.amount, data.settings.currency), 'Confirm', () => persistEntry(value))
  const markEdit = () => { if (draftViews.has(route.view)) dirty.current = true }
  let screen: ReactNode
  switch (route.view) {
      case 'home': screen = <Home data={data} open={open} replay={() => open({ view: 'splash' })} />; break
      case 'history': screen = <History data={data} route={route} update={next => replaceRoute(next, false)} back={nav.stack.length > 1 ? back : undefined} open={open} />; break
      case 'budgets': screen = <Budgets remove={removeCategory} data={data} open={open} />; break
      case 'goals': screen = <Goals remove={removeGoal} data={data} open={open} />; break
      case 'more': screen = <Home data={data} open={open} replay={() => open({ view: 'splash' })} />; break
      case 'entry-detail': screen = entry && <EntryDetail data={data} entry={entry} back={back} edit={() => open({ view: 'entry-form', id: entry.id, kind: entry.kind })} remove={() => removeEntry(entry)} />; break
      case 'entry-success': screen = entry && <EntrySuccess entry={entry} data={data} done={() => goBack(route.returnDepth ?? 1)} detail={() => open({ view: 'entry-detail', id: entry.id })} />; break
      case 'entry-form':
        screen = <EntryForm data={data} kind={route.kind ?? 'expense'} initial={route.draft ? { ...entry, ...route.draft } : entry ?? (route.kind === 'income' ? undefined : { category: data.categories.find(item => !item.archived && item.id !== 'income')?.id, date: TODAY })} back={back} save={saveEntry}
          voice={entry ? undefined : draft => { replaceRoute({ ...route, draft }, false); open({ view: 'voice', draft }) }} />
        break
      case 'voice':
        screen = <VoiceFlow back={back} review={() => open({ view: 'voice-review', draft: { ...route.draft, amount: 3500, category: data.categories.find(item => !item.archived && item.id !== 'income')?.id, title: 'Campus lunch' } })}
          manual={() => nav.stack.at(-2)?.view === 'entry-form' ? back() : replaceRoute({ view: 'entry-form', kind: 'expense', draft: route.draft })} />
        break
      case 'voice-review': screen = <EntryForm data={data} kind="expense" initial={route.draft} review back={back} save={saveEntry} retry={back} manual={draft => {
        replaceRoute({ view: 'entry-form', kind: 'expense', draft })
      }} />; break
      case 'budget-detail': screen = budget && <BudgetDetail remove={removeCategory} data={data} budget={budget} open={open} back={back} />; break
      case 'budget-form': screen = <BudgetForm data={data} initial={budget} save={value => ask('Save category budget?', 'Show a budget alert at ' + value.threshold + '% of ' + money(value.limit, data.settings.currency) + '.', 'Confirm', () => saveBudget(value))} back={back} addCategory={() => guardLeave(() => open({ view: 'category-form' }))} />; break
      case 'category-form': screen = <CategoryForm data={data} back={back} save={value => saveAndReturn('Create category?', value.name, previous => ({ ...previous, categories: [...previous.categories, value] }), 'Category created.')} />; break
      case 'monthly-limit': screen = <LimitForm title="Monthly budget" initial={data.monthlyBudget} back={back} save={value => saveAndReturn('Save monthly budget?', money(value, data.settings.currency), previous => ({ ...previous, monthlyBudget: value }), 'Monthly budget saved.')} />; break
      case 'goal-detail': screen = goal && <GoalDetail remove={removeGoal} data={data} goal={goal} back={back} open={open} />; break
      case 'goal-form': screen = <GoalForm dateFormat={data.settings.dateFormat} initial={goal} back={back} save={value => ask(route.view === 'goal-add' ? 'Add savings?' : 'Save goal?', value.name + ' · ' + money(value.saved, data.settings.currency) + ' saved of ' + money(value.target, data.settings.currency) + '.', 'Confirm', () => saveGoal(value))} />; break
      case 'goal-add': screen = goal && <GoalForm dateFormat={data.settings.dateFormat} initial={goal} contribution back={back} save={value => ask(route.view === 'goal-add' ? 'Add savings?' : 'Save goal?', value.name + ' · ' + money(value.saved, data.settings.currency) + ' saved of ' + money(value.target, data.settings.currency) + '.', 'Confirm', () => saveGoal(value))} />; break
      case 'alerts': screen = <Alerts data={data} back={back} openAlert={openAlert} readAll={() => ask('Mark all as read?', 'Clear the unread badges on these notifications.', 'Confirm', () => commit(previous => ({ ...previous, readAlerts: [...new Set([...previous.readAlerts, ...getAlerts(previous).map(alert => alert.id)])] }), 'Notifications marked as read.'))} />; break
      case 'reports': screen = <Reports period={route.period} rememberPeriod={period => replaceRoute({ ...route, period }, false)} data={data} back={back} open={open} />; break
      case 'shared': screen = <Shared data={data} back={back} open={open} toggle={item => ask(item.settled ? 'Reopen expense?' : 'Settle expense?', item.name, 'Confirm', () => commit(previous => ({ ...previous, shared: previous.shared.map(value => value.id === item.id ? { ...value, settled: !value.settled } : value) }), item.settled ? 'Shared expense reopened.' : 'Shared expense settled.'))} />; break
      case 'upcoming': screen = <UpcomingScreen data={data} focused={route.id} back={back} open={open} toggle={item => ask(item.done ? 'Reopen reminder?' : 'Mark as paid?', item.name, 'Confirm', () => commit(previous => ({ ...previous, upcoming: previous.upcoming.map(value => value.id === item.id ? { ...value, done: !value.done } : value) }), item.done ? 'Reminder reopened.' : 'Reminder marked paid.'))} />; break
      case 'shared-form':
      case 'upcoming-form':
        screen = <ExpensePlanForm dateFormat={data.settings.dateFormat} kind={route.view === 'shared-form' ? 'shared' : 'upcoming'} back={back}
          saveShared={item => saveAndReturn('Record shared expense?', item.name, previous => ({ ...previous, shared: [item, ...previous.shared] }), 'Shared expense recorded.')}
          saveUpcoming={item => saveAndReturn('Add reminder?', item.name, previous => ({ ...previous, upcoming: [...previous.upcoming, item] }), 'Reminder added.')} />
        break
      case 'settings': screen = <SettingsScreen saveSetting={(key, value) => changeSetting(key, value as DemoData['settings'][typeof key], key === 'theme' ? 'Theme' : 'Date format')} data={data} open={open} back={back} />; break
      case 'reminders':
      case 'accessibility':
        screen = <Preferences data={data} mode={route.view} back={back}
          update={(key, value) => changeSetting(key, value, preferenceLabels[key] ?? key)}
          speak={() => {
            const text = 'Budget limit near. 90 percent of your budget is used.'
            setToast({ text: speakStatus(text) ? text : 'Spoken status is unavailable in this browser.' })
          }} />
        break
      case 'currency': screen = <CurrencyScreen data={data} back={back} save={value => saveAndReturn('Save currency?', 'Display amounts in ' + value + '.', previous => ({ ...previous, settings: { ...previous.settings, currency: value } }), 'Display currency updated.')} />; break
      case 'help': screen = <Help data={data} back={back} send={(topic, message, afterSave) => ask('Save support message?', topic + ' · Save this message on this device.', 'Confirm', () => {
        commit(previous => ({ ...previous, supportMessages: [{ id: id(), topic, message, date: TODAY }, ...previous.supportMessages] }), 'Support message saved.')
        dirty.current = false
        afterSave?.()
      })} />; break
      case 'lock': screen = <Launcher data={data} launch={alert => { pendingAlert.current = alert; replaceRoute({ view: 'splash' }) }} />; break
      case 'splash': screen = <IntroSplash reduced={data.settings.reducedMotion} finish={() => replaceRoute({ view: 'intro' })} />; break
      case 'intro': screen = <Onboarding close={finishIntro} setup={() => open({ view: 'setup' })} />; break
      case 'setup':
        screen = <LimitForm title="Set up PaisaPlan" setup initial={data.monthlyBudget} initialIncome={monthlyTotals(data).income} back={back} skip={() => guardLeave(finishIntro)} save={(limit, income) => ask('Finish setup?', 'Use ' + money(limit, data.settings.currency) + ' as your monthly budget?', 'Confirm', () => {
          commit(previous => ({
            ...previous, monthlyBudget: limit,
            entries: income === undefined || income === monthlyTotals(previous).income ? previous.entries :
              [{ id: id(), kind: 'income', title: 'Monthly income', amount: income, category: 'income', date: TODAY }, ...previous.entries.filter(item => item.kind !== 'income' || !forMonth([item]).length)],
          }), 'Setup complete.')
          finishIntro()
        })} />
        break
  }

  return <PhoneHost.Provider value={phone}>
    <div className={'phone' + (intro ? ' intro-phone' : '')} data-view={route.view} data-theme={data.settings.theme} data-large={data.settings.largerText} ref={phone} aria-label="PaisaPlan phone mockup"
      data-motion={data.settings.reducedMotion ? 'reduced' : 'normal'} data-contrast={data.settings.highContrast ? 'high' : 'standard'}>
      <div className="device-body">
        <StatusBar />
        <div className={'phone-scroll' + (toast && !intro ? ' has-toast' : '') + (showDock ? ' with-dock' : '') + (intro ? ' intro-scroll' : '')} ref={scroller}>
          <div onChangeCapture={markEdit} onClickCapture={event => { if ((event.target as Element).closest('[data-draft-change], form [role="option"]')) markEdit() }} className="scene" data-transition={nav.motion} key={nav.key}>
            {screen || <div className="screen"><Empty icon="help" title="This item is unavailable" text="Return to the previous screen."><Button onClick={back}>Go back</Button></Empty></div>}
          </div>
        </div>
        {showDock && <TabBar current={activeTab} onChange={selectTab} />}
        {toast && !intro && <div className={'toast' + (!showDock ? ' no-dock' : '')}>
          <span role="status">{toast.text}</span>
          {toast.action && <button type="button" onClick={toast.action.run}>{toast.action.label}</button>}
          {toast.link && <button type="button" onClick={() => { toast.link?.run(); setToast(null) }}>{toast.link.label}</button>}
          <IconButton label="Dismiss message" icon="close" onClick={() => setToast(null)} />
        </div>}
      </div>
      {moreMenu && <MoreMenu close={() => setMoreMenu(false)} open={open} />}
      {confirm && <Sheet title={confirm.title} onClose={() => setConfirm(null)}>
        {dismiss => <><p>{confirm.text}</p><div className="sheet-actions"><Button variant="secondary" onClick={() => dismiss()}>Cancel</Button>
          <Button variant={confirm.destructive ? "danger" : "primary"} onClick={() => dismiss(confirm.run)}>{confirm.button}</Button></div></>}
      </Sheet>}
      <div className="device-bezel" aria-hidden="true" />
    </div>
  </PhoneHost.Provider>
}
