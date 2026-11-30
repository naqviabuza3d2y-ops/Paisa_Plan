import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Icon, Mark, ReferenceArt, Wave } from './art'
import { BadgeIcon, Button, DateField, EntryRow, IconButton, Progress, ScreenHeader, Section, Segment, Sheet, TextLink } from './ui'
import { budgetProgress, categoryFor, formatDate, id, money, monthlyTotals, MONTH, PREVIOUS_MONTH, readAmount, sortEntries, TODAY } from './finance'
import type { Budget, Category, DemoData, Entry, EntryType } from './finance'
import type { Open, Route } from './navigation'
import { ChoiceSelect } from './choice-select'

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={'field ' + className}><span>{label}{hint && <small> {hint}</small>}</span>{children}</label>
}

export function AmountField({ value, set, label = 'Amount' }: { value: string; set: (value: string) => void; label?: string }) {
  return <Field label={label}><span className="amount-field"><span>Rs.</span><input name="amount" inputMode="decimal" autoComplete="off" value={value} onChange={event => set(event.target.value)} placeholder="0" maxLength={13} /></span></Field>
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? <p className="form-error" role="alert"><Icon name="warning" size={17} />{children}</p> : null
}

type HistoryFilters = { filter: NonNullable<Route['filter']>; category: string; period: string }
const historyTypes = [{ value: 'all', label: 'All types' }, { value: 'expense', label: 'Expenses' }, { value: 'income', label: 'Income' }] as const
const defaultFilters: HistoryFilters = { filter: 'all', category: '', period: MONTH }

export function History({ data, route, update, back, open }: { data: DemoData; route: Route; update: (route: Route) => void; back?: () => void; open: Open }) {
  const [draft, setDraft] = useState<HistoryFilters | null>(null)
  const query = route.query ?? ''
  const filter = route.filter ?? 'all'
  const category = route.category ?? ''
  const period = route.period ?? MONTH
  const currency = data.settings.currency
  const needle = query.trim().toLowerCase()
  const months = [...new Set([MONTH, PREVIOUS_MONTH, ...data.entries.map(item => item.date.slice(0, 7))])].sort().reverse()
  const categoryOptions = data.categories.filter(item => draft?.filter === 'income' ? item.id === 'income' : draft?.filter === 'expense' ? item.id !== 'income' : true)
  const filterCount = Number(filter !== 'all') + Number(Boolean(category)) + Number(period !== MONTH)
  const matches = sortEntries(data.entries.filter(entry =>
    (period === 'all' || entry.date.startsWith(period)) && (!category || entry.category === category) &&
    (!route.date || entry.date === route.date) && (filter === 'all' || entry.kind === filter) &&
    (!needle || (entry.title + ' ' + (entry.note ?? '') + ' ' + categoryFor(data, entry.category).name).toLowerCase().includes(needle))))
  const clean = () => update({ view: 'history' })
  const typeLabel = historyTypes.find(item => item.value === filter)?.label ?? 'All types'
  const periodLabel = period === 'all' ? 'All months' : formatDate(period + '-01', { month: 'long', year: 'numeric' })
  return <div className="screen history-screen">
    <ScreenHeader title="History" onBack={back} />
    <div className="history-search">
      <label className="search-box"><Icon name="search" size={14} /><span className="sr-only">Search transactions</span><input value={query} onChange={event => update({ ...route, query: event.target.value })} placeholder="Search transactions" /></label>
      <IconButton icon="sliders" className="filter-trigger" label={filterCount ? 'Filter transactions, ' + filterCount + ' active' : 'Filter transactions'}
        onClick={() => setDraft({ filter, category, period })}>{filterCount > 0 && <span className="filter-count" aria-hidden="true">{filterCount}</span>}</IconButton>
    </div>
    <h2>{periodLabel}</h2>
    <div className="history-filter"><span className="month-chip">{category ? categoryFor(data, category).name + ' · ' + typeLabel : typeLabel}</span>
      {filterCount > 0 && <TextLink onClick={clean}>Clear filters</TextLink>}</div>
    {matches.length ? <div className="history-rows">{matches.map(entry => <EntryRow dateFormat={data.settings.dateFormat} key={entry.id} entry={entry} category={categoryFor(data, entry.category)} currency={currency} onClick={() => open({ view: 'entry-detail', id: entry.id })} />)}</div> :
      <div className="history-empty"><ReferenceArt className="history-empty-art" name="emptyHistory" /><h2>No transactions found</h2><p>Try a different search or filter.</p>
        {filterCount === 0 && <TextLink onClick={clean}>Clear filters</TextLink>}</div>}
    {draft && <Sheet title="Filter transactions" inPhone onClose={() => setDraft(null)}>
      {dismiss => <form className="stack-form filter-form" onSubmit={event => {
        event.preventDefault()
        dismiss(() => update({ ...route, ...draft, date: undefined }))
      }}>
        <div className="field"><span>Transaction type</span>
          <Segment label="Transaction type" list={historyTypes} value={draft.filter} onChange={value => {
            const keep = value === 'all' || (value === 'income' ? draft.category === 'income' : draft.category !== 'income')
            setDraft({ ...draft, filter: value, category: keep ? draft.category : '' })
          }} />
        </div>
        <ChoiceSelect label="Category" value={draft.category} onChange={category => setDraft({ ...draft, category })}
          options={[{ value: '', label: 'All categories' }, ...categoryOptions.map(item => ({ value: item.id, label: item.name }))]} />
        <ChoiceSelect label="Month" value={draft.period} onChange={period => setDraft({ ...draft, period })}
          options={[{ value: 'all', label: 'All months' }, ...months.map(month => ({ value: month, label: formatDate(month + '-01', { month: 'long', year: 'numeric' }) }))]} />
        <div className="filter-actions"><Button variant="secondary" onClick={() => setDraft({ ...defaultFilters })}>Reset</Button><Button type="submit" icon="check">Apply filters</Button></div>
      </form>}
    </Sheet>}
  </div>
}

