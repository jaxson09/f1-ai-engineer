import { wheelControls } from './wheels.js'
import { spoken, radioCall, clipFor } from './radio.js'
import { roster, teams } from './teams.js'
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
  wheel: '',
  bindings: {},
  demoYear: 2025,
  demoDriver: 3,
  wake: false,
  ai: true,
  volume: 85,
  rate: 0,
  voiceName: '',
  sound: true,
  recordings: true,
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
let memory = {},
  clips = [],
  lastReply = '',
  neural = false,
  aiTimer,
  aiFallback = '',
  lastQuestion = ''
let log = [],
  samples = [],
  calls = new Map(),
  lastCall = 0,
  previousTrack
function newDemo() {
  sim = demo(+p.demoTrack, +p.demoType, +p.demoYear, +p.demoDriver)
  simStart = Date.now()
  if (!connected) startSession(sim)
}
function startSession(s) {
  current = s
  if (pending) send('cancel')
  if (speaking) {
    send('say', { text: '' })
    speaking = false
    idle()
  }
  memory = {}
  lastReply = ''
  lastQuestion = ''
  clearTimeout(aiTimer)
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
        ? answer(s, 'gap ahead') +
            ' ' +
            (s.cars[2].last > s.cars[3].last
              ? 'You were ' +
                ((s.cars[2].last - s.cars[3].last) / 1000).toFixed(2) +
                ' seconds quicker last lap.'
              : '')
        : answer(s, 'strategy'),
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
function speak(text, force = false, preview = '') {
  if (!host || (!p.sound && !force)) return
  speaking = true
  idle()
  const key = clipFor(text)
  send('say', {
    voice: p.voiceName,
    volume: String(p.volume),
    rate: String(p.rate),
    text: spoken(p.voiceName.startsWith('pocket-') ? radioCall(text) : text),
    clip: preview || (p.recordings && clips.includes(key) ? key : ''),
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
  if (who === 'Driver') {
    $('heard').textContent = 'You · ' + text
    $('heard').hidden = false
    return
  }
  $('heard').hidden = true
  if (who !== 'Microphone') {
    lastReply = text
    memory.last = text
  }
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
  if (speaking) {
    speaking = false
    send('say', { text: '' })
  }
  if (pending) send('cancel')
  pending = false
  clearTimeout(aiTimer)
  const id = ++replyId
  idle()
  const valid = current.demo || connected
  const previous = lastQuestion
  lastQuestion = q
  message(q, false, 'Driver')
  const direct = valid ? answer(current, q, memory, p) : null
  if (direct) {
    message(direct)
    return
  }
  const notes = reference(q)
  aiFallback = notes
    ? notes
        .split(/(?<=\.) /)
        .slice(0, 2)
        .join(' ')
    : valid
      ? 'I didn’t get a reliable answer for “' +
        q.slice(0, 72) +
        '”. ' +
        (ai && p.ai
          ? 'Try naming a driver, corner or reading.'
          : 'Open Radio and AI to enable free-form questions.')
      : 'I’m missing live telemetry. Check the game’s UDP output.'
  if (
    !valid &&
    /gap|tyres?|tires?|fuel|battery|position|timing|my (lap|car)|laps? left|weather|damage/i.test(q)
  ) {
    message(aiFallback)
    return
  }
  if (!ai || !p.ai) {
    message(aiFallback)
    return
  }
  pending = true
  idle()
  const recent =
    previous &&
    lastReply &&
    /^(and|they|he|him|but|that|why|how about|what about|can you|their|his|what does that)\b/i.test(q)
      ? '\nPrevious exchange: ' + previous + ' / ' + lastReply.slice(0, 260)
      : ''
  const value =
    'Session data: ' +
    (valid ? JSON.stringify(context(current)) : 'No telemetry available.') +
    recent +
    (notes ? '\nEngineering reference: ' + notes : '') +
    '\nDriver question: ' +
    q
  send('ask', { value, id: String(id) })
  $('reply').textContent = 'Checking with local AI…'
  aiTimer = setTimeout(() => {
    if (id === replyId && pending) {
      replyId++
      pending = false
      send('cancel')
      idle()
      message(aiFallback)
    }
  }, 32000)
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
      if (pressed && !previousButton && !$('modal').open && connected && Date.now() - lastButton > 600) {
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
    for (const key of [
      'wear',
      'wings',
      'floor',
      'diffuser',
      'sidepod',
      'gearbox',
      'engine',
      'blisters',
      'brakeDamage',
      'tyreDamage',
    ])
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
    const activeCalls = alerts(live)
    for (const key of calls.keys()) if (!activeCalls.some(([current]) => key === current)) calls.delete(key)
    const note = activeCalls.find(([key]) => !calls.has(key))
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
  $('voiceSource').textContent = p.voiceName.startsWith('pocket-')
    ? 'Pocket TTS · Generated offline using a recorded voice preset'
    : p.voiceName.startsWith('kokoro-')
      ? 'Kokoro · Earlier offline voice pack'
      : 'Windows speech · Select Charles for a softer delivery'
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
  $('demoTrack').innerHTML = [...Object.keys(maps), '39', '40', '41']
    .sort((a, b) => trackName(a).localeCompare(trackName(b)))
    .map((i) => '<option value="' + i + '">' + trackName(i) + '</option>')
    .join('')
  $('action').innerHTML =
    '<option value="0">Off</option>' +
    Array.from(
      { length: 12 },
      (_, i) => '<option value="' + (i + 1) + '">UDP Action ' + (i + 1) + '</option>',
    ).join('')
  $('voiceName').innerHTML = '<option value="">System default</option>'
  function drivers() {
    const list = roster(p.demoYear)
    if (p.demoDriver >= list.length) p.demoDriver = 3
    $('demoDriver').replaceChildren(
      ...list.map((d, i) => new Option(teams[d.team] + ' · ' + d.name + ' #' + d.number, i)),
    )
  }
  drivers()
  $('options')
    .querySelectorAll('input,select')
    .forEach((input) => {
      const key = input.id
      if (!(key in p)) return
      if (key === 'port' || key === 'filter' || key === 'mirror') return
      input.onchange = () => {
        p[key] =
          input.type === 'checkbox'
            ? input.checked
            : typeof p[key] === 'number'
              ? Number(input.value)
              : input.value
        if (key === 'demoYear') drivers()
        save()
        sync()
        if (key === 'mode') connect()
        if (key.startsWith('demo')) newDemo()
        if (key === 'wake') {
          voiceError = ''
          $('voiceWarning').textContent = ''
          idle()
        }
        if (key === 'voiceName') $('test').click()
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
  $('expandCar').onclick = () => $('expandCar').closest('.car').classList.toggle('expanded')
  $('chassis').onclick = () => $('expandCar').click()
  $('expand').onclick = () => $('expand').closest('.circuit').classList.toggle('expanded')
  $('test').onclick = () =>
    speak("Okay, we're 1.3 behind Leclerc. You're two tenths quicker, so keep doing what you're doing.", true)
  function showClip() {
    const ready = clips.includes($('clipChoice').value)
    $('playClip').disabled = !ready
    $('importClip').textContent = ready ? 'Replace WAV' : 'Choose WAV'
    $('clipState').textContent = ready ? 'Recording saved on this PC.' : 'No recording for this call.'
  }
  $('clipChoice').onchange = showClip
  $('importClip').onclick = () => {
    if (!host) return notice('Open Pitwall.exe to use recordings.')
    send('chooseClip', { value: $('clipChoice').value })
  }
  $('playClip').onclick = () => speak('Radio check.', true, $('clipChoice').value)
  showClip()
  $('openWheel').onclick = () => settings('bindings')
  $('neuralInstall').onclick = () => {
    if (!host) {
      $('neuralState').textContent = 'Open Pitwall.exe to install the voice pack.'
      return
    }
    $('neuralInstall').disabled = true
    $('neuralState').textContent = 'Starting download…'
    send('voiceInstall')
  }
  const enableVoices = (choose) => {
    if (!neural) {
      neural = true
      for (const [sid, name] of [
        [26, 'George · UK · composed'],
        [25, 'Fable · UK · clear'],
        [27, 'Lewis · UK · relaxed'],
        [21, 'Emma · UK · warm'],
      ]) {
        $('voiceName').add(new Option(name, 'kokoro-' + sid))
      }
    }
    $('neuralInstall').hidden = true
    $('neuralState').textContent = 'Kokoro voices installed · generated offline on this PC'
    if (choose || (!p.neuralPreference && !p.naturalVoice)) {
      p.voiceName = 'kokoro-26'
      p.neuralPreference = true
      save()
    }
    sync()
  }
  const wheelEvent = wheelControls({
    p,
    send,
    save,
    talk: () => {
      if (audio !== 'ask') talk()
    },
  })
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
      if (document.querySelector('.expanded'))
        document.querySelector('.expanded').classList.remove('expanded')
      else if (full) $('full').click()
    }
  }
  host?.addEventListener('message', ({ data: m }) => {
    wheelEvent(m)
    switch (m.kind) {
      case 'clips':
        clips = m.clips
        showClip()
        break
      case 'clipError':
        $('clipState').textContent = m.message
        break
      case 'audioIssue':
        $('voiceSource').textContent = m.message
        notice(m.message)
        break
      case 'voiceInstalled':
        enableVoices(true)
        break
      case 'voiceProgress':
        $('neuralState').textContent = m.message
        break
      case 'voiceInstallError':
        $('neuralInstall').disabled = false
        $('neuralState').textContent = m.message
        break
      case 'voiceFallback':
        $('neuralState').textContent = 'Windows voice used. ' + m.message
        break
      case 'udp':
        packets(m)
        break
      case 'info':
        ai = m.ai
        clips = m.clips || []
        showClip()
        $('ips').textContent = m.ips.join('  ·  ') || '127.0.0.1'
        if (m.pocket) {
          for (const [name, description] of [
            ['charles', 'Charles · UK · calm'],
            ['mary', 'Mary · soft'],
            ['alba', 'Alba · conversational'],
          ])
            $('voiceName').add(new Option(description, 'pocket-' + name))
          if (!p.naturalVoice) {
            p.naturalVoice = true
            p.voiceName = 'pocket-charles'
            p.rate = 0
            save()
          }
        }
        for (const v of m.voices) $('voiceName').add(new Option(v, v))
        if (m.neural) enableVoices(false)
        if (!Array.from($('voiceName').options).some((o) => o.value === p.voiceName))
          p.voiceName = m.pocket ? 'pocket-charles' : m.neural ? 'kokoro-26' : ''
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
      case 'unclear':
        if (audio === 'ask') notice('Couldn’t make that out. Try again while the mic is open.')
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
          clearTimeout(aiTimer)
          if (m.error) $('aiState').textContent = m.error
          const usable = m.answer && m.answer.trim().length > 2 && m.answer.trim() !== lastReply
          message(usable ? m.answer : aiFallback, true, usable ? 'Local AI' : 'Engineer')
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
