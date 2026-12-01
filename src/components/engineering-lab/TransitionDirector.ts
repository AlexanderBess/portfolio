import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { seededRandom, STONE_DEPTH, STONE_HEIGHT, STONE_WIDTH } from './Sculpture'
import { STAGES, type CameraPreset, type StageId } from './stages'

const DURATION = 1600
const COVER_AT = 700
const COMMIT_AT = 800
const REVEAL_AT = 900
const ORBIT_PERIOD = 14000
const ORBIT_AMPLITUDE = 8
const ORBIT_SPEED = ORBIT_AMPLITUDE * 2 * Math.PI / ORBIT_PERIOD
const WALL_RADIUS = 6.75
const WALL_DEPTH = .32
const WALL_BOTTOM = -1
const WALL_TOP = 8
const WALL_MARGIN = 26
const COVER_MARGIN = 25
const TARGET = new Vector3(0, STONE_HEIGHT / 2, 0)
const UP = new Vector3(0, 1, 0)
const CORNERS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z =>
  new Vector3(x * STONE_WIDTH / 2, y * STONE_HEIGHT / 2, z * STONE_DEPTH / 2),
)))
const SCREEN_CORNERS = [-1, 1].flatMap(y => [-1, 1].map(x => [x, y]))

interface Flight {
  from: CameraPreset
  to: CameraPreset
  startSpeed: number
  endSpeed: number
  wallStart: number
  wallEnd: number
  sweepHalfAngle: number
  targetStage: StageId
  elapsed: number
  instant: boolean
  domReady: boolean
  rendered: boolean
}

function makeBasalt() {
  const size = 256
  const random = seededRandom(181)
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const strata = Math.abs(Math.sin(.10 * x + .28 * y + Math.sin(.11 * y))) < .09 ? -6 : 0
      const tone = 32 + strata + 5 * Math.sin(x * .048 - y * .02) + 7 * random()
      pixels.set([tone + 4, tone + 2, tone, 255], i)
    }
  }
  const texture = new DataTexture(pixels, size, size)
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.wrapS = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  const wall = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ map: texture, fog: false }))
  wall.visible = false
  return wall
}

function makeWall(start: number, end: number) {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const segments = 128
  const point = (angle: number, radius: number, height: number) =>
    [Math.sin(angle) * radius, height, Math.cos(angle) * radius]
  function face(a: number, b: number, r1: number, r2: number, u1: number, u2: number) {
    const index = positions.length / 3
    positions.push(
      ...point(a, r1, WALL_BOTTOM), ...point(b, r2, WALL_BOTTOM),
      ...point(b, r2, WALL_TOP), ...point(a, r1, WALL_TOP),
    )
    uvs.push(u1, 0, u2, 0, u2, 1, u1, 1)
    indices.push(index, index + 1, index + 2, index, index + 2, index + 3)
  }

  const first = MathUtils.degToRad(start)
  const last = MathUtils.degToRad(end)
  const inner = WALL_RADIUS - WALL_DEPTH
  const tiles = (last - first) * WALL_RADIUS / 2.5
  for (let i = 0; i < segments; i++) {
    const a = MathUtils.lerp(first, last, i / segments)
    const b = MathUtils.lerp(first, last, (i + 1) / segments)
    face(a, b, WALL_RADIUS, WALL_RADIUS, tiles * i / segments, tiles * (i + 1) / segments)
  }
  face(first, first, inner, WALL_RADIUS, -.1, 0)
  face(last, last, WALL_RADIUS, inner, tiles, tiles + .1)
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    .setIndex(indices)
}

function angleSegment(time: number, duration: number, start: number, end: number, startSpeed: number, endSpeed: number) {
  const t = time / duration
  // Cubic Hermite preserves angular velocity at the joins. Tangents are in degrees/ms.
  return start + t * (t * (3 - 2 * t) * (end - start) +
    duration * (1 - t) * ((1 - t) * startSpeed - t * endSpeed))
}

