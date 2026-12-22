// Which print each photo goes on, in the order he meets them: four on the washing line, then the bridge.
// Few photos are spread evenly along the bridge; past nineteen, the extra ones float on the water beside it.
export function places(n, bridge = 15) {
  const out = [],
    line = Math.min(4, n),
    m = n - line
  for (let i = 0; i < line; i++) out.push({ on: 'line', i })
  if (m <= bridge) {
    for (let j = 0; j < m; j++) out.push({ on: 'bridge', i: Math.floor(((j + 0.5) * bridge) / m) })
    return out
  }
  const extra = m - bridge
  for (let j = 0, b = 0, f = 0; j < m; j++) {
    if (Math.floor(((j + 1) * extra) / m) > f) out.push({ on: 'water', i: f++, at: (j + 0.5) / m })
    else out.push({ on: 'bridge', i: b++ })
  }
  return out
}
