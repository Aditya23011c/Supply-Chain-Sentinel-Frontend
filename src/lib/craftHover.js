// Cursor-reactive 3D block tilt helpers + optional Web Audio retro Minecraft SFX

let audioCtx = null
let sfxMuted = (() => {
  try {
    return localStorage.getItem('sentinel_sfx_muted') === '1'
  } catch {
    return false
  }
})()

export function isSfxMuted() {
  return sfxMuted
}

export function setSfxMuted(next) {
  sfxMuted = Boolean(next)
  try {
    localStorage.setItem('sentinel_sfx_muted', sfxMuted ? '1' : '0')
  } catch {
    /* ignore */
  }
  return sfxMuted
}

function getAudio() {
  if (sfxMuted || typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    audioCtx = new Ctx()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function playCraftSfx(kind = 'click') {
  if (typeof document !== 'undefined' && !document.documentElement.classList.contains('craft')) return
  const ctx = getAudio()
  if (!ctx) return

  const now = ctx.currentTime
  const playNote = (f1, f2, dur, type = 'square', peak = 0.05, delay = 0) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(f1, now + delay)
    osc.frequency.exponentialRampToValueAtTime(Math.max(50, f2), now + delay + dur)
    gain.gain.setValueAtTime(0.001, now + delay)
    gain.gain.linearRampToValueAtTime(peak, now + delay + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + delay)
    osc.stop(now + delay + dur + 0.02)
  }

  if (kind === 'hover') {
    playNote(620, 740, 0.04, 'triangle', 0.022)
  } else if (kind === 'click') {
    playNote(480, 320, 0.06, 'square', 0.045)
  } else if (kind === 'reject') {
    playNote(210, 120, 0.14, 'sawtooth', 0.055)
  } else if (kind === 'approve') {
    // Classic 3-note XP level-up chime
    playNote(523.25, 523.25, 0.09, 'triangle', 0.06, 0)
    playNote(659.25, 659.25, 0.09, 'triangle', 0.06, 0.08)
    playNote(783.99, 1046.5, 0.18, 'triangle', 0.07, 0.16)
  }
}

// Returns pointer event handlers that set CSS variables (--mx, --my, --rx, --ry)
// for cursor-reactive Minecraft block tilt + glint without triggering React re-renders.
export function craftTiltProps(maxTilt = 6) {
  return {
    onPointerMove(e) {
      if (e.pointerType === 'touch') return
      const el = e.currentTarget
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      const rx = ((0.5 - py) * 2 * maxTilt).toFixed(2)
      const ry = ((px - 0.5) * 2 * maxTilt).toFixed(2)
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
      el.style.setProperty('--rx', `${rx}deg`)
      el.style.setProperty('--ry', `${ry}deg`)
    },
    onPointerLeave(e) {
      const el = e.currentTarget
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
      el.style.setProperty('--mx', '50%')
      el.style.setProperty('--my', '50%')
    },
  }
}
