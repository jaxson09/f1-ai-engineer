export function assign(current, role, button) {
  const other = role === 'game' ? 'radio' : 'game'
  if (button && current[other] === button) return null
  return { ...current, [role]: button }
}
export function wheelControls({ p, send, save, talk }) {
  const $ = (id) => document.getElementById(id)
  let capture = '',
    device = '',
    inventory = [],
    labels = {},
    count = 0
  const get = () => p.bindings[device] || { game: 0, radio: 0 }
  const describe = (n) => {
    const label = labels[n - 1]
    return 'Button ' + n + (label && !/^button\s*\d+$/i.test(label) ? ' · ' + label : '')
  }
  const status = (t) => ($('buttonState').textContent = t)
  function fill() {
    for (const role of ['game', 'radio']) {
      const select = $(role + 'Button')
      select.replaceChildren(new Option('Unassigned', '0'))
      for (let i = 1; i <= count; i++) select.add(new Option(describe(i), i))
      select.value = String(get()[role] || 0)
      select.disabled = !count
      $('learn' + role).disabled = !count
      $('learn' + role).textContent = capture === role ? 'Press now…' : 'Learn'
    }
  }
  function select(id) {
    capture = ''
    device = id
    count = 0
    labels = {}
    fill()
    send('wheel', { value: id })
    status(id ? 'Checking connected buttons…' : 'Connect a wheel to this PC, or select a UDP Action below.')
  }
  $('device').onchange = () => {
    p.wheel = $('device').value
    save()
    select(p.wheel)
  }
  function bind(role, n) {
    const result = assign(get(), role, n)
    capture = ''
    if (!result) {
      status('Already assigned to the other radio. Press a different button.')
      fill()
      return
    }
    p.bindings[device] = result
    if (result.radio) {
      p.action = 0
      $('action').value = '0'
    }
    save()
    fill()
    status(
      n
        ? describe(n) + (role === 'game' ? ' reserved for the game.' : ' assigned to Pitwall.')
        : 'Binding cleared.',
    )
  }
  for (const role of ['game', 'radio']) {
    $(role + 'Button').onchange = (e) => bind(role, +e.target.value)
    $('learn' + role).onclick = () => {
      capture = capture === role ? '' : role
      fill()
      status(
        capture
          ? 'Press the ' + (role === 'game' ? 'in-game engineer' : 'Pitwall') + ' button on your wheel.'
          : 'Learning cancelled.',
      )
    }
  }
  $('modal').addEventListener('close', () => {
    capture = ''
    fill()
  })
  $('scan').onclick = () => select(device)
  send('wheel', { value: p.wheel })
  return (m) => {
    if (m.kind === 'devices') {
      inventory = m.devices
      const sel = $('device')
      sel.replaceChildren(new Option('No direct wheel', ''))
      for (const w of inventory) sel.add(new Option(w.name + ' · ' + w.kind, w.id))
      if (p.wheel && !inventory.some((w) => w.id === p.wheel))
        sel.add(new Option('Saved wheel • disconnected', p.wheel))
      sel.value = p.wheel
      if (!inventory.some((w) => w.id === p.wheel)) {
        count = 0
        fill()
        status(
          inventory.length
            ? 'Choose a device to see its button list.'
            : 'No wheel detected here. Connect one or use a game UDP Action.',
        )
      }
      device = p.wheel
    }
    if (m.kind === 'wheelReady' && m.id === p.wheel) {
      device = m.id
      count = m.buttons
      labels = m.labels
      fill()
      status(count + ' buttons detected. Press one to identify it.')
    }
    if (m.kind === 'wheelError') {
      count = 0
      fill()
      status('DirectInput unavailable. ' + m.message)
    }
    if (m.kind === 'wheelPress' && m.id === p.wheel) {
      const n = m.button
      if ($('modal').open && capture && !$('bindings').hidden) {
        bind(capture, n)
        return
      }
      status(
        'Last input · ' +
          describe(n) +
          (get().game === n ? ' · F1 radio' : get().radio === n ? ' · Pitwall' : ''),
      )
      if (!p.action && get().radio === n && get().game !== n && !$('modal').open) talk()
    }
  }
}
