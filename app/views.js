import { chassis } from './car.js'
import { isModern, teamColor } from './teams.js'
import { icon } from './icons.js'
import {
  weather,
  sessions,
  race,
  grid,
  lapTime,
  tyre,
  teams,
  sectors,
  code,
  circuit,
  trackName,
} from './telemetry.js'
import { strategy, pace, signed, qualifying, closing } from './engineer.js'
import { draw, prepare } from './map.js'
export const $ = (id) => document.getElementById(id)
export const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
export function html(id, v) {
  if ($(id).dataset.value !== v) {
    $(id).innerHTML = v
    $(id).dataset.value = v
  }
}
const fmt = (v, n = 0, suffix = '') => (Number.isFinite(v) ? v.toFixed(n) + suffix : '—')
const bar = (num, color = 'var(--green)') =>
  '<div class="bar"><i style="width:' +
  Math.max(0, Math.min(num || 0, 100)) +
  '%;background:' +
  color +
  '"></i></div>'
const compound = (t) => '<span class="tyre ' + (tyre[t]?.[0] || '') + '">' + (tyre[t]?.[0] || '–') + '</span>'
const flagGB =
  '<svg class="flag" viewBox="0 0 60 36"><rect width="60" height="36" fill="#2953a6"/><path d="m0 0 60 36M0 36 60 0" stroke="white" stroke-width="8"/><path d="m0 0 60 36M0 36 60 0" stroke="#e93949" stroke-width="3"/><path d="M0 18h60M30 0v36" stroke="white" stroke-width="12"/><path d="M0 18h60M30 0v36" stroke="#e93949" stroke-width="7"/></svg>'
