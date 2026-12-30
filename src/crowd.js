// The crowd: thousands of dots that morph crowd > eye > funnel > pointer > heart, then "HELLO".
const VERT = `
attribute vec3 s0, s1, s2, s3, s4, s5;
attribute vec4 r;
uniform float p, hello, t, asp, scale, hScale, intro, px;
uniform vec2 m, off, hOff;
uniform vec3 click;
varying float tint;
float st(float x) { return smoothstep(r.x * .45, r.x * .45 + .55, clamp(x, 0., 1.)); }
vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
vec3 rotX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
void main() {
  vec3 crowd = s0;
  crowd.x *= asp;
  crowd.xy += .05 * vec2(sin(t * .35 + r.y * 40.), cos(t * .3 + r.z * 40.));

  vec3 eye = s1;
  eye.xy += step(length(eye.xy), .47) * (m.x > 2. ? vec2(0.) : m) * vec2(.2, .1); // m is 9 until a pointer shows up
  eye.y *= 1. - .92 * pow(max(0., sin(t * .9)), 80.);
  vec3 funnel = rotX(rotY(s2, t * .6), .35);
  vec3 arrow = rotY(s3, sin(t * .7) * .35) * (1. - .12 * pow(max(0., sin(t * 1.8)), 12.));
  vec3 heart = rotY(s4, sin(t * .6) * .5) * (1. + .07 * pow(max(0., sin(t * 2.6)), 6.));

  float k0 = st(p), k1 = st(p - 1.), k2 = st(p - 2.), k3 = st(p - 3.), k4 = st(hello);
  vec3 shape = mix(mix(mix(eye, funnel, k1), arrow, k2), heart, k3) * scale;
  shape.xy += off;
  vec3 pos = mix(crowd, shape, k0);
  pos = mix(pos, vec3(s5.xy * hScale + hOff, s5.z), k4);

  float moving = (k0 * (1. - k0) + k1 * (1. - k1) + k2 * (1. - k2) + k3 * (1. - k3) + k4 * (1. - k4)) * 4.;
  float a = r.z * 6.283 + t;
  pos.xy += moving * .22 * r.w * vec2(cos(a), sin(a));

  vec2 d = pos.xy - m * vec2(asp, 1.) + .0001;
  float l = length(d);
  pos.xy += d / l * .17 * exp(-l * l * 22.);
  d = pos.xy - click.xy * vec2(asp, 1.) + .0001;
  l = length(d);
  float ring = (l - click.z * 1.7) * 6.;
  pos.xy += d / l * .22 * exp(-ring * ring) * exp(-click.z * 1.8);

  float persp = 1. / (1. - pos.z * .3);
  gl_Position = vec4(pos.x / asp * persp * intro, pos.y * persp * intro, 0., 1.);
  float big = mix(8. * smoothstep(-.75, .5, s0.y), 3.4, max(k0, k4));
  gl_PointSize = px * (1.6 + big * r.w * r.w) * persp;
  tint = r.y;
}`
const FRAG = `
precision mediump float;
uniform vec3 c0, c1, c2;
varying float tint;
void main() {
  float a = smoothstep(.5, .4, length(gl_PointCoord - .5));
  if (a < .01) discard;
  gl_FragColor = vec4(tint < .55 ? c0 : tint < .85 ? c1 : c2, 1.) * a;
}`

const rnd = (a = -1, b = 1) => a + Math.random() * (b - a)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)

// Random points inside whatever `draw` fills on a w*h canvas, in units of half its width.
function sample(w, h, n, depth, draw) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const x = c.getContext('2d', { willReadFrequently: true })
  draw(x)
  const { data } = x.getImageData(0, 0, w, h)
  const hits = []
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 128) hits.push(i)
  return Array.from({ length: n }, () => {
    const i = hits[(Math.random() * hits.length) | 0]
    return [((i % w) + Math.random() - w / 2) / (w / 2), -(((i / w) | 0) + Math.random() - h / 2) / (w / 2), rnd(-depth, depth)]
  })
}

