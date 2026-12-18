import { research, reference } from './research.js'
import maps from './maps.js'
import { icon } from './icons.js'
import { blank, ingest, ready, grid, trackName } from './telemetry.js'
import { demo, update } from './demo.js'
import { answer, context, alerts } from './engineer.js'
import { bindMap, reset } from './map.js'
import { $, esc, html, render } from './views.js'

const host = window.chrome?.webview
function send(kind, data = {}) {
  host?.postMessage(JSON.stringify({ kind, ...data }))
}
const display = {
  accent: '#ff683d',
  units: 'km/h',
  angle: 0,
  markers: 'position',
  surface: false,
  reverse: false,
  names: 'short',
}
const p = {
  ...display,
  mode: 'auto',
  port: 20777,
  filter: '',
  mirror: '',
  action: 0,
  wake: false,
  ai: true,
  volume: 85,
  rate: 0,
  voiceName: '',
  sound: true,
  calls: true,
  demoTrack: 7,
  demoType: 15,
  gap: 'Gap',
  ...JSON.parse(localStorage.getItem('settings') || '{}'),
}
const save = () => localStorage.setItem('settings', JSON.stringify(p))
const nav = ['Dashboard', 'Timing', 'Telemetry', 'Strategy', 'Research']
const main = document.querySelector('main')
const live = blank()
let sim,
  simStart,
  current,
  source = '',
  count = 0,
  network = '',
  seen = false,
  connected = false,
  liveSession = '',
  ai = false,
  page = 0,
  full = false,
  tab = 'connect'
let audio = 'off',
  speaking = false,
  questionTimeout,
  replyId = 0,
  pending = false,
  toastTimer,
  previousButton = false,
  lastButton = 0,
  voiceError = ''
let log = [],
  samples = [],
  calls = new Map(),
  lastCall = 0,
  previousTrack
