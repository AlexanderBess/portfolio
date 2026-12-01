import { STAGES, type StageId } from './stages'

export interface GateAnchor {
  readonly id: string
  readonly angle: number
  readonly halfWidth: number
  readonly height: number
  readonly depth: number
}

// Angles are measured forward from the bust's +Z axis.
export const GATES = [
  { id: 'G1', angle: 180, halfWidth: .76, height: 4.35, depth: .34 },
  { id: 'G2', angle: 285, halfWidth: .73, height: 4.22, depth: .39 },
  { id: 'G3', angle: 330, halfWidth: .72, height: 4.45, depth: .36 },
  { id: 'G4', angle: 15, halfWidth: .74, height: 4.28, depth: .38 },
  // The entrance receiving face fits the same covered view as any source gate.
  { id: 'G5', angle: 75, halfWidth: .78, height: 4.45, depth: .32 },
] as const satisfies readonly GateAnchor[]

export const ENTRANCE_GATE = GATES[4]
export const GATE_HALF_ARC = 10
export const CYCLE_START = ENTRANCE_GATE.angle + GATE_HALF_ARC
export const FREE_SPEED = 5 / 1000
export const ENTRANCE_SPEED = 10 / 1000

export interface Path {
  readonly from: number
  readonly to: number
  readonly duration: number
  readonly startSpeed: number
  readonly endSpeed: number
  readonly profile?: 'decelerate'
}

type CameraMotion = 'to-hero' | 'hero' | 'from-hero'
type Segment = Path & { readonly camera?: CameraMotion } & (
  | { readonly gate: GateAnchor; readonly stage: StageId }
  | { readonly gate?: undefined; readonly stage?: StageId }
)

function path(from: number, to: number, duration: number, startSpeed: number, endSpeed: number): Path {
  return { from, to, duration, startSpeed: startSpeed / 1000, endSpeed: endSpeed / 1000 }
}

function travel(from: number, to: number, duration: number, startSpeed: number, endSpeed: number,
  stage?: StageId, camera?: CameraMotion): Segment {
  return { ...path(from, to, duration, startSpeed, endSpeed), stage, camera }
}

const entry = (center: number) => center - GATE_HALF_ARC
const exit = (center: number) => center + GATE_HALF_ARC

function crossing(gate: GateAnchor, center: number, startSpeed: number, endSpeed: number, stage: StageId,
  camera?: CameraMotion): Segment {
  return { ...path(entry(center), exit(center), 1600, startSpeed, endSpeed), stage, gate, camera }
}

const centers: number[] = []
for (const gate of GATES) {
  centers.push(forwardAnchor(centers[centers.length - 1] ?? CYCLE_START, gate.angle))
}
const [g1, g2, g3, g4, g5] = centers
const hero = forwardAnchor(exit(g4), STAGES.delivery.camera.azimuth)
const heroStart = hero - 2
const heroEnd = hero + 6
const heroDuration = 7000
const heroSpeed = (heroEnd - heroStart) / (heroDuration / 1000)

export const ROUTE: readonly Segment[] = [
  travel(CYCLE_START, entry(g1), 8000, 10, 12, 'concept'),
  crossing(GATES[0], g1, 12, 12, 'architecture'),
  travel(exit(g1), entry(g2), 8000, 12, 10, 'architecture'),
  crossing(GATES[1], g2, 10, 8, 'implementation'),
  travel(exit(g2), entry(g3), 4500, 8, 8, 'implementation'),
  crossing(GATES[2], g3, 8, 8, 'refinement'),
  travel(exit(g3), entry(g4), 4500, 8, 8, 'refinement'),
  crossing(GATES[3], g4, 8, 8, 'delivery', 'to-hero'),
  { ...travel(exit(g4), heroStart, 1100, 8, heroSpeed, undefined, 'hero'), profile: 'decelerate' },
  travel(heroStart, heroEnd, heroDuration, heroSpeed, heroSpeed, 'delivery', 'hero'),
  travel(heroEnd, entry(g5), 4000, heroSpeed, 12, undefined, 'hero'),
  crossing(GATES[4], g5, 12, 10, 'concept', 'from-hero'),
]

export function forwardAnchor(angle: number, anchor: number) {
  return anchor + 360 * Math.ceil((angle - anchor) / 360)
}

export function angleOffset(angle: number, anchor: number) {
  return ((angle - anchor + 180) % 360 + 360) % 360 - 180
}

export function samplePath(segment: Path, elapsed: number) {
  const { from, to, duration, startSpeed, endSpeed } = segment
  if (elapsed === duration) return { angle: to, speed: endSpeed }
  const t = elapsed / duration
  const span = to - from
  if (segment.profile === 'decelerate') {
    // Integrate (1 - t)^p * (1 + p*t). Its mean is 2/(p+2), so the
    // short approach can match both velocities without undershooting hero speed.
    const drop = startSpeed - endSpeed
    const mean = (span / duration - endSpeed) / drop
    const p = 2 / mean - 2
    const remaining = 1 - t
    const integral = mean - remaining ** (p + 1) * (t + mean * remaining)
    return {
      angle: from + elapsed * endSpeed + duration * drop * integral,
      speed: endSpeed + drop * remaining ** p * (1 + p * t),
    }
  }
  // Quintic Hermite interpolation matches velocity and zero acceleration at both ends.
  const start = startSpeed * duration
  const end = endSpeed * duration
  const a = 10 * span - 6 * start - 4 * end
  const b = -15 * span + 8 * start + 7 * end
  const c = 6 * span - 3 * start - 3 * end
  return {
    angle: from + t * (start + t * t * (a + t * (b + t * c))),
    speed: (start + t * t * (3 * a + t * (4 * b + t * 5 * c))) / duration,
  }
}

export function entranceApproach(from: number, to: number, startSpeed: number): Path {
  // Match the gate speed. Over long approaches the midpoint peaks near 18°/s.
  const distance = to - from
  const duration = distance / .0117 + Math.min(1, distance / 6) * 200
  return { from, to, duration, startSpeed, endSpeed: ENTRANCE_SPEED }
}
