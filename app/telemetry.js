import maps from './maps.js'
export const sessions = [
  'Session',
  'Practice 1',
  'Practice 2',
  'Practice 3',
  'Practice',
  'Q1',
  'Q2',
  'Q3',
  'Short qualifying',
  'One-shot qualifying',
  'Sprint Q1',
  'Sprint Q2',
  'Sprint Q3',
  'Sprint qualifying',
  'One-shot sprint',
  'Race',
  'Race 2',
  'Race 3',
  'Time trial',
]
export const weather = ['Clear', 'Light cloud', 'Overcast', 'Light rain', 'Heavy rain', 'Storm']
export const teams = [
  'Mercedes',
  'Ferrari',
  'Red Bull',
  'Williams',
  'Aston Martin',
  'Alpine',
  'Racing Bulls',
  'Haas',
  'McLaren',
  'Sauber',
]
export const colors = [
  '#41e2ce',
  '#ff455a',
  '#4f86ff',
  '#45b1fa',
  '#28b593',
  '#f483bf',
  '#919bff',
  '#d7dce3',
  '#ff9237',
  '#66e253',
]
export const tyre = {
  16: 'Soft',
  17: 'Medium',
  18: 'Hard',
  7: 'Intermediate',
  8: 'Wet',
  15: 'Wet',
  19: 'Super soft',
  20: 'Soft',
  21: 'Medium',
  22: 'Hard',
}
export const circuit = (id) => maps[{ 39: 7, 40: 17, 41: 26 }[id] ?? id]
export const trackName = (id) =>
  (circuit(id)?.name || 'Unknown circuit') + (id >= 39 && id <= 41 ? ' Reverse' : '')
export const race = (s) => s.type >= 15 && s.type <= 17
export const grid = (s) =>
  s.cars.filter((c) => c.pos > 0 && c.result !== 1 && c.result !== 0).sort((a, b) => a.pos - b.pos)
