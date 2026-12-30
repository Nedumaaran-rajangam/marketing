// The closing scene: three clips fill the screen, then each closes in until it plays inside one letter of "raw".
import gsap from 'gsap'

const WORD = [...'raw']
const { clamp, interpolate: mix } = gsap.utils

// The point deepest inside a letter's ink, so that zooming in on it fills the screen. In ems, from the letter's origin.
function deepest(letter, font) {
  const size = 120, c = Object.assign(document.createElement('canvas'), { width: 200, height: 160 })
  const x = c.getContext('2d', { willReadFrequently: true })
  x.font = font(size)
  x.fillText(letter, 20, 120)
  const { data } = x.getImageData(0, 0, 200, 160)
  const ink = (px, py) => data[((py | 0) * 200 + (px | 0)) * 4 + 3] > 128
  let best = { r: 0, x: 0, y: 0 }
  for (let py = 20; py < 140; py += 2) for (let px = 16; px < 184; px += 2) {
    let r = 0
    while (r < 40 && [0, 1, 2, 3, 4, 5, 6, 7].every(k => ink(px + Math.cos(k * .785) * r, py + Math.sin(k * .785) * r))) r++
    if (r > best.r) best = { r, x: (px - 20) / size, y: (py - 120) / size }
  }
  return { x: best.x, y: best.y, r: best.r / size }
}

