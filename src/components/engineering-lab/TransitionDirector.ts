import { MathUtils, PerspectiveCamera } from 'three'
import type { BasaltGates, Cover } from './BasaltGates'
import {
  angleOffset, ENTRANCE_GATE, ENTRANCE_SPEED, entranceApproach, forwardAnchor, FREE_SPEED,
  GATE_HALF_ARC, GATES, ROUTE, samplePath, type GateAnchor, type Path,
} from './spatialRoute'
import { STAGES, type StageId } from './stages'

const RESUME_MS = 360
const COMMIT_LEAD_MS = 85
const BASE_CAMERA = STAGES.concept.camera
const HERO_CAMERA = STAGES.delivery.camera

interface StageSwap {
  target: StageId
  committed: boolean
  domReady: boolean
  rendered: boolean
}

interface Entrance {
  gate: GateAnchor
  center: number
  phase: 'approach' | 'source' | 'aligned' | 'exit'
  path: Path
  elapsed: number
  rendered: boolean
  finishThrough?: number
}

function newSwap(target: StageId): StageSwap {
  return { target, committed: false, domReady: false, rendered: false }
}

// Integral of smoothstep on [0,1], extended at constant speed after recovery.
function resumedClock(time: number) {
  const t = Math.min(1, time / RESUME_MS)
  return RESUME_MS * t ** 3 * (1 - .5 * t) + Math.max(0, time - RESUME_MS)
}

export class TransitionDirector {
  currentStage: StageId = 'concept'
  stageElapsed = 0
  private angle = BASE_CAMERA.azimuth
  private speed = 0
  private index?: number
  private lap = 0
  private elapsed = 0
  private ramp = RESUME_MS
  private crossing?: StageSwap
  private staticSwap?: StageSwap
  private entrance?: Entrance
  private readonly probe = new PerspectiveCamera()

  constructor(private readonly basalt: BasaltGates) {}

  get wiping() {
    const entrance = this.entrance
    return !!this.crossing || !!entrance &&
      (entrance.phase !== 'approach' || this.angle >= entrance.center - GATE_HALF_ARC ||
        this.angle < (entrance.finishThrough ?? -Infinity))
  }

  get staticPending() {
    return !!this.staticSwap
  }

  get targetStage() {
    return (this.staticSwap ?? this.crossing)?.target
  }

  begin(camera: PerspectiveCamera) {
    if (this.entrance || this.index !== undefined) return
    const covered = GATES.find(gate => this.basalt.fullCover(camera, gate))
    const upcoming = GATES.map(gate => ({
      gate,
      center: forwardAnchor(this.angle + .000001, gate.angle),
    })).sort((a, b) => a.center - b.center)[0]
    const gate = covered ?? upcoming.gate
    const center = covered ? this.angle - angleOffset(this.angle, gate.angle) : upcoming.center
    this.entrance = {
      gate, center, phase: covered ? 'source' : 'approach',
      path: entranceApproach(this.angle, Math.max(this.angle, center), this.speed),
      elapsed: 0, rendered: false,
    }
    this.ramp = RESUME_MS
  }

  pauseMotion() {
    if (!this.wiping) this.ramp = 0
  }

  advance(delta: number, playing: boolean, idle: boolean) {
    if (this.staticSwap) return
    if (!this.entrance && this.index === undefined) {
      if (idle) {
        this.speed = FREE_SPEED
        this.angle += delta * this.speed
      }
      return
    }

    const segment = this.index === undefined ? undefined : ROUTE[this.index]
    if (segment?.gate && this.elapsed === segment.duration / 2 &&
        (!this.crossing?.domReady || !this.crossing.rendered)) {
      this.ramp = 0
      return
    }
    if ((playing || this.wiping) && this.ramp < RESUME_MS) {
      const eased = resumedClock(this.ramp + delta) - resumedClock(this.ramp)
      this.ramp = Math.min(RESUME_MS, this.ramp + delta)
      delta = eased
    }
    while (delta > 0 && (playing || this.wiping)) {
      delta = this.entrance ? this.advanceEntrance(delta, this.entrance) : this.advanceRoute(delta)
    }
    if (!playing) this.pauseMotion()
  }

