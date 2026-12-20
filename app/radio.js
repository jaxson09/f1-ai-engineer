import { grid, lapTime, race, tyre, sectors, code, weather, teams, trackName, sessions } from './telemetry.js'

const words = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
]
function number(n) {
  if (n < 20) return words[n]
  if (n < 100)
    return (
      ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'][
        Math.floor(n / 10)
      ] + (n % 10 ? ' ' + words[n % 10] : '')
    )
  if (n < 1000) return number(Math.floor(n / 100)) + ' hundred' + (n % 100 ? ' ' + number(n % 100) : '')
  if (n < 1000000)
    return number(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + number(n % 1000) : '')
  return String(n)
}
// Keep exact figures on the screen. Deliver common radio calls in one breath.
export function radioCall(text) {
  return text
    .replace(/^(.+?) is P(\d+), (\d+(?:\.\d+)?) seconds (ahead|behind)\./, (_, name, pos, gap, side) => {
      const rounded = +gap >= 1 ? Number((+gap).toFixed(1)) : Number(gap)
      return (
        name +
        ' is in P' +
        pos +
        ', ' +
        (rounded !== +gap ? 'about ' : '') +
        rounded +
        (rounded === 1 ? ' second ' : ' seconds ') +
        side +
        '.'
      )
    })
    .replace(
      /^(\d+\.\d) kilos\. \+?(\d+\.\d+) laps to target\. Fuel on target\./,
      "You're good on fuel, $1 kilos left and $2 laps in hand.",
    )
    .replace(/^(\d+) percent battery\./, "You've got $1 percent on the battery.")
    .replace(/^Personal best, /, 'Your best lap was ')
    .replace(/^Last lap, /, 'That last lap was ')
    .replace(/^Last (\d+) valid laps averaged /, 'Over the last $1 clean laps, you averaged ')
    .replace(
      /\. Biggest loss last lap was sector (\d), (\d+\.\d+) seconds off your best split\./,
      '. Most of the time is in sector $1, $2 off your best.',
    )
    .replace(
      /^(front left|front right|rear left|rear right) (.+?), (\d+(?:\.\d+)?) (degrees|percent|PSI)\./i,
      'Your $1 $2 is $3 $4.',
    )
    .replace(
      /(\d+):(\d\d)\.(\d{3})/g,
      (_, mins, secs, fraction) =>
        (+mins ? number(+mins) + ' ' + (+secs < 10 ? 'oh ' : '') : '') + Number(secs) + '.' + fraction,
    )
    .replace(/’/g, "'")
}
export function clipFor(text) {
  if (/^Loud and clear\./.test(text)) return 'check'
  if (text === 'Yellow flag. Watch for traffic.') return 'yellow'
  if (text === 'Safety car deployed.') return 'safety'
  if (text === 'Virtual safety car. Watch your delta.') return 'virtual'
  if (
    text === 'Lap invalid. Use this lap to prepare for the next run.' ||
    text === 'Lap invalid. Reset and prepare for another run.'
  )
    return 'invalid'
  if (text === 'Lap still valid.') return 'valid'
  if (text === 'DRS available.') return 'drs'
  return ''
}
export function spoken(text) {
  return text
    .replace(
      /(\d+):(\d\d)\.(\d{3})/g,
      (_, a, b, c) => number(+a) + ' minute' + (+a === 1 ? '' : 's') + ', ' + b + '.' + c + ' seconds',
    )
    .replace(/\bP(\d+)\b/gi, 'P $1')
    .replace(/\bQ(\d+)\b/gi, 'Q $1')
    .replace(/\b(ERS|DRS|RPM|PSI|VSC)\b/gi, (a) => a.toUpperCase().split('').join(' '))
    .replace(/°C/g, ' degrees')
    .replace(/%/g, ' percent')
    .replace(/km\/h/g, 'kilometres an hour')
    .replace(/kg\b/g, 'kilos')
    .replace(/Leclerc/gi, 'Le Claire')
    .replace(/Verstappen/gi, 'Ver stappen')
    .replace(/Piastri/gi, 'Pee astry')
    .replace(/Hülkenberg/gi, 'Hulkenberg')
    .replace(/([+-])(?=\d)/g, (m) => (m === '-' ? 'minus ' : 'plus '))
    .replace(/\d+(?:\.\d+)?/g, (n) => {
      const [i, d] = n.split('.')
      return (
        number(+i) +
        (d
          ? ' point ' +
            d
              .split('')
              .map((j) => words[+j])
              .join(' ')
          : '')
      )
    })
    .replace(/—/g, ' unavailable ')
    .replace(/\s+/g, ' ')
    .trim()
}

