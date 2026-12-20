// Run from repo root with bacinger/f1-circuits f1-circuits.geojson saved as .cache/circuits.json
const fs = require('node:fs')
const source = require('../.cache/circuits.json').features
const ids = [
  0,
  6,
  2,
  1,
  3,
  4,
  5,
  8,
  9,
  10,
  11,
  12,
  13,
  15,
  19,
  16,
  18,
  7,
  14,
  17,
  34,
  ,
  ,
  ,
  ,
  ,
  26,
  20,
  22,
  30,
  31,
  35,
  32,
]
ids[42] = 33
const maps = {}
ids.forEach((idx, id) => {
  const { properties: p, geometry: g } = source[idx]
  const pts = g.coordinates.slice(0, -1)
  // Keep the start line and put the remaining points into racing order.
  if (id === 1 || id === 12) pts.push(...pts.splice(1).reverse())
  // The source starts at the old National pit straight. Use Hamilton Straight.
  if (id === 7) pts.unshift(...pts.splice(71))
  const [x, y] = pts[0]
  const xy = pts.map(([a, b]) => [
    Math.round((a - x) * 111320 * Math.cos((y * Math.PI) / 180)),
    Math.round((y - b) * 111320),
  ])
  maps[id] = { name: p.Location, code: p.id.slice(0, 2), length: p.length, xy }
})
fs.writeFileSync(
  'app/maps.js',
  '// Projected from bacinger/f1-circuits. See CIRCUITS-LICENSE.md.\nexport default ' +
    JSON.stringify(maps) +
    '\n',
)
