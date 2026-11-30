import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { App } from './app'
import { Icon, Mark } from './art'
import { ChoiceSelect } from './choice-select'
import { id, readDemo, STORAGE_KEY } from './finance'
import type { DemoData } from './finance'

const devices = [
  { id: 'iphone', label: 'iPhone', detail: 'Standard · 346 × 702', width: 346, height: 702, frame: 'original' },
  { id: 'compact', label: 'iPhone Compact', detail: 'Small · 320 × 635', width: 320, height: 635, frame: 'iphone' },
  { id: 'large', label: 'iPhone Plus', detail: 'Large · 391 × 765', width: 391, height: 765, frame: 'iphone' },
  { id: 'galaxy', label: 'Samsung Galaxy', detail: 'Android · 371 × 751', width: 371, height: 751, frame: 'galaxy' },
  { id: 'android', label: 'Android Compact', detail: 'Android · 347 × 705', width: 347, height: 705, frame: 'android' },
  { id: 'tablet', label: 'Tablet', detail: 'Portrait · 572 × 764', width: 572, height: 764, frame: 'tablet' },
] as const

type Preview = { key: string; device: string }
export type ChangeDemo = (change: (data: DemoData) => DemoData) => { previous: DemoData; next: DemoData; saved: boolean }

const sizes = devices.map(device => ({ value: device.id, label: device.label, detail: device.detail }))
const maxPreviews = 6

export function Workspace() {
  const [previews, setPreviews] = useState<Preview[]>(() => [{ key: id(), device: devices[0].id }])
  const [data, setData] = useState(readDemo)
  const shared = useRef(data)
  const canvas = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const [bounds, setBounds] = useState({ width: 0, height: 0, horizontalGap: 0 })
  const previewCount = previews.length
  const single = previewCount === 1

  useLayoutEffect(() => {
    const element = canvas.current
    const layout = track.current
    if (!element || !layout) return
    const controls = [...layout.querySelectorAll<HTMLElement>('.preview-unit-tools')]
    const unit = layout.querySelector<HTMLElement>('.preview-unit')
    if (!unit) return

    function measure() {
      if (!element || !layout || !unit) return
      const padding = getComputedStyle(layout)
      const controlsHeight = Math.max(0, ...controls.map(control => control.getBoundingClientRect().height))
      const verticalSpace = parseFloat(padding.paddingTop) + parseFloat(padding.paddingBottom)
        + parseFloat(getComputedStyle(unit).rowGap) + controlsHeight
      const width = element.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight)
      const height = element.clientHeight - verticalSpace
      const horizontalGap = parseFloat(padding.columnGap)
      setBounds(previous => previous.width === width && previous.height === height && previous.horizontalGap === horizontalGap
        ? previous : { width, height, horizontalGap })
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    controls.forEach(control => observer.observe(control))
    return () => observer.disconnect()
  }, [previewCount])

  const profiles = previews.map(preview => devices.find(device => device.id === preview.device) ?? devices[0])
  const widest = Math.max(...profiles.map(profile => profile.width))
  const tallest = Math.max(...profiles.map(profile => profile.height))
  const totalWidth = profiles.reduce((total, profile) => total + profile.width, 0)
  const available = Math.max(1, bounds.width)
  const fitWidth = (available - bounds.horizontalGap * (previewCount - 1)) / totalWidth
  const fitHeight = (bounds.height - 1) / tallest
  const minimum = single ? .01 : Math.min(.54, available / widest)
  const scale = Math.min(1, available / widest, Math.max(minimum, Math.min(fitWidth, fitHeight)))

  const changeDemo: ChangeDemo = (change) => {
    const previous = shared.current
    const next = change(previous)
    shared.current = next
    setData(next)
    let saved = false
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); saved = true } catch { /* Previews still share session data. */ }
    return { previous, next, saved }
  }

  function addPreview() {
    setPreviews(current => {
      if (current.length >= maxPreviews) return current
      const device = devices.find(item => !current.some(preview => preview.device === item.id)) ?? devices[0]
      return [...current, { key: id(), device: device.id }]
    })
  }

  function removePreview(key: string) {
    setPreviews(current => current.length === 1 ? current : current.filter(preview => preview.key !== key))
    add.current?.focus()
  }

  return <main className="preview-workspace">
    <header className="preview-toolbar">
      <div className="preview-brand"><Mark size={36} /><span>PaisaPlan</span></div>
      <button type="button" ref={add} onClick={addPreview} disabled={previews.length >= maxPreviews} className="preview-add">
        <Icon name="plus" size={17} /><span>Add mockup</span>
      </button>
    </header>
    <div className="preview-canvas" data-single={single} ref={canvas} tabIndex={single ? undefined : 0} aria-label="Device comparison area">
      <div className="preview-track" ref={track}>
        {previews.map((preview, index) => {
          const profile = profiles[index]
          const style = { '--device-width': profile.width + 'px', '--device-height': profile.height + 'px', '--display-scale': scale } as CSSProperties
          return <section className="preview-unit" style={style} data-frame={profile.frame} aria-label={'Mockup ' + (index + 1) + ': ' + profile.label} key={preview.key}>
            <div className="preview-unit-tools">
              <ChoiceSelect compact label={'Device for mockup ' + (index + 1)} value={profile.id} options={sizes}
                onChange={device => setPreviews(current => current.map(item => item.key === preview.key ? { ...item, device } : item))} />
              {previews.length > 1 && <button type="button" className="preview-remove" aria-label={'Remove mockup ' + (index + 1)} onClick={() => removePreview(preview.key)}><Icon name="close" size={16} /></button>}
            </div>
            <div className="preview-viewport"><App data={data} getData={() => shared.current} changeDemo={changeDemo} /></div>
          </section>
        })}
      </div>
    </div>
  </main>
}