type EntryFormProps = {
  data: DemoData; kind: EntryType; initial?: Partial<Entry>; review?: boolean; back: () => void;
  save: (entry: Entry) => void; voice?: (draft: Partial<Entry>) => void; retry?: () => void; manual?: (draft: Partial<Entry>) => void
}

export function EntryForm({ data, kind, initial, review, back, save, voice, retry, manual }: EntryFormProps) {
  const entryKind = kind
  const [amount, setAmount] = useState(initial?.amount !== undefined ? (initial.amount / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 }) : review ? '35' : '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [date, setDate] = useState(initial?.date ?? TODAY)
  const [note, setNote] = useState(initial?.note ?? '')
  const [receipt, setReceipt] = useState(initial?.receipt)
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const edit = Boolean(initial?.id)
  const title = review ? 'Review Voice Entry' : edit ? 'Edit transaction' : entryKind === 'expense' ? 'Add Expense' : 'Add Income'
  const categories = data.categories.filter(item => item.id !== 'income' && (!item.archived || (Boolean(initial?.id) && initial?.category === item.id)))
  function draft(): Partial<Entry> {
    return { id: initial?.id, amount: readAmount(amount) ?? undefined, title: initial?.title, category, date, note, receipt }
  }
  async function attach(file?: File) {
    if (!file) return
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 1_000_000) {
      setError('Choose a PNG, JPEG, WebP, or GIF image up to 1 MB.')
      return
    }
    setReading(true)
    setError('')
    try {
      const result = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      setReceipt(result)
    } catch { setError('The image could not be opened. Try another receipt.') }
    finally { setReading(false) }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    const cents = readAmount(amount)
    if (cents === null) { setError('Enter an amount greater than zero, with up to two decimal places.'); return }
    if (entryKind === 'expense' && !categories.some(item => item.id === category)) { setError('Choose a category for this expense.'); return }
    if (!date) { setError('Choose a date for this transaction.'); return }
    const selected = entryKind === 'income' ? 'income' : category
    save({ id: initial?.id ?? id(), kind: entryKind, title: initial?.title || (note.trim() && !initial?.id ? note.trim().slice(0, 70) : entryKind === 'income' ? 'Income' : categoryFor(data, selected).name), amount: cents, category: selected, date, note: note.trim() || undefined, receipt })
  }
  return <div className={'screen entry-screen ' + (review ? 'review-screen' : '')}>
    <ScreenHeader title={title} onBack={back} />
    {review && <>
      <div className="voice-transcript"><span className="eyebrow">Recognised speech</span><strong>“Lunch, thirty-five rupees.”</strong></div>
      <div className="review-warning"><ReferenceArt name="warning" /><div><strong>Check the amount</strong><p>Speech recognition may mishear numbers.</p></div></div>
    </>}
    <form className="stack-form" onSubmit={submit} noValidate>
      <AmountField value={amount} set={setAmount} />
      {review && <Button variant="secondary" onClick={() => { setAmount('350'); setError('') }}>Use Rs. 350</Button>}
      {entryKind === 'expense' && (review
        ? <ChoiceSelect label="Category" value={category} onChange={setCategory} options={categories.map(item => ({ value: item.id, label: item.name }))} />
        : <fieldset className="category-field"><legend>Category</legend><div className="category-grid">
          {categories.map(item => <button type="button" key={item.id} data-draft-change aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.name}</button>)}
        </div></fieldset>)}
      {!review && <Field label="Note (optional)"><input value={note} onChange={e => setNote(e.target.value)} maxLength={250} /></Field>}
      <DateField value={date} onChange={setDate} format={data.settings.dateFormat} />
      {entryKind === 'expense' && !review && <div className="form-attachments">
        {receipt ? <div className="receipt-attached" data-draft-change><img src={receipt} alt="Attached receipt" /><span>Receipt attached</span><IconButton icon="close" label="Remove receipt" onClick={() => setReceipt(undefined)} /></div> :
          <label className="attach-btn"><Icon name="attach" size={13} /><span>{reading ? 'Opening image…' : 'Attach receipt image'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={reading} onChange={event => void attach(event.target.files?.[0])} /></label>}
        {voice && <Button variant="soft" icon="wave" onClick={() => voice(draft())}>Record with voice</Button>}
      </div>}
      <FormError>{error}</FormError>
      <div className="form-actions"><Button type="submit" disabled={reading}>{edit ? 'Save changes' : 'Save ' + entryKind}</Button>
        {retry && <Button variant="secondary" onClick={retry}>Record again</Button>}
        {manual && <Button variant="text" onClick={() => manual(draft())}>Continue typing</Button>}
      </div>
    </form>
  </div>
}

