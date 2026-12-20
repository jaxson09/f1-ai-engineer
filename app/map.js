import { teamColor } from './teams.js'
import { circuit, code, grid } from './telemetry.js'
let zoom = 1,
  dx = 0,
  dy = 0,
  drag = null
export function reset() {
  zoom = 1
  dx = dy = 0
}
export function bindMap(canvas) {
  const change = (n) => {
    zoom = Math.min(5, Math.max(1, zoom * n))
    if (zoom === 1) reset()
  }
  document.querySelector('#zoomIn').onclick = () => change(1.3)
  document.querySelector('#zoomOut').onclick = () => change(1 / 1.3)
  document.querySelector('#center').onclick = reset
  canvas.onwheel = (e) => {
    e.preventDefault()
    change(e.deltaY < 0 ? 1.12 : 1 / 1.12)
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = [e.clientX - dx, e.clientY - dy]
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      dx = e.clientX - drag[0]
      dy = e.clientY - drag[1]
    }
  }
  canvas.onlostpointercapture = () => (drag = null)
}
export function prepare(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    r = devicePixelRatio
  const ctx = canvas.getContext('2d')
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
    canvas.width = Math.round(w * r)
    canvas.height = Math.round(h * r)
  }
  ctx.setTransform(r, 0, 0, r, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  return { ctx, w, h }
}
export function draw(canvas, s, prefs) {
  const { ctx: g, w, h } = prepare(canvas)
  const trace = s.trace?.xy
  const map = trace ? { xy: trace } : circuit(s.track)
  const indicator = document.getElementById('mapSource')
  if (indicator)
    indicator.textContent = trace
      ? 'Game trace'
      : s.demo
        ? 'Circuit outline'
        : s.trace
          ? 'Mapping ' + Math.floor(s.trace.hits / 3.6) + '%'
          : map
            ? 'Circuit outline'
            : ''
  if (!map) {
    g.fillStyle = '#abb2bf'
    g.font = '14px Inter'
    g.fillText(
      s.track == null ? 'Waiting for F1 25 telemetry' : 'Map unavailable for this layout',
      w / 2,
      h / 2,
    )
    return
  }
  const unit = Math.max(0.78, Math.min(w / 620, h / 330, 1.65))
  const rad = ((Number(prefs.angle) + ([7, 39].includes(s.track) ? 90 : 0)) * Math.PI) / 180
  const rotate = ([x, y]) => [x * Math.cos(rad) - y * Math.sin(rad), x * Math.sin(rad) + y * Math.cos(rad)]
  let pts = map.xy.map(rotate)
  pts.push(pts[0])
  if (!trace && s.track >= 39 && s.track <= 41) pts.reverse()
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1])
  const mx = Math.max(...xs),
    my = Math.max(...ys),
    lx = Math.min(...xs),
    ly = Math.min(...ys)
  const scale = Math.min((w - 95 * unit) / (mx - lx), (h - 57 * unit) / (my - ly)) * zoom
  const project = ([x, y]) => [
    w / 2 + dx + (x - (mx + lx) / 2) * scale,
    h / 2 + dy + (y - (my + ly) / 2) * scale,
  ]
  pts = pts.map(project)
  let total = 0
  const len = pts.map(([x, y], i) =>
    i ? (total += trace ? 1 : Math.hypot(pts[i - 1][0] - x, pts[i - 1][1] - y)) : 0,
  )
  const at = (t) => {
    const d = Math.max(0, Math.min(1, t)) * total
    const i = Math.max(
        1,
        len.findIndex((x) => x >= d),
      ),
      r = (d - len[i - 1]) / (len[i] - len[i - 1] || 1)
    return pts[i - 1].map((a, j) => a + (pts[i][j] - a) * r)
  }
  g.lineJoin = 'round'
  g.lineCap = 'round'
  const stroke = (a, b, color, size) => {
    g.beginPath()
    g.moveTo(...at(a))
    pts.forEach((p, i) => {
      if (len[i] > a * total && len[i] < b * total) g.lineTo(...p)
    })
    g.lineTo(...at(b))
    g.strokeStyle = color
    g.lineWidth = size * unit
    g.stroke()
  }
  stroke(0, 1, '#080a0d', 16)
  stroke(0, 1, '#434b56', 12)
  stroke(0, 1, '#222933', 10)
  const splits =
    s.s2 > 0 && s.s3 > s.s2 && s.s3 < s.length ? [0, s.s2 / s.length, s.s3 / s.length, 1] : [0, 0.3, 0.67, 1]
  const palette = ['#ff784d', '#57b8ff', '#af88ff']
  palette.forEach((c, i) => stroke(splits[i], splits[i + 1], c, 4))
  const [x, y] = pts[0]
  g.save()
  g.translate(x, y)
  g.rotate(Math.atan2(pts[1][1] - y, pts[1][0] - x))
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 6; j++) {
      g.fillStyle = (j + i) % 2 ? '#fff' : '#090b0f'
      g.fillRect((i - 1) * 4 * unit, (j - 3) * 4 * unit, 4 * unit, 4 * unit)
    }
  g.restore()
  const placed = []
  const accent = prefs.accent
  const cars = grid(s).sort((a, b) => (b.i === s.player) - (a.i === s.player) || a.pos - b.pos)
  for (const c of cars) {
    const you = c.i === s.player
    if (
      !Number.isFinite(c.distance) ||
      !s.length ||
      (!you && prefs.markers === 'focus') ||
      [4, 5, 6, 7].includes(c.result)
    )
      continue
    const [px, py] =
      trace && Number.isFinite(c.x + c.z) && Date.now() - s.packets[0] < 600
        ? project(rotate([c.x, c.z]))
        : at((((c.distance % s.length) + s.length) % s.length) / s.length)
    const color = you ? accent : teamColor(c)
    const label = you ? 'YOU' : prefs.markers === 'driver' ? code(c) : String(c.pos)
    const bw = (you ? 42 : label.length > 2 ? 32 : 21) * unit,
      bh = (you ? 24 : 21) * unit
    let ax = px,
      ay = py
    for (
      let i = 0;
      i < 80 && placed.some(([a, b, r]) => Math.abs(a - ax) < (bw + r) / 2 + 2 && Math.abs(b - ay) < bh + 2);
      i++
    ) {
      const angle = i * 2.4,
        d = unit * (24 + Math.floor(i / 8) * 9)
      ax = px + d * Math.cos(angle)
      ay = py + d * Math.sin(angle)
      if (zoom === 1) {
        ax = Math.max(bw / 2 + 1, Math.min(w - bw / 2 - 1, ax))
        ay = Math.max(bh / 2 + 1, Math.min(h - bh / 2 - 1, ay))
      }
    }
    placed.push([ax, ay, bw])
    if (ax !== px || ay !== py) {
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(ax, ay)
      g.strokeStyle = color
      g.lineWidth = 1
      g.stroke()
      g.beginPath()
      g.arc(px, py, 3 * unit, 0, Math.PI * 2)
      g.fillStyle = color
      g.fill()
    }
    g.save()
    if (you) {
      g.shadowColor = color
      g.shadowBlur = 18 * unit
    }
    g.beginPath()
    g.roundRect(ax - bw / 2, ay - bh / 2, bw, bh, (you ? 6 : 12) * unit)
    g.fillStyle = you ? color : '#101318'
    g.fill()
    g.lineWidth = (you ? 1.8 : 1.7) * unit
    g.strokeStyle = you ? 'white' : color
    g.stroke()
    g.restore()
    g.fillStyle = you ? '#101318' : 'white'
    g.font = '750 ' + (you ? 11 : 10.4) * unit + 'px Inter'
    g.fillText(label, ax, ay + 0.5)
  }
}
