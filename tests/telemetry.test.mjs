import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, ingest, ready, grid, circuit, lapTime, sectors } from '../app/telemetry.js'
import { answer, context, strategy, alerts } from '../app/engineer.js'
import { demo } from '../app/demo.js'
const state = blank()
function frame(id, len, uid = 1) {
  const bytes = Buffer.alloc(len)
  bytes.writeUInt16LE(2025)
  bytes[2] = 25
  bytes[5] = 1
  bytes[6] = id
  bytes[7] = uid
  bytes[27] = 1
  return bytes
}
test('Invalid input never starts a session', () => {
  for (const b of [
    Buffer.alloc(0),
    frame(1, 720),
    frame(1, 755),
    frame(2, 1284),
    frame(11, 1460).fill(22, 29, 30),
    frame(1, 753).fill(255, 27, 28),
    frame(1, 753).fill(0, 0, 2),
  ])
    assert.equal(ingest(state, b), false)
  assert.equal(ready(state), false)
})
test('Race, sector boundaries, pit window and forecast', () => {
  const b = frame(1, 753)
  b.set([1, 32, 22, 52], 29)
  b.writeUInt16LE(5891, 33)
  b.set([15, 7], 35)
  b[155] = 2
  b.set([15, 5, 3, 26, 0, 22, 0, 85, 16, 0, 2, 26, 0, 22, 0, 50], 156)
  b.set([15, 18, 6], 682)
  b.writeFloatLE(1650, 745)
  b.writeFloatLE(4200, 749)
  assert.ok(ingest(state, b, 600))
  assert.deepEqual(state.forecast, [{ in: 5, weather: 3, track: 26, rain: 85 }])
  assert.equal(state.rejoin, 6)
  assert.equal(state.s3, 4200)
  assert.match(strategy(state), /Rain forecast/)
})
test('Driver stride, name termination and lap deltas', () => {
  const p = frame(4, 1284)
  p[29] = 2
  p.write('Norris', 37)
  p.write('Player\0xxx', 94)
  ingest(state, p, 600)
  const b = frame(2, 1285)
  b[61] = 1
  b[74] = 2
  b[118] = 2
  b[119] = 14
  b[131] = 2
  b.writeUInt32LE(89456, 86)
  b.writeUInt16LE(840, 100)
  b.writeUInt16LE(15, 103)
  b[105] = 1
  ingest(state, b, 600)
  const c = grid(state)[1]
  assert.equal(c.name, 'Player')
  assert.equal(c.interval, 840)
  assert.equal(c.gap, 60015)
  assert.equal(lapTime(c.last), '1:29.456')
})
test('Telemetry, pressure order, DRS and fresh packets', () => {
  const t = frame(6, 1352)
  t.writeUInt16LE(318, 89)
  t[104] = 8
  t[107] = 1
  t.set([92, 91, 98, 96], 123)
  t.writeFloatLE(24.5, 137)
  ingest(state, t, 600)
  const b = frame(7, 1239)
  b.writeFloatLE(36.5, 89)
  b.writeFloatLE(-0.5, 97)
  b.writeFloatLE(3200000, 121)
  b[110] = 17
  ingest(state, b, 600)
  const c = state.cars[1]
  assert.equal(c.speed, 318)
  assert.equal(c.gear, 8)
  assert.equal(c.drs, 1)
  assert.equal(c.ers, 80)
  assert.equal(c.psi[0], 24.5)
  assert.deepEqual(c.inner, [98, 96, 92, 91])
  assert.equal(ready(state, 700), true)
  assert.equal(ready(state, 5000), false)
  assert.match(answer(state, 'fuel'), /Lift and coast/)
  assert.match(answer(state, 'gap ahead'), /Norris/)
  assert.match(answer(state, 'battery'), /80/)
  assert.ok(alerts(state).some(([key]) => key === 'fuel'))
})
test('Damage, sets, best lap and invalid sector flags', () => {
  const d = frame(10, 1041)
  d.writeFloatLE(73, 75)
  d[103] = 5
  ingest(state, d)
  assert.match(answer(state, 'tires'), /rear left.*73/)
  assert.equal(state.cars[1].wings[0], 5)
  const t = frame(12, 231)
  t[29] = 1
  t.set([15, 16, 26, 1, 2, 9, 12, 0, 0, 1], 30)
  ingest(state, t)
  assert.deepEqual(state.sets, [{ compound: 16, wear: 26, available: 1, life: 9, fitted: 1 }])
  const h = frame(11, 1460)
  h.set([1, 2, 1, 1], 29)
  h.writeUInt32LE(90500, 36)
  h.writeUInt16LE(27234, 40)
  h[49] = 15
  h.writeUInt32LE(90000, 50)
  h.writeUInt16LE(26234, 54)
  h[63] = 0
  ingest(state, h)
  assert.equal(state.cars[1].best, 90500)
  assert.equal(sectors(state.cars[1])[0].best, 27234)
})
test('Wheel actions 1 and 12, new session clears previous data', () => {
  const b = frame(3, 45)
  b.write('BUTN', 29)
  b.writeUInt32LE(0x80100000, 33)
  ingest(state, b)
  assert.ok(state.buttons & (1 << 20))
  assert.ok(state.buttons & (1 << 31))
  ingest(state, frame(1, 753, 2))
  assert.equal(state.buttons, 0)
  assert.equal(state.cars[1].fuel, undefined)
  assert.equal(ready(state), false)
})
test('2025 tracks, reversed layouts, race, qualifying and practice replies', () => {
  for (const id of [
    0, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 26, 27, 29, 30, 31, 32, 39, 40, 41,
  ])
    assert.ok(circuit(id)?.xy.length > 50)
  for (const type of [1, 6, 15]) {
    const s = demo(7, type)
    for (const q of [
      'tyre wear',
      'gap behind',
      'radio check',
      'pace',
      'status',
      'fuel',
      'strategy',
      'weather',
      'engine temp',
      'tyre pressures',
      'penalties',
      'battery',
      'damage',
      'tyre temperatures',
      'last lap',
      'fastest lap',
      'how many laps left',
    ]) {
      const reply = answer(s, q)
      assert.ok(reply, q)
      assert.doesNotMatch(reply, /undefined|NaN/)
    }
    assert.ok(JSON.stringify(context(s)).length < 10000)
    assert.equal(answer(s, 'How does dirty air work?'), null)
  }
})

test('Race estimates and qualifying comparison', () => {
  const s = demo(7, 15)
  assert.match(answer(s, 'are we catching the car ahead'), /4 laps/)
  s.type = 6
  assert.match(answer(s, 'gap to pole'), /seconds off/)
  assert.match(answer(s, 'How do I fix understeer?'), /braking/)
})