export function VoiceFlow({ review, manual, back }: { review: () => void; manual: () => void; back: () => void }) {
  const [phase, setPhase] = useState<'listening' | 'processing'>('listening')
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (phase !== 'listening') return
    const time = window.setInterval(() => setSeconds(value => value + 1), 1000)
    return () => window.clearInterval(time)
  }, [phase])
  useEffect(() => {
    if (phase !== 'processing') return
    const time = window.setTimeout(review, 650)
    return () => window.clearTimeout(time)
  }, [phase, review])
  return <div className="screen voice-screen">
    <ScreenHeader title="Voice Entry" onBack={back} action={<IconButton icon="close" label="Close voice entry" onClick={back} />} />
    {phase === 'listening' ? <div className="voice-content">
      <h2>Listening…</h2><p>Say the amount and what you spent it on.</p>
      <Wave live />
      <span className="voice-status" role="status">00:{String(seconds).padStart(2, '0')} · Recording</span>
      <div className="voice-transcript"><span className="eyebrow">Example</span><strong>“I spent 350 rupees on lunch.”</strong></div>
      <Button onClick={() => setPhase('processing')}>Stop &amp; review</Button>
      <Button variant="text" onClick={manual}>Type instead</Button>
    </div> : <div className="checking-content">
      <ReferenceArt name="checking" /><span className="checking-spinner" aria-hidden="true" />
      <strong role="status">Checking what we heard…</strong><p>Review the details before saving.</p>
    </div>}
  </div>
}