  private advanceRoute(delta: number) {
    const index = this.index!
    const segment = ROUTE[index]
    let limit = segment.duration
    if (segment.gate) {
      const swap = this.crossing ??= newSwap(segment.stage)
      if (!swap.domReady || !swap.rendered) limit /= 2
    }
    const used = Math.min(delta, limit - this.elapsed)
    if (used <= 0) return 0
    this.elapsed += used
    const sample = samplePath(segment, this.elapsed)
    this.angle = sample.angle + this.lap
    this.speed = sample.speed
    if (!segment.gate) this.stageElapsed += used
    if (this.elapsed < segment.duration) return 0
    this.index = (index + 1) % ROUTE.length
    if (!this.index) this.lap += 360
    this.elapsed = 0
    this.crossing = undefined
    return delta - used
  }

  private advanceEntrance(delta: number, entrance: Entrance) {
    if (entrance.phase === 'source' || entrance.phase === 'aligned') return 0
    const { path } = entrance
    const used = Math.min(delta, path.duration - entrance.elapsed)
    entrance.elapsed += used
    const sample = samplePath(path, entrance.elapsed)
    this.angle = sample.angle
    this.speed = sample.speed
    if (entrance.elapsed < path.duration) return 0
    if (entrance.phase === 'approach') {
      entrance.phase = 'source'
      entrance.rendered = false
      return 0
    }
    this.lap = entrance.center - ENTRANCE_GATE.angle
    this.index = 0
    this.elapsed = 0
    this.stageElapsed = 0
    this.entrance = undefined
    return delta - used
  }

  positionCamera(camera: PerspectiveCamera): Cover {
    if (this.staticSwap && !this.staticSwap.committed) this.placeStaticStage(this.staticSwap.target)
    this.fit(camera, this.angle)
    const entrance = this.entrance
    if (entrance?.phase === 'source' && entrance.rendered) this.alignEntrance(camera, entrance)
    if (entrance?.phase === 'aligned') {
      if (!this.basalt.fullCover(camera, ENTRANCE_GATE)) throw new Error('Entrance gate lost coverage')
      if (entrance.rendered) this.startEntranceExit(entrance)
    }
    const segment = this.index === undefined ? undefined : ROUTE[this.index]
    if (segment?.gate && this.crossing) {
      const waiting = this.crossing.committed && (!this.crossing.domReady || !this.crossing.rendered)
      const atCenter = this.elapsed === segment.duration / 2
      if ((waiting || atCenter) && !this.basalt.fullCover(camera, segment.gate)) {
        if (atCenter) throw new Error(`${segment.gate.id} cannot cover the exhibit at its commit point`)
        // A resize before DOM acknowledgment can uncover a flip that already committed.
        return { left: 0, right: 1, insurance: true }
      }
    }
    return this.basalt.projectCover(camera, this.angle)
  }

  private alignEntrance(camera: PerspectiveCamera, entrance: Entrance) {
    if (entrance.gate === ENTRANCE_GATE) {
      if (!this.basalt.fullCover(camera, ENTRANCE_GATE)) throw new Error('Entrance gate cannot cover the exhibit')
      this.startEntranceExit(entrance)
      return
    }
    const offset = this.angle - entrance.center
    const center = forwardAnchor(this.angle, ENTRANCE_GATE.angle)
    this.probe.aspect = camera.aspect
    this.probe.near = camera.near
    this.probe.far = camera.far
    this.probe.updateProjectionMatrix()
    this.fit(this.probe, center + offset)
    if (!this.basalt.fullCover(camera, entrance.gate) || !this.basalt.fullCover(this.probe, ENTRANCE_GATE)) {
      entrance.finishThrough = entrance.center + GATE_HALF_ARC
      entrance.gate = ENTRANCE_GATE
      entrance.center = center
      entrance.path = entranceApproach(this.angle, center, this.speed)
      entrance.elapsed = 0
      entrance.phase = 'approach'
      return
    }
    entrance.center = center
    entrance.phase = 'aligned'
    entrance.rendered = false
    this.angle = center + offset
    this.fit(camera, this.angle)
  }

