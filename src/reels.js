// Raw/final reels. Each video file holds both versions side by side (raw left, final right),
// so one <video> drives both halves and they can never drift out of sync.
import gsap from 'gsap'

const COLS = 14

export function createReel(section, { calm, mouse }) {
  const canvas = section.querySelector('.screen')
  const video = section.querySelector('video')
  const range = section.querySelector('input')
  const handle = section.querySelector('.handle')
  const play = section.querySelector('.play')
  const sound = section.querySelector('.sound')
  const ctx = canvas.getContext('2d')
  const glow = section.querySelector('.glow').getContext('2d')
  // cut: how much of the frame is still raw. dots: 0 hidden, 1 fully printed.
  const state = { cut: 1, dots: calm ? 1 : 0 }
  let shown = 1, near = false, stopped = calm, covered = false, frame = 0

  const poster = new Image()
  poster.src = video.poster

  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio, 1.5)
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
  }).observe(canvas)

  const label = () => {
    play.textContent = video.paused ? 'Play' : 'Pause'
    sound.textContent = video.muted ? 'Sound on' : 'Sound off'
  }
  const start = () => video.play().catch(label) // blocked autoplay leaves the poster and a Play button
  for (const e of ['play', 'pause', 'volumechange']) video.addEventListener(e, label)
  play.addEventListener('click', () => {
    stopped = !video.paused
    if (stopped) video.pause()
    else start()
  })
  sound.addEventListener('click', () => {
    if (video.muted) {
      document.querySelectorAll('.reel video').forEach(v => { v.muted = true })
      video.muted = false
      stopped = false
      start()
    } else video.muted = true
  })
  label()

  new IntersectionObserver(([e]) => {
    near = e.isIntersecting
    if (near && !stopped && !covered) start()
    if (!near) {
      video.pause()
      video.muted = true
    }
  }, { rootMargin: '30% 0px' }).observe(canvas)

  const set = cut => {
    state.cut = cut
    range.value = Math.round(cut * 100)
  }
  range.addEventListener('input', () => { state.cut = range.value / 100 })
  if (mouse) {
    range.addEventListener('pointermove', e => {
      const b = canvas.getBoundingClientRect()
      set(gsap.utils.clamp(0, 1, (e.clientX - b.left) / b.width))
    })
  }

  function draw() {
    if (!near) return
    // The next section has slid all the way over this one
    const hid = section.nextElementSibling.getBoundingClientRect().top <= 0
    if (hid !== covered) {
      covered = hid
      if (hid) {
        video.pause()
        video.muted = true
      } else if (!stopped) start()
    }
    if (covered) return
    shown += (state.cut - shown) * (calm ? 1 : .16)
    section.style.setProperty('--cut', shown.toFixed(4))
    handle.style.opacity = shown > .985 || shown < .015 ? 0 : 1
    const { width: w, height: h } = canvas
    ctx.clearRect(0, 0, w, h)
    const src = video.readyState > 1 && (video.currentTime > 0 || !video.paused) ? video : poster
    const sw = src === video ? video.videoWidth : poster.naturalWidth
    const sh = src === video ? video.videoHeight : poster.naturalHeight
    if (!sw) return
    // Room light: a tiny, blurred, slow-blending copy of the picture that CSS stretches over the stage
    if (calm || frame++ % 4 === 0) {
      glow.filter = 'blur(5px) saturate(1.5)'
      glow.globalAlpha = calm ? 1 : .2
      glow.drawImage(src, shown > .5 ? 0 : sw / 2, 0, sw / 2, sh, -8, -8, 80, 52)
    }
    if (state.dots <= 0) return

    ctx.save()
    if (state.dots < 1) {
      // The frame prints in as dots that swell from the centre until they touch
      const step = w / COLS
      ctx.beginPath()
      for (let y = step / 2; y < h + step; y += step) {
        for (let x = step / 2; x < w + step; x += step) {
          const far = Math.hypot(x - w / 2, y - h / 2) / h
          const r = gsap.utils.clamp(0, 1, state.dots * 2 - far * 1.7) * step * .72
          ctx.moveTo(x + r, y)
          ctx.arc(x, y, r, 0, 6.2832)
        }
      }
      ctx.clip()
    }
    const x = Math.round(shown * w), half = sw / 2, cut = x / w
    if (x > 0) ctx.drawImage(src, 0, 0, half * cut, sh, 0, 0, x, h)
    if (x < w) ctx.drawImage(src, half + half * cut, 0, half * (1 - cut), sh, x, 0, w - x, h)
    ctx.restore()
  }

  return { state, set, draw }
}