export function EntrySuccess({ data, entry, done, detail }: { data: DemoData; entry: Entry; done: () => void; detail: () => void }) {
  const category = categoryFor(data, entry.category).name
  const amount = money(entry.amount, data.settings.currency)
  const title = entry.kind === 'expense' ? 'Expense saved' : 'Income saved'
  return <div className="screen success-screen">
    <span className="success-check"><ReferenceArt name="success" /></span>
    <h1 tabIndex={-1}>{title}</h1><p>{amount} was added to {category}.</p>
    <dl className="card success-details"><div><dt>Amount</dt><dd>{amount}</dd></div><div><dt>Category</dt><dd>{category}</dd></div>
      <div><dt>Date</dt><dd>{formatDate(entry.date, data.settings.dateFormat)}</dd></div></dl>
    <Button onClick={done}>Done</Button><Button variant="secondary" onClick={detail}>View transaction</Button>
  </div>
}

export function EntryDetail({ data, entry, back, edit, remove }: { data: DemoData; entry: Entry; back: () => void; edit: () => void; remove: () => void }) {
  const category = categoryFor(data, entry.category)
  return <div className="screen">
    <ScreenHeader title="Transaction" onBack={back} action={<IconButton icon="edit" label="Edit transaction" onClick={edit} />} />
    <section className="card detail-card">
      <BadgeIcon name={category.icon} tint={category.tint} /><h2>{entry.title}</h2>
      <strong className={'detail-money ' + (entry.kind === 'income' ? 'is-income' : '')}>{entry.kind === 'income' ? '+' : '−'}{money(entry.amount, data.settings.currency)}</strong>
      <dl className="detail-list"><div><dt>Category</dt><dd>{category.name}</dd></div><div><dt>Date</dt><dd>{formatDate(entry.date, data.settings.dateFormat)}</dd></div>
        {entry.note && <div><dt>Note</dt><dd>{entry.note}</dd></div>}</dl>
      {entry.receipt && <figure className="receipt-figure"><img src={entry.receipt} alt="Transaction receipt" /><figcaption>Receipt</figcaption></figure>}
    </section>
    <Button variant="secondary" icon="edit" onClick={edit}>Edit transaction</Button>
    <Button variant="text" icon="trash" onClick={remove}>Delete transaction</Button>
  </div>
}

const statusLabels = { 'on-track': 'On track', near: 'Near limit', at: 'At limit', over: 'Over budget' }

