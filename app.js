const el = (id) => document.getElementById(id)
const model = flightModel(data)
const field = fieldRenderer(el('plot'))
const keys = Object.keys(data.parameters)
let p,
  audit,
  groups,
  selected = 4,
  frame = 0,
  zero = 0,
  elapsed = 0
const sign = (x) => (x > 0 ? '+' : '') + x
const f = (x) => x.toFixed(2)
const kText = (k) => k.toFixed(4).replace(/0$/, '')
function fillTrack(input) {
  input.style.setProperty('--amt', ((input.value - input.min) / (input.max - input.min)) * 100 + '%')
}
function syncPlot() {
  field.build(audit, p, el('reference').checked)
  field.draw(elapsed)
}
function position(t) {
  elapsed = Math.min(Math.max(0, t), audit.active.t)
  el('elapsed').textContent = f(elapsed)
  let slider = el('time')
  slider.value = Math.round((10000 * elapsed) / audit.active.t)
  slider.setAttribute('aria-valuetext', f(elapsed) + ' 秒')
  fillTrack(slider)
  field.draw(elapsed)
}
function labelPlay() {
  el('playText').textContent = frame ? '暂停' : elapsed >= audit.active.t ? '重播' : elapsed ? '继续' : '播放'
  el('playIcon').setAttribute('d', frame ? 'M3 2H7V14H3ZM9 2H13V14H9Z' : 'M3 2L14 8L3 14Z')
}
function stop() {
  if (frame) cancelAnimationFrame(frame)
  frame = 0
  labelPlay()
}
function tick(now) {
  position(Math.max(elapsed, (now - zero) / 1000))
  if (elapsed >= audit.active.t) stop()
  else frame = requestAnimationFrame(tick)
}
el('play').onclick = () => {
  if (frame) return stop()
  if (elapsed >= audit.active.t) position(0)
  zero = performance.now() - elapsed * 1000
  frame = requestAnimationFrame(tick)
  labelPlay()
}
el('rewind').onclick = () => {
  position(0)
  stop()
}
el('time').oninput = (e) => {
  position(audit.active.t * (e.target.value / 10000))
  stop()
}
el('reference').onchange = syncPlot
function details(i) {
  selected = i
  Array.from(el('groups').children).forEach((b, n) => b.setAttribute('aria-pressed', i === n))
  const g = groups[i]
  el('detail').innerHTML =
    '<h3>第 ' +
    (i + 1) +
    ' 组 · 出手明细</h3><p>k = ' +
    kText(g.drag) +
    ' m⁻¹　风速 ' +
    sign(g.wind) +
    ' m/s</p>' +
    '<table><thead><tr><th>编号</th><th>速度 m/s</th><th>仰角 °</th><th>落点 m</th></tr></thead><tbody>' +
    g.shots
      .map(
        (s) =>
          '<tr><td>' +
          s.id +
          '</td><td>' +
          s.speed.toFixed(1) +
          '</td><td>' +
          s.angle.toFixed(1) +
          '</td><td>' +
          f(s.x) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table><p class="extent">落点范围　' +
    f(g.min) +
    ' 至 ' +
    f(g.max) +
    ' m</p><p>均值 ' +
    f(g.mean) +
    ' m　标准差 ' +
    f(g.sd) +
    ' m</p>'
}
function chart() {
  const min = Math.min(...groups.map((g) => g.min)),
    max = Math.max(...groups.map((g) => g.max))
  const divs = el('scale').clientWidth < 230 ? 2 : 4
  const rough = (max - min) / divs
  const unit = 10 ** Math.floor(Math.log10(rough))
  const step = (Math.ceil((rough / unit) * 2) * unit) / 2
  const a = Math.floor(min / step) * step,
    b = Math.ceil(max / step) * step
  const loc = (x) => (100 * (x - a)) / (b - a) + '%'
  let grid = '',
    scale = ''
  for (let j = 0; j <= Math.round((b - a) / step); j++) {
    const x = a + j * step
    grid += '<i style="left:' + loc(x) + '"></i>'
    scale += '<span style="left:' + loc(x) + '">' + Number(x.toFixed(3)) + '</span>'
  }
  el('scale').innerHTML = scale
  el('groups').replaceChildren()
  for (const [i, g] of groups.entries()) {
    const button = document.createElement('button')
    button.className = 'line'
    button.setAttribute(
      'aria-label',
      '第' +
        (i + 1) +
        '组，阻力 ' +
        kText(g.drag) +
        ' 每米，风速 ' +
        g.wind +
        ' 米每秒，均值 ' +
        f(g.mean) +
        ' 米，标准差 ' +
        f(g.sd) +
        ' 米',
    )
    // Offset the dots vertically by throw ID. Only horizontal distance encodes data.
    let dots = ''
    for (const [j, s] of g.shots.entries()) {
      const y = [50, 8, 92, 64, 36, 78, 22][j]
      dots +=
        '<span class="dot ' +
        (j === 0 ? 'orange' : '') +
        '" style="left:' +
        loc(s.x) +
        ';top:' +
        y +
        '%" title="' +
        s.id +
        ' · ' +
        s.x.toFixed(4) +
        ' m"></span>'
    }
    button.innerHTML =
      '<span>' +
      kText(g.drag) +
      '</span><span>' +
      sign(g.wind) +
      '</span><div class="strip" aria-hidden="true">' +
      grid +
      '<span class="spread" style="position:absolute;left:' +
      loc(g.min) +
      ';right:' +
      (100 - parseFloat(loc(g.max))) +
      '%"></span>' +
      '<span class="meanKey" style="left:' +
      loc(g.mean) +
      '"></span>' +
      dots +
      '</div><span>' +
      f(g.mean) +
      '</span><span>' +
      f(g.sd) +
      '</span>'
    button.onclick = () => details(i)
    el('groups').append(button)
  }
  details(selected)
  const meanDiff = groups[5].mean - groups[3].mean
  el('note').textContent =
    p.drag === 0
      ? '当前 k = 0，九组落点相同。组内散布只来自出手速度和角度的差异。'
      : '保持 k = ' +
        kText(p.drag) +
        ' m⁻¹，风速从 ' +
        sign(groups[3].wind) +
        ' 变到 ' +
        sign(groups[5].wind) +
        ' m/s，平均落点' +
        (meanDiff >= 0 ? '向右' : '向左') +
        '移动 ' +
        f(Math.abs(meanDiff)) +
        ' m。'
}
function checks() {
  const { active, vac, exact, fine, analyticError, stepError } = audit
  const mark = (title, values, error, limit) => {
    const pass = error <= limit
    return (
      '<div class="test"><div class="row"><strong>' +
      title +
      '</strong><span class="' +
      (pass ? '' : 'fail') +
      '">' +
      (pass ? '通过' : '超出阈值') +
      '</span></div><p>' +
      values +
      '<br>绝对差 ' +
      error.toExponential(3) +
      ' m　限值 ' +
      limit.toExponential(0) +
      ' m</p></div>'
    )
  }
  const x = (o) => o.x.toFixed(9) + ' m'
  el('tests').innerHTML =
    mark(
      '无阻力 · 解析射程',
      '解析值 ' + x(exact) + '<br>RK4 值 ' + x(vac),
      analyticError,
      data.limits.vacuumErrorM,
    ) +
    mark(
      '当前工况 · 步长减半',
      '0.010 s　' + x(active) + '<br>0.005 s　' + x(fine),
      stepError,
      data.limits.halfStepM,
    )
}
function update() {
  p = Object.fromEntries(keys.map((key) => [key, +el(key).value]))
  for (const key of keys) {
    const value = p[key],
      unit = data.parameters[key][1]
    let valueText =
      key === 'drag'
        ? kText(value)
        : key === 'wind'
          ? sign(value)
          : key === 'angle'
            ? value
            : value.toFixed(1)
    el(key + 'Value').innerHTML = valueText + '<small>' + unit + '</small>'
    el(key).setAttribute('aria-valuetext', valueText + ' ' + unit)
    fillTrack(el(key))
  }
  Array.from(el('presets').children).forEach((b, i) =>
    b.setAttribute(
      'aria-pressed',
      keys.every((k) => p[k] === data.presets[i][k]),
    ),
  )
  audit = model.audit(p)
  groups = model.study(p)
  const { active } = audit
  el('range').textContent = f(active.x)
  el('peak').textContent = f(active.peak[2])
  el('duration').textContent = el('hang').textContent = f(active.t)
  el('impact').textContent = f(active.speed)
  elapsed = 0
  stop()
  syncPlot()
  position(0)
  chart()
  checks()
}
function preset(i) {
  selected = 4
  el('reference').checked = true
  for (const key of keys) el(key).value = data.presets[i][key]
  update()
}
for (const [i, config] of data.presets.entries()) {
  const button = document.createElement('button')
  button.textContent = config.label
  button.onclick = () => preset(i)
  el('presets').append(button)
}
for (const key of keys) {
  const [name, , min, max, step] = data.parameters[key]
  const control = document.createElement('div')
  control.className = 'slider'
  control.innerHTML =
    '<div class="row"><label for="' +
    key +
    '">' +
    name +
    '</label><output id="' +
    key +
    'Value" for="' +
    key +
    '"></output></div>' +
    '<input type="range" id="' +
    key +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '">'
  el('sliders').append(control)
  el(key).oninput = update
}
el('reset').onclick = () => preset(0)
function saveCSV(name, rows) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\uFEFF' + rows.map((row) => row.join(',')).join('\r\n') + '\r\n'], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
el('export').onclick = () =>
  saveCSV('landings.csv', [
    [
      'group',
      'throw',
      'speed_m_s',
      'angle_deg',
      'height_m',
      'wind_m_s',
      'k_per_m',
      'x_m',
      'time_s',
      'mean_m',
      'sd_m',
      'dt_s',
      'g_m_s2',
    ],
    ...groups.flatMap((g, i) =>
      g.shots.map((s) => [
        i + 1,
        s.id,
        s.speed.toFixed(1),
        s.angle.toFixed(1),
        p.height,
        g.wind,
        g.drag,
        s.x,
        s.t,
        g.mean,
        g.sd,
        data.dt,
        data.gravity,
      ]),
    ),
  ])
el('trajectory').onclick = () =>
  saveCSV('trajectory.csv', [
    ['time_s', 'x_m', 'y_m', 'vx_m_s', 'vy_m_s', 'wind_m_s', 'k_per_m', 'g_m_s2'],
    ...audit.active.rows.map((r) => [...r, p.wind, p.drag, data.gravity]),
  ])
preset(0)
new ResizeObserver(syncPlot).observe(el('plot'))
let narrow = el('scale').clientWidth < 230
new ResizeObserver(() => {
  if (narrow !== el('scale').clientWidth < 230) {
    narrow = !narrow
    chart()
  }
}).observe(el('scale'))
