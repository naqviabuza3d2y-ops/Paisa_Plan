import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties, PointerEvent, ReactNode, RefObject } from 'react'
import { dockDisplacement, dockDisplacementScale } from './dock-optics'
import { Icon, ReferenceArt } from './art'
import type { Artwork } from './art'
import { formatDate, money } from './finance'
import type { Category, Currency, DateFormat, Entry } from './finance'

export const tabs = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'history', label: 'History', icon: 'nav-history' },
  { id: 'budgets', label: 'Budgets', icon: 'nav-budgets' },
  { id: 'goals', label: 'Goals', icon: 'nav-goals' },
  { id: 'more', label: 'More', icon: 'dots' },
] as const
export type Tab = typeof tabs[number]['id']

export const PhoneHost = createContext<RefObject<HTMLDivElement | null> | null>(null)

function useSlideSelection(count: number, onSelect: (index: number) => void) {
  const [position, setPosition] = useState<number | null>(null)
  const gesture = useRef<{ id: number; start: number; engaged: boolean } | null>(null)
  const blockClick = useRef(false)

  function at(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const fromLeft = (event.clientX - rect.left) / rect.width
    return Math.max(0, Math.min(count - 1, fromLeft * count - .5))
  }

  function release(event: PointerEvent<HTMLElement>, cancelled = false) {
    const drag = gesture.current
    if (!drag || drag.id !== event.pointerId) return
    gesture.current = null
    setPosition(null)
    if (!drag.engaged) return
    blockClick.current = true
    if (!cancelled) onSelect(Math.round(at(event)))
  }

  return {
    position,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (!event.isPrimary || event.button !== 0) return
        blockClick.current = false
        gesture.current = { id: event.pointerId, start: event.clientX, engaged: false }
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const drag = gesture.current
        if (!drag || drag.id !== event.pointerId) return
        if (!drag.engaged) {
          if (Math.abs(event.clientX - drag.start) < 8) return
          if (!event.currentTarget.contains(event.target as Node) || (!event.buttons && event.pointerType === 'mouse')) {
            gesture.current = null
            return
          }
          drag.engaged = true
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        setPosition(at(event))
      },
      onPointerUp: release,
      onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLElement>) => release(event, true),
      onPointerLeave(event: PointerEvent<HTMLElement>) {
        if (gesture.current?.id === event.pointerId && !gesture.current.engaged) gesture.current = null
      },
      onClickCapture(event: React.MouseEvent<HTMLElement>) {
        if (blockClick.current && event.detail > 0) { blockClick.current = false; event.stopPropagation() }
      },
    },
  }
}