export function createFinale(section, { calm, mouse }) {
  const $ = s => section.querySelector(s)
  const canvas = $('canvas'), slot = $('.slot')
  const ctx = canvas.getContext('2d', { alpha: false })
  const cut = document.createElement('canvas'), cx = cut.getContext('2d')
  const videos = [...section.querySelectorAll('video')]
  const state = { close: 0 }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  let near = false, letters = [], size = 0, dpr = 1, W = 0, H = 0, font

  function layout() {
    W = canvas.clientWidth
    H = canvas.clientHeight
    dpr = Math.min(devicePixelRatio, 1.25)
    canvas.width = cut.width = W * dpr
    canvas.height = cut.height = H * dpr
    font = px => `${W < H ? 'normal' : 'expanded'} 800 ${px}px "Mona Sans Variable", sans-serif`
    ctx.font = font(100)
    const m = WORD.map(l => ctx.measureText(l))
    const track = -.035
    const wide = m.reduce((sum, t) => sum + t.width / 100, 0) + track * 2
    const tall = Math.max(...m.map(t => t.actualBoundingBoxAscent)) / 100
    const box = slot.getBoundingClientRect(), base = canvas.getBoundingClientRect()
    size = Math.min(box.width / wide, box.height / tall)
    let x = box.left - base.left + m[0].actualBoundingBoxLeft / 100 * size
    const y = box.bottom - base.top
    letters = WORD.map((l, i) => {
      const t = m[i], at = { l, x, y, deep: deepest(l, font) }
      const pad = size * .01
      at.rect = [x - t.actualBoundingBoxLeft / 100 * size - pad, y - t.actualBoundingBoxAscent / 100 * size - pad,
        (t.actualBoundingBoxLeft + t.actualBoundingBoxRight) / 100 * size + pad * 2, (t.actualBoundingBoxAscent + t.actualBoundingBoxDescent) / 100 * size + pad * 2]
      x += (t.width / 100 + track) * size
      return at
    })
  }

  let tick = 0
  function draw() {
    if (!near || !letters.length) return
    // Once the letters have settled only the 30 fps footage still moves, so every other frame is enough
    if (state.close === 1 && ++tick % 2) return
    pointer.x += (pointer.tx - pointer.x) * .07
    pointer.y += (pointer.ty - pointer.y) * .07
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#ff4416'
    ctx.fillRect(0, 0, W, H)
    // While the section is still sliding in, the three clips arrive one after another
    const late = clamp(0, 1, section.getBoundingClientRect().top / H)
    letters.forEach((a, i) => {
      const video = videos[i]
      const k = clamp(0, 1, state.close * 1.5 - i * .25)
      const col = W / 3
      const from = [i * col, calm ? 0 : late * i * H * .22, col + 1, H]
      // Snapped to device pixels: a clip edge that falls between two pixels would leave a hairline
      const snap = v => Math.round(v * dpr) / dpr
      const [x, y, w, h] = from.map((v, n) => snap(mix(v, a.rect[n], k)))
      cx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cx.globalCompositeOperation = 'source-over'
      cx.save()
      cx.beginPath()
      cx.rect(x, y, w, h)
      cx.clip()
      cx.clearRect(x - 2, y - 2, w + 4, h + 4)
      cx.fillStyle = '#0d1310'
      cx.fillRect(x, y, w, h)
      const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height
      const pic = video.readyState > 1 ? video : a.poster?.complete ? a.poster : null
      if (pic) {
        // Slightly oversized, so the footage can shift behind the letter as the pointer moves
        const s = Math.max(w / vw, h / vh) * 1.12
        const dw = vw * s, dh = vh * s
        cx.drawImage(pic, x + (w - dw) / 2 + pointer.x * (dw - w) * .45, y + (h - dh) * .3 + pointer.y * (h * .05), dw, dh)
      }
      if (k > 0) {
        // The letter starts so large that its ink covers the whole clip, and shrinks into place
        const start = Math.hypot(col, H) / 2 / (a.deep.r * size) * 1.1
        const zoom = Math.exp(Math.log(start) * (1 - k))
        const px = mix(from[0] + col / 2, a.x + a.deep.x * size, k), py = mix(H / 2, a.y + a.deep.y * size, k)
        cx.globalCompositeOperation = 'destination-in'
        cx.font = font(size)
        cx.translate(px, py)
        cx.scale(zoom, zoom)
        cx.fillStyle = '#000'
        cx.fillText(a.l, -a.deep.x * size, -a.deep.y * size)
      }
      cx.restore()
      // Copy only this clip's patch, in whole device pixels
      const X = Math.max(0, Math.floor(x * dpr)), Y = Math.max(0, Math.floor(y * dpr))
      const w2 = Math.min(cut.width, Math.ceil((x + w) * dpr)) - X, h2 = Math.min(cut.height, Math.ceil((y + h) * dpr)) - Y
      if (w2 > 0 && h2 > 0) ctx.drawImage(cut, X, Y, w2, h2, X / dpr, Y / dpr, w2 / dpr, h2 / dpr)
    })
  }

  const posters = videos.map(v => Object.assign(new Image(), { src: v.dataset.poster }))
  const theme = () => { section.dataset.theme = state.close > .55 ? 'hot' : 'dark' }
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting
    videos.forEach(v => { if (near && !calm) v.play().catch(() => {}); else v.pause() })
  }).observe(section)
  const relay = () => { layout(); letters.forEach((a, i) => { a.poster = posters[i] }) }
  new ResizeObserver(relay).observe(canvas)
  relay()
  gsap.ticker.add(draw)
  if (mouse && !calm) section.addEventListener('pointermove', e => {
    pointer.tx = e.clientX / innerWidth * 2 - 1
    pointer.ty = e.clientY / innerHeight * 2 - 1
  })

  const text = (el, vars) => [el, { yPercent: calm ? 0 : 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'power3.out', ...vars }]
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: calm ? true : .5 },
    onUpdate: theme,
  })
    .to(state, { close: 1, duration: 2, ease: 'power2.inOut' }, .25)
    .fromTo(...text('.finale .before'), 1.75)
    .fromTo(...text('.finale .after'), 1.95)
    .fromTo('.finale-body > :not(h2), .finale footer', { y: calm ? 0 : 50, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .5, stagger: .12, ease: 'power2.out' }, 2.05)
    .set({}, {}, 3)
  theme()
}
