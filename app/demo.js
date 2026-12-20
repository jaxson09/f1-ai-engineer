import { blank, circuit } from './telemetry.js'
import { roster } from './teams.js'
const gaps = [
  0, 2.851, 5.694, 7.018, 9.205, 12.671, 16.641, 19.043, 24.422, 26.112, 33.807, 36.057, 41.22, 43.592,
  49.597, 54.39, 58.004, 61.512, 67.73, 71.192, 75.726, 78.192,
]
export function demo(track = 7, type = 15, year = 2025, slot = 3) {
  const drivers = roster(year)
  if (slot >= drivers.length) slot = 3
  ;[drivers[slot], drivers[3]] = [drivers[3], drivers[slot]]
  const s = Object.assign(blank(year), {
    demo: true,
    type,
    player: 3,
    track,
    total: 52,
    weather: 1,
    trackTemp: 36,
    air: 24,
    limit: 80,
    safety: 0,
    ideal: type === 15 ? 23 : 0,
    latest: type === 15 ? 27 : 0,
    rejoin: type === 15 ? 10 : 0,
    length: circuit(track).length,
    forecast: [0, 5, 10, 15, 30, 45].map((n, i) => ({
      in: n,
      weather: i > 3 ? 2 : 1,
      rain: [0, 0, 5, 10, 15, 20][i],
      track: 36 - Math.floor(i / 2),
    })),
    sets: [
      { compound: 17, wear: 28, life: 10, fitted: true },
      { compound: 18, wear: 0, life: 30 },
      { compound: 16, wear: 4, life: 12 },
    ],
  })
  s.cars = s.cars.slice(0, drivers.length)
  s.cars.forEach((c, i) => {
    const last = [
      89653, 89742, 90106, 89842, 90208, 89996, 90528, 90991, 91102, 91233, 91092, 91141, 91297, 91322, 91201,
      91887, 92302, 92250, 92444, 92491, 92714, 92897,
    ][i]
    const history = Array.from({ length: type === 6 ? 3 : 17 }, (_, j) => {
      const time =
        last + (j === (type === 6 ? 2 : 16) ? 0 : Math.round(500 + Math.cos(j * 4 + i) * 600 - j * 32))
      const a = 27684 + Math.round((time - 89842) * 0.36 + 75 * Math.sin(j)),
        b = 37289 + Math.round((time - 89842) * 0.41)
      return { lap: j + 1, time, sectors: [a, b, time - a - b], valid: true, bits: 15 }
    })
    Object.assign(c, {
      ...drivers[i],
      pos: i + 1,
      grid: i + 1,
      result: 2,
      rules26: year === 2026,
      aero: 0,
      aeroAvailable: 1,
      overtake: 0,
      overtakeAvailable: 0,
      last,
      history,
      best: Math.min(...history.map((l) => l.time)),
      gap: Math.round(gaps[i] * 1000),
      interval: i ? Math.round((gaps[i] - gaps[i - 1]) * 1000) : 0,
      compound: [17, 18, 17, 17, 18, 16, 17, 18, 18, 17, 16, 17, 18, 17, 16, 17, 18, 17, 18, 18, 17, 18][i],
      age: type === 6 ? 2 : 8 + ((i * 7) % 11),
      stops: 0,
      penalty: 0,
      warnings: 0,
      cuts: 0,
      wear: type === 6 ? [4, 3, 6, 5] : [28, 24, 32, 29],
      inner: [94, 92, 98, 96],
      surface: [98, 96, 103, 101],
      psi: [24.2, 24.1, 21.7, 21.8],
      brakes: [482, 496, 407, 412],
      wings: [0, 0, 0],
      floor: 0,
      diffuser: 0,
      sidepod: 0,
      blisters: [0, 0, 0, 0],
      engine: 2,
      gearbox: 3,
      engineTemp: 103,
      fuel: type === 6 ? 6.2 : type === 1 ? 26.2 : 58.4,
      margin: 0.72,
      bias: 55,
      flag: 1,
      trap: 321,
    })
  })
  if (type < 15) {
    const sorted = s.cars.slice().sort((a, b) => a.best - b.best)
    sorted.forEach((c, i) => {
      c.pos = i + 1
      c.gap = c.best - sorted[0].best
      c.interval = i ? c.best - sorted[i - 1].best : 0
    })
  }
  update(s, 0)
  return s
}
export function update(s, t) {
  t %= 3000
  s.left = Math.max(0, (s.type === 15 ? 3202 : s.type === 6 ? 423 : 1479) - Math.floor(t))
  s.cars.forEach((c, i) => {
    const x = 0.54 + (t - gaps[i]) / 90
    c.lap = (s.type === 6 ? 4 : 18) + Math.floor(x)
    c.distance = s.length * (((x % 1) + 1) % 1)
    c.current = Math.floor((c.distance / s.length) * 90000)
    c.sector = c.current < 27684 ? 1 : c.current < 64973 ? 2 : 3
    c.sector1 = c.sector > 1 ? 27684 : 0
    c.sector2 = c.sector > 2 ? 37289 : 0
  })
  const p = s.cars[3],
    w = t % 9
  p.speed = Math.round(192 + 100 * Math.sin(w * 0.698) + 12 * Math.sin(w * 1.396))
  p.steer = 0.58 * Math.sin(w * 0.698)
  p.gear = Math.min(8, Math.max(2, Math.ceil(p.speed / 37)))
  p.rpm = Math.floor(10600 + 1250 * Math.cos(t * 2))
  p.ers = 68 - 6 * Math.sin(t / 10)
  p.throttle = Math.max(0, Math.min(1, Math.cos(w * 0.698) * 2 + 0.5))
  p.brake = Math.max(0, -Math.cos(w * 0.698) - 0.2)
  p.drs = p.speed > 278 ? 1 : 0
  p.drsAllowed = p.drs
  if (p.rules26) {
    p.aero = p.drs
    p.drs = 0
    p.drsAllowed = 0
  }
}