function travelAngle(flight: Flight) {
  const { elapsed, from, to, startSpeed, endSpeed, wallStart, wallEnd, sweepHalfAngle } = flight
  const start = from.azimuth
  const end = to.azimuth
  const approach = MathUtils.lerp(start, wallStart, .55)
  const departure = MathUtils.lerp(end, wallEnd, .55)
  const coveredFrom = wallStart + COVER_MARGIN
  const coveredTo = wallEnd - COVER_MARGIN
  const sweepSpeed = 2 * sweepHalfAngle / 220
  // Ease through each projected edge before accelerating under full cover.
  // Portrait frusta need a slower angular pass to give the wipe time to read.
  if (elapsed <= 300) return angleSegment(elapsed, 300, start, approach, startSpeed, .08)
  if (elapsed <= 400) return angleSegment(elapsed - 300, 100, approach, wallStart - sweepHalfAngle, .08, sweepSpeed)
  if (elapsed <= 620) return wallStart - sweepHalfAngle + (elapsed - 400) * sweepSpeed
  if (elapsed <= COVER_AT) return angleSegment(elapsed - 620, 80, wallStart + sweepHalfAngle, coveredFrom, sweepSpeed, .09)
  if (elapsed <= REVEAL_AT) return angleSegment(elapsed - COVER_AT, 200, coveredFrom, coveredTo, .09, .09)
  if (elapsed <= 980) return angleSegment(elapsed - REVEAL_AT, 80, coveredTo, wallEnd - sweepHalfAngle, .09, sweepSpeed)
  if (elapsed <= 1200) return wallEnd - sweepHalfAngle + (elapsed - 980) * sweepSpeed
  if (elapsed <= 1300) return angleSegment(elapsed - 1200, 100, wallEnd + sweepHalfAngle, departure, sweepSpeed, .08)
  return angleSegment(elapsed - 1300, 300, departure, end, .08, endSpeed)
}

export class TransitionDirector {
  readonly basalt = makeBasalt()
  currentStage: StageId = 'concept'
  stageElapsed = 0
  private flight?: Flight
  private orbitElapsed = 0
  private orbitBase: CameraPreset = STAGES.concept.camera
  private readonly inverse = new Quaternion()
  private readonly sample = new Vector3()
  private readonly ray = new Vector3()
  private readonly edgePoint = new Vector3()
  private readonly viewUp = new Vector3()

  get targetStage() {
    return this.flight?.targetStage
  }

  get hasIdleOrbit() {
    return this.currentStage !== 'delivery'
  }

  request(stage: StageId, instant: boolean, aspect: number) {
    if (this.flight || stage === this.currentStage) return false
    const from = this.orbitPose()
    const preset = STAGES[stage].camera
    const turn = MathUtils.euclideanModulo(preset.azimuth - from.azimuth + 180, 360) - 180
    // The frontal shots share one opening in a stationary basalt arc. Complete
    // the turn through the covered side, even when the next shot is close by.
    const to = { ...preset, azimuth: from.azimuth + 360 + turn }
    const wallStart = from.azimuth + Math.max(0, turn) + WALL_MARGIN
    const wallEnd = to.azimuth - Math.max(0, turn) - WALL_MARGIN
    this.flight = {
      from,
      to,
      startSpeed: this.hasIdleOrbit ? Math.max(0, ORBIT_SPEED * Math.cos(this.orbitPhase())) : 0,
      endSpeed: stage === 'delivery' ? 0 : ORBIT_SPEED,
      wallStart,
      wallEnd,
      sweepHalfAngle: MathUtils.clamp(aspect * 2.1, 1.25, 7),
      targetStage: stage,
      elapsed: 0,
      instant,
      domReady: false,
      rendered: false,
    }
    if (!instant) {
      this.basalt.geometry.dispose()
      this.basalt.geometry = makeWall(wallStart, wallEnd)
    }
    return true
  }

  advance(delta: number, reduced: boolean) {
    const flight = this.flight
    if (!flight) {
      this.stageElapsed += delta
      if (!reduced && this.hasIdleOrbit) this.orbitElapsed += delta
      return
    }

    if (reduced) flight.instant = true
    const canReveal = flight.domReady && flight.rendered
    flight.elapsed = flight.instant
      ? (canReveal ? DURATION : COMMIT_AT)
      : Math.min(flight.elapsed + delta, canReveal ? DURATION : REVEAL_AT)
  }

  shouldCommit() {
    return !!this.flight && this.flight.elapsed >= COMMIT_AT && this.currentStage !== this.flight.targetStage
  }

  commit() {
    const flight = this.flight!
    this.currentStage = flight.targetStage
    this.stageElapsed = 0
    return () => { flight.domReady = true }
  }

  didRender() {
    const flight = this.flight
    if (!flight || flight.targetStage !== this.currentStage) return false
    flight.rendered = true
    if (flight.elapsed < DURATION || !flight.domReady) return false
    this.settle(flight)
    return true
  }

  abort() {
    const flight = this.flight
    if (flight?.targetStage === this.currentStage) this.settle(flight)
    this.flight = undefined
    this.basalt.visible = false
  }

  private settle(flight: Flight) {
    if (!flight.instant || flight.targetStage === 'delivery') {
      this.orbitBase = flight.to
      this.orbitElapsed = 0
    }
    this.flight = undefined
    this.basalt.visible = false
  }

