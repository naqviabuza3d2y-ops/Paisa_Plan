import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Icon, Mark, ReferenceArt } from './art'
import { ChoiceSelect } from './choice-select'
import { Button, Donut, Empty, IconButton, Progress, ScreenHeader, TextLink } from './ui'
import { breakdown, formatDate, getAlerts, money, monthlyTotals, MONTH, weeklySpending } from './finance'
import type { DemoData } from './finance'
import type { Open } from './navigation'
import './dashboard-updates.css'

export function Home({ data, open, replay }: { data: DemoData; open: Open; replay: () => void }) {
  const totals = monthlyTotals(data)
  const currency = data.settings.currency
  const alerts = getAlerts(data).filter(alert => alert.unread)
  return <div className="screen home-screen">
    <header className="home-top">
      <button className="phone-brand" type="button" aria-label="Replay PaisaPlan onboarding" onClick={replay}><Mark size={29} /><b>PaisaPlan</b></button>
      <IconButton key={alerts.length} icon="bell" className={'home-bell' + (alerts.length ? ' bell-unread' : '')}
        label={alerts.length ? 'Notifications, ' + alerts.length + ' unread' : 'Notifications'} onClick={() => open({ view: 'alerts' })}>
        {alerts.length > 0 && <span className="notification-dot" aria-hidden="true" />}
      </IconButton>
    </header>
    <div className="period-row"><span className="eyebrow">Overview</span><span className="month-chip">{formatDate(MONTH + '-01', { month: 'short', year: 'numeric' })}</span></div>
    <section className="balance-card">
      <span className="eyebrow">Remaining balance</span>
      <h1 className="balance-amount" tabIndex={-1}>{money(totals.balance, currency)}</h1>
      <p>Recorded income minus recorded expenses</p>
    </section>
    <section className="card budget-overview">
      <div className="budget-heading"><h2>Monthly budget</h2><span className={'status-pill ' + (totals.pct >= 100 ? 'status-over' : totals.pct >= 90 ? 'status-near' : '')}><Icon name="check" size={9} /> {totals.pct >= 100 ? 'Over budget' : totals.pct >= 90 ? 'Near limit' : 'On track'}</span></div>
      <div className="progress-caption"><strong>{money(totals.spent, currency)} of {money(data.monthlyBudget, currency)}</strong><b>{Math.round(totals.pct)}%</b></div>
      <Progress percentage={totals.pct} state={totals.pct >= 100 ? 'over' : totals.pct >= 90 ? 'near' : 'green'} label="Monthly budget used" />
    </section>
    <div className="home-quick-actions" role="group" aria-label="Quick actions">
      <Button onClick={() => open({ view: 'entry-form', kind: 'expense' })} icon="plus">Add Expense</Button>
      <Button onClick={() => open({ view: 'entry-form', kind: 'income' })} icon="arrow-down-left" variant="secondary">Add Income</Button>
      <Button onClick={() => open({ view: 'voice' })} icon="mic" variant="soft">Record with voice</Button>
    </div>
    <SpendingWeek data={data} />
  </div>
}

function SpendingWeek({ data }: { data: DemoData }) {
  const [selected, setSelected] = useState<string | null>(null)
  const days = weeklySpending(data)
  const active = days.find(day => day.date === selected)
  const sum = days.reduce((value, day) => value + day.amount, 0)
  const largest = Math.max(1, ...days.map(day => day.amount))
  return <section className="card spending-week" aria-label="Weekly spending infographic">
    <div className="spending-week-title">
      <div><h2>Spending this week</h2><p>{active ? formatDate(active.date, { weekday: 'long', day: 'numeric', month: 'short' }) : formatDate(days[0].date, { day: 'numeric' }) + '–' + formatDate(days.at(-1)!.date)}</p></div>
      <strong aria-live="polite">{money(active?.amount ?? sum, data.settings.currency)}</strong>
    </div>
    <div className="week-bars">
      {days.map((day, index) => <button type="button" key={day.date} aria-pressed={selected === day.date}
        aria-label={formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'short' }) + ', ' + money(day.amount, data.settings.currency)}
        onClick={() => setSelected(selected === day.date ? null : day.date)}
        style={{ '--bar-height': Math.max(6, day.amount / largest * 100) + '%', '--bar-index': index } as CSSProperties}>
        <span><i data-empty={day.amount === 0} /></span><small>{day.day}</small>
      </button>)}
    </div>
  </section>
}

const reportMonths = Array.from({ length: 12 }, (_, index) => {
  const value = String(index + 1).padStart(2, '0')
  return { value, label: formatDate('2026-' + value + '-01', { month: 'long' }) }
})