function newDemo() {
  sim = demo(+p.demoTrack, +p.demoType)
  simStart = Date.now()
  if (!connected) startSession(sim)
}
function startSession(s) {
  current = s
  log = []
  samples = []
  calls.clear()
  pending = false
  replyId++
  reset()
  lastCall = Date.now()
  if (s.demo)
    message(
      p.demoType == 15
        ? 'P4, 1.32 seconds behind Leclerc. You were two tenths quicker last lap. Keep closing the gap.'
        : 'Track is clear for a push lap. Ask me where you’re losing time.',
      false,
    )
  else if (s.uid) message('Telemetry connected. ' + trackName(s.track) + '. Ask for a session update.', false)
  else message('Waiting for telemetry. Open Connection to view your IP and game settings.', false)
}
function notice(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4500)
}
function setAudio(mode) {
  if (!host && mode !== 'off') {
    notice('Open Pitwall.exe to use Windows speech.')
    return
  }
  audio = mode
  send('listen', { value: mode })
  html(
    'micState',
    '<i class="dot ' +
      (mode === 'off' ? 'muted' : 'good') +
      '"></i>' +
      (mode === 'wake'
        ? 'Wake word on'
        : mode === 'ask'
          ? 'Listening…'
          : speaking
            ? 'Speaking'
            : pending
              ? 'Thinking…'
              : 'Standby'),
  )
  $('talk').classList.toggle('listening', mode === 'ask')
}
function idle() {
  clearTimeout(questionTimeout)
  setAudio(p.wake && !speaking ? 'wake' : 'off')
}
function speak(text, force = false) {
  if (!host || (!p.sound && !force)) return
  speaking = true
  idle()
  send('say', {
    voice: p.voiceName,
    volume: String(p.volume),
    rate: String(p.rate),
    text: text
      .replace(/([+-])(\d+\.\d+)/g, (_, sign, n) => (sign === '-' ? 'minus ' : 'plus ') + n)
      .replace(/\bP(\d+)\b/g, 'position $1')
      .replace(/\bERS\b/g, 'E R S')
      .replace(/\bDRS\b/g, 'D R S'),
  })
}
function talk() {
  if (audio === 'ask') {
    idle()
    return
  }
  if (speaking) {
    send('say', { text: '' })
    speaking = false
  }
  clearTimeout(questionTimeout)
  setAudio('ask')
  questionTimeout = setTimeout(() => {
    if (audio === 'ask') {
      idle()
      notice('No question heard. Check the default microphone.')
    }
  }, 11000)
}
function message(text, read = true, who = 'Engineer') {
  const stamp = new Date().toLocaleTimeString('en-GB')
  log.push({ text, who, stamp })
  if (log.length > 100) log.shift()
  if (who === 'Driver') return
  $('reply').textContent = text
  $('reply').scrollTop = 0
  html(
    'radioMeta',
    '<span class="wave">' +
      [4, 8, 15, 6, 12, 18, 10, 4, 12, 7, 3].map((v) => '<i style="height:' + v + 'px"></i>').join('') +
      '</span>' +
      who +
      '<time>' +
      stamp +
      '</time>',
  )
  if (read) speak(text)
}
function ask(q) {
  q = q.trim().slice(0, 360)
  if (!q) return
  idle()
  message(q, false, 'Driver')
  const valid = current.demo || connected
  const direct =
    valid &&
    !(
      ai &&
      p.ai &&
      !/understeer|oversteer|lockup|locking up|tyre.*overheat/i.test(q) &&
      /^(why|explain|teach|what if|how do i|how should|how can|what causes|compare|can you explain)/i.test(q)
    )
      ? answer(current, q)
      : null
  if (direct) {
    replyId++
    pending = false
    idle()
    message(direct)
    return
  }
  if (ai && p.ai) {
    if (pending) {
      notice('Waiting for the current AI response.')
      return
    }
    pending = true
    idle()
    const notes = reference(q)
    const recent = log
      .slice(-3, -1)
      .map((x) => x.who + ' ' + x.text)
      .join(' ')
      .slice(-500)
    const value =
      'Session data: ' +
      (valid ? JSON.stringify(context(current)) : 'No telemetry available.') +
      (recent ? '\nPrevious radio: ' + recent : '') +
      (notes ? '\nEngineering reference: ' + notes : '') +
      '\nDriver question: ' +
      q
    send('ask', { value, id: String(++replyId) })
    $('reply').textContent = 'Checking with local AI…'
  } else
    message(
      valid
        ? 'Try “gap ahead”, “strategy” or “pace”. Enable local AI in Radio & AI for open questions.'
        : 'No current telemetry. Check the game’s UDP output and connection settings.',
    )
}
function connect() {
  seen = false
  count = 0
  network = ''
  source = ''
  connected = false
  liveSession = ''
  previousButton = false
  for (const k of Object.keys(live)) delete live[k]
  Object.assign(live, blank())
  send('port', { value: String(p.mode === 'demo' ? 0 : p.port), filter: p.filter, mirror: p.mirror })
  if (p.mode === 'live') startSession(blank())
  else newDemo()
}
function packets(m) {
  if (p.mode === 'demo') return
  source = m.source
  count = m.count
  if (m.error) network = m.error
  for (const raw of m.data) {
    const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))
    if (!ingest(live, bytes)) continue
    if (current.demo && [1, 2, 6, 7].includes(bytes[6])) {
      seen = true
      startSession(blank())
      message('Receiving game packets. Waiting for timing, telemetry and car status.', false)
    }
    if (bytes[6] === 3 && p.action > 0) {
      const pressed = !!(live.buttons & (1 << (19 + Number(p.action))))
      if (pressed && !previousButton && connected && Date.now() - lastButton > 600) {
        lastButton = Date.now()
        if (audio !== 'ask') talk()
      }
      previousButton = pressed
    }
  }
}
function refresh() {
  const now = Date.now(),
    active = ready(live, now)
  if (active && (!connected || liveSession !== live.uid)) {
    seen = connected = true
    network = ''
    liveSession = live.uid
    startSession(live)
  } else if (!active && connected) {
    connected = false
    startSession(blank())
    message('Telemetry interrupted. Check UDP output or resume the session.', false)
  }
  if (current.demo) update(current, (now - simStart) / 1000)
  if (previousTrack !== current.track) {
    previousTrack = current.track
    reset()
  }
  if (connected && now - live.packets[10] > 6000) {
    for (const key of ['wear', 'wings', 'floor', 'diffuser', 'sidepod', 'gearbox', 'engine', 'blisters'])
      delete live.cars[live.player][key]
  }
  if (
    connected &&
    p.calls &&
    !live.paused &&
    !live.spectator &&
    audio !== 'ask' &&
    !pending &&
    !speaking &&
    now - lastCall > 9000
  ) {
    const note = alerts(live).find(([key]) => !calls.has(key) || now - calls.get(key) > 90000)
    if (note) {
      calls.set(note[0], now)
      lastCall = now
      message(note[1])
    }
  }
  const c = current.cars[current.player]
  if (c.speed != null) {
    samples.push([c.speed / 370, c.throttle, c.brake])
    if (samples.length > 200) samples.shift()
  }
  const state = connected
    ? 'Live UDP'
    : network
      ? 'Check UDP'
      : current.demo
        ? 'Demo mode'
        : seen && now - Math.max(...Object.values(live.packets)) < 4000
          ? 'Connecting…'
          : seen
            ? 'Signal lost'
            : 'Waiting for UDP'
  html(
    'connection',
    '<i class="dot ' +
      (connected ? 'good' : network ? 'bad' : 'warn') +
      '"></i>' +
      state +
      icon('chevron-down'),
  )
  $('diagnostics').textContent =
    network ||
    (!host
      ? 'Open Pitwall.exe to receive game data.'
      : (source ? 'From ' + source + ' · ' + count + ' packets · ' : '') +
        (connected ? 'Connected' : seen ? 'Signal lost' : 'Waiting on UDP ' + p.port))
  render(page, current, p, samples)
}
function navigate(i) {
  page = i
  if (i === 4) research()
  main.classList.toggle('sub', i !== 0)
  $('detail').hidden = i === 0
  document.querySelectorAll('nav button').forEach((b, j) => b.classList.toggle('active', i === j))
  $('detail').scrollTop = 0
  refresh()
}
function settings(section) {
  tab = section
  $('options').hidden = false
  $('archive').hidden = true
  html('modalTitle', icon('settings') + 'Settings')
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab)
    $(b.dataset.tab).hidden = b.dataset.tab !== tab
  })
  $('modal').showModal()
}
function sync() {
  for (const [key, v] of Object.entries(p)) {
    if (!$(key) || !$(key).matches('input,select')) continue
    if (typeof v === 'boolean') $(key).checked = v
    else $(key).value = v
  }
  main.classList.toggle('reverse', p.reverse)
  document.documentElement.style.setProperty('--accent', p.accent)
  $('network').hidden = p.mode === 'demo'
  $('simulation').hidden = p.mode === 'live'
  $('enableAI').hidden = !ai
  $('install').hidden = ai
  html('sound', icon(p.sound ? 'volume-2' : 'volume-x'))
}
function init() {
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
  const navbar = document.querySelector('nav')
  navbar.innerHTML = nav
    .map(
      (n, i) =>
        '<button>' +
        icon(['layout-dashboard', 'timer', 'activity', 'route', 'book-open'][i]) +
        n +
        '</button>',
    )
    .join('')
  navbar.querySelectorAll('button').forEach((btn, i) => (btn.onclick = () => navigate(i)))
  $('demoTrack').innerHTML = Object.keys(maps)
    .sort((a, b) => maps[a].name.localeCompare(maps[b].name))
    .map((i) => '<option value="' + i + '">' + maps[i].name + '</option>')
    .join('')
  $('action').innerHTML =
    '<option value="0">Off</option>' +
    Array.from(
      { length: 12 },
      (_, i) => '<option value="' + (i + 1) + '">UDP Action ' + (i + 1) + '</option>',
    ).join('')
  $('voiceName').innerHTML = '<option value="">System default</option>'
  $('options')
    .querySelectorAll('input,select')
    .forEach((input) => {
      const key = input.id
      if (key === 'port' || key === 'filter' || key === 'mirror') return
      input.onchange = () => {
        p[key] =
          input.type === 'checkbox'
            ? input.checked
            : typeof p[key] === 'number'
              ? Number(input.value)
              : input.value
        save()
        sync()
        if (key === 'mode') connect()
        if (key === 'demoType' || key === 'demoTrack') newDemo()
        if (key === 'wake') {
          voiceError = ''
          $('voiceWarning').textContent = ''
          idle()
        }
        if (key === 'voiceName') speak('Radio check. Loud and clear.', true)
      }
    })
  $('apply').onclick = () => {
    const filter = $('filter').value.trim(),
      port = Number($('port').value)
    if (
      port < 1024 ||
      port > 65535 ||
      !Number.isInteger(port) ||
      (filter &&
        !(
          filter.split('.').length === 4 &&
          filter.split('.').every((a) => /^\d{1,3}$/.test(a) && Number(a) < 256)
        ))
    ) {
      network = 'Use a port from 1024 to 65535 and an optional IPv4 address.'
      return
    }
    p.mirror = $('mirror').value.trim()
    p.port = port
    p.filter = p.mirror ? '127.0.0.1' : filter
    save()
    sync()
    connect()
  }
  $('reset').onclick = () => {
    Object.assign(p, display)
    sync()
    save()
    reset()
  }
  $('sound').onclick = () => {
    p.sound = !p.sound
    save()
    sync()
    if (!p.sound) {
      speaking = false
      send('say', { text: '' })
      idle()
    }
  }
  $('full').onclick = () => {
    if (host) send('fullscreen')
    else if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen()
  }
  $('expand').onclick = () => $('expand').closest('.circuit').classList.toggle('expanded')
  $('test').onclick = () => speak('Radio check. Loud and clear. You are good to go.', true)
  $('talk').onclick = talk
  $('timing').onclick = () => navigate(1)
  $('gap').onclick = () => {
    const modes = ['Gap', 'Interval', 'Last', 'Best']
    p.gap = modes[(modes.indexOf(p.gap) + 1) % 4]
    save()
  }
  $('settings').onclick = () => settings('voice')
  $('connection').onclick = () => settings('connect')
  $('log').onclick = () => {
    $('options').hidden = true
    $('archive').hidden = false
    html('modalTitle', icon('history') + 'Radio history')
    $('archive').innerHTML = log
      .slice()
      .reverse()
      .map((l) => '<span class="mini">' + l.stamp + ' · ' + l.who + '</span><p>' + esc(l.text) + '</p>')
      .join('')
    $('modal').showModal()
  }
  $('install').onclick = () => {
    if (!host) {
      $('aiState').textContent = 'Open Pitwall.exe to install.'
      return
    }
    $('install').disabled = true
    $('aiState').textContent = 'Starting download…'
    send('install')
  }
  document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => settings(b.dataset.tab)))
  $('close').onclick = () => $('modal').close()
  $('modal').onclick = (e) => {
    const r = $('modal').getBoundingClientRect()
    if (
      e.target === $('modal') &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      $('modal').close()
  }
  $('question').onsubmit = (e) => {
    e.preventDefault()
    ask($('query').value)
    $('query').value = ''
    $('query').blur()
  }
  document.onkeydown = (e) => {
    if (e.key === 'F11') {
      e.preventDefault()
      $('full').click()
      return
    }
    if ($('modal').open || e.target.matches('input,select')) return
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) talk()
    }
    if (e.key === 'Escape') {
      if (document.querySelector('.expanded')) $('expand').click()
      else if (full) $('full').click()
    }
  }
  host?.addEventListener('message', ({ data: m }) => {
    switch (m.kind) {
      case 'udp':
        packets(m)
        break
      case 'info':
        ai = m.ai
        $('ips').textContent = m.ips.join('  ·  ') || '127.0.0.1'
        for (const v of m.voices) $('voiceName').add(new Option(v, v))
        if (!m.voices.includes(p.voiceName)) p.voiceName = ''
        if (ai) $('aiState').textContent = 'Installed • running on this PC'
        sync()
        idle()
        break
      case 'socketError':
        network = m.message
        notice(m.message)
        break
      case 'bound':
        network = ''
        break
      case 'heard':
        if (m.mode !== audio) break
        if (audio === 'wake') talk()
        else if (audio === 'ask') ask(m.text)
        break
      case 'micError':
        voiceError = m.message
        $('voiceWarning').textContent = voiceError
        p.wake = false
        save()
        sync()
        idle()
        notice(voiceError)
        message(voiceError, false, 'Microphone')
        break
      case 'spoken':
        speaking = false
        if (audio !== 'ask') idle()
        break
      case 'error':
        speaking = false
        idle()
        notice(m.message)
        break
      case 'fullscreen':
        full = m.full
        html('full', icon(full ? 'minimize' : 'maximize'))
        break
      case 'progress':
        $('aiState').textContent = m.message
        break
      case 'installError':
        $('aiState').textContent = m.message
        $('install').disabled = false
        break
      case 'installed':
        ai = true
        p.ai = true
        save()
        sync()
        $('aiState').textContent = 'Installed • running on this PC'
        notice('Local AI ready')
        break
      case 'reply':
        if (m.id === String(replyId)) {
          pending = false
          idle()
          message(m.answer || m.error, !!m.answer, 'Local AI')
        }
        break
    }
  })
  bindMap($('track'))
  sync()
  send('init')
  connect()
  idle()
  navigate(0)
  setInterval(refresh, 100)
}
init()
