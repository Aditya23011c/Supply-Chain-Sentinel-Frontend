// Pixel-art interactive "live wallpaper": day/night cycle, cursor parallax,
// pixel block cursor + sparks, animated mobs (sheep/creeper/bees), trees, clouds, stars, fireflies, rain.
// Renders to a LOW-RES canvas that CSS scales up crisply => chunky Minecraft blocks on any screen.
const CYCLE = 110 // seconds for one full day
const START = 0.12 * CYCLE // begin in the morning

const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const C = {
  dayTop: [62, 166, 255],
  dayBot: [184, 236, 255],
  nightTop: [12, 18, 52],
  nightBot: [34, 46, 102],
  duskTop: [122, 74, 158],
  duskBot: [255, 166, 92],
  far: [
    [118, 198, 158],
    [28, 48, 68],
  ],
  mid: [
    [82, 182, 86],
    [22, 54, 42],
  ],
  grass: [
    [104, 214, 58],
    [32, 78, 38],
  ],
  dirt: [
    [146, 98, 64],
    [54, 36, 28],
  ],
  stone: [
    [138, 144, 156],
    [46, 50, 62],
  ],
  trunk: [
    [134, 90, 48],
    [42, 28, 18],
  ],
  leaves: [
    [62, 166, 48],
    [22, 62, 28],
  ],
  cloudDay: [255, 255, 255],
  cloudNight: [82, 92, 132],
}

const FLOWER_COLORS = [
  [255, 72, 64],   // poppy
  [255, 228, 66],  // dandelion
  [64, 228, 255],  // blue orchid
  [255, 134, 212], // pink tulip
]

const LAYERS = [
  { base: 0.62, amp: 0.07, k1: 2, k2: 5, p1: 0.4, p2: 1.7, speed: 1.2, parallax: 2.2 },
  { base: 0.73, amp: 0.055, k1: 3, k2: 7, p1: 2.1, p2: 0.3, speed: 2.6, parallax: 4.5 },
  { base: 0.85, amp: 0.04, k1: 4, k2: 9, p1: 4.0, p2: 2.2, speed: 4.8, parallax: 8.0 },
]

