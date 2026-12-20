// Sample the track in lap-distance order. Reject pit lanes, stale motion, large gaps and jumps.
const count = 360
export function learn(s, now) {
  if (!(s.length > 1000) || s.track == null || s.track < 0 || !(now - s.packets[0] < 200) || s.paused) return
  if (!s.trace || s.trace.id !== s.track) {
    s.trace = { id: s.track, bins: [], hits: 0, next: 0 }
    const key = 'trace-v1-' + s.track + '-' + s.length
    try {
      const xy = JSON.parse(localStorage.getItem(key))
      if (valid(xy, s.length)) s.trace.xy = xy
    } catch {}
  }
  const t = s.trace
  if (t.completed) return
  for (const c of s.cars) {
    if (
      c.pit ||
      c.result !== 2 ||
      !c.pos ||
      c.invalid ||
      !Number.isFinite(c.distance) ||
      !(c.distance >= 0 && c.distance < s.length) ||
      !Number.isFinite(c.x + c.z) ||
      c.speed < 12
    )
      continue
    const k = Math.round((c.distance / s.length) * count) % count
    const prev = t.bins[k]
    if (!prev) t.hits++
    if (!prev || Math.hypot(c.x - prev[0], c.z - prev[1]) > 30) t.bins[k] = [c.x, c.z]
    else t.bins[k] = [(3 * prev[0] + c.x) / 4, (3 * prev[1] + c.z) / 4]
  }
  if (t.hits < 0.98 * count || now < t.next) return
  t.next = now + 800
  const pts = Array.from({ length: count }, (_, i) => {
    if (t.bins[i]) return t.bins[i]
    const a = t.bins[(i + count - 1) % count],
      b = t.bins[(i + 1) % count]
    return a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null
  })
  if (!pts.every(Boolean)) return
  const xy = pts.map(([x, z], i) =>
    [x, z].map(
      (v, j) => Math.round((pts[(i + count - 1) % count][j] + v * 2 + pts[(i + 1) % count][j]) * 2.5) / 10,
    ),
  )
  if (!valid(xy, s.length)) return
  t.xy = xy
  t.completed = true
  try {
    localStorage.setItem('trace-v1-' + s.track + '-' + s.length, JSON.stringify(xy))
  } catch {}
}
export function valid(points, length) {
  if (
    !Array.isArray(points) ||
    points.length !== count ||
    !points.every((p) => p?.length === 2 && p.every(Number.isFinite))
  )
    return false
  let sum = 0
  for (const [i, a] of points.entries()) {
    const b = points[(i + 1) % count],
      delta = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (delta > (length / count) * 3) return false
    sum += delta
  }
  return sum > length * 0.91 && sum < length * 1.12
}
