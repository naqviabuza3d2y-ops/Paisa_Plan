import { useEffect, useRef, useState } from 'react'
import { Aperture, BatteryMedium, Bell, CalendarDays, Camera, ChevronRight, Check, CloudMoon, LockKeyhole, Mail, Map, MessageCircle, Phone, Settings, Signal, Video, Wifi } from 'lucide-react'
import { Mark } from './art'
import { budgetProgress, categoryFor, daysUntil, formatDate, getAlerts, money, MONTH, monthlyTotals, TODAY } from './finance'
import type { Alert, DemoData } from './finance'
import './launcher.css'

const apps = [
  { name: 'Clock', style: 'clock' },
  { name: 'Camera', style: 'camera', icon: Aperture },
  { name: 'Photos', style: 'photos' },
  { name: 'Video', style: 'video', icon: Video },
  { name: 'Calendar', style: 'calendar' },
  { name: 'Mail', style: 'mail', icon: Mail },
  { name: 'Maps', style: 'maps', icon: Map },
  { name: 'Settings', style: 'settings', icon: Settings },
]
const petalColors = ['#f6ad43', '#f9d94d', '#93cd61', '#40bda8', '#53a7e3', '#9077de', '#e56aae', '#f47b6e']
const notificationLabels = { budget: 'budget reminder', due: 'upcoming expense reminder', weekly: 'spending summary' }

const sampleNotifications = [
  { app: 'Messages', title: 'Study group', message: 'See you at the library at 10.', time: '5 min ago', icon: MessageCircle },
  { app: 'Calendar', title: 'Project check-in', message: 'Today at 11:30 AM', time: '20 min ago', icon: CalendarDays },
] as const