export function TabBar({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  const selected = Math.max(0, tabs.findIndex(tab => tab.id === current))
  const { position, handlers } = useSlideSelection(tabs.length, index => onChange(tabs[index].id))
  const filterId = 'dock-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const dock = useRef<HTMLElement>(null)
  const [refraction, setRefraction] = useState<{ image: string; width: number; height: number }>()
  useLayoutEffect(() => {
    const element = dock.current
    if (!element || !CSS.supports('backdrop-filter', 'url("#dock")')) return
    let previousSize = ''
    function update() {
      if (!element) return
      const width = element.offsetWidth
      const height = element.offsetHeight
      if (!width || !height) return
      const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius)
      const size = width + 'x' + height + 'x' + radius
      if (size === previousSize) return
      previousSize = size
      const image = dockDisplacement(width, height, radius)
      if (image) setRefraction({ image, width, height })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  }, [])

  return <nav ref={dock} className="tab-dock" data-refraction={refraction ? 'bevel' : undefined} aria-label="PaisaPlan navigation"
    data-dragging={position !== null} style={{ '--tab-position': position ?? selected, '--dock-filter': 'url(#' + filterId + ')' } as CSSProperties}
    {...handlers}>
    {refraction && <svg className="glass-filter" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id={filterId} filterUnits="userSpaceOnUse" x="-22" y="-22"
        width={refraction.width + 44} height={refraction.height + 44} colorInterpolationFilters="sRGB">
        <feImage href={refraction.image} x="0" y="0" width={refraction.width} height={refraction.height}
          preserveAspectRatio="none" result="dock-normal-map" />
        <feDisplacementMap in="SourceGraphic" in2="dock-normal-map" scale={dockDisplacementScale}
          xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>}
    <span className="glass-shine" aria-hidden="true" />
    <span className="tab-glider" aria-hidden="true" />
    {tabs.map(tab => <button type="button" key={tab.id} className="tab" aria-current={tab.id === current ? 'page' : undefined} onClick={() => onChange(tab.id)}>
      <Icon name={tab.icon} size={18} /><span>{tab.label}</span>
    </button>)}
  </nav>
}

export function IconButton({ icon, label, onClick, className = '', children }: { icon: string; label: string; onClick: () => void; className?: string; children?: ReactNode }) {
  return <button type="button" className={'icon-btn ' + className} onClick={onClick} aria-label={label} title={label}>
    <Icon name={icon} size={20} />{children}
  </button>
}

export function BadgeIcon({ name, tint, color, className = '' }: { name: string; tint?: string; color?: string; className?: string }) {
  return <span className={'badge-icon ' + className} style={{ '--badge-bg': tint, '--badge-fg': color } as CSSProperties}><Icon name={name} size={20} /></span>
}

export function ScreenHeader({ title, onBack, action, subtitle }: { title: string; onBack?: () => void; action?: ReactNode; subtitle?: string }) {
  return <header className={'screen-heading' + (onBack ? ' has-back' : '')}>
    {onBack && <IconButton icon="chevron" label="Go back" onClick={onBack} />}
    <div><h1 tabIndex={-1}>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {action}
  </header>
}

export function Button({ children, onClick, icon, variant = 'primary', type = 'button', disabled = false }: {
  children: ReactNode; onClick?: () => void; icon?: string; variant?: 'primary' | 'secondary' | 'soft' | 'text' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean
}) {
  return <button type={type} className={'btn btn-' + variant} onClick={onClick} disabled={disabled}>{icon && <Icon name={icon} size={18} className={icon === 'wave' ? 'voice-indicator' : ''} />}{children}</button>
}

export function Progress({ percentage, state = 'green', label }: { percentage: number; state?: string; label: string }) {
  return <div className={'progress progress-' + state} role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.max(0, Math.round(percentage)))}
    aria-valuetext={Math.round(percentage) + '%'}>
    <span style={{ width: Math.min(100, Math.max(0, percentage)) + '%' }} />
  </div>
}

export function Section({ title, aside }: { title: string; aside?: ReactNode }) {
  return <div className="section-heading"><h2>{title}</h2>{aside}</div>
}

export function TextLink({ children, onClick, trailing = false }: { children: ReactNode; onClick: () => void; trailing?: boolean }) {
  return <button type="button" className="text-link" onClick={onClick}>{children}{trailing && <Icon name="chevron" size={15} />}</button>
}

export function EntryRow({ entry, category, currency, onClick, dateFormat }: { entry: Entry; category: Category; currency: Currency; dateFormat?: DateFormat; onClick: () => void }) {
  return <button type="button" className="entry-row" onClick={onClick}>
    <BadgeIcon name={category.icon} tint={category.tint} />
    <span className="row-main"><strong>{entry.title}</strong><small>{category.name} · {formatDate(entry.date, dateFormat)}</small></span>
    <strong className={'row-amount ' + (entry.kind === 'income' ? 'is-income' : 'is-expense')}>{entry.kind === 'income' ? '+ ' : '− '}{money(entry.amount, currency)}</strong>
  </button>
}

