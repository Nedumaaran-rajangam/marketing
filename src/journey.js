// The scene after the eye: dive through the pupil into a tunnel of frames, press the full stop, end in an orbit.
import gsap from 'gsap'

const FRAMES = ['ai-ceiling-1', 'work-optional-2', 'conviction-6', 'ai-ceiling-4', 'conviction-1', 'work-optional-5', 'ai-ceiling-2', 'conviction-5', 'work-optional-1', 'ai-ceiling-5', 'conviction-3', 'work-optional-3']
const GAP = 1.15 // distance between tunnel frames, in units of the camera's focal length
const ORBIT = 8

export function createJourney(stage, calm) {
  const flood = stage.querySelector('.flood')
  const dot = stage.querySelector('.dot')
  // tunnel: 0 to 1 through the frames. press: the full stop. orbit: 0 hidden, 1 formed. turn: ring rotation.
  const state = { tunnel: 0, press: 0, flood: 0, orbit: 0, turn: 0 }
  const make = (name, parent) => {
    const img = new Image(400, 712)
    img.src = `/frames/${name}.jpg`
    img.alt = ''
    img.className = 'fly'
    parent.append(img)
    return img
  }
  const tunnel = FRAMES.map((name, i) => {
    const angle = i * 2.4 + .5 // golden-angle steps spread them evenly around the middle
    return { el: make(name, stage.querySelector('.tunnel')), x: Math.cos(angle) * .34, y: Math.sin(angle) * .3, depth: 1 + i * GAP }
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
    const size = gsap.utils.clamp(.36, .8, w / 1800)
    const inTunnel = state.tunnel > 0 && state.tunnel < 1
    tunnel.forEach((f, i) => {
      if (!inTunnel) { f.el.style.opacity = 0; return }
      const cam = (calm ? .35 : state.tunnel) * (FRAMES.length * GAP + 2)
      const d = f.depth - cam
      if (d < .12 || d > 5.5) { f.el.style.opacity = 0; return }
      const s = 1 / d
      const seen = clamp((5.5 - d) / 4) * clamp((d - .12) / .2) * (calm ? Math.min(1, state.tunnel * 6, (1 - state.tunnel) * 6) : 1)
      place(f.el, f.x * w * s * 1.5, f.y * h * s * 1.5, s * size, seen, 100 - i)
    })

    const b = dot.getBoundingClientRect()
    const x = b.left + b.width / 2, y = b.top + b.height / 2
    const full = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 4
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