  private startEntranceExit(entrance: Entrance) {
    const end = entrance.center + GATE_HALF_ARC
    entrance.path = {
      from: this.angle, to: end, duration: (end - this.angle) / ((this.speed + ENTRANCE_SPEED) / 2),
      startSpeed: this.speed, endSpeed: ENTRANCE_SPEED,
    }
    entrance.elapsed = 0
    entrance.phase = 'exit'
  }

  takeCommit(camera: PerspectiveCamera) {
    const swap = this.staticSwap ?? this.crossing
    if (!swap || swap.committed || swap.target === this.currentStage) return
    if (!this.staticSwap) {
      const segment = ROUTE[this.index!]
      if (!segment.gate || this.elapsed < segment.duration / 2 - COMMIT_LEAD_MS ||
          !this.basalt.fullCover(camera, segment.gate)) return
    }
    swap.committed = true
    this.currentStage = swap.target
    this.stageElapsed = this.staticSwap ? this.elapsed : 0
    return { stage: swap.target, acknowledge: () => { swap.domReady = true } }
  }

  didRender() {
    if (this.entrance) this.entrance.rendered = true
    const swap = this.staticSwap ?? this.crossing
    if (!swap?.committed) return false
    swap.rendered = true
    if (!this.staticSwap || !swap.domReady) return false
    this.staticSwap = undefined
    return true
  }

  freezeForStatic(camera: PerspectiveCamera, reduced: boolean) {
    const { left, right } = this.basalt.projectCover(camera, this.angle)
    if (reduced || this.wiping || left < right || (this.staticSwap && !this.staticSwap.committed)) {
      if (this.index === undefined && !this.entrance) {
        // Preserve Adaptive Entrance eligibility before the visitor has started.
        this.angle = reduced ? samplePath(ROUTE[0], ROUTE[0].duration / 2).angle : BASE_CAMERA.azimuth
      } else {
        this.placeStaticStage(this.currentStage)
      }
    }
    this.staticSwap = undefined
    this.speed = 0
    this.ramp = 0
  }

  requestStatic(stage: StageId) {
    if (this.targetStage || stage === this.currentStage) return false
    this.staticSwap = newSwap(stage)
    return true
  }

  acceptFallbackStage(stage: StageId) {
    this.placeStaticStage(stage)
    this.currentStage = stage
    this.stageElapsed = this.elapsed
  }

  private placeStaticStage(stage: StageId) {
    const index = ROUTE.findIndex(segment => !segment.gate && segment.stage === stage)
    const segment = ROUTE[index]
    this.index = index
    // The living shot travels at a constant rate. Static Delivery parks at 30°
    // and resumes from that same point in the shot.
    this.elapsed = stage === 'delivery'
      ? (forwardAnchor(segment.from, HERO_CAMERA.azimuth) - segment.from) / segment.startSpeed
      : segment.duration / 2
    const angle = samplePath(segment, this.elapsed).angle
    this.angle = angle + 360 * Math.floor((this.angle - angle + 180) / 360)
    this.lap = this.angle - angle
    this.entrance = undefined
    this.crossing = undefined
    this.speed = 0
    this.ramp = 0
  }

  private fit(camera: PerspectiveCamera, azimuth: number) {
    const segment = this.index === undefined ? undefined : ROUTE[this.index]
    let hero = 0
    if (segment?.camera === 'to-hero') {
      hero = MathUtils.smootherstep(azimuth - this.lap, segment.from, segment.to)
    } else if (segment?.camera === 'from-hero') {
      hero = 1 - MathUtils.smootherstep(azimuth - this.lap, segment.from, segment.to)
    } else if (segment?.camera === 'hero') {
      hero = 1
    }
    this.basalt.fit(camera, {
      azimuth,
      elevation: MathUtils.lerp(BASE_CAMERA.elevation, HERO_CAMERA.elevation, hero),
      fov: MathUtils.lerp(BASE_CAMERA.fov, HERO_CAMERA.fov, hero),
      framing: MathUtils.lerp(BASE_CAMERA.framing, HERO_CAMERA.framing, hero),
    })
  }
}