export function Reports({ data, back, open, period, rememberPeriod }: {
  data: DemoData; back: () => void; open: Open; period?: string; rememberPeriod?: (period: string) => void
}) {
  const [month, setMonth] = useState(period ?? MONTH)
  const [selected, setSelected] = useState<string | null>(null)
  const [reportYear, monthOfYear] = month.split('-')
  const demoYear = Number(MONTH.slice(0, 4))
  const years = [...new Set([reportYear, ...[demoYear - 1, demoYear, demoYear + 1].map(String),
    ...data.entries.map(entry => entry.date.slice(0, 4))])].sort().reverse().map(value => ({ value, label: value }))
  const categories = breakdown(data, month)
  const ranked = [...categories].sort((a, b) => b.amount - a.amount)
  const remaining = ranked.length > 6 ? ranked.slice(5) : []
  const shown = remaining.length ? [...ranked.slice(0, 5), {
    id: 'report-combined', name: 'Other categories', color: '#645078', amount: remaining.reduce((sum, item) => sum + item.amount, 0),
  }] : categories
  const active = shown.find(item => item.id === selected)
  const currency = data.settings.currency
  const total = monthlyTotals(data, month).spent
  const leaders = ranked.filter(item => item.amount === ranked[0]?.amount)

  function changePeriod(next: string) {
    setMonth(next)
    setSelected(null)
    rememberPeriod?.(next)
  }

  function pick(id: string) { setSelected(current => current === id ? null : id) }
  function showExpenses(category: string) {
    open({ view: 'history', category, filter: 'expense', period: month })
  }

  return <div className="screen reports-screen">
    <ScreenHeader title="Reports" onBack={back} />
    <div className="report-filters" role="group" aria-label="Report period">
      <ChoiceSelect label="Report month" value={monthOfYear} options={reportMonths} onChange={value => changePeriod(reportYear + '-' + value)} />
      <ChoiceSelect label="Report year" value={reportYear} options={years} onChange={value => changePeriod(value + '-' + monthOfYear)} />
    </div>
    <section className="card report-card">
      <h2>Spending by category</h2>
      {total ? <>
        <Donut key={month} slices={shown} currency={currency} active={selected} onPick={pick} />
        <div className="report-legend" aria-label="Chart categories">
          {shown.map(category => <button type="button" key={category.id} className="legend-row" aria-pressed={category.id === selected} onClick={() => pick(category.id)}>
            <i style={{ background: category.color }} /><span><strong>{category.name}</strong><small>{money(category.amount, currency)} · {Math.round(category.amount / total * 100)}%</small></span>
          </button>)}
        </div>
        {active && (active.id === 'report-combined' ?
          <div className="report-drilldowns">{remaining.map(item =>
            <Button key={item.id} variant="text" onClick={() => showExpenses(item.id)}>View {item.name.toLowerCase()} expenses</Button>)}</div> :
          <Button variant="text" onClick={() => showExpenses(active.id)}>View {active.name.toLowerCase()} expenses</Button>)}
      </> : <Empty artwork="report" title="No spending for this period" text="Your recorded expenses will appear here." />}
    </section>
    {!!leaders.length && <div className="insight report-insight"><strong>Where most of it went</strong><p>{leaders.length > 1 ? leaders.map(item => item.name).join(' and ') + ' were ' + Math.round(leaders[0].amount / total * 100) + '% each — ' + money(leaders.reduce((sum, item) => sum + item.amount, 0), currency) + ' combined.' : ranked[0].name + ' was ' + Math.round(ranked[0].amount / total * 100) + '% of total spending.'}</p></div>}
  </div>
}

const onboarding = [
  { name: 'Track spending', description: 'Log daily expenses and keep every rupee organised.', art: 'introReceipt', motion: 'receipt' },
  { name: 'See your progress', description: 'Compare monthly spending to see how your habits change.', art: 'introGrowth', motion: 'growth' },
  { name: 'Set savings goals', description: 'Set money aside and see how close you are to each goal.', art: 'introTarget', motion: 'target' },
  { name: 'Record by voice', description: 'Say what you spent, then check the details before saving.', art: 'checking', motion: 'voice' },
] as const

export function IntroSplash({ finish, reduced }: { finish: () => void; reduced: boolean }) {
  const complete = useRef(finish)
  complete.current = finish
  useEffect(() => {
    const preferStill = reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => complete.current(), preferStill ? 520 : 2640)
    return () => window.clearTimeout(timer)
  }, [reduced])
  return <div className="intro-screen wallet-splash" aria-label="Wallet introduction">
    <div className="wallet-splash-center">
      <div className="wallet-visual" aria-hidden="true">
        <div className="wallet-motion">
          <div className="wallet-edge-sweep"><ReferenceArt name="mark" /></div>
          <ReferenceArt name="mark" className="wallet-intro-logo" />
          <span className="wallet-note" />
          <ReferenceArt name="mark" className="wallet-pocket-front" />
        </div>
      </div>
      <h1 tabIndex={-1}>PaisaPlan</h1>
    </div>
    <TextLink onClick={finish}>Skip intro</TextLink>
  </div>
}

export function Onboarding({ close, setup }: { close: () => void; setup: () => void }) {
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const current = onboarding[step]
  function changeStep(next: number) {
    if (next === step) return
    setDirection(next < step ? 'back' : 'forward')
    setStep(next)
  }
  return <div className="intro-screen onboarding-screen">
    <div className="intro-brand"><Mark size={27} /><b>PaisaPlan</b></div>
    <div className="intro-main" data-step-direction={direction} key={step}>
      <div className="intro-artwork" data-art={current.motion}>
        <ReferenceArt name={current.art} className="onboarding-art" />
      </div>
      <div className="intro-copy">
        <h1 tabIndex={-1}>{current.name}</h1>
        <p>{current.description}</p>
      </div>
    </div>
    <div className="intro-bottom">
      <div className="step-dots" role="group" aria-label="Introduction pages" style={{ '--onboarding-step': step } as CSSProperties}>
        <span className="step-dot-indicator" aria-hidden="true" />
        {onboarding.map((item, i) => <button key={item.name} type="button" aria-label={item.name} aria-current={i === step ? 'step' : undefined} onClick={() => changeStep(i)} />)}
      </div>
      <span className="sr-only" role="status">{step + 1} of {onboarding.length}. {current.name}</span>
      <Button onClick={step === 3 ? setup : () => changeStep(step + 1)}>{step === 3 ? 'Set up PaisaPlan' : 'Continue'}</Button>
      <TextLink onClick={close}>Skip for now</TextLink>
    </div>
  </div>
}
