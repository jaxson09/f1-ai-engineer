import { grid, lapTime, race, sessions, trackName, weather, tyre, sectors, teams } from './telemetry.js'
import { query } from './radio.js'
export const signed = (n) => (n > 0 ? '+' : '') + n.toFixed(2)
const sec = (ms) => (ms / 1000).toFixed(3)
export function closing(s, back = false) {
  if (!race(s)) return qualifying(s)
  const c = s.cars[s.player]
  const rival = grid(s).find((d) => d.pos === c.pos + (back ? 1 : -1))
  if (!rival) return back ? 'No car behind.' : 'No car ahead.'
  const gap = back ? rival.interval : c.interval
  const pairs = c.history
    .filter((l) => l.valid && l.time && rival.history.some((r) => r.lap === l.lap && r.time && r.valid))
    .slice(-3)
  if (!gap || pairs.length < 2 || rival.pit || c.pit || Math.abs(rival.lap - c.lap) > 1)
    return 'Need a timed gap and at least two comparable laps out of the pits.'
  const gains = pairs.map((l) => rival.history.find((r) => r.lap === l.lap).time - l.time)
  if (Math.max(...gains) - Math.min(...gains) > 3000)
    return 'Pace varies too much for a reliable catch estimate.'
  const gain = gains.reduce((a, b) => a + b, 0) / gains.length
  const change = back ? -gain : gain
  const desc =
    (gain >= 0 ? 'Gaining ' : 'Losing ') +
    sec(Math.abs(gain)) +
    ' seconds per lap to ' +
    rival.name +
    ' over ' +
    pairs.length +
    ' laps. '
  if (change < 50) return desc + 'No clear catch at that rate.'
  const laps = Math.ceil(gap / change)
  return (
    desc +
    (laps > s.total - c.lap + 1
      ? 'Unlikely to close before the finish.'
      : (back ? 'They could catch us' : 'We could catch them') + ' in about ' + laps + ' laps if pace holds.')
  )
}
export function qualifying(s) {
  const c = s.cars[s.player]
  const ranked = grid(s)
    .filter((x) => x.best)
    .sort((a, b) => a.best - b.best)
  if (!c.best || ranked.length < 2) return 'Waiting for more timed laps.'
  const target = ranked[0]
  if (target === c) return 'Fastest recorded lap. Margin ' + sec(ranked[1].best - c.best) + ' seconds.'
  const splits = sectors(c)
  const potential = splits.every((x) => x.best) ? splits.reduce((sum, x) => sum + x.best, 0) : 0
  return (
    sec(c.best - target.best) +
    ' seconds off ' +
    target.name +
    '. ' +
    (potential ? 'Your best sectors add up to ' + lapTime(potential) + '.' : '')
  )
}
const corners = ['front left', 'front right', 'rear left', 'rear right']
export function pace(c) {
  const clean = c.history.filter((l) => l.time && l.valid)
  const recent = clean.slice(-3)
  if (recent.length < 2) return 'I need two completed valid laps to compare pace.'
  const mean = recent.reduce((a, l) => a + l.time, 0) / recent.length
  const splits = sectors(c)
  const loss = splits.map((o) => (o.best && o.last ? o.last - o.best : 0))
  const max = Math.max(...loss)
  return (
    'Last ' +
    recent.length +
    ' valid laps averaged ' +
    lapTime(Math.round(mean)) +
    '. ' +
    (max > 0
      ? 'Biggest loss last lap was sector ' +
        (loss.indexOf(max) + 1) +
        ', ' +
        sec(max) +
        ' seconds off your best split.'
      : 'No sector loss recorded against your best splits.')
  )
}
export function strategy(s) {
  const c = s.cars[s.player],
    wet = s.forecast.find((f) => f.in > 0 && f.in <= 15 && f.weather >= 3)
  if (!race(s)) {
    if (s.type === 18 || s.type < 5)
      return (s.type < 5 ? 'Practice plan. Hold fuel and setup steady for three clean laps. ' : '') + pace(c)
    const target = c.best || c.last
    return (
      (c.invalid ? 'Lap invalid. Reset for the next run. ' : '') +
      (target
        ? s.left * 1000 < target + 10000
          ? 'Time is tight. Start the flyer before the clock expires. '
          : 'Allow at least ' + Math.ceil(target / 1000 + 10) + ' seconds for an out lap with a buffer. '
        : 'Set a clean banker first. ') +
      pace(c)
    )
  }
  if (c.pit) return 'You are in the pit lane. Speed limit ' + s.limit + ' kilometres per hour.'
  const wear = c.wear ? Math.max(...c.wear) : null
  const window =
    s.ideal > 0 && s.latest >= c.lap
      ? 'Game pit window ' +
        s.ideal +
        ' to ' +
        s.latest +
        '. ' +
        (s.rejoin ? 'Estimated rejoin P' + s.rejoin + '.' : '')
      : 'No current pit window from the game.'
  if (wear >= 70 || Math.max(...(c.wings || [0])) >= 30)
    return 'Consider boxing for ' + (wear >= 70 ? 'high tyre wear' : 'wing damage') + '. ' + window
  if (wet && s.weather < 3)
    return (
      'Rain forecast in ' + wet.in + ' minutes. Recheck grip before committing to another dry set. ' + window
    )
  if (s.safety === 1 || s.safety === 2)
    return 'Neutralised running. Check traffic and tyre life for a cheaper stop. ' + window
  if (c.lap >= s.ideal && c.lap <= s.latest && s.ideal)
    return 'In the pit window. Check the rejoin before boxing. ' + window
  return (
    (s.ideal > c.lap ? 'Stay out for now. ' + (s.ideal - c.lap) + ' laps to the planned stop. ' : '') + window
  )
}
export function answer(s, question, memory = {}, options = {}) {
  const parts = question
    .split(
      /\s+(?:and|also|plus)\s+(?=(?:what|how|who|where|is |are |when|my |the |fuel|battery|tyres|tires|gap |ers|damage|weather|penalties|pressure|brake|sector))/i,
    )
    .slice(0, 3)
  const replies = parts.map((q) => query(s, q, memory, options) || basic(s, q)).filter(Boolean)
  if (!replies.length) return null
  let result = [...new Set(replies)].join(' ').replace(/\s+/g, ' ').trim()
  // On a repeat, report the change rather than replaying an old measurement.
  const key = question
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .trim()
  const c = s.cars[s.player]
  if (memory.key === key && memory.player && key.length) {
    const prev = memory.player
    if (/gap ahead|gap in front/.test(key) && c.interval && prev.interval && prev.pos === c.pos && race(s)) {
      const gain = prev.interval - c.interval
      result +=
        Math.abs(gain) < 30
          ? ' Holding steady.'
          : ' We’ve ' + (gain > 0 ? 'gained ' : 'lost ') + sec(Math.abs(gain)) + ' since you asked.'
    } else if (
      /fuel/.test(key) &&
      Number.isFinite(prev.fuel) &&
      Number.isFinite(c.fuel) &&
      prev.fuel - c.fuel >= 0.1
    ) {
      result += ' Used ' + (prev.fuel - c.fuel).toFixed(1) + ' kilos since the last check.'
    } else if (/battery|\bers\b/.test(key) && Math.abs(prev.ers - c.ers) >= 1) {
      result +=
        ' ' + (prev.ers > c.ers ? 'Down ' : 'Up ') + Math.round(Math.abs(c.ers - prev.ers)) + ' points.'
    } else if (result === memory.last) result = 'No change. ' + result
  }
  memory.key = key
  memory.player = { pos: c.pos, interval: c.interval, fuel: c.fuel, ers: c.ers }
  memory.last = result
  return result
}
function basic(s, question) {
  const q = question.toLowerCase().replace(/['’]/g, '')
  const c = s.cars[s.player],
    field = grid(s),
    ahead = field.find((d) => d.pos === c.pos - 1),
    behind = field.find((d) => d.pos === c.pos + 1)
  const timed = !race(s)
  const compound = tyre[c.compound] || 'Unknown compound'
  const fuel = !Number.isFinite(c.fuel)
    ? 'I’m waiting for a fuel reading.'
    : c.fuel.toFixed(1) +
      ' kilos. ' +
      (timed || !Number.isFinite(c.margin)
        ? ''
        : signed(c.margin) +
          ' laps to target. ' +
          (c.margin < 0
            ? 'Lift and coast before heavy braking zones. Aim to save ' +
              Math.ceil((-100 * c.margin) / Math.max(1, s.total - c.lap + 1)) +
              ' percent per lap.'
            : 'Fuel on target.'))
  const battery = !Number.isFinite(c.ers)
    ? 'Waiting for battery level.'
    : Math.round(c.ers) + ' percent battery. ' + (c.ers < 20 ? 'Harvest where you can.' : '')
  const gap = (other, ms, side) =>
    !other
      ? 'No car ' + side + '.'
      : timed
        ? other.name +
          ' is P' +
          other.pos +
          '. ' +
          (other.best && c.best
            ? 'Best lap difference ' + sec(Math.abs(other.best - c.best)) + ' seconds.'
            : 'Waiting for comparable laps.')
        : other.name + ' is ' + (ms ? sec(ms) + ' seconds ' : '') + side + '.'
  const gaps = gap(ahead, c.interval, 'ahead') + ' ' + gap(behind, behind?.interval, 'behind')
  const wear = c.wear ? Math.max(...c.wear) : null
  const tyres =
    compound +
    ', ' +
    (c.age ?? 'unknown') +
    ' laps old. ' +
    (wear === null
      ? 'Waiting for wear data.'
      : corners[c.wear.indexOf(wear)] + ' has the most wear at ' + Math.round(wear) + ' percent.')
  const next = s.forecast.filter((x) => x.in > 0)
  const rain = next.find((x) => x.weather >= 3)
  const sky =
    weather[s.weather] +
    ', track ' +
    s.trackTemp +
    ' degrees. ' +
    (rain
      ? 'Rain forecast in ' + rain.in + ' minutes.'
      : next.length
        ? 'No rain forecast through the next ' + next.at(-1).in + ' minutes.'
        : 'No forward forecast yet.')
  const lead = field[0]
  if (/^(help$|commands$|what can (i ask|you do))/.test(q))
    return 'Ask about pace, gaps, fuel, battery, damage, tyres, weather, penalties, or when to box.'
  if (/improve.*(?:lap time|pace)|(?:gain|find|make up) time/.test(q)) return pace(c)
  if (/how is (?:the |my )?car|car (?:status|check|feeling)/.test(q)) {
    const damage = c.wings ? Math.max(...c.wings, c.floor ?? 0, c.diffuser ?? 0, c.sidepod ?? 0) : null
    return (
      (damage == null
        ? 'Waiting for damage readings. '
        : damage > 0
          ? 'Bodywork damage up to ' + damage + ' percent. '
          : 'Bodywork looks clean. ') +
      tyres +
      ' ' +
      battery
    )
  }
  if (
    /^what can|^why|^how (do i|should i|can i)|^explain|^teach|^what if/.test(q) &&
    !/oversteer|understeer|lock(ing)? up|fuel|tyre.*overheat|tire.*overheat/.test(q)
  )
    return null
  if (/radio check|can you hear|hello/.test(q))
    return 'Loud and clear. You are P' + c.pos + ' at ' + trackName(s.track) + '.'
  if (/catch|closing|pulling away|gaining/.test(q)) return closing(s, /behind|catch me|catch us/.test(q))
  if (!race(s) && /pole|gap to first|theoretical|ideal lap/.test(q)) return qualifying(s)
  if (/understeer|wont turn|front wash/.test(q))
    return 'Try braking a little earlier and ease off the brake as you turn. If it still pushes at speed, test one more click of front wing in practice.'
  if (/oversteer|rear.*loose|losing the rear/.test(q))
    return 'Feed the throttle in as you unwind the steering. If the rear still steps out on exit, try short shifting one gear.'
  if (/lock(ing)? up|lockup/.test(q))
    return 'Reduce brake pressure as speed falls. For repeated front lockups, test one click less front bias in practice.'
  if (/pit (lane )?(speed|limit)/.test(q))
    return 'Pit speed limit ' + s.limit + ' kilometres per hour. Limiter ' + (c.limiter ? 'on.' : 'off.')
  if (
    /pit stop|pit now|pitting|(?:until|before|time to).*pit|box|strategy|pit window|undercut|overcut|when.*pit|should.*pit|stay out|rejoin|qualifying|next run/.test(
      q,
    )
  )
    return strategy(s)
  if (/rain|weather|forecast|track temp|air temp/.test(q)) return sky + ' Air ' + s.air + ' degrees.'
  if (/fuel|petrol|gas /.test(q) && /save|saving|conserve|lift|manage/.test(q))
    return 'Lift a little earlier on the longest straight. Coast to your braking point. ' + fuel
  if (/fuel|petrol|gas /.test(q)) return fuel + (/battery|ers\b/.test(q) ? ' ' + battery : '')
  if (/\bers\b|battery|energy|overtake mode/.test(q)) return battery
  if (/\bdrs\b|rear flap/.test(q))
    return c.drs
      ? 'DRS is open.'
      : c.drsAllowed
        ? 'DRS available.'
        : 'DRS unavailable.' + (c.drsDistance ? ' Activation in ' + c.drsDistance + ' metres.' : '')
  if (/damage|wing|floor|gearbox/.test(q))
    return c.wings
      ? 'Front wing left ' +
          c.wings[0] +
          ', right ' +
          c.wings[1] +
          ', rear wing ' +
          c.wings[2] +
          ', floor ' +
          c.floor +
          ', gearbox ' +
          c.gearbox +
          ', engine ' +
          c.engine +
          ' percent damage.'
      : 'Waiting for a damage packet.'
  if (/penalt|warning|track limits|corner cut/.test(q))
    return (
      c.penalty +
      ' seconds in penalties. ' +
      c.warnings +
      ' warnings, ' +
      c.cuts +
      ' for track limits.' +
      (c.driveThrough ? ' Drive through pending.' : '') +
      (c.stopGo ? ' Stop and go pending.' : '')
    )
  if (/leader|leading|first place/.test(q) && lead)
    return lead.name + ' leads.' + (race(s) && c.pos > 1 ? ' Gap ' + sec(c.gap) + ' seconds.' : '')
  if (/team ?mate/.test(q)) {
    const d = field.find((x) => x.team != null && x.team === c.team && x !== c)
    return d
      ? d.name + ' is P' + d.pos + ', last lap ' + lapTime(d.last) + '.'
      : 'No teammate identified yet.'
  }
  if (/ahead|front of|in front|behind|gap|interval|chasing|catching/.test(q)) {
    const back = /behind/.test(q),
      d = back ? behind : ahead
    if (!d || /ahead.*behind|gaps/.test(q)) return gaps
    const delta = d.last - c.last
    return (
      gap(d, back ? d.interval : c.interval, back ? 'behind' : 'ahead') +
      (d.last && c.last
        ? ' You were ' +
          sec(Math.abs(delta)) +
          ' seconds ' +
          (delta >= 0 ? 'quicker' : 'slower') +
          ' last lap.'
        : '') +
      (tyre[d.compound] ? ' On ' + tyre[d.compound] + '.' : '')
    )
  }
  if (/brake bias|brake balance/.test(q)) return c.bias + ' percent front brake bias.'
  if (/engine temp/.test(q)) return 'Engine at ' + c.engineTemp + ' degrees.'
  if (/temp|pressure|psi|how hot/.test(q)) {
    const a = /brake/.test(q)
      ? c.brakes
      : /psi|pressure/.test(q)
        ? c.psi
        : /surface/.test(q)
          ? c.surface
          : c.inner
    if (!a?.every(Number.isFinite)) return 'Waiting for temperature and pressure readings.'
    return (
      corners.map((n, i) => n + ' ' + Number(a[i].toFixed(1))).join(', ') +
      (a === c.psi ? ' PSI.' : ' degrees.')
    )
  }
  if (/overheat|too hot/.test(q) && /tyre|tire/.test(q)) {
    if (!c.inner) return 'Waiting for tyre temperatures.'
    const max = Math.max(...c.inner)
    return (
      corners[c.inner.indexOf(max)] +
      ' is hottest at ' +
      max +
      ' degrees inside. Reduce sliding and ease the throttle on exit for a lap.'
    )
  }
  if (/tyre|tire|rubber|wear|compound|stint/.test(q)) return tyres
  if (/fastest|purple/.test(q)) {
    const fastest = field.filter((x) => x.best).sort((a, b) => a.best - b.best)[0]
    return fastest ? fastest.name + ' set ' + lapTime(fastest.best) + '.' : 'No fastest lap yet.'
  }
  if (/pace|improve|losing|lose time|finding time|sector|faster|coaching|slower|compare/.test(q))
    return pace(c)
  if (/laps? (left|remaining|to go)|how many laps|time (left|remaining)/.test(q))
    return (
      (race(s) ? s.total - c.lap + 1 + ' laps including this one. ' : '') +
      Math.floor(s.left / 60) +
      ' minutes ' +
      (s.left % 60) +
      ' seconds on the clock.'
    )
  if (/last lap|lap time|best lap|personal best/.test(q))
    return 'Last lap ' + lapTime(c.last) + '. Personal best ' + lapTime(c.best) + '.'
  if (/speed|gear|rpm/.test(q))
    return c.speed + ' kilometres per hour, gear ' + c.gear + ', ' + c.rpm + ' RPM.'
  if (/flag|safety car/.test(q))
    return (
      ['No safety car.', 'Safety car deployed.', 'Virtual safety car.', 'Formation lap.'][s.safety] +
      ' ' +
      (['No flag', 'Green flag', 'Blue flag', 'Yellow flag'][c.flag] || 'No flag data') +
      '.'
    )
  if (
    /^status$|^summary$|race update|race summary|session update|situation|how (am i|are we) doing|race report|session status/.test(
      q,
    )
  )
    return (
      sessions[s.type] +
      ' at ' +
      trackName(s.track) +
      '. P' +
      c.pos +
      ', lap ' +
      c.lap +
      '. ' +
      (timed ? pace(c) : gaps + ' ' + tyres)
    )
  return null
}
export function alerts(s) {
  const c = s.cars[s.player],
    notes = []
  if (s.safety === 1 || s.safety === 2)
    notes.push(['safety', s.safety === 1 ? 'Safety car deployed.' : 'Virtual safety car. Watch your delta.'])
  if (c.wings && Math.max(...c.wings) >= 25) notes.push(['wing', answer(s, 'damage')])
  if (c.flag === 3) notes.push(['yellow', 'Yellow flag. Watch for traffic.'])
  if (c.wear && Math.max(...c.wear) >= 65) notes.push(['wear', answer(s, 'tyres')])
  if (race(s) && c.margin < -0.15) notes.push(['fuel', answer(s, 'fuel')])
  if (
    !race(s) &&
    s.type >= 5 &&
    s.type <= 14 &&
    s.left > 0 &&
    c.pit &&
    c.best &&
    s.left * 1000 < c.best + 35000
  )
    notes.push([
      'final-run',
      'Time for the last run. ' + Math.floor(s.left / 60) + ' minutes, ' + (s.left % 60) + ' seconds left.',
    ])
  if (c.ers < 12) notes.push(['energy', answer(s, 'battery')])
  if (race(s) && s.ideal && s.ideal === c.lap) notes.push(['pit', strategy(s)])
  if (!race(s) && c.invalid) notes.push(['invalid', 'Lap invalid. Use this lap to prepare for the next run.'])
  if (s.weather < 3 && s.forecast.some((x) => x.weather >= 3 && x.in <= 10))
    notes.push(['weather', answer(s, 'weather')])
  return notes
}
export function context(s) {
  const c = s.cars[s.player]
  return {
    session: sessions[s.type],
    circuit: trackName(s.track),
    lapCount: s.total,
    remainingSeconds: s.left,
    trackC: s.trackTemp,
    weather: weather[s.weather],
    forecast: s.forecast.slice(0, 3).map((x) => ({ ...x, weather: weather[x.weather] })),
    advice: strategy(s),
    pace: pace(c),
    pitWindow: race(s) ? [s.ideal, s.latest, s.rejoin] : null,
    player: {
      position: c.pos,
      lap: c.lap,
      best: c.best,
      last: c.last,
      speed: c.speed,
      gear: c.gear,
      wear: c.wear,
      innerC: c.inner,
      surfaceC: c.surface,
      brakeC: c.brakes,
      psi: c.psi,
      bias: c.bias,
      wingDamage: c.wings,
      penaltySeconds: c.penalty,
      trackWarnings: c.cuts,
      bestSplits: sectors(c),
      aero: c.aero,
      overtake: c.overtake,
      age: c.age,
      ers: Math.round(c.ers),
      fuel: Number.isFinite(c.fuel) ? +c.fuel.toFixed(1) : null,
      margin: race(s) && Number.isFinite(c.margin) ? +c.margin.toFixed(2) : null,
      compound: tyre[c.compound],
      team: teams[c.team],
    },
    field: grid(s)
      .filter((d) => Math.abs(d.pos - c.pos) <= 2 || d.pos === 1)
      .map((x) => [x.pos, x.name, tyre[x.compound], x.last, x.interval]),
  }
}
