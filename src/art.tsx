import {
  Accessibility, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, Bell, BookOpen, BusFront,
  CalendarDays, ChartNoAxesCombined, ChartPie, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardList,
  Ellipsis, Eye, EyeOff, History, House, Laptop, ListFilter, LockKeyhole, LockKeyholeOpen, Mail,
  Mic, Paperclip, Pencil, Phone, Play, Plus, ReceiptText, RotateCcw, Search, Settings, ShieldCheck,
  ShoppingBag, Smartphone, Sparkles, Target, Trash2, TriangleAlert, UsersRound, Utensils, WalletCards, X, Zap,
  Banknote, Copy, Headset, SlidersHorizontal
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { CSSProperties } from 'react'

const icons: Record<string, LucideIcon> = {
  home: House, history: History, 'nav-history': History, budgets: WalletCards, 'nav-budgets': WalletCards,
  goals: Target, 'nav-goals': Target, target: Target, dots: Ellipsis, bell: Bell, chart: ChartPie, bars: ChartNoAxesCombined,
  'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight, 'arrow-down-left': ArrowDownLeft, back: ArrowLeft,
  chevron: ChevronRight, down: ChevronDown, plus: Plus, close: X, check: Check, mic: Mic, eye: Eye, 'eye-off': EyeOff,
  lock: LockKeyhole, unlock: LockKeyholeOpen, phone: Smartphone, calendar: CalendarDays, food: Utensils, bus: BusFront,
  bolt: Zap, book: BookOpen, bag: ShoppingBag, laptop: Laptop, shield: ShieldCheck, users: UsersRound, settings: Settings,
  search: Search, filter: ListFilter, sliders: SlidersHorizontal, receipt: ReceiptText, wave: AudioLines, refresh: RotateCcw,
  spark: Sparkles, help: CircleHelp, edit: Pencil, trash: Trash2, play: Play, accessibility: Accessibility, currency: Banknote,
  attach: Paperclip, warning: TriangleAlert, mail: Mail, call: Phone, copy: Copy, support: Headset, clipboard: ClipboardList,
}

export function Icon({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) {
  const Drawing = icons[name] ?? Ellipsis
  return <Drawing className={'icon ' + className} aria-hidden="true" focusable="false" size={size} strokeWidth={1.9} />
}

const artwork = {
  introReceipt: new URL('./illustrations/expense-list.webp', import.meta.url).href,
  introGrowth: new URL('./illustrations/financial-growth.webp', import.meta.url).href,
  introTarget: new URL('./illustrations/savings-target.webp', import.meta.url).href,
  checking: new URL('./illustrations/voice-entry.webp', import.meta.url).href,
  savings: new URL('./illustrations/savings-pot.webp', import.meta.url).href,
  mark: new URL('./illustrations/wallet.webp', import.meta.url).href,
  emptyHistory: new URL('./illustrations/empty-history.webp', import.meta.url).href,
  report: new URL('./illustrations/financial-report.webp', import.meta.url).href,
  bell: new URL('./illustrations/notification-bell.webp', import.meta.url).href,
  shared: new URL('./illustrations/shared-expenses.webp', import.meta.url).href,
  calendar: new URL('./illustrations/calendar-reminder.webp', import.meta.url).href,
  success: new URL('./illustrations/success.webp', import.meta.url).href,
  warning: new URL('./illustrations/warning.webp', import.meta.url).href,
}

export type Artwork = keyof typeof artwork

export function ReferenceArt({ name, className = '' }: { name: Artwork; className?: string }) {
  return <img className={className} src={artwork[name]} alt="" draggable={false} />
}

export function Mark({ size = 24 }: { size?: number }) {
  return <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true"><ReferenceArt name="mark" /></span>
}

export function SavingsArt() {
  const [paused, setPaused] = useState(false)
  return <button type="button" className="savings-art" data-paused={paused} aria-pressed={paused}
    aria-label={paused ? 'Resume savings illustration' : 'Pause savings illustration'} onClick={() => setPaused(!paused)}>
    <ReferenceArt name="savings" className="savings-static" />
    <ReferenceArt name="savings" className="savings-base" />
    <span className="savings-coins" aria-hidden="true"><i /><i /></span>
  </button>
}

export function StatusBar() {
  return <div className="device-status" aria-hidden="true"><span className="device-cutout" /></div>
}

export function Wave({ live }: { live: boolean }) {
  return <span className={'wave' + (live ? ' live' : '')} aria-hidden="true">
    {[12, 19, 31, 20, 39, 48, 31, 41, 22, 32, 16, 11, 20, 12, 17].map((height, index) =>
      <i key={index} style={{ '--height': height + 'px', '--index': index } as CSSProperties} />)}
  </span>
}