export function Budgets({ data, open, remove }: { data: DemoData; open: Open; remove: (id: string) => void }) {
  const currency = data.settings.currency
  const totals = monthlyTotals(data)
  return <div className="screen budgets-screen">
    <ScreenHeader title="Budgets" />
    <div className="period-row"><span className="eyebrow">Current period</span><span className="month-chip">Nov 2026</span></div>
    <button type="button" aria-label="Edit monthly budget" onClick={() => open({ view: 'monthly-limit' })} className="card budget-overview budget-summary">
      <div className="budget-heading"><h2>Monthly budget</h2><span className="status-pill">{totals.pct >= 100 ? 'Over budget' : 'On track'}</span></div>
      <div className="progress-caption"><strong>{money(totals.spent, currency)} of {money(data.monthlyBudget, currency)}</strong><b>{Math.round(totals.pct)}%</b></div>
      <Progress percentage={totals.pct} state={totals.pct >= 100 ? 'over' : 'green'} label="Monthly budget used" />
      <p>{money(Math.abs(totals.remaining), currency)} {totals.remaining < 0 ? 'over budget' : 'left to spend'}</p>
    </button>
    <Section title="Category limits" />
    <div className="budget-list">{data.budgets.map(budget => {
      const category = categoryFor(data, budget.category)
      const progress = budgetProgress(data, budget)
      return <article className="card removable-card" key={category.id}><button type="button" className="budget-row" onClick={() => open({ view: 'budget-detail', category: category.id })}>
        <BadgeIcon name={category.icon} /><span className="row-main"><strong>{category.name}</strong><small>{money(progress.spent, currency)} of {money(budget.limit, currency)}</small></span>
        <strong className="budget-percent">{Math.round(progress.percentage)}%</strong>
        <Progress percentage={progress.percentage} state={progress.status} label={category.name + ' budget used'} />
      </button><IconButton icon="trash" className="remove-card-btn" label={'Delete ' + category.name + ' category'} onClick={() => remove(category.id)} /></article>
    })}</div>
    {data.categories.filter(item => item.id !== 'income' && !item.archived && !data.budgets.some(budget => budget.category === item.id)).map(item =>
      <div className="card category-manage" key={item.id}><span>{item.name}</span><IconButton icon="trash" label={'Delete ' + item.name + ' category'} onClick={() => remove(item.id)} /></div>)}
    <Button onClick={() => open({ view: 'budget-form' })}>Create budget</Button>
  </div>
}

export function BudgetDetail({ data, budget, open, back, remove }: { data: DemoData; budget: Budget; open: Open; back: () => void; remove: (id: string) => void }) {
  const category = categoryFor(data, budget.category)
  const { spent, remaining, percentage, status } = budgetProgress(data, budget)
  const currency = data.settings.currency
  return <div className="screen budget-detail-screen">
    <ScreenHeader title={category.name + ' budget'} onBack={back} />
    <div className="budget-detail-lead"><BadgeIcon name={category.icon} /><h2>{category.name}</h2><p>1–30 November 2026</p>
      <strong className="detail-money">{money(spent, currency)}</strong><p>of {money(budget.limit, currency)}</p>
      {status !== 'on-track' && <span className={'status-pill status-' + status}>{statusLabels[status]}</span>}
    </div>
    <Progress percentage={percentage} state={status} label={category.name + ' budget used'} />
    <dl className="card budget-details"><div><dt>{remaining < 0 ? 'Over budget' : 'Remaining'}</dt><dd>{money(Math.abs(remaining), currency)}</dd></div><div><dt>Used</dt><dd>{Math.round(percentage)}%</dd></div></dl>
    <div className="item-actions"><Button onClick={() => open({ view: 'budget-form', category: category.id })}>Edit budget</Button><IconButton icon="trash" label="Delete category" onClick={() => remove(category.id)} /></div>
    <Button variant="text" onClick={() => open({ view: 'history', category: category.id, filter: 'expense', period: MONTH })}>View all {category.name.toLowerCase()} expenses</Button>
  </div>
}

export function BudgetForm({ data, initial, save, back, addCategory }: { data: DemoData; initial?: Budget; save: (budget: Budget) => void; back: () => void; addCategory: () => void }) {
  const available = data.categories.filter(category => !category.archived && category.id !== 'income' && (category.id === initial?.category || !data.budgets.some(budget => budget.category === category.id)))
  const [category, setCategory] = useState(initial?.category ?? available[0]?.id ?? '')
  const [limit, setLimit] = useState(initial ? (initial.limit / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 }) : '')
  const [threshold, setThreshold] = useState(initial?.threshold ?? 90)
  const [error, setError] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    const amount = readAmount(limit)
    if (!category) { setError('Choose a category with no existing budget.'); return }
    if (amount === null) { setError('Enter a valid monthly limit greater than zero.'); return }
    if (!Number.isInteger(threshold) || threshold < 50 || threshold > 100) { setError('Enter an alert threshold from 50% to 100%.'); return }
    save({ category, limit: amount, threshold })
  }
  return <div className="screen">
    <ScreenHeader title={initial ? 'Edit budget' : 'Create budget'} onBack={back} />
    <form className="stack-form" onSubmit={submit} noValidate>
      <ChoiceSelect label="Category" value={category} disabled={Boolean(initial)} onChange={setCategory} placeholder="Choose a category"
        options={available.map(item => ({ value: item.id, label: item.name }))} />
      {!initial && <TextLink onClick={addCategory}>Add a category</TextLink>}
      <AmountField label="Monthly limit" value={limit} set={setLimit} />
      <Field label="Budget alert threshold (%)"><input type="number" min="50" max="100" step="1" value={threshold || ''} onChange={event => setThreshold(Number(event.target.value))} /></Field>
      <p className="muted-note">When {threshold || '…'}% of the limit is used, a reminder appears in Notifications if budget reminders are on.</p>
      <FormError>{error}</FormError>
      <Button type="submit">Save budget</Button>
    </form>
  </div>
}

