import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Icon } from './art'

export type Choice = { value: string; label: string; detail?: string }

export function ChoiceSelect({ label, value, options, onChange, disabled = false, placeholder = 'Choose an option', compact = false }: {
  label: string; value: string; options: Choice[]; onChange: (value: string) => void;
  disabled?: boolean; placeholder?: string; compact?: boolean
}) {
  const root = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const uid = useId()
  const selected = options.find(option => option.value === value)
  const labelId = uid + '-label'
  const listId = uid + '-list'

  useLayoutEffect(() => {
    const anchor = trigger.current
    const popup = menu.current
    if (!open || !anchor || !popup) return
    let frame = 0
    const phone = anchor.closest<HTMLElement>('.phone')
    const body = phone?.querySelector('.device-body')
    const scroll = anchor.closest('.phone-scroll')
    const requestedHeight = compact ? 290 : 228

    // The native top layer escapes the mockup's scroll clipping while keeping the list in the combobox's DOM.
    let lastPosition = ''
    function place() {
      if (!anchor || !popup) return
      const rect = anchor.getBoundingClientRect()
      const bounds = body?.getBoundingClientRect()
      const scale = phone ? phone.getBoundingClientRect().width / phone.offsetWidth : 1
      if (!scale) { frame = requestAnimationFrame(place); return }
      const inset = 7 * scale
      const scrollBounds = scroll?.getBoundingClientRect()
      const floor = Math.min(innerHeight, scrollBounds?.bottom ?? bounds?.bottom ?? innerHeight) - inset
      const ceiling = Math.max(0, scrollBounds?.top ?? bounds?.top ?? 0) + inset
      const left = Math.max(8, (bounds?.left ?? 0) + inset)
      const right = Math.min(innerWidth - 8, (bounds?.right ?? innerWidth) - inset)
      const width = Math.min(right - left, Math.max(rect.width, (compact ? 198 : 155) * scale))
      const natural = Math.min(requestedHeight, popup.scrollHeight + 2)
      const down = floor - rect.bottom - inset
      const up = rect.top - ceiling - inset
      const above = down < natural * scale && up > down
      const key = [rect.left, rect.top, rect.bottom, width, scale, floor, ceiling, above].join('|')
      frame = requestAnimationFrame(place)
      if (key === lastPosition) return
      lastPosition = key
      const height = Math.min(requestedHeight, Math.max(38, (above ? up : down) / scale))
      const maxLeft = right - width
      popup.style.left = Math.max(left, Math.min(rect.left, maxLeft)) + 'px'
      popup.style.width = width / scale + 'px'
      popup.style.maxHeight = height + 'px'
      popup.style.scale = String(scale)
      popup.style.top = above ? 'auto' : rect.bottom + inset + 'px'
      popup.style.bottom = above ? innerHeight - rect.top + inset + 'px' : 'auto'
      popup.dataset.side = above ? 'above' : 'below'
    }
    popup.showPopover()
    place()
    popup.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
    return () => {
      cancelAnimationFrame(frame)
      if (popup.matches(':popover-open')) popup.hidePopover()
    }
  }, [open, compact])

  useEffect(() => {
    if (!open) return
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onOutside)
    return () => document.removeEventListener('pointerdown', onOutside)
  }, [open])

  function show(index = Math.max(0, options.findIndex(option => option.value === value))) {
    if (!options.length || disabled) return
    setActive(index)
    setOpen(true)
  }

  function commit(option: Choice) {
    onChange(option.value)
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        show(event.key === 'ArrowUp' ? options.length - 1 : undefined)
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (active + step + options.length) % options.length
      setActive(next)
      document.getElementById(listId + '-' + next)?.scrollIntoView({ block: 'nearest' })
      return
    }
    if (open && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault()
      const next = event.key === 'Home' ? 0 : options.length - 1
      setActive(next)
      document.getElementById(listId + '-' + next)?.scrollIntoView({ block: 'nearest' })
    }
    if (open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      if (options[active]) commit(options[active])
    }
  }

  return <div ref={root} className={'choice-control' + (compact ? ' choice-compact' : '')} data-choice-open={open}>
    <span id={labelId} className={compact ? 'sr-only' : 'choice-label'}>{label}</span>
    <button ref={trigger} type="button" className="choice-trigger" role="combobox" disabled={disabled || !options.length}
      aria-labelledby={labelId} aria-describedby={uid + '-value'} aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open ? listId + '-' + active : undefined}
      onKeyDown={navigate} onClick={() => open ? setOpen(false) : show()}>
      {compact && <Icon name="phone" size={16} />}
      <span id={uid + '-value'} className="choice-value">{selected?.label ?? placeholder}</span>
      <Icon name="down" size={15} className="choice-caret" />
    </button>
    {open && <div ref={menu} popover="manual" id={listId} role="listbox" aria-labelledby={labelId} className="choice-list">
      {options.map((option, index) => <button key={option.value} id={listId + '-' + index} type="button" role="option" tabIndex={-1}
        className="choice-option" data-active={index === active} aria-selected={option.value === value}
        onPointerMove={() => setActive(index)} onPointerDown={event => { if (event.pointerType === 'mouse') event.preventDefault() }} onClick={() => commit(option)}>
        <span>{option.label}{option.detail && <small>{option.detail}</small>}</span>
        {option.value === value && <Icon name="check" size={15} />}
      </button>)}
    </div>}
  </div>
}
