import { useId, useState } from 'react'
import { Icon, Mark, ReferenceArt, SavingsArt } from './art'
import { ActionRow, BadgeIcon, Button, DateField, Empty, IconButton, Progress, ScreenHeader, Sheet, Toggle } from './ui'
import { AmountField, Field, FormError } from './ledger'
import { amountInput, daysUntil, formatDate, getAlerts, id, money, parseOptionalAmount, readAmount, shares, TODAY } from './finance'
import type { Alert, Currency, DateFormat, DemoData, Goal, Settings, SharedExpense, Upcoming } from './finance'
import type { Open } from './navigation'
import { ChoiceSelect } from './choice-select'

export function Goals({ data, open, remove }: { data: DemoData; open: Open; remove: (goal: Goal) => void }) {
  return <div className="screen goals-screen">
    <ScreenHeader title="Savings Goals" />
    <div className="goals-feature"><SavingsArt /><div><h2>Save for what matters</h2><p>See how much you’ve set aside.</p></div></div>
    {data.goals.length ? data.goals.map(goal => {
      const pct = goal.saved / goal.target * 100
      return <article className="card removable-card" key={goal.id}><button type="button" className="goal-row" onClick={() => open({ view: 'goal-detail', id: goal.id })}>
        <div className="goal-title"><BadgeIcon name={goal.icon} /><span className="row-main"><strong>{goal.name}</strong><small>{money(goal.target, data.settings.currency)} target</small></span></div>
        <div className="progress-caption"><strong>{money(goal.saved, data.settings.currency)} saved</strong><b>{Math.round(pct)}%</b></div>
        <Progress percentage={pct} label={goal.name + ' saved'} />
      </button><IconButton icon="trash" className="remove-card-btn" label={'Delete ' + goal.name + ' goal'} onClick={() => remove(goal)} /></article>
    }) : <Empty icon="target" title="Set your first goal" text="Pick something to save for, then add to it over time." />}
    <Button onClick={() => open({ view: 'goal-form' })}>Create goal</Button>
  </div>
}

export function GoalDetail({ goal, data, back, open, remove }: { goal: Goal; data: DemoData; back: () => void; open: Open; remove: (goal: Goal) => void }) {
  const currency = data.settings.currency
  const pct = goal.saved / goal.target * 100
  return <div className="screen">
    <ScreenHeader title={goal.name} onBack={back} subtitle="Savings goal" action={<IconButton icon="edit" label="Edit goal" onClick={() => open({ view: 'goal-form', id: goal.id })} />} />
    <section className="card detail-card">
      <BadgeIcon name={goal.icon} /><span className="status-pill">{pct >= 100 ? 'Goal reached' : 'In progress'}</span>
      <strong className="detail-money">{money(goal.saved, currency)}</strong><p>saved of {money(goal.target, currency)}</p>
      <Progress percentage={pct} label="Goal savings progress" />
      <dl className="detail-list"><div><dt>Still to save</dt><dd>{money(Math.max(0, goal.target - goal.saved), currency)}</dd></div>
        {goal.date && <div><dt>Target date</dt><dd>{formatDate(goal.date, data.settings.dateFormat)}</dd></div>}</dl>
    </section>
    <div className="item-actions"><Button icon="plus" onClick={() => open({ view: 'goal-add', id: goal.id })}>Add savings</Button><IconButton icon="trash" label="Delete goal" onClick={() => remove(goal)} /></div>
  </div>
}

