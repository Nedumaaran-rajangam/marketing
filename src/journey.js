// The scene after the eye: fall through the pupil into a wall of clips that narrows to one, close it into a full stop, press that, end in an orbit.
import gsap from 'gsap'

const FRAMES = ['ai-ceiling-1', 'work-optional-2', 'conviction-6', 'ai-ceiling-4', 'conviction-1', 'work-optional-5', 'ai-ceiling-2', 'conviction-5', 'work-optional-1', 'ai-ceiling-5', 'conviction-3', 'work-optional-3']
const COLS = 9, ROWS = 4
const PICK = { col: 5, row: 1 } // the clip that is left when the crowd has narrowed
const ORBIT = 8

export function createJourney(stage, calm) {
  const flood = stage.querySelector('.flood')
  const dot = stage.querySelector('.dot')
  // open: the pupil. drift: the wall sliding. narrow: crowd to one clip. close: into the full stop. press: the full stop. orbit: 0 hidden, 1 formed. turn: ring rotation.
  const state = { open: 0, drift: 0, narrow: 0, close: 0, press: 0, flood: 0, orbit: 0, turn: 0 }
  const make = (name, parent) => {
    const img = new Image(400, 712)
    img.src = `/frames/${name}.jpg`
    img.alt = ''
    img.className = 'fly'
    parent.append(img)
    return img
  }
  const inside = stage.querySelector('.inside')
  const wall = stage.querySelector('.wall')
  let live
  const cols = Array.from({ length: COLS }, (_, c) => {
    const col = document.createElement('div')
    const cells = Array.from({ length: ROWS }, (_, r) => {
      const picked = c === PICK.col && r === PICK.row
      const el = document.createElement(picked ? 'video' : 'img')
      if (picked) {
        live = Object.assign(el, { poster: '/loops/conviction.jpg', src: '/loops/conviction.mp4', muted: true, loop: true, playsInline: true, preload: 'none' })
      } else Object.assign(el, { src: `/frames/${FRAMES[(c * 5 + r * 3) % FRAMES.length]}.jpg`, alt: '' })
      col.append(el)
      return { el, picked, at: ((c * 7 + r * 11) % 17) / 17 } // scattered order in which the crowd switches off
    })
    wall.append(col)
    return { el: col, cells, dir: c % 2 ? 1 : -1 }
  })
  const ring = FRAMES.slice(0, ORBIT).map(name => make(name, stage.querySelector('.orbit')))
  const place = (el, x, y, scale, opacity, z) => {
    el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`
    el.style.opacity = opacity
    el.style.zIndex = z
  }
  const clamp = gsap.utils.clamp(0, 1)

  function draw(t) {
    const w = innerWidth, h = innerHeight
    const phone = w < 768
    const b = dot.getBoundingClientRect()
    const x = b.left + b.width / 2, y = b.top + b.height / 2
    const full = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 4

    const seen = state.open > 0 && state.close < 1
    inside.style.visibility = seen ? 'visible' : 'hidden'
    if (seen) {
      // Opens from the pupil in the middle of the screen, closes into the full stop
      const mix = gsap.utils.interpolate
      const radius = state.close > 0 ? mix(full * 1.15, b.width / 2, state.close) : state.open * Math.hypot(w, h) * .52
      const cx = state.close > 0 ? x : w / 2, cy = state.close > 0 ? y : h / 2
      inside.style.clipPath = `circle(${radius}px at ${cx}px ${cy}px)`

      const n = state.narrow
      const cell = h * (phone ? .27 : .4), gap = cell * .05
      wall.style.setProperty('--c', `${cell}px`)
      const size = mix(1, phone ? 1.6 : 1.65, n)
      const px = (PICK.col - (COLS - 1) / 2) * (cell * 664 / 1180 + gap) * size
      const py = (PICK.row - (ROWS - 1) / 2) * (cell + gap) * size
      const tx = mix(phone ? 0 : w * .08, (phone ? 0 : w * .24) - px, n)
      const ty = mix(0, (phone ? -h * .2 : -h * .025) - py, n)
      wall.style.transform = `translate(-50%, -50%) translate(${tx}px, ${ty}px) rotate(${calm ? 0 : mix(-9, 0, n)}deg) scale(${size})`
      cols.forEach(col => {
        col.el.style.transform = `translateY(${calm ? 0 : col.dir * (.5 - state.drift) * cell * .9 * (1 - n)}px)`
        col.cells.forEach(({ el, picked, at }) => {
          el.style.opacity = picked ? mix(.72, 1, clamp(n * 3)) : .72 * (1 - clamp((n - at * .75) / .2))
        })
      })
    }
    const playing = seen && state.narrow > .35 && !calm
    if (playing === live.paused) playing ? live.play().catch(() => {}) : live.pause()
    dot.style.transform = `scale(${1 - state.press * .45})`
    const r = state.flood <= 0 ? 0 : calm ? full : gsap.utils.interpolate(b.width / 2, full, state.flood)
    flood.style.clipPath = `circle(${r}px at ${x}px ${y}px)`

    ring.forEach((el, i) => {
      if (state.orbit <= 0) { el.style.opacity = 0; return }
      const a = (i / ORBIT) * Math.PI * 2 + (calm ? 0 : state.turn * 2.6 + t * .12)
      const z = Math.cos(a) // 1 is nearest
      const s = (.5 + .5 * (z + 1) / 2) * (phone ? .4 : h * .42 / 712)
      const spread = calm ? 1 : .2 + .8 * state.orbit
      // Far frames sit behind the headline (z-index 2), near ones pass in front of it
      place(el, Math.sin(a) * w * (phone ? .52 : .46) * spread, h * (phone ? -.22 - z * .1 : .06 - Math.max(0, z) * .29), s, state.orbit * (.2 + .8 * (z + 1) / 2), z > 0 ? 3 : 1)
    })
  }
  return { state, draw }
}