export function ActionRow({ icon, title, text, onClick, end, tint }: { icon: string; title: string; text?: string; onClick: () => void; end?: ReactNode; tint?: string }) {
  return <button type="button" className="action-row" onClick={onClick}>
    <BadgeIcon name={icon} tint={tint} /><span className="row-main"><strong>{title}</strong>{text && <small>{text}</small>}</span>
    {end ?? <Icon name="chevron" size={17} className="trailing-icon" />}
  </button>
}

export function Empty({ icon = 'search', artwork, title, text, children }: { icon?: string; artwork?: Artwork; title: string; text: string; children?: ReactNode }) {
  return <div className="empty">{artwork ? <ReferenceArt name={artwork} className="empty-art" /> : <BadgeIcon name={icon} />}<h2>{title}</h2><p>{text}</p>{children}</div>
}

export function Toggle({ label, hint, active, onChange }: { label: string; hint?: string; active: boolean; onChange: () => void }) {
  return <label className="toggle-row"><span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    <span className="toggle-value" aria-hidden="true">{active ? 'On' : 'Off'}</span><input type="checkbox" role="switch" checked={active} onChange={onChange} /><i aria-hidden="true" />
  </label>
}

export function Segment<T extends string>({ label, list, value, onChange }: { label: string; list: readonly { value: T; label: string }[]; value: T; onChange: (next: T) => void }) {
  const selected = Math.max(0, list.findIndex(item => item.value === value))
  const { position, handlers } = useSlideSelection(list.length, index => onChange(list[index].value))
  return <div className="segment" role="group" aria-label={label} data-dragging={position !== null}
    style={{ '--segment-count': list.length, '--segment-index': position ?? selected } as CSSProperties} {...handlers}>
    <span className="segment-glider" aria-hidden="true" />
    {list.map(item => <button type="button" key={item.value} aria-pressed={value === item.value} onClick={() => onChange(item.value)}>{item.label}</button>)}
  </div>
}

type SheetDismiss = (afterDismiss?: () => void) => void