export function GoalForm({ initial, contribution, back, save, dateFormat }: { dateFormat: DateFormat; initial?: Goal; contribution?: boolean; back: () => void; save: (goal: Goal) => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [target, setTarget] = useState(initial && !contribution ? amountInput(initial.target) : '')
  const [saved, setSaved] = useState(initial && !contribution ? amountInput(initial.saved) : '')
  const [date, setDate] = useState(initial?.date ?? '')
  const [error, setError] = useState('')
  const title = contribution ? 'Add savings' : initial ? 'Edit goal' : 'Create a goal'
  return <div className="screen">
    <ScreenHeader title={title} subtitle={contribution ? initial?.name : 'Give your savings a purpose.'} onBack={back} />
    <form className="stack-form" onSubmit={event => {
      event.preventDefault()
      const amount = readAmount(target)
      if (amount === null) { setError('Enter an amount greater than zero.'); return }
      if (contribution && initial) { save({ ...initial, saved: initial.saved + amount }); return }
      if (!name.trim()) { setError('Enter a name for your goal.'); return }
      const current = parseOptionalAmount(saved)
      if (current === null) { setError('Enter an amount already saved, or leave it blank.'); return }
      save({ id: initial?.id ?? id(), name: name.trim(), target: amount, saved: current, date: date || undefined, icon: initial?.icon ?? 'target' })
    }}>
      {!contribution && <Field label="Goal name"><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. New laptop" maxLength={55} /></Field>}
      <AmountField label={contribution ? 'Contribution in PKR' : 'Target amount in PKR'} value={target} set={setTarget} />
      {!contribution && <><AmountField label="Already saved in PKR" value={saved} set={setSaved} /><DateField label="Target date (optional)" value={date} onChange={setDate} format={dateFormat} /></>}
      {contribution && <p className="muted-note">This records goal progress. Your available balance stays based on recorded income and expenses.</p>}
      <FormError>{error}</FormError><Button type="submit" icon="check">{contribution ? 'Save contribution' : 'Save goal'}</Button>
    </form>
  </div>
}

export function MoreMenu({ open, close }: { open: Open; close: () => void }) {
  return <Sheet title="Plan beyond today" eyebrow="More" onClose={close}>
    {dismiss => <div className="more-options">
      {([
        { view: 'shared', icon: 'users', label: 'Shared expenses' },
        { view: 'upcoming', icon: 'calendar', label: 'Upcoming expenses' },
        { view: 'reports', icon: 'chart', label: 'Reports' },
        { view: 'settings', icon: 'settings', label: 'Settings' },
      ] as const).map(item => <ActionRow key={item.view} icon={item.icon} title={item.label}
        onClick={() => dismiss(() => open({ view: item.view }))} />)}
    </div>}
  </Sheet>
}

export function Alerts({ data, back, openAlert, readAll }: { data: DemoData; back: () => void; openAlert: (alert: Alert) => void; readAll: () => void }) {
  const alerts = getAlerts(data)
  const icons = { budget: 'budgets', due: 'calendar', weekly: 'chart' }
  return <div className="screen">
    <ScreenHeader title="Notifications" subtitle="Updates about your plan." onBack={back} />
    {alerts.length ? <>
      <div className="card rows">{alerts.map(alert => <ActionRow key={alert.id} icon={icons[alert.kind]} title={alert.title} text={alert.body}
        onClick={() => openAlert(alert)} end={alert.unread ? <span className="alert-dot" aria-label="Unread" /> : undefined} />)}</div>
      {alerts.some(alert => alert.unread) && <Button variant="secondary" icon="check" onClick={readAll}>Mark all as read</Button>}
    </> : <Empty artwork="bell" title="You're all caught up" text="Updates will appear here when there is something to review." />}
  </div>
}

export function SettingsScreen({ data, open, back, saveSetting }: { data: DemoData; open: Open; back: () => void; saveSetting: (key: 'theme' | 'dateFormat', value: string) => void }) {
  return <div className="screen">
    <ScreenHeader title="Settings" onBack={back} />
    <span className="eyebrow">Preferences</span>
    <div className="settings-list">
      <ActionRow icon="accessibility" title="Accessibility" onClick={() => open({ view: 'accessibility' })} />
      <ActionRow icon="bell" title="Reminders" onClick={() => open({ view: 'reminders' })} />
      <ActionRow icon="currency" title={'Currency · ' + data.settings.currency} onClick={() => open({ view: 'currency' })} />
      <ActionRow icon="help" title="Help & information" onClick={() => open({ view: 'help' })} />
    </div>
    <ChoiceSelect label="Theme" value={data.settings.theme} onChange={value => saveSetting('theme', value)}
      options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
    <ChoiceSelect label="Date format" value={data.settings.dateFormat} onChange={value => saveSetting('dateFormat', value)}
      options={[{value:'dd/mm/yyyy', label:'DD/MM/YYYY'}, {value:'mm/dd/yyyy', label:'MM/DD/YYYY'}, {value:'yyyy-mm-dd', label:'YYYY-MM-DD'}]} />
  </div>
}

export function Preferences({ data, mode, back, update, speak }: { data: DemoData; mode: 'accessibility' | 'reminders'; back: () => void; update: (key: keyof Settings, value: boolean) => void; speak: () => void }) {
  const a11y = mode === 'accessibility'
  const options: { key: keyof Settings; title: string; hint: string }[] = a11y ? [
    { key: 'highContrast', title: 'High contrast', hint: 'Use stronger text and solid navigation backgrounds' },
    { key: 'largerText', title: 'Larger text', hint: 'Increase text size throughout the phone' },
    { key: 'reducedMotion', title: 'Reduce motion', hint: 'Limit screen transitions and animations' },
    { key: 'spoken', title: 'Spoken status', hint: 'Read important confirmations aloud when supported' },
    { key: 'alertSound', title: 'Budget alert sound', hint: 'Play a sound with in-app budget alerts' },
    { key: 'vibration', title: 'Vibration', hint: 'Shake the preview and vibrate on supported devices' },
  ] : [
    { key: 'budgetAlerts', title: 'Budget limit reminders', hint: 'When a budget reaches its chosen threshold' },
    { key: 'dueAlerts', title: 'Upcoming expense reminders', hint: 'When a payment is due within three days' },
    { key: 'weeklyAlerts', title: 'Spending summary', hint: 'A shortcut to your current spending report' },
  ]
  return <div className="screen">
    <ScreenHeader title={a11y ? 'Accessibility' : 'Reminders'} onBack={back} />
    <div className="card rows">{options.map(item => <Toggle key={item.key} label={item.title} hint={item.hint} active={data.settings[item.key] === true} onChange={() => update(item.key, !data.settings[item.key])} />)}</div>
    {a11y ? <>
      <div className="accessibility-preview"><span className="eyebrow">Display preview</span><strong>Budget limit near</strong><p>90% of your budget used</p></div>
      <Button variant="secondary" icon="wave" onClick={speak}>Test spoken status</Button>
    </> : <p className="muted-note">Open the bell on Home to find budget warnings, upcoming bills, and spending summaries. New reminders are also shown on the mock phone’s lock screen.</p>}
  </div>
}

export function CurrencyScreen({ data, back, save }: { data: DemoData; back: () => void; save: (value: Currency) => void }) {
  const [value, setValue] = useState(data.settings.currency)
  const currencyGroup = useId()
  const list: { id: Currency; name: string }[] = [{ id: 'PKR', name: 'Pakistani Rupee' }, { id: 'USD', name: 'US Dollar' }, { id: 'GBP', name: 'British Pound' }]
  return <div className="screen">
    <ScreenHeader title="Currency" onBack={back} />
    <div className="currency-choices">{list.map(option => <label key={option.id}>
      <span className="currency-code">{option.id === 'PKR' ? 'Rs.' : option.id === 'USD' ? '$' : '£'}</span>
      <span className="row-main"><strong>{option.name}</strong><small>{option.id}</small></span>
      <input type="radio" name={currencyGroup} value={option.id} checked={value === option.id} onChange={() => setValue(option.id)} />
    </label>)}</div>
    <Button onClick={() => save(value)}>Save currency</Button>
  </div>
}

const help = [
  ['How balances work', 'Available balance is recorded income minus expenses for the month. Budget remaining is your planned monthly limit minus those expenses.'],
  ['Voice expense review', 'Voice entry uses a sample transcript. Check the amount, choose or enter the right value, and confirm before you save.'],
  ['Receipts', 'You can attach an image up to 1 MB to an expense. Open the transaction to see it or edit the entry to remove it.'],
  ['Banking and payments', 'Entries are manual. Shared expenses calculate how much each person owes.'],
]
export function Help({ back, data, send }: { back: () => void; data: DemoData; send: (topic: string, message: string, afterSave?: () => void) => void }) {
  const [supportOpen, setSupportOpen] = useState(false)
  const [topic, setTopic] = useState('Complaint')
  const [message, setMessage] = useState('')
  return <div className="screen">
    <ScreenHeader title="Help & information" onBack={back} />
    <div className="help-intro"><h2>How can we help?</h2><p>Find answers or write to support.</p></div>
    <div className="help-topics">{help.map(([title, answer]) => <HelpTopic key={title} title={title} answer={answer} />)}</div>
    <Button variant="secondary" icon="support" onClick={() => setSupportOpen(true)}>Contact support</Button>
    {supportOpen && <form className="stack-form card support-request" onSubmit={event => {
      event.preventDefault()
      if (message.trim()) send(topic, message.trim(), () => { setMessage(''); setSupportOpen(false) })
    }}>
      <ChoiceSelect label="Topic" value={topic} onChange={setTopic} options={['Complaint', 'Report a problem', 'Suggestion', 'Other'].map(value => ({ value, label: value }))} />
      <Field label="Your message"><textarea rows={3} required maxLength={1000} value={message} onChange={event => setMessage(event.target.value)} /></Field>
      <p className="muted-note">Messages are saved on this device.</p>
      <Button type="submit" disabled={!message.trim()}>Save message</Button>
    </form>}
    {data.supportMessages.length > 0 && <section className="support-requests">
      <h2>Saved messages</h2>{data.supportMessages.map(item => <article className="card support-request" key={item.id}>
        <strong>{item.topic}</strong><small>{formatDate(item.date, data.settings.dateFormat)}</small><p>{item.message}</p>
      </article>)}
    </section>}
  </div>
}

function HelpTopic({ title, answer }: { title: string; answer: string }) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  return <section className="help-topic" data-expanded={expanded}>
    <h3><button type="button" id={id + '-question'} className="help-question" aria-expanded={expanded}
      aria-controls={id + '-answer'} onClick={() => setExpanded(!expanded)}>
      {title}<Icon name="plus" size={15} />
    </button></h3>
    <div className="help-answer" id={id + '-answer'} aria-labelledby={id + '-question'} aria-hidden={!expanded} role="region">
      <div className="help-answer-clip"><p>{answer}</p></div>
    </div>
  </section>
}

export function Shared({ data, back, open, toggle }: { data: DemoData; back: () => void; open: Open; toggle: (item: SharedExpense) => void }) {
  const currency = data.settings.currency
  return <div className="screen">
    <ScreenHeader title="Shared expenses" onBack={back} />
    <div className="goals-feature shared-feature"><ReferenceArt name="shared" /><div><h2>Split without the stress</h2><p>Track who paid and what you owe.</p></div></div>
    {data.shared.map(item => {
      const split = shares(item.amount, item.people)
      return <article className="card list-feature shared-card" key={item.id}>
        <div className="feature-heading"><div className="row-main"><h2>{item.name}</h2></div>
          <button className={'status-pill ' + (item.settled ? '' : 'status-near')} type="button" title={item.settled ? 'Mark as open' : 'Mark as settled'} onClick={() => toggle(item)}>{item.settled ? 'Settled' : 'You owe'}</button></div>
        <p>{item.people} people · {formatDate(item.date, data.settings.dateFormat)}</p>
        <div className="progress-caption"><strong>Total {money(item.amount, currency)}</strong><b>{money(split[0], currency)}</b></div>
      </article>
    })}
    {!data.shared.length && <Empty icon="users" title="No shared expenses" text="Record a cost and divide it between people." />}
    <Button onClick={() => open({ view: 'shared-form' })}>Record shared expense</Button>
  </div>
}

export function UpcomingScreen({ data, focused, back, open, toggle }: { data: DemoData; focused?: string; back: () => void; open: Open; toggle: (item: Upcoming) => void }) {
  const all = [...data.upcoming].sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date))
  return <div className="screen">
    <ScreenHeader title="Upcoming expenses" onBack={back} />
    {all.map(item => <button type="button" className={'card entry-row upcoming-row ' + (focused === item.id ? 'focused-card' : '')} key={item.id}
      onClick={() => toggle(item)} title={item.done ? 'Reopen reminder' : 'Mark paid'}>
      <BadgeIcon name="history" /><span className="row-main"><strong>{item.name}</strong><small>{formatDate(item.date, data.settings.dateFormat)}{item.done ? ' · Paid' : daysUntil(item.date) < 0 ? ' · Overdue' : ''}</small></span><strong className="row-amount">{money(item.amount, data.settings.currency)}</strong>
    </button>)}
    {!all.length && <Empty icon="calendar" title="Nothing due" text="Create a reminder for your next bill." />}
    <Button onClick={() => open({ view: 'upcoming-form' })}>Add upcoming expense</Button>
  </div>
}