const norm = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[-?.,!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const seconds = (n) => (n / 1000).toFixed(3).replace(/0{1,2}$/, '')
const sides = ['front left', 'front right', 'rear left', 'rear right']
const wheelNames = [
  /\b(front left|left front|fl)\b/,
  /\b(front right|right front|fr)\b/,
  /\b(rear left|left rear|back left|left back|rl)\b/,
  /\b(rear right|right rear|back right|right back|rr)\b/,
]
const missing = (what) => 'I don’t have ' + what + ' yet.'
const known = Number.isFinite
const named = (d) => d.name.split(' ').at(-1)
function target(s, q) {
  const c = s.cars[s.player],
    field = grid(s)
  const position = q.match(/\b(?:p|position)\s*(\d{1,2})\b/)
  if (position) return field.find((d) => d.pos === +position[1]) || null
  if (/\b(team ?mate|other car in our team)\b/.test(q))
    return field.find((d) => d !== c && d.team != null && d.team === c.team) || null
  const explicit = field.find((d) => {
    const eligible = (t) => t.length >= 3 && (' ' + q + ' ').includes(' ' + t + ' ')
    const name = norm(named(d))
    return eligible(name) || eligible(name + 's') || (norm(code(d)) !== 'gas' && eligible(norm(code(d))))
  })
  if (explicit) return explicit
  if (/\b(leader|leading|first place)\b/.test(q)) return field[0] || null
  if (/\b(behind|chasing us|chasing me)\b/.test(q)) return field.find((d) => d.pos === c.pos + 1) || null
  if (/\b(ahead|in front|front of me|car in front)\b/.test(q))
    return field.find((d) => d.pos === c.pos - 1) || null
  return undefined
}
function tempReply(c, q) {
  const corner = wheelNames.findIndex((p) => p.test(q))
  const measure = /blister/.test(q)
    ? 'blisters'
    : /brake/.test(q)
      ? /damage/.test(q)
        ? 'brakeDamage'
        : 'brakes'
      : /pressure|psi/.test(q)
        ? 'psi'
        : /surface|outer/.test(q)
          ? 'surface'
          : /wear/.test(q)
            ? 'wear'
            : /damage/.test(q)
              ? 'tyreDamage'
              : 'inner'
  const values = c[measure]
  const metric = {
    brakes: 'Brake temperature',
    psi: 'Tyre pressure',
    inner: 'Inner temperature',
    surface: 'Surface temperature',
    wear: 'Tyre wear',
    blisters: 'Blistering',
    tyreDamage: 'Tyre damage',
    brakeDamage: 'Brake damage',
  }[measure]
  if (!values?.every(known)) return missing(metric.toLowerCase() + ' readings')
  const units =
    measure === 'psi' ? ' PSI' : ['brakes', 'inner', 'surface'].includes(measure) ? ' degrees' : ' percent'
  const fmt = (v) => Number(v.toFixed(measure === 'psi' ? 1 : 0))
  if (corner >= 0)
    return sides[corner] + ' ' + metric.toLowerCase() + ', ' + fmt(values[corner]) + units + '.'
  if (/highest|lowest|hottest|coldest|most|worst|hotter|coolest/.test(q)) {
    const extreme = (/cold|low|cool/.test(q) ? Math.min : Math.max)(...values)
    return sides[values.indexOf(extreme)] + ' at ' + fmt(extreme) + units + '.'
  }
  const fronts = /front/.test(q),
    rears = /rear|back/.test(q)
  const at = (i) => fmt(values[i]) + ' and ' + fmt(values[i + 1])
  if (fronts !== rears)
    return (fronts ? 'Front' : 'Rear') + ' pair, left to right, ' + at(fronts ? 0 : 2) + units + '.'
  return metric + ', left to right. Fronts ' + at(0) + ', rears ' + at(2) + units + '.'
}
function relative(s, c, d, q) {
  if (!d) return 'I can’t identify that car in the current timing data.'
  if (d === c) return 'That’s us, P' + c.pos + '.'
  const name = named(d)
  const info = name + ', P' + d.pos + '. '
  const compound = tyre[d.compound]
  if (/tyre|tire|rubber|compound|stint/.test(q) && !/wear|pressure|damage|temp/.test(q)) {
    return (
      info +
      (compound
        ? compound + ' tyres' + (known(d.age) && !d.restricted ? ', ' + d.age + ' laps old' : '') + '.'
        : missing('their compound'))
    )
  }
  if (/stops|pitted|pit lane|pitting/.test(q))
    return (
      info +
      (d.pit ? 'Currently in the pits. ' : '') +
      (known(d.stops) ? d.stops + ' stops so far.' : missing('their stops'))
    )
  if (/penalt|warning/.test(q))
    return info + (known(d.penalty) ? d.penalty + ' seconds in penalties.' : missing('their penalties'))
  if (/fuel|wear|pressure|damage|battery|temp/.test(q)) {
    if (d.restricted !== false) return info + 'Detailed telemetry is private or unavailable.'
    if (/fuel/.test(q)) return info + (known(d.fuel) ? d.fuel.toFixed(1) + ' kilos.' : missing('their fuel'))
    if (/battery/.test(q))
      return info + (known(d.ers) ? Math.round(d.ers) + ' percent charge.' : missing('their charge'))
    if (/damage/.test(q))
      return info + (d.wings ? 'Wing damage, ' + d.wings.join(', ') + ' percent.' : missing('wing damage'))
    return info + tempReply(d, q)
  }
  if (/best lap|fastest lap/.test(q))
    return info + (d.best ? 'Best lap ' + lapTime(d.best) + '.' : missing('a valid time for them'))
  if (/last lap|pace|quicker|faster|slower|compare|gaining/.test(q)) {
    if (!d.last) return info + missing('their last lap')
    const delta = d.last - c.last
    return (
      info +
      'Last lap ' +
      lapTime(d.last) +
      '. ' +
      (c.last
        ? delta === 0
          ? 'Same time as us.'
          : 'We were ' + seconds(Math.abs(delta)) + ' seconds ' + (delta > 0 ? 'quicker.' : 'slower.')
        : '')
    )
  }
  if (/team\b/.test(q) && !/team mate/.test(q)) return info + (teams[d.team] || 'Team unknown') + '.'
  if (/where|position/.test(q) && !/gap/.test(q)) return info.trim()
  const delta = d.best - c.best
  if (!race(s))
    return (
      info +
      (d.best && c.best
        ? delta === 0
          ? 'Same best time.'
          : seconds(Math.abs(delta)) + ' seconds ' + (delta > 0 ? 'slower' : 'quicker') + ' on best times.'
        : missing('comparable times'))
    )
  const gap = d.pos === c.pos - 1 ? c.interval : d.pos === c.pos + 1 ? d.interval : Math.abs(c.gap - d.gap)
  return (
    name +
    ' is P' +
    d.pos +
    (gap ? ', ' + seconds(gap) + ' seconds ' + (d.pos < c.pos ? 'ahead' : 'behind') : '') +
    '.' +
    (d.pit ? ' In the pits.' : '')
  )
}
function nextTyres(s, c) {
  const wet = s.weather >= 3
  const rain = s.forecast.find((f) => f.in > 0 && f.in <= 10 && f.weather >= 3)
  if (!wet && rain)
    return (
      'Rain possible in ' +
      rain.in +
      ' minutes. If the tyres are holding, reassess grip before committing to slicks.'
    )
  const options = s.sets.filter(
    (x) =>
      !x.fitted && x.available !== 0 && x.life > 0 && (wet ? [7, 8, 15] : [16, 17, 18]).includes(x.compound),
  )
  if (wet) {
    const pick = options.find((x) => x.compound === (s.weather === 3 ? 7 : 8))
    return (
      (pick ? tyre[pick.compound] + ' set available. ' : '') +
      'Check grip and standing water. Use intermediates in light rain, wets if the car is aquaplaning.'
    )
  }
  if (!options.length) return missing('usable dry sets from the game')
  if (!race(s)) {
    const push = s.type >= 5 && s.type <= 14
    const pick = options.sort((a, b) =>
      push ? a.compound - b.compound || a.wear - b.wear : b.life - a.life,
    )[0]
    return (
      (push ? 'For a timed run, ' : 'For a long run, ') +
      tyre[pick.compound] +
      ' at ' +
      pick.wear +
      ' percent wear. Estimated life, ' +
      pick.life +
      ' laps.'
    )
  }
  const remaining = Math.max(0, s.total - c.lap)
  const distinct = options.filter((x) => x.compound !== c.compound)
  const choices = distinct.length && !c.stops ? distinct : options
  const pick =
    choices
      .filter((x) => x.life >= remaining)
      .sort((a, b) => a.compound - b.compound || a.wear - b.wear)[0] ||
    choices.sort((a, b) => b.life - a.life)[0]
  return (
    tyre[pick.compound] +
    ' set has about ' +
    pick.life +
    ' laps of life. ' +
    remaining +
    ' laps after this one. ' +
    (pick.life < remaining ? 'Plan for another stop.' : 'Check mandatory compounds before boxing.')
  )
}
const focusWords =
  /\b((?:surface|inner|brake|outer) temperature|brake damage|tyre damage|tyre wear|tyre age|tyre pressure|tyre|tyres|tire|tires|compound|age|wear|pressure|pressures|temperature|gap|pace|(?:sector|split)(?: (?:[123]|one|two|three))?|last lap|penalties|best lap|stops|battery|fuel|blistering)\b/
export function query(s, raw, memory = {}, options = {}) {
  const c = s.cars[s.player],
    field = grid(s)
  let q = norm(raw)
    .replace(
      /\b(first|second|third) (sector|split)\b/g,
      (_, i) => 'sector ' + { first: 1, second: 2, third: 3 }[i],
    )
    .replace(/\b(temp|temps|temperatures)\b/g, 'temperature')
    .replace(/\b(p|position) ([a-z]+)\b/g, (s, prefix, n) =>
      words.indexOf(n) > 0 ? prefix + ' ' + words.indexOf(n) : s,
    )
  if (/^(repeat|repeat that|say again|say that again|what did you say)$/.test(q))
    return memory.last || 'Radio check. I haven’t made a call yet.'
  const prev = memory.topic || ''
  let rival = target(s, q)
  const match = q.match(focusWords)
  if (/^(and |what about |how about |now |the )/.test(q) && !match && prev) q += ' ' + prev
  if (rival === undefined && /\b(they|their|them|he|his|her)\b/.test(q)) {
    if (memory.rival == null && !/catch|closing/.test(q)) return 'Which driver? Give me a name or position.'
    if (memory.rival != null) rival = field.find((d) => d.i === memory.rival) || null
  }
  if (match) memory.topic = /\bbest (sector|split)/.test(q) ? 'best ' + match[0] : match[0]
  else if (/\bwho\b/.test(q)) memory.topic = 'gap'
  if (rival) memory.rival = rival.i
  const velocity = (n) =>
    Math.round(options.units === 'mph' ? n * 0.621371 : n) +
    (options.units === 'mph' ? ' miles per hour' : ' kilometres per hour')
  if (/^(?:how|what).*?(?:save fuel|manage fuel)/.test(q)) return null
  if (/gap.*(ahead.*behind|behind.*ahead)|^gaps$/.test(q)) return null
  if (/catch|closing|pulling away/.test(q) && (!rival || Math.abs(rival.pos - c.pos) === 1)) return null
  if (/pit (speed|limit|lane speed)/.test(q))
    return known(s.limit)
      ? 'Limit ' + velocity(s.limit) + '. Limiter ' + (c.limiter ? 'on.' : 'off.')
      : missing('the pit limit')
  if (/how many.*(stops|times.*pit)|pit stops|stops so far/.test(q) && rival === undefined)
    return known(c.stops) ? 'We’ve made ' + c.stops + ' stops.' : missing('the stop count')
  if (/rejoin|come out|exit the pits/.test(q))
    return !race(s)
      ? 'No race rejoin projection during ' + sessions[s.type] + '.'
      : s.rejoin
        ? 'Projected rejoin, P' + s.rejoin + '. Check traffic on exit.'
        : 'No rejoin estimate from the game yet.'
  if (/tyre|tire|compound|slicks|rubber/.test(q) && rival === undefined) {
    if (
      /(?:what|which|next|recommend).*?(?:tyre|tire|compound|rubber).*(?:should|switch|fit|choose|use|next|recommend)|next (?:tyres?|tires?|compound)|recommend.*(?:tyres?|tires?|compound)|(?:what|which).*(?:switch|box|pit).*?(?:tyres?|tires?|compound)/.test(
        q,
      )
    )
      return nextTyres(s, c)
    if (
      /life|how long.*last|laps.*(?:left|remaining|until|before)|(?:last|make it).*(?:end|finish)|how much longer/.test(
        q,
      )
    ) {
      const set = s.sets.find((x) => x.fitted && x.compound === c.compound)
      if (!known(set?.life)) return missing('a remaining life estimate for this set')
      const left = s.total - c.lap + 1
      return (
        'About ' +
        set.life +
        ' laps left on this set.' +
        (race(s) && left > 0
          ? ' ' +
            left +
            ' laps to go. ' +
            (set.life < left
              ? 'Plan a stop before the end.'
              : 'On current estimates they can reach the finish.')
          : '')
      )
    }
    if (/overheat|too hot/.test(q)) return null
  }
  if (/(tyre|tire) sets|sets (left|available)|fresh (soft|medium|hard)|what.*(tyres|tires).*left/.test(q)) {
    const sets = s.sets.filter((x) => !x.fitted && x.available !== 0)
    return sets.length
      ? 'Available sets, ' +
          sets
            .map((x) => (tyre[x.compound] || 'unidentified') + ' at ' + x.wear + ' percent wear')
            .join(', ') +
          '.'
      : missing('an available tyre list')
  }
  if (
    /(another|one more|enough time|time for).*?(lap|flyer|run)|time to (leave|go out)|when.*(?:go out|leave the pits)/.test(
      q,
    ) &&
    !race(s)
  ) {
    const target = c.best || c.last
    if (!target || !s.left) return missing('a timed lap and session clock')
    const secondsToLine = (c.pit ? target + 10000 : Math.max(0, target - c.current)) / 1000
    const margin = Math.floor(s.left - secondsToLine)
    return margin >= 0
      ? 'About ' + margin + ' seconds to spare to start a flyer at your current pace.'
      : 'You’re about ' + -margin + ' seconds short of another flyer.'
  }
  if (/cut ?off|knockout|elimination|safe to|safe from/.test(q) && !race(s)) {
    const cutoff = [5, 10].includes(s.type)
      ? field.length >= 22
        ? 16
        : 15
      : [6, 11].includes(s.type)
        ? 10
        : 0
    if (!cutoff || field.length < cutoff) return 'No reliable elimination line for this session.'
    const line = field.find((d) => d.pos === cutoff),
      delta = c.best - line?.best
    return line?.best
      ? 'P' +
          cutoff +
          ' is ' +
          lapTime(line.best) +
          '. ' +
          (c.best
            ? delta === 0
              ? 'We’re on the line.'
              : seconds(Math.abs(delta)) + ' seconds ' + (delta > 0 ? 'to find.' : 'inside.')
            : 'Set a banker first.')
      : 'Waiting for a time at the cutoff.'
  }
  if (/theoretical|ideal lap|optimal lap/.test(q)) {
    const splits = sectors(c)
    if (!splits.every((x) => x.best)) return missing('three valid sectors')
    const ideal = splits.reduce((n, x) => n + x.best, 0)
    return (
      'Your best sectors add up to ' +
      lapTime(ideal) +
      '.' +
      (c.best > ideal ? ' Potential gain, ' + seconds(c.best - ideal) + ' seconds.' : '')
    )
  }
  if (/gap to (pole|first)/.test(q)) return null
  if (rival && /sector|split|losing time|lose time|finding time|gaining time/.test(q)) {
    const match = q.match(/(?:sector|split)\s*(1|2|3|one|two|three)/)
    const n = match ? ({ one: 1, two: 2, three: 3 }[match[1]] || +match[1]) - 1 : null
    const key = /best|fastest/.test(q) ? 'best' : 'last'
    const mine = sectors(c),
      them = sectors(rival)
    const values = mine.map((a, i) => a[key] - them[i][key])
    if (n !== null && them[n][key]) {
      const delta = values[n]
      return (
        named(rival) +
        ' sector ' +
        (n + 1) +
        ', ' +
        seconds(them[n][key]) +
        ' seconds.' +
        (known(delta) && delta !== 0
          ? ' We were ' + seconds(Math.abs(delta)) + ' ' + (delta > 0 ? 'slower.' : 'quicker.')
          : '')
      )
    }
    if (!values.every(known)) return missing('comparable sector times for ' + named(rival))
    const worst = Math.max(...values)
    return worst > 0
      ? 'Biggest loss to ' +
          named(rival) +
          ' is sector ' +
          (values.indexOf(worst) + 1) +
          ', ' +
          seconds(worst) +
          ' seconds.'
      : 'We matched or beat ' + named(rival) + ' in every sector.'
  }
  if (rival !== undefined && !/strategy|undercut|overcut|when.*box/.test(q)) return relative(s, c, rival, q)
  const sector = q.match(/(?:sector|split|s)\s*(1|2|3|one|two|three)\b/)
  if (sector) {
    const n = { one: 1, two: 2, three: 3 }[sector[1]] || +sector[1],
      stat = sectors(c)[n - 1]
    const current = n === 1 ? c.sector1 : n === 2 ? c.sector2 : 0
    const last = /current|this lap/.test(q) ? current : stat.last
    if (/best|purple/.test(q))
      return stat.best
        ? 'Best sector ' + n + ', ' + seconds(stat.best) + ' seconds.'
        : missing('a valid sector ' + n)
    if (!last) return missing('a completed sector ' + n)
    return (
      'Sector ' +
      n +
      ', ' +
      seconds(last) +
      ' seconds.' +
      (stat.best
        ? stat.best < last
          ? ' ' + seconds(last - stat.best) + ' off your best.'
          : ' On best pace.'
        : '')
    )
  }
  if (/(what|which).*sector.*(in|now)$/.test(q))
    return c.sector ? 'We’re in sector ' + c.sector + '.' : missing('the sector')
  if (
    /\b(front|rear|back|left|right|fl|fr|rl|rr)\b/.test(q) &&
    /temp|wear|pressure|tyre|tire|psi|blister|hot|brake damage/.test(q) &&
    !/wing|bias|balance/.test(q)
  )
    return tempReply(c, q)
  if (
    /blister|brake damage|tyre damage|tire damage|pressure|psi|surface temp|brake temp|hottest|coldest/.test(
      q,
    )
  )
    return tempReply(c, q)
  if (
    /wing|floor|sidepod|diffuser|gearbox|engine damage/.test(q) &&
    !/downforce|setup|change|increase|decrease|adjust|more wing/.test(q)
  ) {
    const info = /wing/.test(q)
      ? /rear/.test(q)
        ? c.wings?.[2]
        : /left/.test(q)
          ? c.wings?.[0]
          : /right/.test(q)
            ? c.wings?.[1]
            : null
      : c[['floor', 'sidepod', 'diffuser', 'gearbox', 'engine'].find((x) => q.includes(x))]
    if (info === null)
      return c.wings
        ? 'Wing damage, left ' + c.wings[0] + ', right ' + c.wings[1] + ', rear ' + c.wings[2] + ' percent.'
        : missing('wing readings')
    return known(info) ? info + ' percent damage.' : missing('damage data')
  }
  if (/speed trap|top speed|maximum speed/.test(q))
    return c.trap ? 'Speed trap, ' + velocity(c.trap) + '.' : missing('a speed trap reading')
  if (/active aero|straight mode|corner mode/.test(q))
    return c.rules26
      ? c.aero
        ? 'Straight mode active.'
        : c.aeroAvailable
          ? 'Straight mode available.'
          : 'Corner mode.' + (c.aeroIn ? ' Activation in ' + c.aeroIn + ' metres.' : '')
      : 'No active aero reading on this car.'
  if (c.rules26 && /overtake|drs/.test(q))
    return c.overtake
      ? 'Overtake mode active.'
      : c.overtakeAvailable
        ? 'Overtake available.'
        : 'Overtake unavailable.' + (c.overtakeIn ? ' Check again in ' + c.overtakeIn + ' metres.' : '')
  if (/\b(speed|how fast)\b/.test(q) && !q.includes('pit'))
    return known(c.speed) ? velocity(c.speed) + '.' : missing('car speed')
  if (/what gear|which gear|^gear$/.test(q)) return known(c.gear) ? 'Gear ' + c.gear + '.' : missing('gear')
  if (/how old|tyre age|tire age|laps on|how long.*(tyres|tires)/.test(q))
    return known(c.age) ? 'This set has done ' + c.age + ' laps.' : missing('tyre age')
  if (/weather|forecast|rain|track temp|air temp/.test(q)) {
    if (/air temp/.test(q))
      return known(s.air) ? 'Air temperature, ' + s.air + ' degrees.' : missing('air temperature')
    if (/track temp/.test(q))
      return known(s.trackTemp)
        ? 'Track temperature, ' + s.trackTemp + ' degrees.'
        : missing('track temperature')
    const offset = q.match(/(\d+) min/)
    if (offset || /chance|percent|probability/.test(q)) {
      const n = Number(offset?.[1] || 5),
        x = s.forecast.filter((f) => f.in > 0).sort((a, b) => Math.abs(a.in - n) - Math.abs(b.in - n))[0]
      return x
        ? x.rain + ' percent chance of rain in ' + x.in + ' minutes. ' + weather[x.weather] + '.'
        : missing('a rain probability')
    }
  }
  if (
    /how.*(?:fuel|petrol).*(?:to (?:the )?end|finish)|will.*fuel.*last/.test(q) &&
    race(s) &&
    known(c.margin)
  ) {
    return c.margin >= 0
      ? 'Yes, at this rate. ' + c.margin.toFixed(2) + ' laps in hand.'
      : 'Short by ' + Math.abs(c.margin).toFixed(2) + ' laps. Lift and coast into the heavy stops.'
  }
  if (/grid position|start.*position/.test(q))
    return c.grid ? 'Started P' + c.grid + '. Now P' + c.pos + '.' : missing('a grid position')
  if (/what (track|circuit)|track length|circuit length/.test(q))
    return s.length
      ? trackName(s.track) + ', ' + (s.length / 1000).toFixed(3) + ' kilometres.'
      : missing('circuit data')
  if (/best lap|personal best/.test(q))
    return c.best ? 'Personal best, ' + lapTime(c.best) + '.' : missing('a valid personal best')
  if (/last lap/.test(q) && !/compare|average|pace|losing/.test(q))
    return c.last ? 'Last lap, ' + lapTime(c.last) + '.' : missing('a completed lap')
  if (/last (?:three|3) laps|average lap/.test(q)) {
    const laps = c.history.filter((x) => x.valid && x.time).slice(-3)
    return laps.length
      ? 'Average over ' +
          laps.length +
          ' valid laps, ' +
          lapTime(Math.round(laps.reduce((a, x) => a + x.time, 0) / laps.length)) +
          '.'
      : missing('a valid completed lap')
  }
  if (/current lap time|time this lap/.test(q))
    return c.current ? 'Current lap, ' + lapTime(c.current) + '.' : missing('a lap clock')
  if (/invalid|lap valid|valid lap/.test(q))
    return c.lap
      ? c.invalid
        ? 'Lap invalid. Reset and prepare for another run.'
        : 'Lap still valid.'
      : missing('lap validity')
  if (/laps left|laps remaining|laps to go|how many laps/.test(q) && !race(s)) {
    const target = c.best || c.last
    return target
      ? 'Roughly ' +
          Math.floor((s.left * 1000) / target) +
          ' full laps at your current pace. ' +
          Math.floor(s.left / 60) +
          ' minutes on the clock.'
      : missing('a lap time to estimate runs')
  }
  if (/time left|time remaining|how long.*(left|remain)/.test(q))
    return known(s.left)
      ? Math.floor(s.left / 60) + ' minutes, ' + (s.left % 60) + ' seconds left in ' + sessions[s.type] + '.'
      : missing('the session clock')
  if (/what lap|which lap|lap number/.test(q))
    return c.lap ? 'Lap ' + c.lap + (race(s) ? ' of ' + s.total : '') + '.' : missing('a lap number')
  if (/losing time|lose time|gaining time|finding time|where.*(?:improve|faster|slower)/.test(q)) return null
  if (/my position|where am i|what position|^position$/.test(q))
    return c.pos ? 'You’re P' + c.pos + ' of ' + field.length + '.' : missing('your position')
  if (/throttle|brake input|steering angle/.test(q) && !/(how|why|apply|earlier|later)/.test(q)) {
    const key = q.includes('throttle') ? 'throttle' : q.includes('brake') ? 'brake' : 'steer'
    return known(c[key]) ? key + ', ' + Math.round(c[key] * 100) + ' percent.' : missing('pedal readings')
  }
  return null
}
