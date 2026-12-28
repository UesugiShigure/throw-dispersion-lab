// Draw a cached training field in CSS pixels. Repaint the moving ball separately.
function fieldRenderer(canvas) {
  const layer = document.createElement('canvas')
  const ink = '#173f4c',
    green = '#006a5d',
    orange = '#e95e2a'
  let X, Y, W, H, ratio, ground, series
  function build(audit, p, showFree) {
    const { active, vac } = audit
    series = active.rows
    W = canvas.clientWidth
    H = canvas.clientHeight
    if (!W || !H) return
    ratio = Math.min(3, window.devicePixelRatio || 1)
    canvas.width = layer.width = Math.round(W * ratio)
    canvas.height = layer.height = Math.round(H * ratio)
    const ctx = layer.getContext('2d')
    ctx.scale(ratio, ratio)
    const small = W < 520
    const pad = small ? 32 : 47,
      right = small ? 22 : 38
    ground = H - (small ? 36 : 46)
    const xs = series.map((r) => r[1])
    const xMin = Math.min(0, ...xs)
    const xMax = Math.max(...xs, showFree ? vac.x : 0, 1)
    const maxY = Math.max(active.peak[2], showFree ? vac.peak[2] : 0)
    X = (x) => pad + ((x - xMin) / (xMax - xMin)) * (W - pad - right)
    Y = (y) => ground - (y / maxY) * (ground - 51)
    function poly(points, color, width = 0, dash = []) {
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x, y)
      if (width) {
        ctx.lineWidth = width
        ctx.setLineDash(dash)
        ctx.strokeStyle = color
        ctx.stroke()
        ctx.setLineDash([])
      } else {
        ctx.fillStyle = color
        ctx.fill()
      }
    }
    function box(x, y, w, h, color, r = 0) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fill()
    }
    function oval(x, y, rx, ry, color) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    function label(s, x, y, size = 12, fill = ink, align = 'center', weight = 500) {
      ctx.font = weight + ' ' + size + 'px "Segoe UI", "Microsoft YaHei", sans-serif'
      ctx.textBaseline = 'middle'
      ctx.textAlign = align
      ctx.fillStyle = fill
      ctx.fillText(s, x, y)
    }
    // Distant landscape, terraces, trees, and a terracotta running track.
    const sky = ctx.createLinearGradient(0, 0, 0, ground)
    sky.addColorStop(0, '#d2ecf6')
    sky.addColorStop(0.78, '#f2faf8')
    sky.addColorStop(1, '#fff8de')
    box(0, 0, W, H, sky)
    function cloud(x, y, s) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(s, s)
      oval(0, 0, 53, 6, '#ffffffb0')
      oval(-19, -5, 18, 10, '#ffffffb0')
      oval(6, -10, 20, 16, '#ffffffcf')
      oval(26, -5, 16, 9, '#ffffffcf')
      ctx.restore()
    }
    cloud(W * 0.14, ground * 0.46, small ? 0.5 : 0.9)
    cloud(W * 0.71, ground * 0.34, small ? 0.5 : 1.15)
    cloud(W * 0.96, ground * 0.58, 0.7)
    const horizon = ground - 37
    for (const i of [0, 1]) {
      const pts = [[0, ground]]
      for (let x = 0; x < W + 12; x += 10) {
        const wave =
          0.48 * Math.sin(x * 0.013 + i * 3) + 0.29 * Math.sin(x * 0.035) + 0.19 * Math.cos(x * 0.057 + i)
        pts.push([x, horizon - 18 + i * 12 + (small ? 14 : 24) * wave])
      }
      poly([...pts, [W, ground]], i ? '#a7d3c4' : '#c6e2d8')
    }
    for (let j = 0; j < W / 12 + 1; j++) {
      const x = j * 12
      const h = 7 + ((j * 17) % 14)
      oval(x, horizon - h / 2, 9, h * 0.75, j % 3 ? '#78af99' : '#6ea590')
    }
    function light(x) {
      box(x - 1, horizon - 53, 2, 55, '#7b999b')
      box(x - 11, horizon - 58, 22, 10, '#91acaf', 2)
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 2; j++) box(x + 4 * i - 1, horizon - 56 + j * 4, 2.5, 2.5, '#fafbee')
    }
    light(W * 0.08)
    light(W * 0.94)
    const stand = W * 0.6
    const z = W * 0.26
    poly(
      [
        [stand, horizon + 1],
        [stand + 12, horizon - 20],
        [stand + z - 12, horizon - 20],
        [stand + z, horizon + 1],
      ],
      '#769496',
    )
    for (let j = 0; j < 4; j++)
      box(stand + 12 - j * 2, horizon - 18 + j * 5, z - 24 + j * 4, 3, j === 1 ? '#efbc81' : '#e6f0ed')
    for (let j = 0; j <= 4; j++) box(stand + 12 + ((z - 25) * j) / 4, horizon - 28, 2, 28, '#819b9e')
    box(stand + 2, horizon - 29, z - 4, 4, '#638689', 1)
    for (let i = 0; i < 15; i++) {
      const x = (0.17 + (0.9 * ((i * 7) % 17)) / 17) * W
      if (x > stand - 8 && x < stand + z + 6) continue
      const h = 16 + ((i * 23) % 18)
      box(x - 1, horizon - h, 2, h + 2, '#648374')
      oval(x, horizon - 0.82 * h, 6 + (i % 3), h * 0.58, i % 2 ? '#4c937e' : '#569e81')
      oval(x - 2, horizon - h, 4 + (i % 3), h * 0.35, '#7eb48c')
    }
    box(0, horizon, W, ground - horizon + 9, '#a7d499')
    for (let i = 0; i < 14; i += 2) {
      const a = (W * i) / 14,
        b = (W * (i + 1)) / 14
      poly(
        [
          [a, horizon],
          [b, horizon],
          [b * 1.2 - W * 0.1, ground + 9],
          [a * 1.2 - W * 0.1, ground + 9],
        ],
        '#93c88b',
      )
    }
    box(0, horizon + 7, W, 7, '#d89f79')
    box(0, horizon + 10, W, 1, '#fff5e2')
    box(0, ground - 1, W, 4, '#527b57')
    box(0, ground + 2, W, H - ground, '#f7faf7')
    box(0, ground + 2, W, 3, '#bdd4b4')
    function nice(span) {
      const unit = 10 ** Math.floor(Math.log10(span))
      return unit * ([1, 2, 2.5, 5, 10].find((n) => n >= span / unit) || 10)
    }
    const tick = nice((xMax - xMin) / Math.max(3, Math.floor((W - pad - right) / 69)))
    const dy = nice(maxY / 4)
    const tickLabel = (n) => String(+n.toFixed(3))
    for (let i = Math.ceil(xMin / tick); i <= Math.floor(xMax / tick); i++) {
      const x = X(i * tick)
      poly(
        [
          [x, 32],
          [x, ground],
        ],
        '#3e756632',
        1,
        [3, 5],
      )
      poly(
        [
          [x, ground],
          [x, ground + 7],
        ],
        '#476b62',
        1.2,
      )
      label(tickLabel(i * tick), x, ground + 17, small ? 10 : 12)
    }
    for (let j = 1; j * dy <= maxY; j++) {
      const y = Y(j * dy)
      poly(
        [
          [pad, y],
          [W - 12, y],
        ],
        '#49778638',
        1,
        [3, 5],
      )
      label(tickLabel(j * dy), pad - 8, y, small ? 10 : 12, ink, 'right')
    }
    label('高度 (m)', small ? 9 : 15, 17, small ? 10 : 12, ink, 'left')
    label('水平位置 (m)', W - 12, H - (small ? 7 : 11), small ? 10 : 11, ink, 'right')
    if (xMin < 0)
      poly(
        [
          [X(0), 34],
          [X(0), ground],
        ],
        '#4565709c',
        1.1,
      )
    function path(rows, color, width, dash) {
      poly(
        rows.map((v) => [X(v[1]), Y(v[2])]),
        color,
        width,
        dash,
      )
    }
    const same = p.drag === 0
    if (showFree && !same) path(vac.rows, '#536e87', 2, [7, 6])
    path(series, '#ffffffbb', 6, [])
    path(series, green, 3.3, [])
    if (showFree && same) path(vac.rows, '#c3ebef', 1.5, [6, 5])
    const ax = X(active.peak[1]),
      ay = Y(active.peak[2])
    const land = X(active.x)
    poly(
      [
        [ax, ay],
        [ax, ground],
      ],
      '#006d5e99',
      1.3,
      [4, 4],
    )
    oval(ax, ay, 5.4, 5.4, 'white')
    oval(ax, ay, 3.6, 3.6, green)
    function badge(s, x, y, bg, color) {
      const size = small ? 11 : 12
      ctx.font = '600 ' + size + 'px "Segoe UI", "Microsoft YaHei", sans-serif'
      const width = ctx.measureText(s).width + 16
      const lx = Math.max(5, Math.min(W - width - 5, x - width / 2))
      box(lx, y - 11, width, 22, bg, 6)
      label(s, lx + width / 2, y + 0.2, size, color, 'center', 600)
    }
    const wx = W - (small ? 108 : 128)
    // Prefer a label clear of the curve, even when the reference crosses the apex.
    const avoidsPath = (cy, rows) =>
      !rows.some((q) => Math.abs(X(q[1]) - ax) < 45 && Math.abs(Y(q[2]) - cy) < 14)
    const positions = [ay - 21, ay + 24, ay - 44, ay + 42, ay + 61, ay + 80]
    const clear = (cy) =>
      cy > 13 && cy < ground - 37 && !(cy < 50 && (ax > wx - 44 || ax < 105)) && avoidsPath(cy, series)
    const labelY =
      positions.find((cy) => clear(cy) && (!showFree || same || avoidsPath(cy, vac.rows))) ??
      positions.find(clear) ??
      ay - 21
    badge('顶点 ' + active.peak[2].toFixed(2) + ' m', ax, labelY, '#fffffff2', green)
    if (showFree && !same) {
      const end = X(vac.x)
      oval(end, ground, 4, 4, '#536e87')
      if (Math.abs(land - end) > (small ? 95 : 119))
        badge(vac.x.toFixed(2) + ' m', end, ground - 21, '#f4f8fcf2', '#39506b')
    }
    oval(land, ground, 7, 7, 'white')
    oval(land, ground, 4.8, 4.8, orange)
    badge(active.x.toFixed(2) + ' m', land, ground - 22, green, 'white')
    box(wx, 9, W - wx - 10, 28, '#ffffffdf', 8)
    const dir = Math.sign(p.wind)
    const ox = wx + 19
    if (dir) {
      const len = small ? 9 : 11
      poly(
        [
          [ox - dir * len, 23],
          [ox + dir * len, 23],
          [ox + dir * (len - 4), 19],
        ],
        ink,
        1.7,
      )
      poly(
        [
          [ox + dir * (len - 4), 27],
          [ox + dir * len, 23],
        ],
        ink,
        1.7,
      )
    } else oval(ox, 23, 3, 3, ink)
    label(
      dir ? Math.abs(p.wind).toFixed(1) + ' m/s' : '静风',
      wx + (small ? 65 : 75),
      23,
      small ? 12 : 13,
      ink,
      'center',
      600,
    )
    canvas.setAttribute(
      'aria-label',
      '实线落点 ' +
        active.x.toFixed(2) +
        ' 米，最高点 ' +
        active.peak[2].toFixed(2) +
        ' 米。' +
        (showFree ? '无阻力落点 ' + vac.x.toFixed(2) + ' 米。' : ''),
    )
  }
  function draw(t) {
    if (!series) return
    const ctx = canvas.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(layer, 0, 0)
    ctx.scale(ratio, ratio)
    const n = Math.min(series.length - 2, Math.floor(t / data.dt))
    const a = series[n],
      b = series[n + 1]
    const u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))
    const x = X(a[1] + u * (b[1] - a[1])),
      y = Y(a[2] + u * (b[2] - a[2]))
    ctx.save()
    ctx.translate(x, y)
    const r = W < 520 ? 7 : 9
    const fill = ctx.createRadialGradient(-r * 0.32, -r * 0.5, 1, 0, 0, r)
    fill.addColorStop(0, '#ffbf63')
    fill.addColorStop(1, '#e4511c')
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, 2 * Math.PI)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = 'white'
    ctx.stroke()
    ctx.clip()
    ctx.rotate(t * 4)
    ctx.lineWidth = 1.2
    ctx.strokeStyle = '#873d1f'
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.arc(side * r * 1.27, 0, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }
  return { build, draw }
}
