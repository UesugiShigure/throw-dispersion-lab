// Self-contained physics and paired-sample statistics. SI units throughout.
export function flightModel(data) {
  const g = data.gravity
  function initial(p) {
    const rad = (p.angle * Math.PI) / 180
    return [0, p.height, p.speed * Math.cos(rad), p.speed * Math.sin(rad)]
  }
  function free(p) {
    const [, h, vx, vy] = initial(p)
    const t = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g
    return { t, x: vx * t, y: h + (vy * vy) / (2 * g) }
  }
  function solve(p, dt = data.dt, save = true) {
    const { wind, drag } = p
    function acceleration(vx, vy) {
      const u = vx - wind
      const q = drag * Math.hypot(u, vy)
      return [-q * u, -g - q * vy]
    }
    // The acceleration is independent of coordinates. Integrate the velocity
    // stages first, then reuse them as the four derivatives of position.
    function step([x, y, vx, vy], h) {
      const [ax, ay] = acceleration(vx, vy)
      const v2x = vx + (ax * h) / 2,
        v2y = vy + (ay * h) / 2
      const [bx, by] = acceleration(v2x, v2y)
      const v3x = vx + (bx * h) / 2,
        v3y = vy + (by * h) / 2
      const [cx, cy] = acceleration(v3x, v3y)
      const v4x = vx + cx * h,
        v4y = vy + cy * h
      const [dx, dy] = acceleration(v4x, v4y)
      return [
        x + (h * (vx + 2 * v2x + 2 * v3x + v4x)) / 6,
        y + (h * (vy + 2 * v2y + 2 * v3y + v4y)) / 6,
        vx + (h * (ax + 2 * bx + 2 * cx + dx)) / 6,
        vy + (h * (ay + 2 * by + 2 * cy + dy)) / 6,
      ]
    }
    let s = initial(p),
      peak
    const rows = [[0, ...s]]
    for (let i = 0; i < Math.ceil(20 / dt); i++) {
      const next = step(s, dt)
      function root(component) {
        let lo = 0,
          hi = dt
        for (let j = 0; j < 40; j++) {
          const mid = (lo + hi) / 2
          if (step(s, mid)[component] > 0) lo = mid
          else hi = mid
        }
        const r = step(s, hi)
        r[component] = 0
        return [i * dt + hi, ...r]
      }
      if (s[3] > 0 && next[3] <= 0 && save) peak = root(3)
      if (next[1] <= 0) {
        const last = root(1)
        if (save) rows.push(last)
        return { x: last[1], t: last[0], speed: Math.hypot(last[3], last[4]), peak, rows }
      }
      s = next
      if (save) rows.push([(i + 1) * dt, ...s])
    }
    throw Error('未检测到首次落地，检查输入范围。')
  }
  function study(p) {
    return data.dragFactors.flatMap((factor, r) =>
      data.windOffsets.map((offset, c) => {
        const drag = +(p.drag * factor).toFixed(6),
          wind = p.wind + offset
        const shots = data.throws.map(({ id, dv, da }) => {
          const speed = p.speed + dv,
            angle = p.angle + da
          const { x, t } = solve({ speed, angle, height: p.height, drag, wind }, data.dt, false)
          return { id, speed, angle, x, t }
        })
        const xs = shots.map((q) => q.x)
        const mean = xs.reduce((a, b) => a + b, 0) / xs.length
        const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length)
        return { r, c, drag, wind, shots, mean, sd, min: Math.min(...xs), max: Math.max(...xs) }
      }),
    )
  }
  function audit(p) {
    const active = solve(p)
    const vac = solve({ ...p, drag: 0 })
    const exact = free(p)
    const fine = solve(p, data.dt / 2, false)
    return {
      active,
      vac,
      exact,
      fine,
      analyticError: Math.abs(vac.x - exact.x),
      stepError: Math.abs(active.x - fine.x),
    }
  }
  return { solve, free, study, audit }
}
