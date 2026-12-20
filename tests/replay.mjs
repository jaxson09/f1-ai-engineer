// Optional smoke test against external .f1raw clips. See README for provenance.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { strict as assert } from 'node:assert'
import { blank, ingest, grid, ready } from '../app/telemetry.js'
const expected = {
  'race-2025-melbourne-lap.f1raw': [2025, 0, 19, 20, 299, [83, 77, 87, 84]],
  'race-2026-monza-finish.f1raw': [2026, 11, 21, 22, 301, [96, 86, 95, 90]],
  'race-2026-spa-wet-flashback.f1raw': [2026, 10, 21, 22, 200, [56, 57, 62, 63]],
}
const files = process.argv.slice(2)
assert.ok(files.length, 'Pass the local paths to the F1RAW clips')
for (const file of files) {
  const s = blank(),
    data = readFileSync(file)
  assert.equal(data.subarray(0, 5).toString(), 'F1RAW')
  let t = 0,
    total = 0
  for (let offset = 8; offset < data.length;) {
    t = Number(data.readBigUInt64LE(offset)) / 1e6
    const size = data.readUInt16LE(offset + 8)
    const packet = data.subarray(offset + 10, offset + 10 + size)
    offset += 10 + size
    assert.ok(ingest(s, packet, t), 'Dropped packet ' + packet[6])
    total++
  }
  const c = s.cars[s.player]
  assert.ok(ready(s, t))
  const summary = [s.format, s.track, s.player, grid(s).length, c.speed, c.inner]
  assert.deepEqual(summary, expected[basename(file)])
  console.log(basename(file), total, 'packets decoded', summary)
}