export function createScene(canvas, opts) {
  const ctx = canvas.getContext('2d')
  const reduce = !!opts.reduce
  let W = 0
  let H = 0
  let raf = 0
  let last = 0
  let t0 = 0
  let stars = []
  let trees = []
  let flowers = []
  let clouds = []
  let flies = []
  let drops = []
  let mobs = []
  let bees = []
  const sparks = []
  const rain = { f: 0, target: 0, next: 28, until: 0 }
  const off = [0, 0, 0]

  // Cursor / touch state (normalized 0..1)
  const pointer = { nx: 0.5, ny: 0.5, sx: 0.5, sy: 0.5, active: false, lastSpawnX: -1, lastSpawnY: -1 }
  let statusMode = 'idle' // 'idle' | 'running' | 'approved' | 'escalated'
  let prevStatus = 'idle'
  let celebratePulse = 0

  const px = (x, y, w, h) =>
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)))

  const hh = (l, x, yShift = 0) => {
    const a = (2 * Math.PI) / W
    return (
      Math.round(
        (H * l.base +
          yShift +
          H * l.amp * (Math.sin(a * l.k1 * x + l.p1) + 0.5 * Math.sin(a * l.k2 * x + l.p2))) /
          2
      ) * 2
    )
  }

  function spawnSpark(x, y, palette, count = 4, speed = 16) {
    if (reduce || sparks.length > 90) return
    for (let i = 0; i < count; i++) {
      const col = palette[Math.floor(Math.random() * palette.length)]
      sparks.push({
        x,
        y,
        vx: (Math.random() - 0.5) * speed,
        vy: -6 - Math.random() * (speed * 0.8),
        life: 0.45 + Math.random() * 0.5,
        maxLife: 0.95,
        col,
        size: Math.random() > 0.72 ? 2 : 1,
      })
    }
  }

  function build() {
    const { w, h } = opts.getSize()
    const block = clamp(Math.round(w / 110), 4, 10)
    W = Math.max(60, Math.ceil(w / block))
    H = Math.max(60, Math.ceil(h / block))
    canvas.width = W
    canvas.height = H
    const r = rng(1337)
    stars = Array.from({ length: Math.round((W * H) / 160) }, () => ({
      x: Math.floor(r() * W),
      y: Math.floor(r() * H * 0.55),
      p: r() * 6.28,
      b: r(),
    }))
    trees = Array.from({ length: Math.max(4, Math.round(W / 20)) }, () => ({
      x: Math.floor(r() * W),
      h: 3 + Math.floor(r() * 3),
    }))
    flowers = Array.from({ length: Math.max(10, Math.round(W / 8)) }, () => ({
      x: Math.floor(r() * W),
      col: FLOWER_COLORS[Math.floor(r() * FLOWER_COLORS.length)],
    }))
    clouds = Array.from({ length: Math.max(3, Math.round(W / 34)) }, () => ({
      x: r() * W,
      y: Math.floor(H * (0.08 + r() * 0.28)),
      w: 6 + Math.floor(r() * 8),
      s: 0.8 + r() * 1.6,
    }))
    flies = Array.from({ length: Math.max(10, Math.round(W / 9)) }, () => ({
      x: r() * W,
      y: H * (0.52 + r() * 0.34),
      p: r() * 6.28,
      s: 0.3 + r(),
    }))
    drops = Array.from({ length: Math.round(W / 2.5) }, () => ({
      x: r() * W,
      y: r() * H,
      v: 40 + r() * 30,
    }))
    // Tiny blocky mobs patrolling near-layer hills (sheep & creeper)
    mobs = [
      { kind: 'sheep', x: W * 0.22, dir: 1, speed: 3.4, hop: 0, phase: 0 },
      { kind: 'creeper', x: W * 0.62, dir: -1, speed: 2.5, hop: 0, phase: 1.7 },
      { kind: 'sheep', x: W * 0.84, dir: -1, speed: 3.0, hop: 0, phase: 3.1 },
    ]
    bees = Array.from({ length: 3 }, (_, i) => ({
      x: W * (0.2 + i * 0.28),
      y: H * (0.48 + (i % 2) * 0.1),
      phase: i * 2.1,
      vx: 5 + i * 1.4,
    }))
  }

  function draw(t, dt) {
    // Smooth cursor parallax
    const ease = Math.min(1, dt * 8)
    pointer.sx += (pointer.nx - pointer.sx) * ease
    pointer.sy += (pointer.ny - pointer.sy) * ease
    const pxOff = pointer.sx - 0.5 // -0.5..0.5
    const pyOff = pointer.sy - 0.5

    if (celebratePulse > 0) celebratePulse = Math.max(0, celebratePulse - dt)

    const phase = (t / CYCLE) % 1
    const ang = phase * 2 * Math.PI
    const s = Math.sin(ang)
    const dayF = clamp((s + 0.2) / 0.5, 0, 1)
    const nightF = 1 - dayF
    const duskF = 1 - clamp(Math.abs(s) / 0.28, 0, 1)

    // Rain state machine
    if (!reduce) {
      if (rain.target === 0 && t > rain.next) {
        rain.target = 1
        rain.until = t + 10 + Math.random() * 8
      } else if (rain.target === 1 && t > rain.until) {
        rain.target = 0
        rain.next = t + 45 + Math.random() * 40
      }
      rain.f += (rain.target - rain.f) * Math.min(1, dt * 0.8)
    }
    const rainF = rain.f
    const grey = [70, 78, 100]

    // Sky in chunky bands
    let top = mix(mix(C.nightTop, C.dayTop, dayF), C.duskTop, duskF * 0.7)
    let bot = mix(mix(C.nightBot, C.dayBot, dayF), C.duskBot, duskF * 0.8)
    if (statusMode === 'running') {
      top = mix(top, [56, 36, 98], 0.2)
    } else if (statusMode === 'escalated') {
      top = mix(top, [110, 32, 38], 0.28)
    }
    top = mix(top, grey, rainF * 0.55)
    bot = mix(bot, grey, rainF * 0.45)
    const bands = 14
    const bh = Math.ceil(H / bands)
    for (let b = 0; b < bands; b++) {
      ctx.fillStyle = css(mix(top, bot, b / (bands - 1)))
      px(0, b * bh, W, bh + 1)
    }

    // Stars (subtle parallax)
    for (const st of stars) {
      const a = nightF * (1 - rainF) * (0.5 + 0.5 * Math.sin(t * 2 + st.p))
      if (a < 0.05) continue
      ctx.fillStyle = `rgba(255,255,255,${a})`
      px(st.x - pxOff * 1.4, st.y - pyOff * 0.8, st.b > 0.92 ? 2 : 1, 1)
    }

    // Sun + moon (square, reacting gently to cursor parallax)
    const sz = Math.max(5, Math.round(W * 0.04))
    const sx = W * 0.5 - Math.cos(ang) * W * 0.55 - pxOff * 2.5
    const sy = H * 0.6 - s * H * 0.5 - pyOff * 1.5
    if (sy < H) {
      ctx.fillStyle = css([255, 226, 90], 1 - rainF * 0.6)
      px(sx - sz / 2, sy - sz / 2, sz, sz)
      ctx.fillStyle = css([255, 246, 176], 1 - rainF * 0.6)
      px(sx - sz / 2 + 1, sy - sz / 2 + 1, sz - 2, sz - 2)
    }
    if (nightF > 0.05) {
      const mx = W * 0.5 + Math.cos(ang) * W * 0.55 - pxOff * 2.5
      const my = H * 0.6 + s * H * 0.5 - pyOff * 1.5
      ctx.fillStyle = css([226, 231, 242], nightF * (1 - rainF * 0.6))
      px(mx - sz / 2, my - sz / 2, sz, sz)
      ctx.fillStyle = css([170, 178, 196], nightF * (1 - rainF * 0.6))
      px(mx - sz / 2 + 1, my - sz / 2 + 1, 2, 1)
      px(mx + 1, my, 1, 2)
      px(mx - 1, my + 1, 1, 1)
    }

    // Clouds (faster during active agent runs)
    const speedBoost = statusMode === 'running' ? 2.1 : 1
    let cc = mix(C.cloudNight, C.cloudDay, dayF)
    cc = mix(mix(cc, [255, 190, 150], duskF * 0.4), [95, 100, 115], rainF * 0.8)
    ctx.fillStyle = css(cc, 0.95)
    for (const c of clouds) {
      c.x += c.s * speedBoost * dt
      if (c.x > W + c.w) c.x = -c.w
      const cx = c.x - pxOff * 3.5
      const cy = c.y - pyOff * 2.0
      px(cx, cy, c.w, 2)
      px(cx + 2, cy - 2, c.w - 5, 2)
      px(cx - 1, cy + 1, c.w + 2, 1)
    }

    // Parallax hills + trees on near layer
    const tint = (col) => {
      let c = mix(col[1], col[0], dayF)
      c = mix(c, [255, 170, 110], duskF * 0.18)
      return mix(c, grey, rainF * 0.22)
    }
    const far = tint(C.far)
    const midc = tint(C.mid)
    const grass = tint(C.grass)
    const dirt = tint(C.dirt)
    const stone = tint(C.stone)
    const trunk = tint(C.trunk)
    const leaves = tint(C.leaves)

    for (let i = 0; i < 3; i++) off[i] += LAYERS[i].speed * dt
    for (let i = 0; i < 3; i++) {
      const l = LAYERS[i]
      const o = Math.floor(off[i] + pxOff * l.parallax)
      const yShift = pyOff * (i + 1) * 1.1
      for (let x = 0; x < W; x++) {
        const wrapped = (((x + o) % W) + W) % W
        const y = hh(l, wrapped, yShift)
        if (i === 2) {
          ctx.fillStyle = css(grass)
          px(x, y, 1, 1)
          ctx.fillStyle = css(dirt)
          px(x, y + 1, 1, 4)
          ctx.fillStyle = css(stone)
          px(x, y + 5, 1, H - y - 5)
        } else {
          ctx.fillStyle = css(i === 0 ? far : midc)
          px(x, y, 1, H - y)
          ctx.fillStyle = css(mix(i === 0 ? far : midc, [255, 255, 255], 0.12))
          px(x, y, 1, 1)
        }
      }
    }

    const o2 = Math.floor(off[2] + pxOff * LAYERS[2].parallax)
    const yShift2 = pyOff * 3 * 1.1
    for (const fl of flowers) {
      const fx = (((fl.x - o2) % W) + W) % W
      const gy = hh(LAYERS[2], fl.x, yShift2)
      ctx.fillStyle = css(leaves)
      px(fx, gy - 1, 1, 1)
      ctx.fillStyle = css(mix(fl.col, [40, 48, 70], nightF * 0.55))
      px(fx, gy - 2, 1, 1)
    }
    for (const tr of trees) {
      const x = (((tr.x - o2) % W) + W) % W
      const gy = hh(LAYERS[2], tr.x, yShift2)
      ctx.fillStyle = css(trunk)
      px(x, gy - tr.h, 1, tr.h)
      ctx.fillStyle = css(leaves)
      px(x - 1, gy - tr.h - 2, 3, 2)
      px(x, gy - tr.h - 3, 1, 1)
    }

    // Cursor coordinates in canvas pixels
    const curX = pointer.sx * W
    const curY = pointer.sy * H

    // Walking pixel mobs (sheep & creeper) that hop when cursor hovers nearby!
    for (const m of mobs) {
      if (!reduce) {
        m.x += m.dir * m.speed * dt
        if (m.x > W + 4) m.x = -4
        if (m.x < -4) m.x = W + 4
        if (m.hop > 0) m.hop = Math.max(0, m.hop - dt * 3.5)
      }
      const mx = (((Math.floor(m.x) % W) + W) % W)
      const terrainIdx = (((mx + o2) % W) + W) % W
      const gy = hh(LAYERS[2], terrainIdx, yShift2)

      // React to cursor proximity
      if (pointer.active && !reduce) {
        const dist = Math.hypot(mx - curX, gy - 2 - curY)
        if (dist < 11 && m.hop <= 0.05) {
          m.hop = 1
          m.dir = mx >= curX ? 1 : -1
          spawnSpark(mx, gy - 3, m.kind === 'creeper' ? [[100, 235, 90], [255, 225, 77]] : [[255, 255, 255], [160, 240, 120]], 3, 10)
        }
      }

      const hopY = Math.sin(m.hop * Math.PI) * 3
      const walkBob = reduce ? 0 : Math.abs(Math.sin(t * 6 + m.phase)) > 0.7 ? 1 : 0
      const baseY = gy - hopY - walkBob

      if (m.kind === 'sheep') {
        ctx.fillStyle = css([242, 244, 248])
        px(mx - 1, baseY - 3, 3, 2) // wool body
        ctx.fillStyle = css([218, 185, 165])
        px(m.dir > 0 ? mx + 1 : mx - 1, baseY - 3, 1, 1) // face
        ctx.fillStyle = css([70, 62, 58])
        px(mx - 1, baseY - 1, 1, 1)
        px(mx + 1, baseY - 1, 1, 1)
      } else {
        // Tiny pixel Creeper
        ctx.fillStyle = css([64, 178, 52])
        px(mx, baseY - 4, 2, 3)
        px(mx, baseY - 5, 2, 2)
        ctx.fillStyle = css([20, 28, 18])
        px(mx, baseY - 4, 1, 1)
        px(mx + 1, baseY - 4, 1, 1)
      }
    }

    // Buzzing pixel bees that dart gently around cursor
    for (const b of bees) {
      if (!reduce) {
        b.x += b.vx * dt
        if (b.x > W + 3) b.x = -3
        if (pointer.active) {
          const d = Math.hypot(b.x - curX, b.y - curY)
          if (d < 18 && d > 2) {
            b.x += ((curX - b.x) / d) * 7 * dt
            b.y += ((curY - b.y) / d) * 7 * dt
          }
        }
      }
      const by = b.y + Math.sin(t * 4.5 + b.phase) * 1.5
      ctx.fillStyle = css([255, 214, 56])
      px(b.x, by, 2, 1)
      ctx.fillStyle = css([30, 30, 34])
      px(b.x + 1, by, 1, 1)
      ctx.fillStyle = css([225, 245, 255], 0.85)
      px(b.x, by - 1, 1, 1)
    }

    // Fireflies (always softly visible at night, and also attracted near cursor!)
    for (const f of flies) {
      const fx = (((f.x + Math.sin(t * 0.4 * f.s + f.p) * 3) % W) + W) % W
      const fy = f.y + Math.sin(t * 0.7 * f.s + f.p * 2) * 2
      const nearCursor = pointer.active ? clamp(1 - Math.hypot(fx - curX, fy - curY) / 18, 0, 1) : 0
      const baseNight = nightF * (1 - rainF)
      const a = Math.max(baseNight, nearCursor * 0.9) * (0.5 + 0.5 * Math.sin(t * 3.5 + f.p))
      if (a < 0.05) continue
      ctx.fillStyle = nearCursor > 0.3 ? `rgba(130, 255, 160, ${a})` : `rgba(220,255,120,${a})`
      px(fx, fy, 1, 1)
    }

    // Live agent status ambient sparks (redstone sparks when running)
    if (!reduce && statusMode === 'running' && Math.random() < dt * 7) {
      spawnSpark(Math.random() * W, H * (0.35 + Math.random() * 0.35), [[255, 80, 70], [255, 195, 75], [90, 210, 255]], 2, 12)
    }
    if (!reduce && celebratePulse > 0 && Math.random() < dt * 22) {
      spawnSpark(
        W * (0.2 + Math.random() * 0.6),
        H * (0.2 + Math.random() * 0.3),
        [[80, 245, 130], [255, 235, 85], [140, 255, 190]],
        3,
        24
      )
    }

    // Cursor torchlight glow & crisp Minecraft pixel block selector
    if (pointer.active) {
      const cx = Math.floor(curX)
      const cy = Math.floor(curY)
      const glowR = 7
      for (let gx = -glowR; gx <= glowR; gx++) {
        for (let gy = -glowR; gy <= glowR; gy++) {
          const dist = Math.hypot(gx, gy)
          if (dist > glowR) continue
          const alpha = (1 - dist / glowR) * (nightF > 0.3 ? 0.22 : 0.1)
          ctx.fillStyle = statusMode === 'running' ? `rgba(110, 215, 255, ${alpha})` : `rgba(255, 224, 110, ${alpha})`
          px(cx + gx, cy + gy, 1, 1)
        }
      }
      // Subtle 3x3 pixel block target outline
      const blink = 0.35 + 0.25 * Math.sin(t * 6)
      ctx.fillStyle = `rgba(255, 255, 255, ${blink})`
      px(cx - 1, cy - 1, 3, 1)
      px(cx - 1, cy + 1, 3, 1)
      px(cx - 1, cy, 1, 1)
      px(cx + 1, cy, 1, 1)
    }

    // Update & render pixel sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i]
      sp.life -= dt
      if (sp.life <= 0) {
        sparks.splice(i, 1)
        continue
      }
      sp.vy += 32 * dt
      sp.x += sp.vx * dt
      sp.y += sp.vy * dt
      const a = clamp(sp.life / sp.maxLife, 0, 1)
      ctx.fillStyle = css(sp.col, a)
      px(sp.x, sp.y, sp.size, sp.size)
    }

    // Rain
    if (rainF > 0.05) {
      ctx.fillStyle = `rgba(150,180,255,${0.65 * rainF})`
      for (const d of drops) {
        d.y += d.v * dt
        if (d.y > H) {
          d.y = -2
          d.x = Math.random() * W
        }
        px(d.x, d.y, 1, 2)
      }
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop)
    if (now - last < 33) return // ~30 fps chunky retro feel
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    draw((now - t0) / 1000 + START, dt)
  }

  return {
    start() {
      build()
      t0 = performance.now()
      last = 0
      if (reduce) draw(START, 0)
      else raf = requestAnimationFrame(loop)
    },
    stop() {
      cancelAnimationFrame(raf)
    },
    resize() {
      build()
      if (reduce) draw(START, 0)
    },
    setPointer(nx, ny, active = true) {
      pointer.nx = clamp(nx, 0, 1)
      pointer.ny = clamp(ny, 0, 1)
      pointer.active = active
      if (active && W > 0 && H > 0) {
        const gx = pointer.nx * W
        const gy = pointer.ny * H
        const moved = Math.hypot(gx - pointer.lastSpawnX, gy - pointer.lastSpawnY)
        if (moved > 3.5) {
          pointer.lastSpawnX = gx
          pointer.lastSpawnY = gy
          const palette =
            statusMode === 'running'
              ? [[96, 205, 255], [255, 195, 77]]
              : [[140, 255, 100], [255, 235, 95], [255, 255, 255]]
          spawnSpark(gx, gy, palette, 2, 11)
        }
      }
    },
    burstAt(nx, ny) {
      if (W > 0 && H > 0) {
        spawnSpark(
          clamp(nx, 0, 1) * W,
          clamp(ny, 0, 1) * H,
          [[95, 240, 120], [255, 225, 80], [90, 210, 255]],
          8,
          24
        )
      }
    },
    setStatus(nextStatus) {
      statusMode = nextStatus || 'idle'
      if (statusMode === 'approved' && prevStatus !== 'approved') {
        celebratePulse = 2.4
      }
      prevStatus = statusMode
    },
    _draw: draw,
    _build: build,
  }
}
