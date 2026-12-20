// Official grid snapshots are for demo sessions only. Live identities come from Participants.
const base = [
  ['Mercedes', '#42dec5', '#b5c0c4', '#00c6b4', '#161a20'],
  ['Ferrari', '#ff4259', '#d60725', '#f4f0dc', '#240f16'],
  ['Red Bull', '#5687ff', '#18274c', '#ffd227', '#e53046'],
  ['Williams', '#4992ff', '#0555bf', '#f6f7ff', '#0b1846'],
  ['Aston Martin', '#31b799', '#036855', '#c8ed32', '#071b20'],
  ['Alpine', '#f695ce', '#005bbe', '#fc93c5', '#151723'],
  ['Racing Bulls', '#97a9ff', '#f2f4fe', '#1932bc', '#e94345'],
  ['Haas', '#e2e2e8', '#eff0f4', '#d61f39', '#191c23'],
  ['McLaren', '#ff9636', '#ff8000', '#14171b', '#44b7fe'],
  ['Sauber', '#67e450', '#11161a', '#58ec20', '#394835'],
]
const modern = base.slice(0, 9).map((t) => [...t])
modern[0] = ['Mercedes', '#35dec5', '#c1cdd1', '#00c6b5', '#12171a']
modern[2] = ['Red Bull', '#408bff', '#123eb1', '#ffcd23', '#e92537']
modern[5] = ['Alpine', '#fb97c9', '#0764d6', '#f88fc3', '#181c34']
modern[7] = ['Haas', '#e8e5e5', '#faf9f7', '#e02945', '#282736']
modern.push(
  ['Audi', '#f65442', '#b4b7ba', '#fa3323', '#111216'],
  ['Cadillac', '#dad9d5', '#eeefef', '#191c21', '#858991'],
)
export const teams = {},
  colors = {},
  paints = {}
for (const [list, start] of [
  [base, 0],
  [modern, 476],
  [modern, 220],
])
  list.forEach(([name, color, ...paint], i) => {
    teams[start + i] = name
    colors[start + i] = color
    paints[start + i] = paint
  })
export const isModern = (id) => (id >= 476 && id <= 486) || (id >= 220 && id <= 230)
export const teamColor = (c) => colors[c.team] || c.livery?.[0] || '#a2afbc'
export const roster = (year = 2025) => {
  const modern = year === 2026
  const drivers = [
    ['Norris', 8, modern ? 1 : 4],
    ['Verstappen', 2, modern ? 3 : 1],
    ['Leclerc', 1, 16],
    ['Antonelli', 0, 12],
    ['Piastri', 8, 81],
    ['Russell', 0, 63],
    ['Hamilton', 1, 44],
    ['Colapinto', 5, 43],
    ['Alonso', 4, 14],
    ['Gasly', 5, 10],
    ['Sainz', 3, 55],
    ['Albon', 3, 23],
    modern ? ['Hadjar', 2, 6] : ['Tsunoda', 2, 22],
    ['Stroll', 4, 18],
    ['Ocon', 7, 31],
    modern ? ['Lindblad', 6, 41] : ['Hadjar', 6, 6],
    ['Hülkenberg', 9, 27],
    ['Lawson', 6, 30],
    ['Bearman', 7, 87],
    ['Bortoleto', 9, 5],
  ]
  if (modern) drivers.push(['Pérez', 10, 11], ['Bottas', 10, 77])
  return drivers.map(([name, t, number]) => ({ name, number, team: t + (modern ? 476 : 0) }))
}