const div = '<i class="divider"></i>'
const small = (t) => '<span class="mini">' + t + '</span>'
const time = (v) => (v == null ? '—' : Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'))
const temp = (n) => fmt(n, 0, '°C')
const diff = (ms) => (ms ? '+' + (ms / 1000).toFixed(3) : '—')
const lap = (v) => (v?.time ? lapTime(v.time) : '—')
const speed = (v, p) => fmt(p.units === 'km/h' ? v : v * 0.621371)
const label = (s, c) => (c.i === s.player ? 'YOU' : esc(c.name))
function renderSession(s, c) {
  const track = circuit(s.track)
  const flag =
    track?.code === 'gb'
      ? flagGB
      : track
        ? '<span class="tag">' + track.code + '</span>'
        : icon('radio-tower')
  const condition =
    s.safety === 1
      ? 'Safety car'
      : s.safety === 2
        ? 'VSC'
        : s.safety === 3
          ? 'Formation lap'
          : c.flag === 3
            ? 'Yellow flag'
            : c.flag === 2
              ? 'Blue flag'
              : c.flag === 1
                ? 'Green flag'
                : ''
  html(
    'session',
    '<div class="flex trackname">' +
      flag +
      ' ' +
      (track ? trackName(s.track) + (s.track === 7 ? ' Circuit' : '') : 'Waiting for session') +
      '</div>' +
      div +
      '<span class="tag">' +
      (sessions[s.type] || '—') +
      '</span><div class="flex"><span class="muted">Lap</span><b>' +
      (c.lap || '—') +
      (race(s) ? ' <span class="muted">/ ' + s.total + '</span>' : '') +
      '</b></div>' +
      (race(s)
        ? ''
        : '<b>' +
          time(s.left) +
          '</b>' +
          (c.invalid
            ? '<span class="tag bad">Invalid</span>'
            : c.pit
              ? '<span class="tag">Pit</span>'
              : c.current
                ? '<span class="mono good optional">' + lapTime(c.current) + '</span>'
                : '')) +
      '<div class="right flex ' +
      (c.flag === 1 && !s.safety && !s.paused ? 'good' : 'warn') +
      '">' +
      (s.paused ? icon('pause') + 'Paused' : condition ? icon('flag') + condition : '') +
      '</div>' +
      div +
      '<div class="flex">' +
      icon(
        s.weather >= 3 ? 'cloud-rain' : s.weather === 0 ? 'sun' : s.weather === 1 ? 'cloud-sun' : 'cloud',
      ) +
      (weather[s.weather] || '—') +
      '</div><div class="flex"><span class="muted">Track</span><b>' +
      temp(s.trackTemp) +
      '</b></div><div class="flex optional"><span class="muted">Air</span><b>' +
      temp(s.air) +
      '</b></div>',
  )
}
function tower(s, p) {
  const mode = p.gap
  html('gap', mode + icon('chevron-down'))
  const field = grid(s)
  html(
    'standings',
    '<div class="row rowhead"><span>Pos</span><span>Driver</span><span>Tyre</span><span>' +
      mode +
      '</span></div>' +
      field
        .map((c) => {
          let val =
            mode === 'Best'
              ? lapTime(c.best)
              : mode === 'Last'
                ? lapTime(c.last)
                : !race(s)
                  ? c.pos === 1
                    ? lapTime(c.best)
                    : diff(
                        c.best -
                          (mode === 'Interval'
                            ? field.find((r) => r.pos === c.pos - 1)?.best
                            : field[0]?.best),
                      )
                  : c.pos === 1
                    ? 'Leader'
                    : diff(mode === 'Interval' ? c.interval : c.gap)
          if (c.pit) val = 'PIT'
          if ([4, 5, 6, 7].includes(c.result)) val = 'OUT'
          return (
            '<div class="row" ' +
            (c.i === s.player ? 'data-player' : '') +
            '><span class="mono">' +
            String(c.pos).padStart(2, '0') +
            '</span><span class="driver" title="' +
            esc(c.name).replaceAll('"', '&quot;') +
            '"><i style="background:' +
            teamColor(c) +
            '"></i>' +
            (c.i === s.player ? 'YOU' : esc(p.names === 'long' ? c.name : code(c))) +
            '</span>' +
            compound(c.compound) +
            '<span>' +
            val +
            '</span></div>'
          )
        })
        .join(''),
  )
}
let carVersion = ''
function dashboard(s, c, p) {
  const key = JSON.stringify([c.team, c.number, c.compound, c.rules26, c.livery, c.custom])
  if (carVersion !== key) {
    $('chassis').innerHTML = chassis(c)
    carVersion = key
  }
  const season = c.rules26 ?? isModern(c.team)
  const name = (c.custom ? 'Custom' : teams[c.team]) || (c.team != null ? 'Team ' + c.team : 'Awaiting car')
  html(
    'carIdentity',
    '<span style="color:' +
      teamColor(c) +
      '">' +
      name +
      (c.number ? ' &nbsp;#' + c.number : '') +
      '</span><span>' +
      (c.team != null ? (season ? '2026' : '2025') + ' · ' : '') +
      (p.surface ? 'Surface' : 'Inner') +
      ' °C</span>',
  )

  const read = (title, value) =>
    '<div class="readout">' + small(title) + '<strong>' + value + '</strong></div>'
  html(
    'dash',
    read('Speed', speed(c.speed, p) + ' <small>' + p.units + '</small>') +
      div +
      read('Gear', c.gear === -1 ? 'R' : c.gear === 0 ? 'N' : (c.gear ?? '—')) +
      div +
      read('RPM', c.rpm?.toLocaleString('en-US') || '—') +
      div +
      read(
        c.rules26 ? 'Aero' : 'DRS',
        c.rules26
          ? '<span class="' +
              (c.aero ? 'good' : c.aeroAvailable ? 'warn' : 'muted') +
              '">' +
              (c.aero ? 'STR' : 'COR') +
              '</span>'
          : '<span class="' +
              (c.drs ? 'good' : c.drsAllowed ? 'warn' : 'muted') +
              '">' +
              (c.drs ? 'ON' : c.drsAllowed ? 'RDY' : c.drs === 0 ? 'OFF' : '—') +
              '</span>',
      ) +
      '<i class="divider pedalDivide"></i><div class="pedals">' +
      small('Throttle') +
      bar(c.throttle * 100) +
      small('Brake') +
      bar(c.brake * 100, 'var(--red)') +
      '</div>',
  )
  html('compound', compound(c.compound) + (tyre[c.compound] || '—') + ' · ' + fmt(c.age) + ' laps')
  html(
    'wheels',
    ['FL', 'FR', 'RL', 'RR']
      .map((side, i) => {
        const wear = c.wear?.[i],
          heat = (p.surface ? c.surface : c.inner)?.[i]
        const color = wear >= 65 ? 'var(--red)' : wear >= 45 ? '#ffcb52' : 'var(--green)'
        return (
          '<div class="wheel" title="' +
          (p.surface ? 'Surface' : 'Inner') +
          ' temperature and tyre wear"><div><small>' +
          side +
          '</small>' +
          fmt(wear, 0, '%') +
          '</div><strong class="' +
          (heat > 105 ? 'warn' : '') +
          '">' +
          temp(heat) +
          '</strong>' +
          bar(wear, color) +
          '<div class="wheelAux">' +
          fmt(c.psi?.[i], 1, ' psi') +
          '</div>' +
          '<section class="cornerValues">' +
          [
            ['Inner', temp(c.inner?.[i])],
            ['Surface', temp(c.surface?.[i])],
            ['Brake', temp(c.brakes?.[i])],
            ['Wear', fmt(wear, 1, '%')],
            ['Blisters', fmt(c.blisters?.[i], 0, '%')],
          ]
            .map(([key, value]) => '<div>' + key + '<b>' + value + '</b></div>')
            .join('') +
          '</section>' +
          '</div>'
        )
      })
      .join(''),
  )
  const energy = (iconName, title, v, percent, col, extra = '') =>
    '<div><div class="carinfo">' +
    icon(iconName) +
    title +
    '<b>' +
    v +
    '</b>' +
    extra +
    '</div>' +
    bar(percent, col) +
    '</div>'
  html(
    'energy',
    energy(
      'fuel',
      'Fuel',
      fmt(c.fuel, 1, ' kg'),
      (100 * c.fuel) / (c.capacity || 110),
      '#58b6ff',
      race(s) && Number.isFinite(c.margin)
        ? '<span class="mono ' + (c.margin < 0 ? 'bad' : 'good') + '">' + signed(c.margin) + ' Laps</span>'
        : '',
    ) + energy('zap', 'ERS battery', fmt(c.ers, 0, '%'), c.ers, 'var(--green)'),
  )
  const stats = sectors(c)
  const isCurrent = (i) =>
    !race(s) && ((i === 0 && c.sector > 1 && c.sector1 > 0) || (i === 1 && c.sector > 2 && c.sector2 > 0))
  if (!race(s) && c.sector) {
    if (c.sector > 1 && c.sector1) stats[0].last = c.sector1
    if (c.sector > 2 && c.sector2) stats[1].last = c.sector2
  }
  html(
    'splits',
    '<div class="flex">Last lap <span class="mono" style="color:white">' +
      lapTime(c.last) +
      '</span></div><div class="flex">Personal best<span class="mono purple">' +
      lapTime(c.best) +
      '</span></div><div class="sectors">' +
      stats
        .map(
          ({ last, best }, i) =>
            '<div title="' +
            (isCurrent(i) ? 'Current split' : 'Last completed lap') +
            ' • best ' +
            fmt(best / 1000, 3) +
            '">' +
            bar(
              100,
              !last
                ? '#39404a'
                : last === best
                  ? 'var(--purple)'
                  : last - best < 150
                    ? 'var(--green)'
                    : '#fac556',
            ) +
            small('S' + (i + 1) + (isCurrent(i) ? ' · live' : '')) +
            '<b>' +
            fmt(last / 1000, 3) +
            '</b></div>',
        )
        .join('') +
      '</div>',
  )
}
const head = (name, title) => '<h2>' + icon(name) + title + '</h2>'
const box = (name, title, content, wide = false) =>
  '<section class="box ' + (wide ? 'wide' : '') + '">' + head(name, title) + content + '</section>'
const table = (headers, rows) =>
  '<table><thead><tr>' +
  headers.map((t) => '<th>' + t + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows
    .map(
      (row) =>
        '<tr class="' +
        (row.includes('YOU') ? 'selected' : '') +
        '">' +
        row.map((v) => '<td>' + (v ?? '—') + '</td>').join('') +
        '</tr>',
    )
    .join('') +
  '</tbody></table>'
export function details(page, s, p, samples) {
  const c = s.cars[s.player],
    field = grid(s)
  let body = ''
  if (!s.type)
    body = box('radio-tower', 'Waiting for telemetry', 'Start driving or switch to demo mode.', true)
  else if (page === 1) {
    body =
      box(
        'timer',
        'Session classification',
        table(
          [
            'Pos',
            'Driver',
            'Team',
            'Tyre',
            'Age',
            'Stops',
            'Last lap',
            'Best lap',
            race(s) ? 'Gap' : 'To best',
            'Penalty',
          ],
          field.map((d) => [
            d.pos,
            label(s, d),
            teams[d.team],
            tyre[d.compound],
            d.age,
            d.stops,
            lapTime(d.last),
            lapTime(d.best),
            d.pos === 1 ? '—' : diff(race(s) ? d.gap : d.best - field[0].best),
            fmt(d.penalty, 0, 's'),
          ]),
        ),
        true,
      ) +
      box(
        'history',
        'Your lap history',
        table(
          ['Lap', 'Time', 'S1', 'S2', 'S3', 'Valid'],
          c.history
            .filter((x) => x.time)
            .reverse()
            .map((x) => [x.lap, lap(x), ...x.sectors.map((t) => fmt(t / 1000, 3)), x.valid ? 'Yes' : 'No']),
        ),
        true,
      )
  } else if (page === 2) {
    body = box(
      'activity',
      'Last 20 seconds',
      '<div class="flex" style="gap:2rem"><span style="color:#65baff">Speed ' +
        speed(c.speed, p) +
        ' ' +
        p.units +
        '</span><span class="good">Throttle ' +
        fmt(c.throttle * 100, 0, '%') +
        '</span><span class="bad">Brake ' +
        fmt(c.brake * 100, 0, '%') +
        '</span></div><canvas class="graph" id="plot"></canvas>',
      true,
    )
    body += box(
      'circle-dot',
      'Tyres & brakes',
      table(
        ['Wheel', 'Inner', 'Surface', 'Wear', 'PSI', 'Brake', 'Blister'],
        ['FL', 'FR', 'RL', 'RR'].map((x, i) => [
          x,
          temp(c.inner?.[i]),
          temp(c.surface?.[i]),
          fmt(c.wear?.[i], 1, '%'),
          fmt(c.psi?.[i], 1),
          temp(c.brakes?.[i]),
          fmt(c.blisters?.[i], 0, '%'),
        ]),
      ),
    )
    body += box(
      'gauge',
      'Power unit & controls',
      table(
        ['Signal', 'Reading'],
        [
          ['Engine', temp(c.engineTemp)],
          ['Gear', c.gear],
          ['Engine speed', fmt(c.rpm, 0, ' RPM')],
          ['Steering', fmt(c.steer * 100, 0, '%')],
          ['Front brake bias', fmt(c.bias, 0, '%')],
          ['Speed trap', speed(c.trap, p) + ' ' + p.units],
          ['ERS used', fmt(c.deployed / 1000000, 2, ' MJ')],
          ['ERS recovered', fmt(c.harvested / 1000000, 2, ' MJ')],
          ...(c.rules26
            ? [
                ['Active aero', c.aero ? 'Straight' : 'Corner'],
                ['Overtake', c.overtake ? 'Active' : c.overtakeAvailable ? 'Available' : 'Unavailable'],
              ]
            : []),
        ],
      ),
    )
    body += box(
      'triangle-alert',
      'Component damage',
      table(
        ['Part', 'Damage'],
        [
          'Front wing left',
          'Front wing right',
          'Rear wing',
          'Floor',
          'Diffuser',
          'Sidepod',
          'Engine',
          'Gearbox',
        ].map((n, i) => [
          n,
          fmt(
            [...(c.wings || [null, null, null]), c.floor, c.diffuser, c.sidepod, c.engine, c.gearbox][i],
            0,
            '%',
          ),
        ]),
      ),
      true,
    )
  } else {
    body =
      box(
        'route',
        race(s) ? 'Pit strategy' : 'Run plan',
        '<p>' +
          strategy(s) +
          '</p><p style="margin-top:.65rem">' +
          esc(race(s) ? closing(s) : qualifying(s)) +
          '</p>',
        true,
      ) +
      box(
        'activity',
        'Pace analysis',
        '<p>' +
          pace(c) +
          '</p>' +
          table(
            ['Split', 'Last', 'Best', 'Lost'],
            sectors(c).map((a, i) => [
              'S' + (i + 1),
              fmt(a.last / 1000, 3),
              fmt(a.best / 1000, 3),
              fmt((a.last - a.best) / 1000, 3),
            ]),
          ),
      )
    body += box(
      'cloud-sun',
      'Weather outlook',
      s.forecast.length
        ? table(
            ['Minutes', 'Weather', 'Rain', 'Track'],
            s.forecast.map((f) => ['+' + f.in, weather[f.weather], f.rain + '%', temp(f.track)]),
          )
        : 'No forecast for this session yet.',
    )
    body += box(
      'circle-dot',
      'Tyre inventory',
      s.sets.length
        ? table(
            ['Compound', 'Wear', 'Life left', 'Status'],
            s.sets.map((t) => [
              tyre[t.compound],
              t.wear + '%',
              t.life + ' laps',
              t.fitted ? 'Fitted' : 'Available',
            ]),
          )
        : 'Waiting for tyre set data.',
    )
    body += box(
      'flag',
      'Session notes',
      table(
        ['Signal', 'Reading'],
        [
          ['Time remaining', time(s.left)],
          ['Pit limit', speed(s.limit, p) + ' ' + p.units],
          ['Track limits warnings', c.cuts],
          ['Time penalties', fmt(c.penalty, 0, 's')],
          ['Fuel margin', race(s) ? fmt(c.margin, 2, ' laps') : '—'],
          ['Stops', c.stops],
        ],
      ),
    )
  }
  const scroll = $('detail').scrollTop
  html('detail', '<div class="detail-grid">' + body + '</div>')
  $('detail').scrollTop = scroll
  if ($('plot')) {
    const { ctx: g, w, h } = prepare($('plot'))
    g.lineWidth = 1
    for (let i = 0; i <= 4; i++) {
      g.strokeStyle = '#303640'
      g.beginPath()
      g.moveTo(0, 10 + ((h - 20) * i) / 4)
      g.lineTo(w, 10 + ((h - 20) * i) / 4)
      g.stroke()
    }
    ;['#65baff', '#4cdea5', '#ff596b'].forEach((col, j) => {
      g.beginPath()
      g.lineWidth = 2
      g.strokeStyle = col
      samples.forEach((sample, i) =>
        g.lineTo(w * (1 - (samples.length - 1 - i) / 200), h - 10 - (h - 20) * sample[j]),
      )
      g.stroke()
    })
  }
}
export function render(page, s, p, samples) {
  renderSession(s, s.cars[s.player])
  if (page === 0) {
    tower(s, p)
    dashboard(s, s.cars[s.player], p)
    draw($('track'), s, p)
  } else if (page !== 4) details(page, s, p, samples)
}
