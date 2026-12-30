// The opening screen: flip the switch in "Let's work.", the showreel plays, then the page opens.
import gsap from 'gsap'

export function createGate(gate, { calm, onOpen }) {
  const page = document.querySelectorAll('.skip, .bar, main, .timeline')
  const toggle = gate.querySelector('.switch')
  const film = gate.querySelector('.film')
  const video = film.querySelector('video')
  const mute = gate.querySelector('.gate-mute')
  let playing = false, leaving = false

  // A link to a section goes straight there. So does a visitor whose script loaded after the CSS fallback cleared the gate.
  if (location.hash.length > 1 || getComputedStyle(gate).visibility === 'hidden') {
    gate.remove()
    onOpen(true)
    return
  }
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  document.documentElement.classList.add('gated')
  gate.classList.add('ready')
  page.forEach(el => { el.inert = true })

  const leave = () => {
    if (leaving) return
    leaving = true
    removeEventListener('keydown', onKey)
    document.documentElement.classList.remove('gated')
    page.forEach(el => { el.inert = false })
    scrollTo(0, 0)
    const done = () => { video.pause(); video.removeAttribute('src'); video.load(); gate.remove() }
    if (calm) { done(); onOpen(true); return }
    gsap.to(video, { volume: 0, duration: .5 })
    gsap.to(gate, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut', onComplete: done })
    gsap.delayedCall(.45, onOpen)
  }

  const play = () => {
    if (playing || leaving) return
    playing = true
    toggle.setAttribute('aria-checked', 'true')
    // Safari only allows sound if play() runs inside the click itself, so start now, then hold the first frame until the film is on screen
    let started = false
    video.play().then(() => { if (!started) { video.pause(); video.currentTime = 0 } }).catch(leave)
    const start = () => { started = true; if (!leaving) video.play().catch(leave) }
    const k = toggle.querySelector('i').getBoundingClientRect(), t = toggle.getBoundingClientRect()
    // Where the knob lands once it has slid across
    const x = t.right - (t.height / 2), y = k.top + k.height / 2
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 4
    gate.classList.add('playing')
    if (calm) { film.style.clipPath = 'none'; start(); return }
    gsap.fromTo(film, { clipPath: `circle(0px at ${x}px ${y}px)` }, {
      clipPath: `circle(${far}px at ${x}px ${y}px)`, duration: .8, delay: .4, ease: 'power3.in',
      onStart: () => gsap.delayedCall(.45, start),
      onComplete: () => { film.style.clipPath = 'none' },
    })
  }

  const onKey = e => { if (e.key === 'Escape') leave() }
  addEventListener('keydown', onKey)
  toggle.addEventListener('click', play)
  gate.querySelector('.gate-skip').addEventListener('click', leave)
  mute.addEventListener('click', () => {
    video.muted = !video.muted
    mute.textContent = video.muted ? 'Sound on' : 'Sound off'
  })
  video.addEventListener('error', () => { if (playing) leave() })
  video.addEventListener('ended', leave)
  // The film fades to black at the very end, so the page starts to open under the fade
  video.addEventListener('timeupdate', () => { if (video.duration - video.currentTime < .3) leave() })
}
