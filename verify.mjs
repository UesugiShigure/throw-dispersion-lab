import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { flightModel } from './physics.mjs'
import { assemble } from './build.mjs'
const file = (name) => new URL(name, import.meta.url)
const data = JSON.parse(readFileSync(file('input.json'), 'utf8'))
const model = flightModel(data)
assert.equal(
  readFileSync(file('index.html'), 'utf8').replace(/\r\n/g, '\n'),
  assemble().replace(/\r\n/g, '\n'),
  '请先按源码重新构建',
)
assert.equal(data.dt, 0.01)
assert.equal(data.gravity, 9.81)
assert.deepEqual(data.limits, { vacuumErrorM: 1e-6, halfStepM: 1e-4 })
assert.deepEqual(data.windOffsets, [-4, 0, 4])
assert.deepEqual(data.dragFactors, [0.5, 1, 1.5])
assert.equal(data.presets.length, 4)
assert.equal(data.throws.length, 7)
assert.deepEqual(data.throws[0], { id: 'T01', dv: 0, da: 0 })
const benchmarks = [
  [40.673678539, 12.610060807, 3.089451761, 16.49477092],
  [31.423664535, 12.163681273, 3.026391166, 14.399421967],
  [53.173866809, 13.318335177, 3.186623167, 20.415177021],
  [69.943712312, 16.035826501, 3.511731996, 26.670508057],
]
function near(a, b, tol, what) {
  assert.ok(
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol,
    what + ' ' + a + ' vs ' + b + ' ± ' + tol,
  )
}
// Independent check in the moving air frame. Integrate relative velocities
// by the explicit midpoint method and interpolate the last crossing linearly.
function midpoint({ speed, angle, height, wind, drag }) {
  const h = 0.0002
  const theta = (angle / 180) * Math.PI
  let u = speed * Math.cos(theta) - wind,
    v = speed * Math.sin(theta),
    x = 0,
    y = height
  for (let i = 0; i < 100000; i++) {
    const q = drag * Math.sqrt(u * u + v * v)
    const a = u - (h * q * u) / 2,
      b = v - (h * (9.81 + q * v)) / 2
    const qm = drag * Math.sqrt(a * a + b * b)
    const yy = y + b * h
    if (yy <= 0) return x + ((a + wind) * h * y) / (y - yy)
    x += (a + wind) * h
    y = yy
    u -= h * qm * a
    v -= h * (9.81 + qm * b)
  }
  throw Error('独立计算未触地')
}
const records = []
function inspect(id, p) {
  const { active, vac, exact, fine, analyticError, stepError } = model.audit(p)
  const alt = midpoint(p)
  const theta = (Math.PI * p.angle) / 180
  const x0 = p.speed * Math.cos(theta),
    y0 = p.speed * Math.sin(theta)
  const expected = (y0 / 9.81 + Math.sqrt((y0 / 9.81) ** 2 + (2 * p.height) / 9.81)) * x0
  near(vac.x, expected, data.limits.vacuumErrorM, id + ' 无阻力')
  near(exact.x, expected, 1e-10, id + ' 解析式')
  near(active.x, fine.x, data.limits.halfStepM, id + ' 步长减半')
  near(active.x, alt, 1e-5, id + ' 独立中点法')
  const last = active.rows.at(-1)
  assert.ok(
    active.peak[0] > 0 && active.peak[0] < active.t && active.peak[4] === 0 && active.peak[2] >= p.height,
  )
  assert.ok(last[2] === 0 && last[4] < 0 && last[1] === active.x)
  assert.ok(
    active.rows
      .slice(1, -1)
      .every((r, i) => r[0] > active.rows[i][0] && r[2] > 0 && r[2] <= active.peak[2] + 1e-10),
  )
  if (!p.drag) near(active.x, expected, 1e-6, id + ' k=0')
  records.push({
    case: id,
    speed_m_s: p.speed,
    angle_deg: p.angle,
    height_m: p.height,
    wind_m_s: p.wind,
    k_per_m: p.drag,
    x_m: active.x,
    peak_m: active.peak[2],
    time_s: active.t,
    impact_m_s: active.speed,
    analytic_m: exact.x,
    vacuum_rk4_m: vac.x,
    vacuum_error_m: analyticError,
    half_step_x_m: fine.x,
    half_step_delta_m: stepError,
    midpoint_x_m: alt,
    midpoint_delta_m: Math.abs(alt - active.x),
    result: 'PASS',
  })
  return active
}
for (const [j, p] of data.presets.entries()) {
  const run = inspect('P' + (j + 1), p)
  ;[run.x, run.peak[2], run.t, run.speed].forEach((v, k) =>
    near(v, benchmarks[j][k], 1e-6, '预设 ' + p.label),
  )
  const groups = model.study(p)
  assert.equal(groups.length, 9)
  assert.equal(groups[4].shots[0].x, run.x)
  for (const [i, g] of groups.entries()) {
    const wind = p.wind + 4 * ((i % 3) - 1)
    const drag = Number(((p.drag * (Math.floor(i / 3) + 1)) / 2).toFixed(6))
    assert.equal(g.drag, drag)
    assert.equal(g.wind, wind)
    assert.equal(g.shots.length, 7)
    let sum = 0,
      sumSquares = 0
    for (const [n, s] of g.shots.entries()) {
      const delta = data.throws[n]
      assert.equal(s.id, delta.id)
      const q = { speed: p.speed + delta.dv, angle: p.angle + delta.da, height: p.height, wind, drag }
      const result = inspect('P' + (j + 1) + '-G' + (i + 1) + '-' + s.id, q)
      near(s.x, result.x, 1e-10, '散布落点')
      near(s.t, result.t, 1e-10, '散布时间')
      sum += s.x
      sumSquares += s.x * s.x
      if (!p.drag) assert.equal(s.x, groups[0].shots[n].x)
    }
    near(g.mean, sum / 7, 1e-10, '均值')
    near(g.sd, Math.sqrt(sumSquares / 7 - (sum / 7) ** 2), 1e-9, '总体标准差')
  }
  if (j === 0) {
    near(groups[4].mean, 40.609198594, 1e-6, '基准均值')
    near(groups[4].sd, 1.021692628, 1e-6, '基准总体标准差')
  }
}
for (let i = 0; i < 32; i++) {
  const p = Object.fromEntries(
    Object.entries(data.parameters).map(([name, values], j) => [name, values[2 + ((i >> j) & 1)]]),
  )
  const result = inspect('B' + String(i).padStart(2, '0'), p)
  if (i === 23) near(result.x, -8.529608183, 1e-6, '越过起点')
}
assert.equal(records.length, 288)
const headers = Object.keys(records[0])
const csv = [headers, ...records.map((o) => Object.values(o))].map((row) => row.join(',')).join('\n') + '\n'
if (process.argv.includes('--record')) {
  mkdirSync(file('evidence/'), { recursive: true })
  writeFileSync(file('evidence/numerical.csv'), csv)
}
if (process.argv.includes('--compare')) {
  const historical = readFileSync(file('evidence/numerical.csv'), 'utf8').trim().split(/\r?\n/)
  assert.equal(historical.shift(), headers.join(','))
  assert.equal(historical.length, records.length)
  for (const [i, line] of historical.entries()) {
    const row = line.split(',')
    assert.equal(row.length, headers.length)
    for (const [j, v] of Object.values(records[i]).entries()) {
      if (typeof v === 'string') assert.equal(row[j], v)
      else near(+row[j], v, 1e-8, '复跑 ' + records[i].case + ' ' + headers[j])
    }
  }
  console.log('复跑记录一致')
}
for (const name of ['vacuum_error_m', 'half_step_delta_m', 'midpoint_delta_m']) {
  const high = records.reduce((a, b) => (a[name] >= b[name] ? a : b))
  console.log(name, high[name].toExponential(6), high.case)
}
console.log('PASS', records.length, 'cases · 4 presets + 4 × 9 × 7 paired throws + 32 corners')
