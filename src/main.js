import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import { createCrowd } from './crowd.js'
import { createReel } from './reels.js'

gsap.registerPlugin(ScrollTrigger, SplitText)
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches

// Text is measured and sampled below, so the display font has to be in first.
await Promise.all(['800', '900'].map(w => document.fonts.load(`${w} 100px "Anybody Variable"`))).catch(() => {})

/* Smooth scroll */
const lenis = calm ? null : new Lenis({ lerp: .11, anchors: true })
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(time => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
}

/* Crowd and reels */
const state = { p: 0, hello: 0, t: 0, intro: calm ? 1 : 0, mx: 9, my: 9, cx: 0, cy: 0, age: 9, end: false }
const drawCrowd = createCrowd($('#crowd'))
const reels = $$('.reel').map(el => ({ el, ...createReel(el, { calm, mouse }) }))
const cover = $('#cover')
const target = { x: 9, y: 9 }

const toClip = e => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]
addEventListener('pointermove', e => {
  const first = target.x === 9
  ;[target.x, target.y] = toClip(e)
  if (first) [state.mx, state.my] = [target.x, target.y]
})
addEventListener('pointerdown', e => {
  if (calm) return
  ;[state.cx, state.cy] = toClip(e)
  state.age = 0
})

gsap.ticker.add((time, delta) => {
  const dt = Math.min(delta, 50) / 1000
  if (!calm) state.t += dt
  state.age += dt
  // 9 means "no pointer yet": keep it far off-screen instead of easing across the crowd.
  if (target.x !== 9) {
    state.mx += (target.x - state.mx) * .12
    state.my += (target.y - state.my) * .12
  }
  reels.forEach(r => r.draw())
  const box = cover.getBoundingClientRect()
  state.end = box.top < 0
  document.body.classList.toggle('end', state.end)
  if (box.top > 0 || box.bottom < innerHeight) drawCrowd?.(state)
})

/* Headline: letters widen near the pointer */
const h1 = SplitText.create('h1 .line > span', { type: 'chars', charsClass: 'char', aria: 'none' })
if (mouse && !calm) {
  const letters = h1.chars.map(el => ({ el, w: 100 }))
  gsap.ticker.add(() => {
    if (scrollY > innerHeight) return
    const x = (state.mx + 1) / 2 * innerWidth, y = (1 - state.my) / 2 * innerHeight
    const boxes = letters.map(l => l.el.getBoundingClientRect())
    letters.forEach((l, i) => {
      const b = boxes[i]
      const d = Math.hypot(b.left + b.width / 2 - x, (b.top + b.height / 2 - y) * 1.3) / innerWidth
      const want = 100 + 50 * Math.max(0, 1 - d * 6)
      if (Math.abs(want - l.w) < .1) return
      l.w += (want - l.w) * .14
      l.el.style.setProperty('--w', l.w.toFixed(1))
    })
  })
}

/* Intro */
if (!calm) {
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .to(state, { intro: 1, duration: 2.2 })
    .from(h1.chars, { yPercent: 60, autoAlpha: 0, duration: 1.1, stagger: .018 }, .15)
    .from('.hero-foot p', { y: 24, autoAlpha: 0, duration: 1 }, .7)
    .from('.bar', { yPercent: -200, duration: 1 }, .5)
}

/* Story: one timeline unit is one screen of scroll */
const beats = $$('.beat')
const story = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '.story', start: 'top bottom', end: 'bottom bottom', scrub: calm ? true : .5 },
})
beats.forEach((beat, i) => {
  story.to(state, { p: i + 1, duration: .55 }, i + .6)
  story.fromTo(beat, { autoAlpha: 0, y: calm ? 0 : 70 }, { autoAlpha: 1, y: 0, duration: .25 }, i + .95)
  if (i < beats.length - 1) story.to(beat, { autoAlpha: 0, y: calm ? 0 : -70, duration: .2 }, i + 1.65)
})
story.set({}, {}, 5)