export function ExpensePlanForm({ kind, back, saveShared, saveUpcoming, dateFormat }: { dateFormat: DateFormat; kind: 'shared' | 'upcoming'; back: () => void; saveShared: (item: SharedExpense) => void; saveUpcoming: (item: Upcoming) => void }) {
  const splitting = kind === 'shared'
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [people, setPeople] = useState(2)
  const [date, setDate] = useState(TODAY)
  const [error, setError] = useState('')
  const amountParsed = readAmount(amount)
  const validPeople = Number.isInteger(people) && people >= 2 && people <= 30
  return <div className="screen">
    <ScreenHeader title={splitting ? 'Record shared expense' : 'Add upcoming expense'} onBack={back} />
    <form className="stack-form" noValidate onSubmit={event => {
      event.preventDefault()
      if (!name.trim()) { setError('Enter a name for this expense.'); return }
      if (amountParsed === null) { setError('Enter an amount greater than zero.'); return }
      if (splitting && !validPeople) { setError('Enter between 2 and 30 people.'); return }
      if (!date) { setError('Choose a date for this expense.'); return }
      const item = { id: id(), name: name.trim(), amount: amountParsed, date }
      if (splitting) saveShared({ ...item, people, settled: false })
      else saveUpcoming({ ...item, done: false })
    }}>
      <Field label="Name"><input value={name} onChange={event => setName(event.target.value)} maxLength={60} placeholder={splitting ? 'e.g. Hostel groceries' : 'e.g. Electricity bill'} /></Field>
      <AmountField label="Amount in PKR" value={amount} set={setAmount} />
      {splitting && <Field label="People, including you"><input type="number" min="2" max="30" step="1" value={people || ''} onChange={event => setPeople(Number(event.target.value))} /></Field>}
      <DateField label={splitting ? 'Date' : 'Due date'} value={date} onChange={setDate} format={dateFormat} />
      {splitting && amountParsed !== null && validPeople && <div className="insight support-request"><Mark size={28} /><div><strong>Your share is {money(shares(amountParsed, people)[0])}</strong><p>The whole amount is split evenly to the nearest paisa.</p></div></div>}
      <FormError>{error}</FormError><Button type="submit" icon="check">{splitting ? 'Save shared expense' : 'Save reminder'}</Button>
    </form>
  </div>
}