export function CategoryForm({ data, save, back }: { data: DemoData; save: (category: Category) => void; back: () => void }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [icon, setIcon] = useState('tag')
  const categoryIcons = [{ id: 'dots', label: 'Other' }, { id: 'home', label: 'Housing' }, { id: 'bag', label: 'Shopping' }, { id: 'book', label: 'Education' }, { id: 'bolt', label: 'Utilities' }]
  return <div className="screen"><ScreenHeader title="New category" onBack={back} subtitle="Make a category that fits your expenses." />
    <form className="stack-form" onSubmit={event => {
      event.preventDefault()
      const value = name.trim()
      if (!value) { setError('Enter a category name.'); return }
      if (data.categories.some(item => !item.archived && item.name.toLowerCase() === value.toLowerCase())) { setError('A category with that name already exists.'); return }
      save({ id: id(), name: value, icon: icon === 'tag' ? 'dots' : icon, color: '#d98749', tint: '#fff1df' })
    }}>
      <Field label="Name"><input value={name} onChange={event => setName(event.target.value)} maxLength={32} placeholder="e.g. House construction" /></Field>
      <fieldset className="category-field"><legend>Icon</legend><div className="category-grid">{categoryIcons.map(item => <button type="button" key={item.id} aria-pressed={(icon === 'tag' ? 'dots' : icon) === item.id} onClick={() => setIcon(item.id)}><Icon name={item.id} size={17} />{item.label}</button>)}</div></fieldset>
      <FormError>{error}</FormError><Button type="submit" icon="check">Create category</Button>
    </form>
  </div>
}

export function LimitForm({ title, initial, back, save, setup = false, initialIncome = 0, skip }: { title: string; initial: number; back: () => void; save: (limit: number, income?: number) => void; setup?: boolean; initialIncome?: number; skip?: () => void }) {
  const [limit, setLimit] = useState((initial / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 }))
  const [income, setIncome] = useState((initialIncome / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 }))
  const [error, setError] = useState('')
  return <div className="screen setup-screen"><ScreenHeader title={title} onBack={back} />
    {setup && <div className="setup-intro"><Mark size={36} /><h2>Your plan, your numbers</h2><p>Add a simple monthly income and budget. You can change these later.</p></div>}
    <form className="stack-form" onSubmit={event => {
      event.preventDefault()
      const budget = readAmount(limit)
      const parsed = readAmount(income)
      if (budget === null) { setError('Enter a monthly budget greater than zero.'); return }
      if (setup && parsed === null) { setError('Enter income greater than zero, or choose Set up later.'); return }
      save(budget, parsed ?? undefined)
    }}>
      {setup && <AmountField label="Monthly income" value={income} set={setIncome} />}
      <AmountField label="Monthly budget" value={limit} set={setLimit} />
      <FormError>{error}</FormError>
      <Button type="submit">{setup ? 'Finish setup' : 'Save monthly budget'}</Button>
      {setup && <Button variant="text" onClick={skip ?? back}>Set up later</Button>}
    </form>
  </div>
}