gsap.to(state, {
  hello: 1, ease: 'none',
  scrollTrigger: { trigger: '.contact', start: 'top 85%', end: 'top 5%', scrub: calm ? true : .5 },
})

/* Scrolling through a pinned reel wipes raw into final */
reels.forEach(({ el, set }) => {
  const wipe = gsap.utils.pipe(gsap.utils.clamp(.12, .8), gsap.utils.mapRange(.12, .8, 1, 0))
  ScrollTrigger.create({
    trigger: el, start: 'top top', end: () => '+=' + innerHeight * 1.2,
    onUpdate: t => set(wipe(t.progress)),
  })
})

/* Everything below only runs when motion is welcome */
if (!calm) {
  const words = SplitText.create('.manifesto p', { type: 'words' }).words
  gsap.from(words, {
    opacity: .16, stagger: .1, ease: 'none',
    scrollTrigger: { trigger: '.manifesto p', start: 'top 80%', end: 'bottom 45%', scrub: true },
  })

  const title = SplitText.create('.work h2', { type: 'words' }).words
  gsap.from(title, {
    yPercent: 70, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: .08,
    scrollTrigger: { trigger: '.work h2', start: 'top 85%' },
  })
  reels.forEach(({ el, state: reel }) => {
    gsap.to(reel, { dots: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 75%', end: 'top 5%', scrub: true } })
    gsap.from(el.querySelector('.frame'), { scale: .72, rotation: -7, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top top', scrub: true } })
  })

  $$('.services li').forEach(li => gsap.from(li.children, {
    y: 70, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: .08,
    scrollTrigger: { trigger: li, start: 'top 92%' },
  }))

  const ask = SplitText.create('.contact h2', { type: 'words' }).words
  gsap.from(ask, {
    y: 60, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: .07,
    scrollTrigger: { trigger: '.contact h2', start: 'top 88%' },
  })
}

/* Service rows fill from the side the pointer came in, and drain out the side it left */
$$('.services li').forEach(li => {
  const side = e => {
    const b = li.getBoundingClientRect()
    li.style.setProperty('--from', e.clientY < b.top + b.height / 2 ? '0%' : '100%')
  }
  li.addEventListener('pointerenter', side)
  li.addEventListener('pointerleave', side)
})

/* Cursor ring and magnetic buttons */
if (mouse && !calm) {
  const ring = $('.cursor')
  const rx = gsap.quickTo(ring, 'x', { duration: .35, ease: 'power3' })
  const ry = gsap.quickTo(ring, 'y', { duration: .35, ease: 'power3' })
  addEventListener('pointermove', e => {
    rx(e.clientX)
    ry(e.clientY)
    const big = e.target.closest?.('a, button, input')
    gsap.to(ring, { opacity: 1, scale: big ? 1.7 : 1, duration: .3, overwrite: 'auto' })
  })
  addEventListener('pointerdown', () => gsap.fromTo(ring, { scale: .5 }, { scale: 1, duration: .6, ease: 'elastic.out(1, .4)', overwrite: 'auto' }))
  document.documentElement.addEventListener('pointerleave', () => gsap.to(ring, { opacity: 0, duration: .2 }))

  $$('.mail, .copy').forEach(el => {
    el.addEventListener('pointermove', e => {
      const b = el.getBoundingClientRect()
      gsap.to(el, { x: (e.clientX - b.left - b.width / 2) * .25, y: (e.clientY - b.top - b.height / 2) * .35, duration: .4, overwrite: 'auto' })
    })
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1, .35)', overwrite: 'auto' }))
  })
}

/* Copy email */
$('.copy').addEventListener('click', async e => {
  const btn = e.currentTarget
  try {
    await navigator.clipboard.writeText(btn.dataset.copy)
    btn.textContent = 'Copied'
  } catch {
    btn.textContent = btn.dataset.copy // clipboard blocked: show it so it can be selected
  }
  setTimeout(() => { btn.textContent = 'Copy email' }, 2200)
})
