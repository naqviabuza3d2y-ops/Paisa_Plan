export function budgetTone(enabled: boolean) {
  if (typeof AudioContext !== 'function') return
  try {
    const audio = new AudioContext()
    const oscillator = audio.createOscillator()
    const volume = audio.createGain()
    const start = audio.currentTime
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(enabled ? 480 : 420, start)
    oscillator.frequency.exponentialRampToValueAtTime(enabled ? 830 : 215, start + .18)
    volume.gain.setValueAtTime(.001, start)
    volume.gain.exponentialRampToValueAtTime(.075, start + .025)
    volume.gain.exponentialRampToValueAtTime(.001, start + .22)
    oscillator.connect(volume).connect(audio.destination)
    oscillator.onended = () => { void audio.close().catch(() => {}) }
    void audio.resume().catch(() => {})
    oscillator.start(start)
    oscillator.stop(start + .23)
  } catch { /* Audio output is optional on a browser with no audio device. */ }
}

export function vibratePhone(phone: HTMLElement | null, reduced: boolean) {
  navigator.vibrate?.([28, 30, 35])
  if (reduced || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  phone?.animate([{translate:'0'}, {translate:'-3px'}, {translate:'3px'}, {translate:'-2px'}, {translate:'2px'}, {translate:'0'}],
    {duration: 240, easing: 'ease-in-out'})
}