  positionCamera(camera: PerspectiveCamera) {
    const flight = this.flight
    if (!flight || flight.instant) {
      this.basalt.visible = false
      const pose = flight?.targetStage === 'delivery' ? flight.to : flight?.from ?? this.orbitPose()
      this.fit(camera, pose)
      return { left: 1, right: 1, insurance: false }
    }

    this.basalt.visible = true
    const mix = MathUtils.smootherstep(flight.elapsed, COVER_AT, REVEAL_AT)
    const azimuth = travelAngle(flight)
    this.fit(camera, {
      azimuth,
      elevation: MathUtils.lerp(flight.from.elevation, flight.to.elevation, mix),
      fov: MathUtils.lerp(flight.from.fov, flight.to.fov, mix),
      framing: MathUtils.lerp(flight.from.framing, flight.to.framing, mix),
    })
    if (this.fillsFrustum(camera, azimuth, flight.wallStart, flight.wallEnd)) {
      return { left: 0, right: 1, insurance: false }
    }
    if (flight.elapsed >= COVER_AT && flight.elapsed <= REVEAL_AT) {
      return { left: 0, right: 1, insurance: true }
    }

    // Entry masks from its leading edge to the right. Exit masks from the
    // left to the trailing edge, so the freshly committed copy opens at right.
    const entering = flight.elapsed < COVER_AT
    const edge = this.projectEdge(camera, entering ? flight.wallStart : flight.wallEnd, entering)
    return entering ? { left: edge, right: 1, insurance: false } : { left: 0, right: edge, insurance: false }
  }

  private fillsFrustum(camera: PerspectiveCamera, azimuth: number, start: number, end: number) {
    const { x, y, z } = camera.position
    const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2))
    const c = x * x + z * z - WALL_RADIUS * WALL_RADIUS
    return SCREEN_CORNERS.every(([sx, sy]) => {
      const ray = this.ray.set(sx * tangent * camera.aspect, sy * tangent, -1).applyQuaternion(camera.quaternion)
      const a = ray.x * ray.x + ray.z * ray.z
      const b = x * ray.x + z * ray.z
      const discriminant = b * b - a * c
      if (discriminant < 0) return false
      const t = (-b - Math.sqrt(discriminant)) / a
      if (t <= camera.near) return false
      const height = y + t * ray.y
      const angle = MathUtils.radToDeg(Math.atan2(x + t * ray.x, z + t * ray.z))
      const unwrapped = azimuth + MathUtils.euclideanModulo(angle - azimuth + 180, 360) - 180
      return height > WALL_BOTTOM && height < WALL_TOP && unwrapped > start + .2 && unwrapped < end - .2
    })
  }

  private projectEdge(camera: PerspectiveCamera, azimuth: number, entering: boolean) {
    const angle = MathUtils.degToRad(azimuth)
    this.viewUp.copy(UP).applyQuaternion(this.inverse)
    let edge = entering ? 1 : 0
    for (const radius of [WALL_RADIUS, WALL_RADIUS - WALL_DEPTH]) {
      const point = this.edgePoint.set(radius * Math.sin(angle), 0, radius * Math.cos(angle))
        .applyMatrix4(camera.matrixWorldInverse)
      // Evaluate the vertical edge where it crosses the horizontal centerline.
      const depth = -(point.z - point.y * this.viewUp.z / this.viewUp.y)
      if (depth <= camera.near) continue
      const fraction = (point.x * camera.projectionMatrix.elements[0] / depth + 1) / 2
      edge = entering ? Math.min(edge, fraction) : Math.max(edge, fraction)
    }
    return MathUtils.clamp(edge, 0, 1)
  }

  private orbitPhase() {
    return this.orbitElapsed / ORBIT_PERIOD * Math.PI * 2
  }

  private orbitPose(): CameraPreset {
    if (!this.hasIdleOrbit) return this.orbitBase
    const phase = this.orbitPhase()
    return {
      ...this.orbitBase,
      azimuth: this.orbitBase.azimuth + ORBIT_AMPLITUDE * Math.sin(phase),
      elevation: this.orbitBase.elevation + .65 * Math.sin(phase * 2),
    }
  }

  private fit(camera: PerspectiveCamera, pose: CameraPreset) {
    const azimuth = MathUtils.degToRad(pose.azimuth)
    const elevation = MathUtils.degToRad(pose.elevation)
    this.sample.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
    camera.position.copy(TARGET).add(this.sample)
    camera.lookAt(TARGET)
    this.inverse.copy(camera.quaternion).invert()
    const halfFov = Math.tan(MathUtils.degToRad(pose.fov / 2))
    let distance = (WALL_RADIUS + .42) / Math.cos(elevation)
    for (const corner of CORNERS) {
      this.sample.copy(corner).applyQuaternion(this.inverse)
      const width = Math.abs(this.sample.x) / (halfFov * camera.aspect * .86)
      const height = Math.abs(this.sample.y) / (halfFov * pose.framing)
      distance = Math.max(distance, this.sample.z + Math.max(width, height))
    }
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(TARGET)
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }

  dispose() {
    this.basalt.geometry.dispose()
    this.basalt.material.map?.dispose()
    this.basalt.material.dispose()
  }
}