export function blank() {
  return {
    cars: Array.from({ length: 22 }, (_, i) => ({ i, name: 'Car ' + (i + 1), history: [] })),
    player: 0,
    forecast: [],
    sets: [],
    buttons: 0,
    packets: {},
  }
}
// EA F1 25 v3, packed little endian, 29 byte header. Ignore other formats and truncated frames.
const sizes = { 1: 753, 2: 1285, 3: 45, 4: 1284, 6: 1352, 7: 1239, 10: 1041, 11: 1460, 12: 231 }
export function ingest(s, bytes, now = Date.now()) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const b = (i) => v.getUint8(i),
    signed = (i) => v.getInt8(i),
    w = (i) => v.getUint16(i, true),
    u = (i) => v.getUint32(i, true),
    f = (i) => v.getFloat32(i, true)
  const ms = (i) => w(i) + 60000 * b(i + 2)
  if (bytes.length < 29 || w(0) !== 2025 || b(5) !== 1 || b(27) >= 22 || sizes[b(6)] !== bytes.length)
    return false
  const id = b(6),
    uid = v.getBigUint64(7, true).toString()
  if ((id === 11 || id === 12) && b(29) >= 22) return false
  if (s.uid !== uid || s.player !== b(27)) {
    for (const k of Object.keys(s)) delete s[k]
    Object.assign(s, blank(), { uid, player: b(27) })
  }
  s.packets[id] = now
  const cars = (n, fn, start = 29) => s.cars.forEach((c, i) => Object.assign(c, fn(start + i * n, c)))
  const wheels = (i, read = b, n = 1) => [2, 3, 0, 1].map((j) => read(i + j * n))
  switch (id) {
    case 1:
      Object.assign(s, {
        weather: b(29),
        trackTemp: signed(30),
        air: signed(31),
        total: b(32),
        length: w(33),
        type: b(35),
        track: signed(36),
        left: w(38),
        duration: w(40),
        limit: b(42),
        paused: b(43),
        spectator: b(44),
        safety: b(153),
        forecast: [],
        ideal: b(682),
        latest: b(683),
        rejoin: b(684),
        s2: f(745),
        s3: f(749),
      })
      for (let j = 0; j < Math.min(64, b(155)); j++) {
        const p = 156 + j * 8
        if (b(p) === s.type)
          s.forecast.push({ in: b(p + 1), weather: b(p + 2), track: signed(p + 3), rain: b(p + 7) })
      }
      break
    case 2:
      cars(57, (p) => ({
        last: u(p),
        current: u(p + 4),
        sector1: ms(p + 8),
        sector2: ms(p + 11),
        interval: ms(p + 14),
        gap: ms(p + 17),
        distance: f(p + 20),
        pos: b(p + 32),
        lap: b(p + 33),
        pit: b(p + 34),
        stops: b(p + 35),
        sector: b(p + 36) + 1,
        invalid: b(p + 37),
        penalty: b(p + 38),
        warnings: b(p + 39),
        cuts: b(p + 40),
        driveThrough: b(p + 41),
        stopGo: b(p + 42),
        grid: b(p + 43),
        status: b(p + 44),
        result: b(p + 45),
        trap: f(p + 52),
      }))
      break
    case 3:
      if (String.fromCharCode(...bytes.slice(29, 33)) === 'BUTN') s.buttons = u(33)
      break
    case 4:
      cars(
        57,
        (p) => {
          const name = new TextDecoder()
            .decode(bytes.subarray(p + 7, p + 39))
            .split('\0')[0]
            .replace(/[\x00-\x1f\u202a-\u202e]/g, '')
            .trim()
          return {
            name: name || 'Car ' + b(p + 5),
            number: b(p + 5),
            team: b(p + 3),
            restricted: b(p + 39) === 0,
          }
        },
        30,
      )
      break
    case 6:
      cars(60, (p) => ({
        speed: w(p),
        throttle: f(p + 2),
        steer: f(p + 6),
        brake: f(p + 10),
        gear: signed(p + 15),
        rpm: w(p + 16),
        drs: b(p + 18),
        brakes: wheels(p + 22, w, 2),
        surface: wheels(p + 30),
        inner: wheels(p + 34),
        engineTemp: w(p + 38),
        psi: wheels(p + 40, f, 4),
      }))
      break
    case 7:
      cars(55, (p) => ({
        bias: b(p + 3),
        limiter: b(p + 4),
        fuel: f(p + 5),
        capacity: f(p + 9),
        margin: f(p + 13),
        drsAllowed: b(p + 22),
        drsDistance: w(p + 23),
        compound: b(p + 26),
        age: b(p + 27),
        flag: signed(p + 28),
        ers: f(p + 37) / 40000,
        deploy: b(p + 41),
      }))
      break
    case 10:
      cars(46, (p) => ({
        wear: wheels(p, f, 4),
        blisters: wheels(p + 24),
        wings: [b(p + 28), b(p + 29), b(p + 30)],
        floor: b(p + 31),
        diffuser: b(p + 32),
        sidepod: b(p + 33),
        gearbox: b(p + 36),
        engine: b(p + 37),
      }))
      break
    case 11: {
      const c = s.cars[b(29)]
      c.history = Array.from({ length: Math.min(b(30), 100) }, (_, i) => {
        const p = 36 + i * 14
        return {
          lap: i + 1,
          time: u(p),
          sectors: [ms(p + 4), ms(p + 7), ms(p + 10)],
          valid: !!(b(p + 13) & 1),
          bits: b(p + 13),
        }
      })
      c.best = c.history[b(32) - 1]?.time
      break
    }
    case 12:
      if (b(29) === s.player)
        s.sets = Array.from({ length: 20 }, (_, i) => {
          const p = 30 + i * 10
          return { compound: b(p + 1), wear: b(p + 2), available: b(p + 3), life: b(p + 5), fitted: b(p + 9) }
        }).filter((t) => t.available || t.fitted)
  }
  return true
}
export function ready(s, now = Date.now()) {
  return [1, 2, 6, 7].every((id) => now - s.packets[id] < 4000)
}
export function lapTime(ms) {
  if (!ms) return '—'
  return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0')
}
export function sectors(c) {
  const laps = c.history.filter((l) => l.time)
  return [0, 1, 2].map((i) => {
    const times = laps
      .filter((l) => l.bits & (2 << i))
      .map((l) => l.sectors[i])
      .filter(Boolean)
    return { last: laps.at(-1)?.sectors[i], best: times.length ? Math.min(...times) : undefined }
  })
}
export function code(c) {
  return c.name.trim().split(/\s+/).at(-1).slice(0, 3).toUpperCase()
}
