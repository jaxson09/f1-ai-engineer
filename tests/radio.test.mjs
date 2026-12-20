import test from 'node:test'
import assert from 'node:assert/strict'
import { demo } from '../app/demo.js'
import { answer, context } from '../app/engineer.js'
import { blank, ingest, code, circuit } from '../app/telemetry.js'
import { chassis } from '../app/car.js'
import { paints, teams, roster } from '../app/teams.js'
import { spoken, radioCall, clipFor } from '../app/radio.js'
import { assign } from '../app/wheels.js'
import { learn, valid } from '../app/trace.js'
import maps from '../app/maps.js'
test('Driver, car position, follow-up, sector and natural spoken times', () => {
  const s = demo(),
    memory = {},
    ask = (q) => answer(s, q, memory)
  assert.match(ask('What tyres is the car ahead on?'), /Leclerc.*Medium/)
  assert.match(ask('And the car behind?'), /Piastri.*Hard/)
  assert.match(ask('What was his last lap?'), /Piastri.*1:30.208/)
  assert.match(ask('How far am I behind Norris?'), /Norris.*7.018/)
  assert.match(ask('What is the gap to P2?'), /Verstappen/)
  assert.match(ask('What was my best first sector?'), /Best sector 1/)
  assert.match(ask('What was my second sector?'), /Sector 2/)
  assert.match(ask('What was my third sector compared to Leclerc?'), /Leclerc sector 3/)
  assert.match(ask('What is my fuel and battery?'), /58.4.*battery/)
  assert.match(ask('Tell me the front right pressure'), /24.1 PSI/)
  assert.match(ask('rear left brake temp'), /407 degrees/)
  assert.match(ask('what is my front right temperature'), /92 degrees/)
  assert.match(ask('and the rear left?'), /98 degrees/)
  const time = ask('last lap')
  assert.equal(ask('say again'), time)
  assert.match(
    spoken('P4. 1:29.842. ERS 57%'),
    /P four. one minute, twenty nine point eight four two seconds. E R S fifty seven percent/,
  )
})
test('Natural calls keep lap accuracy and isolate WAVs from dynamic readings', () => {
  const s = demo()
  const say = (question) => spoken(radioCall(answer(s, question)))
  assert.match(say('last lap'), /one twenty nine point eight four two/)
  assert.match(say('fuel'), /good on fuel.*fifty eight point four.*zero point seven two/)
  assert.match(say('gap ahead'), /Le Claire.*P three.*about one point three seconds ahead/)
  assert.match(say('front right temperature'), /Your front right inner temperature is ninety two degrees/)
  assert.equal(clipFor(answer(s, 'radio check')), 'check')
  assert.equal(clipFor(answer(s, 'is my lap valid')), 'valid')
  assert.equal(clipFor('Safety car deployed.'), 'safety')
  assert.equal(clipFor('Virtual safety car. Watch your delta.'), 'virtual')
  assert.equal(clipFor('Yellow flag. Watch for traffic.'), 'yellow')
  assert.equal(clipFor('Lap invalid. Reset and prepare for another run.'), 'invalid')
  assert.equal(clipFor('DRS available.'), 'drs')
  assert.equal(clipFor('Lap still valid. P4.'), '')
  assert.equal(clipFor(answer(s, 'gap behind')), '')
})
test('Time loss, spoken positions and follow-ups preserve the intended reading', () => {
  const s = demo(7, 1)
  const memory = {}
  const ask = (q) => answer(s, q, memory)
  assert.match(ask('Where am I losing time?'), /Biggest loss.*sector/)
  assert.match(ask('Where am I losing time to Leclerc?'), /Leclerc.*sector/)
  assert.match(ask('What was Leclerc’s last lap?'), /Leclerc.*1:30.106/)
  assert.match(ask('Gap to position one'), /Norris/)
  assert.match(ask('Front left brake temperatures'), /482 degrees/)
  assert.match(ask('What about the rear right?'), /412 degrees/)
  assert.match(ask('Front right surface temperature'), /96 degrees/)
  assert.match(ask('And rear left?'), /103 degrees/)
  assert.match(answer(s, 'What tyres are they on?'), /Which driver/)
})
test('Qualifying and sprint eliminations use the size of the grid', () => {
  for (const type of [5, 10]) {
    assert.match(answer(demo(7, type, 2025), 'cutoff'), /^P15 /)
    assert.match(answer(demo(7, type, 2026), 'cutoff'), /^P16 /)
  }
  for (const type of [6, 11]) assert.match(answer(demo(7, type, 2026), 'cutoff'), /^P10 /)
})
test('Race, qualifying and practice tyre advice accounts for sets and forecast', () => {
  const s = demo()
  assert.match(answer(s, 'How long will these tyres last?'), /10 laps left.*35 laps to go/)
  assert.match(answer(s, 'Which tyres should I switch to?'), /Hard.*30 laps.*another stop/)
  assert.match(answer(s, 'How many laps until I pit?'), /5 laps to the planned stop/)
  assert.match(answer(s, 'Is it worth pitting now?'), /pit window/)
  assert.match(answer(s, 'How can I improve my lap time?'), /Biggest loss/)
  assert.match(answer(s, 'What is my optimal lap?'), /sectors add up/)
  assert.match(answer(s, 'car status'), /Bodywork.*wear.*battery/)
  assert.match(answer(s, 'My rear tyres are overheating, what can I do?'), /Reduce sliding/)
  s.forecast[1].weather = 3
  assert.match(answer(s, 'next compound'), /Rain possible in 5 minutes/)
  s.sets = []
  assert.match(answer(s, 'How much tyre life is left?'), /don’t have/)
  assert.match(answer(demo(7, 6), 'Which compound should I use?'), /timed run, Soft/)
  assert.match(answer(demo(7, 1), 'next tyres'), /long run, Hard/)
})
test('No stale radio answering from missing or private fields', () => {
  const s = demo()
  const c = s.cars[s.player]
  delete c.fuel
  delete c.margin
  delete c.psi
  delete c.wings
  s.cars[2].restricted = true
  assert.match(answer(s, 'fuel'), /waiting/)
  assert.match(answer(s, 'tyre pressure'), /don’t have/)
  assert.match(answer(s, 'gap behind'), /Piastri/)
  assert.match(answer(s, 'battery ahead'), /private/)
  assert.doesNotThrow(() => context(s))
})
test('Practice, qualifying and race decisions use the right clock and timing reference', () => {
  const q = demo(7, 6)
  assert.match(answer(q, 'time left'), /Q2/)
  assert.match(answer(q, 'am I safe from elimination'), /P10/)
  assert.match(answer(q, 'do I have time for another run'), /spare/)
  assert.match(answer(q, 'where will I rejoin'), /No race/)
  q.left = 1
  assert.match(answer(q, 'do I have time for another run'), /short/)
  assert.match(answer(demo(7, 1), 'strategy'), /Practice/)
  assert.match(answer(demo(), 'where will I rejoin'), /P10/)
})
test('2025 and 2026 demo identities, driver numbers and team-specific art', () => {
  for (const year of [2025, 2026]) {
    const entries = roster(year),
      size = year === 2026 ? 22 : 20
    assert.equal(entries.length, size)
    assert.equal(new Set(entries.map((d) => d.number)).size, size)
    assert.equal(new Set(entries.map((d) => code(d))).size, size)
    for (const [i, d] of entries.entries()) {
      assert.equal(entries.filter((t) => d.team === t.team).length, 2)
      assert.ok(paints[d.team] && teams[d.team])
      const s = demo(7, 15, year, i)
      assert.equal(s.cars[s.player].name, d.name)
      assert.doesNotMatch(chassis(d), /undefined|NaN/)
    }
  }
  assert.equal(roster(2026)[1].number, 3)
  assert.equal(roster(2025)[1].number, 1)
  assert.equal(teams[roster(2025)[3].team], 'Mercedes')
})
test('Wheel bindings cannot share the reserved button', () => {
  const game = assign({}, 'game', 3)
  assert.equal(assign(game, 'radio', 3), null)
  const other = assign(game, 'radio', 12)
  assert.equal(assign(other, 'game', 12), null)
  assert.deepEqual(other, { game: 3, radio: 12 })
})
test('2026 decoding uses 24 slots, 16-bit IDs and per-wheel order', () => {
  const s = blank(),
    frame = (id, n) => {
      const b = Buffer.alloc(n)
      b.writeUInt16LE(2026)
      b[5] = 1
      b[6] = id
      b[27] = 23
      return b
    }
  let b = frame(4, 1470),
    p = 30 + 23 * 60
  b.writeUInt16LE(478, p + 5)
  b[p + 8] = 3
  b.write('Verstappen', p + 10)
  b[p + 47] = 1
  b.set([26, 64, 241], p + 48)
  assert.ok(ingest(s, b))
  const c = s.cars[23]
  assert.equal(c.team, 478)
  assert.equal(c.name, 'Verstappen')
  assert.equal(c.number, 3)
  assert.equal(c.livery[0], '#1a40f1')
  b = frame(6, 1448)
  p = 29 + 23 * 59
  b[p + 38] = 102
  b.set([89, 90, 95, 96], p + 34)
  b.writeFloatLE(24.5, p + 47)
  ingest(s, b)
  assert.equal(c.engineTemp, 102)
  assert.deepEqual(c.inner, [95, 96, 89, 90])
  assert.equal(c.psi[0], 24.5)
  b = frame(16, 269)
  b.set([1, 1, 0, 0, 1, 0, 0, 0, 1, 0], 29 + 23 * 10)
  ingest(s, b)
  assert.match(answer(s, 'active aero'), /Straight mode/)
  assert.match(answer(s, 'overtake'), /available/)
})
test('Every reference circuit closes at a plausible length. A live trace needs full coverage.', () => {
  for (const [id, map] of Object.entries(maps)) {
    const length = map.xy.reduce(
      (a, [x, y], i) => a + Math.hypot(x - map.xy.at(i - 1)[0], y - map.xy.at(i - 1)[1]),
      0,
    )
    assert.ok(Math.abs(length / map.length - 1) < 0.02, map.name)
    const area = map.xy.reduce((a, [x, y], i) => a + map.xy.at(i - 1)[0] * y - map.xy.at(i - 1)[1] * x, 0)
    assert.equal(area < 0, [12, 14, 15, 16, 20, 27, 29, 30, 31].includes(+id), map.name)
  }
  assert.equal(circuit(42).name, 'Madrid')
  const s = blank(),
    c = s.cars[0]
  Object.assign(s, { track: 7, length: 6283, packets: { 0: 10 } })
  Object.assign(c, { speed: 192, pos: 1, result: 2, lap: 3 })
  for (let i = 0; i < 360; i++) {
    c.distance = (s.length * i) / 360
    c.x = 1000 * Math.cos((i * Math.PI) / 180)
    c.z = 1000 * Math.sin((i * Math.PI) / 180)
    learn(s, 10)
    if (i === 160) assert.equal(s.trace.xy, undefined)
  }
  s.packets[0] = 900
  learn(s, 900)
  assert.ok(valid(s.trace.xy, s.length))
  const invalid = s.trace.xy.slice()
  invalid[5] = [10000, 10000]
  assert.equal(valid(invalid, s.length), false)
})
