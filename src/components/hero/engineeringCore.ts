export const coreModes = ['build', 'optimize', 'automate'] as const
export type CoreMode = (typeof coreModes)[number]

export const modeNumbers: Record<CoreMode, string> = {
  build: '01',
  optimize: '02',
  automate: '03',
}

type Point = [x: number, y: number]
export type CoreShape = Point[][]

const curveCount = 10
const samplesPerCurve = 64

// All three approved silhouettes use matching sample counts so every point can morph.
const samplePoint: Record<CoreMode, (curve: number, t: number, layer: number) => Point> = {
  build(_curve, t, layer) {
    const radius = 63 * (1 - .18 * Math.sin(layer * Math.PI))
    const cos = Math.cos(t)
    const sin = Math.sin(t)
    const s = Math.pow(Math.abs(cos), .42) * Math.sign(cos)
    const q = Math.pow(Math.abs(sin), .42) * Math.sign(sin)
    return [110 + radius * s * .96 + q * 10, 60 + layer * 80 + radius * q * .39 + s * 15]
  },
  optimize(curve, t, layer) {
    const angle = curve * Math.PI / curveCount
    const x = Math.cos(t) * (35 + 37 * layer)
    const y = Math.sin(t) * (13 + 26 * layer)
    return [
      110 + x * Math.cos(angle) - y * Math.sin(angle),
      100 + x * Math.sin(angle) + y * Math.cos(angle),
    ]
  },
  automate(_curve, t, layer) {
    const radiusX = 60 + 8 * layer
    const radiusY = 14 + 8 * layer
    return [
      110 + radiusX * Math.cos(t) + 7 * Math.sin(2 * t),
      100 + (layer - .5) * 70 + radiusY * Math.sin(t) + 19 * Math.sin(2 * t + .45) + 12 * Math.cos(t),
    ]
  },
}

export function coreShape(mode: CoreMode): CoreShape {
  return Array.from({ length: curveCount }, (_, curve) =>
    Array.from({ length: samplesPerCurve + 1 }, (_, sample) =>
      samplePoint[mode](curve, sample / samplesPerCurve * Math.PI * 2, curve / (curveCount - 1)),
    ),
  )
}

export function interpolateCore(from: CoreShape, to: CoreShape, progress: number): CoreShape {
  return from.map((curve, i) =>
    curve.map(([x, y], j) => {
      const [targetX, targetY] = to[i][j]
      return [x + (targetX - x) * progress, y + (targetY - y) * progress]
    }),
  )
}

export function corePath(points: Point[]): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + 'Z'
}