function eyePoint() {
  const kind = Math.random(), a = rnd(0, Math.PI * 2)
  if (kind < .4) { // lids
    const x = rnd(), side = Math.random() < .5 ? 1 : -1
    return [x, side * .56 * (1 - x * x) + rnd(-.018, .018), rnd(-.05, .05)]
  }
  const rad = kind < .72 ? rnd(.36, .44) : Math.sqrt(Math.random()) * .2
  return [Math.cos(a) * rad, Math.sin(a) * rad, .15]
}
function funnelPoint() {
  const y = Math.round(rnd(-.5, 13.5)) / 13, a = rnd(0, Math.PI * 2)
  const rad = .1 + .85 * y ** 1.7
  return [Math.cos(a) * rad, y * 1.7 - .85 + rnd(-.012, .012), Math.sin(a) * rad]
}

export function createCrowd(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' })
  if (!gl) return null // page still works without the dots
  const n = innerWidth < 768 ? 6000 : 14000
  const fill = fn => Array.from({ length: n }, fn)

  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Crowd shader failed', gl.getProgramInfoLog(prog))
    return null
  }
  gl.useProgram(prog)

  const attr = (name, points) => {
    const loc = gl.getAttribLocation(prog, name)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flat()), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, points[0].length, gl.FLOAT, false, 0, 0)
  }
  // Packed at the top, thinning out behind the headline
  attr('s0', fill(() => [rnd(-1.15, 1.15), 1.15 - 2.3 * Math.random() ** 2.1, rnd(-.6, .6)]))
  attr('s1', fill(eyePoint))
  attr('s2', fill(funnelPoint))
  attr('s3', sample(300, 300, n, .12, x => {
    x.translate(68, 14)
    x.scale(11, 11)
    x.fill(new Path2D('M0 0V21L5 16.5L8.2 24L12 22.4L8.8 15H15.5Z'))
  }))
  attr('s4', sample(300, 300, n, .22, x => {
    x.beginPath()
    for (let a = 0; a < 6.3; a += .05) {
      x.lineTo(150 + 8.4 * 16 * Math.sin(a) ** 3,
        140 - 8.4 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)))
    }
    x.fill()
  }))
  attr('s5', sample(1000, 300, n, .02, x => {
    x.font = '900 200px "Anybody Variable", sans-serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.scale(980 / x.measureText('HELLO').width, 1.2)
    x.fillText('HELLO', 500 * x.measureText('HELLO').width / 980, 130)
  }))
  attr('r', fill(() => [Math.random(), Math.random(), Math.random(), Math.random()]))

  const u = name => gl.getUniformLocation(prog, name)
  const loc = Object.fromEntries(['p', 'hello', 't', 'asp', 'scale', 'hScale', 'intro', 'px', 'm', 'off', 'hOff', 'click', 'c0', 'c1', 'c2'].map(k => [k, u(k)]))
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  function resize() {
    const dpr = Math.min(devicePixelRatio, 1.75)
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
    gl.viewport(0, 0, canvas.width, canvas.height)
    const asp = canvas.width / canvas.height
    const phone = innerWidth < 768
    gl.uniform1f(loc.asp, asp)
    gl.uniform1f(loc.px, dpr)
    gl.uniform1f(loc.scale, phone ? Math.min(asp * .82, .5) : Math.min(asp * .42, .78))
    gl.uniform2f(loc.off, phone ? 0 : asp * .48, phone ? .28 : 0)
    gl.uniform1f(loc.hScale, Math.min(asp * .92, 1.9))
    gl.uniform2f(loc.hOff, 0, phone ? .35 : .36)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()

  const night = ['#ffb3d1', '#ff4416', '#fff0f3'].map(rgb)
  const day = ['#1f0716', '#1f0716', '#fff0f3'].map(rgb)

  return function draw(s) {
    ;(s.end ? day : night).forEach((c, i) => gl.uniform3fv(loc['c' + i], c))
    for (const k of ['p', 'hello', 't', 'intro']) gl.uniform1f(loc[k], s[k])
    gl.uniform2f(loc.m, s.mx, s.my)
    gl.uniform3f(loc.click, s.cx, s.cy, s.age)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.POINTS, 0, n)
  }
}