function reduceSheetMotion(panel: HTMLElement) {
  return panel.closest<HTMLElement>('.phone')?.dataset.motion === 'reduced' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function Sheet({ title, children, onClose, eyebrow, inPhone = false }: {
  title: string
  children: ReactNode | ((dismiss: SheetDismiss) => ReactNode)
  onClose: () => void
  eyebrow?: string
  inPhone?: boolean
}) {
  const host = useContext(PhoneHost)
  const panel = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const animations = useRef<Animation[]>([])
  const closing = useRef(false)
  const [exiting, setExiting] = useState(false)
  const label = useId()
  const close = useRef(onClose)
  close.current = onClose

  function dismiss(afterDismiss?: () => void) {
    if (closing.current) return
    closing.current = true
    const finish = () => { close.current(); afterDismiss?.() }
    const node = panel.current
    const backdrop = scrim.current
    if (!node || !backdrop || reduceSheetMotion(node) || !node.animate) {
      finish()
      return
    }
    const panelStart = getComputedStyle(node).transform
    const backdropStart = getComputedStyle(backdrop).opacity
    animations.current.forEach(animation => animation.cancel())
    setExiting(true)
    animations.current = [
      node.animate([{ transform: panelStart }, { transform: 'translateY(100%)' }],
        { duration: 280, easing: 'cubic-bezier(.42,0,.72,.42)', fill: 'forwards' }),
      backdrop.animate([{ opacity: backdropStart }, { opacity: '0' }],
        { duration: 250, easing: 'ease-out', fill: 'forwards' }),
    ]
    void Promise.all(animations.current.map(animation => animation.finished)).then(() => {
      if (panel.current === node) finish()
    }, () => { /* Unmounting cancels work belonging to this sheet. */ })
  }

  useLayoutEffect(() => {
    const node = panel.current
    const backdrop = scrim.current
    if (!node || !backdrop) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = node.closest('.phone')?.querySelector<HTMLElement>('.device-body')
    const wasInert = body?.inert ?? false
    if (body) body.inert = true

    if (!reduceSheetMotion(node) && node.animate) {
      animations.current = [
        node.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }],
          { duration: 380, easing: 'cubic-bezier(.2,.78,.25,1)', fill: 'backwards' }),
        backdrop.animate([{ opacity: '0' }, { opacity: '1' }],
          { duration: 270, easing: 'ease-out', fill: 'backwards' }),
      ]
    }
    node.focus({ preventScroll: true })
    function keyboard(event: KeyboardEvent) {
      if (closing.current) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (event.key === 'Escape') {
        if (event.target instanceof Element && event.target.closest('[data-choice-open="true"]')) return
        event.preventDefault()
        event.stopPropagation()
        dismiss()
        return
      }
      if (event.key !== 'Tab') return
      const items = Array.from(node!.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex="0"]'))
        .filter(item => item.tabIndex >= 0)
      const first = items[0]
      const last = items.at(-1)
      if (!first || !last) { event.preventDefault(); return }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    node.addEventListener('keydown', keyboard)
    return () => {
      node.removeEventListener('keydown', keyboard)
      animations.current.forEach(animation => animation.cancel())
      if (body) body.inert = wasInert
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  const layer = <div className="sheet-layer" data-exiting={exiting || undefined}>
    <div className="sheet-scrim" ref={scrim} onClick={() => dismiss()} aria-hidden="true" />
    <div className="sheet" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={label}>
      <div className="sheet-title"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2 id={label}>{title}</h2></div><IconButton icon="close" label="Close dialog" onClick={() => dismiss()} /></div>
      {typeof children === 'function' ? children(dismiss) : children}
    </div>
  </div>
  const frame = inPhone ? host?.current : null
  return frame ? createPortal(layer, frame) : layer
}

type Slice = { id: string; name: string; color: string; amount: number }
const polar = (degrees: number) => {
  const radians = degrees * Math.PI / 180
  return [88 + 66 * Math.cos(radians), 88 + 66 * Math.sin(radians)]
}

export function Donut({ slices, currency, active, onPick }: { slices: Slice[]; currency: Currency; active: string | null; onPick: (id: string) => void }) {
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0)
  const chosen = slices.find(slice => slice.id === active)
  const gap = 19
  let cursor = -90
  return <div className="donut" aria-label="Spending by category">
    <svg viewBox="0 0 176 176" className="donut-graphic" aria-hidden="true">
      {slices.length === 1 && <circle cx="88" cy="88" r="66" fill="none" stroke={slices[0].color} strokeWidth="17"
        className="single-donut-slice" onClick={() => onPick(slices[0].id)} />}
      {slices.length > 1 && slices.map((slice, index) => {
        const span = Math.min(355, (360 - gap * slices.length) * slice.amount / total)
        const start = cursor + gap / 2
        const end = start + span
        cursor += span + gap
        const from = polar(start)
        const to = polar(end)
        const path = 'M ' + from.join(' ') + ' A 66 66 0 ' + (span > 180 ? '1' : '0') + ' 1 ' + to.join(' ')
        return <path key={slice.id} d={path} pathLength="1" fill="none" stroke={slice.color} strokeWidth="17" strokeLinecap="round"
          onClick={() => onPick(slice.id)} className={'donut-slice' + (active && active !== slice.id ? ' dimmed' : '')}
          style={{ '--slice-index': index } as CSSProperties} />
      })}
    </svg>
    <div className="donut-center" aria-live="polite"><span>{chosen?.name ?? 'Total spending'}</span><strong>{money(chosen?.amount ?? total, currency)}</strong></div>
  </div>
}

export function DateField({ label = 'Date', value, onChange, format }: {label?: string; value: string; onChange: (value: string) => void; format: DateFormat}) {
  return <label className="field"><span>{label}</span><span className="date-field">
    <span aria-hidden="true">{value ? formatDate(value, format) : 'Choose date'}</span>
    <input aria-label={label} type="date" value={value} onChange={event => onChange(event.target.value)} />
  </span></label>
}