function lockUpdates(data: DemoData, alerts: Alert[]): Alert[] {
  const updates = [...alerts]
  // The lock screen also shows scheduled items and status updates between urgent reminders.
  const budget = data.budgets[0]
  if (data.settings.budgetAlerts && budget && !alerts.some(alert => alert.kind === 'budget')) {
    const id = 'lock-budget-' + MONTH + '-' + budget.category
    updates.push({
      id, kind: 'budget', title: categoryFor(data, budget.category).name + ' budget update',
      body: Math.round(budgetProgress(data, budget).percentage) + '% of this category budget is used.',
      target: budget.category, time: 'Today', unread: !data.readAlerts.includes(id),
    })
  }
  const upcoming = data.upcoming.filter(item => !item.done && daysUntil(item.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  if (data.settings.dueAlerts && upcoming && !alerts.some(alert => alert.kind === 'due')) {
    const id = 'lock-planned-' + upcoming.id + '-' + upcoming.date
    updates.push({
      id, kind: 'due', title: upcoming.name + ' is coming up',
      body: 'Due ' + formatDate(upcoming.date, data.settings.dateFormat) + '.',
      target: upcoming.id, time: 'Today', unread: !data.readAlerts.includes(id),
    })
  }
  return updates.slice(0, 3)
}

function AppArt({ app }: { app: typeof apps[number] }) {
  const Glyph = app.icon
  return <span className={'launcher-icon app-art app-' + app.style} aria-hidden="true">
    {Glyph && <Glyph size={25} strokeWidth={2.3} />}
    {app.style === 'clock' && <i className="clock-face"><i /><i /><i /></i>}
    {app.style === 'calendar' && <><small>{formatDate(TODAY, {weekday:'short'})}</small><b>{TODAY.slice(-2)}</b></>}
    {app.style === 'photos' && <span className="photo-flower">{petalColors.map((color, index) =>
      <i key={color} style={{backgroundColor:color, transform:'rotate(' + (index * 45) + 'deg)'}} />)}</span>}
  </span>
}

export function Launcher({ data, launch }: { data: DemoData; launch: (alert?: Alert) => void }) {
  const [unlocked, setUnlocked] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [unlocked])
  const alerts = getAlerts(data)
  const unread = alerts.filter(alert => alert.unread)
  const visibleAlerts = lockUpdates(data, alerts)
  const lockUnreadCount = visibleAlerts.filter(alert => alert.unread).length
  const lockReminderLabel = lockUnreadCount + (lockUnreadCount === 1 ? ' unread reminder' : ' unread reminders')
  const budget = monthlyTotals(data)
  const budgetRemaining = money(Math.abs(budget.remaining), data.settings.currency)
  const budgetLabel = budget.remaining < 0 ? 'Over monthly budget' : 'Left in monthly budget'
  const day = formatDate(TODAY, { weekday: 'short', month: 'short', day: 'numeric' })
  const status = <span className="mock-status-icons" aria-hidden="true"><Signal size={12} /><Wifi size={14} /><BatteryMedium size={18} /></span>

  if (!unlocked) return <section className="system-screen lock-screen">
    <h1 ref={title} className="sr-only" tabIndex={-1}>Lock screen</h1>
    <div className="mock-status" aria-hidden="true"><span />{status}</div>
    <div className="lock-clock"><LockKeyhole size={14} aria-hidden="true" /><p>{day}</p><time>9:41</time></div>
    <div className="lock-widgets">
      <div><BatteryMedium size={16} aria-hidden="true" /><strong>74%</strong><small>Battery</small><span className="lock-battery" aria-hidden="true" /></div>
      <button type="button" className="lock-paisa-widget" aria-label={'Open PaisaPlan. ' + lockReminderLabel} onClick={() => launch()}>
        <Mark size={19} /><strong>PaisaPlan</strong><small>{lockReminderLabel}</small>
      </button>
    </div>
    <div className="lock-bottom">
      {visibleAlerts.length > 0 && <section className="paisa-notification-stack" aria-label="PaisaPlan notifications">
        {visibleAlerts.map(alert => <button type="button" className="lock-notification" key={alert.id}
          aria-label={'Open PaisaPlan ' + notificationLabels[alert.kind] + ' notification: ' + alert.title} onClick={() => launch(alert)}>
          <span className="lock-app-icon"><Mark size={24} /></span>
          <span className="lock-message"><small>PaisaPlan</small><strong>{alert.title}</strong><span>{alert.body}</span></span>
          <small>{alert.time}</small>
        </button>)}
      </section>}
      <details className="lock-other-alerts">
        <summary>Other notifications <span>{sampleNotifications.length}</span></summary>
        <div className="lock-sample-stack">
          {sampleNotifications.map(({ app, title, message, time, icon: Glyph }) =>
            <article className="lock-notification sample-notification" key={app}>
              <span className="lock-app-icon" data-app={app}><Glyph size={17} aria-hidden="true" /></span>
              <span className="lock-message"><small>{app}</small><strong>{title}</strong><span>{message}</span></span>
              <small>{time}</small>
            </article>
          )}
        </div>
      </details>
      <div className="lock-actions">
        <span aria-hidden="true"><Bell size={17} /></span>
        <button type="button" className="unlock-control" onClick={() => setUnlocked(true)}>Unlock</button>
        <span aria-hidden="true"><Camera size={17} /></span>
      </div>
    </div>
    <div className="launcher-indicator" aria-hidden="true" />
  </section>

  return <section className="system-screen launcher-screen">
    <h1 ref={title} className="sr-only" tabIndex={-1}>Phone home screen</h1>
    <header className="mock-status"><time>9:41</time>{status}</header>
    <div className="launcher-widgets" aria-label="Widgets">
      <article className="calendar-widget"><small>{formatDate(TODAY, {weekday:'long'})}</small>
        <strong>{TODAY.slice(-2)}</strong><span>{formatDate(TODAY, {month:'long'})}</span><span className="widget-caption"><Check size={12} /> No events today</span>
      </article>
      <article className="weather-widget"><small>Lahore</small><strong>16°</strong>
        <span className="widget-caption"><CloudMoon size={15} /> Mostly cloudy</span><span>H 24° · L 11°</span>
      </article>
    </div>
    <button type="button" className="launcher-paisa-widget" onClick={() => launch()} aria-label={'Open PaisaPlan budget widget. ' + budgetRemaining + ' ' + budgetLabel.toLowerCase()}>
      <span className="widget-wallet"><Mark size={27} /></span>
      <span className="widget-budget"><small>PaisaPlan</small><strong>{budgetRemaining}</strong><span>{budgetLabel}</span></span>
      <ChevronRight size={17} aria-hidden="true" />
      <span className="widget-budget-track" aria-hidden="true"><i style={{width: Math.min(100, Math.max(0, budget.pct)) + '%'}} /></span>
    </button>
    <div className="launcher-grid">
      {apps.map(app => <div className="launcher-app" key={app.name}><AppArt app={app} /><span>{app.name}</span></div>)}
      <button type="button" className="launcher-app" aria-label="PaisaPlan" onClick={() => launch()}>
        <span className="launcher-icon launcher-paisa"><Mark size={33} />{unread.length > 0 && <b aria-label={unread.length + ' unread'}>{unread.length}</b>}</span><span>PaisaPlan</span>
      </button>
    </div>
    <div className="launcher-bottom">
      <button type="button" className="launcher-lock" aria-label="Lock phone" onClick={() => setUnlocked(false)}><LockKeyhole size={12} /> Lock phone</button>
      <div className="launcher-dock" aria-hidden="true"><span className="launcher-icon app-phone"><Phone size={24} fill="currentColor" /></span><span className="launcher-icon app-message"><MessageCircle size={25} fill="currentColor" /></span></div>
      <div className="launcher-indicator" aria-hidden="true" />
    </div>
  </section>
}
