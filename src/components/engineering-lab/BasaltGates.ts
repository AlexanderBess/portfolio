import { Group, MathUtils, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { STONE_DEPTH, STONE_HEIGHT, STONE_WIDTH } from './Sculpture'
import { angleOffset, GATES, type GateAnchor } from './spatialRoute'
import type { CameraPreset } from './stages'

const GATE_RADIUS = 7.42
const BOTTOM = -.12
const STONE_HALF_HEIGHT = STONE_HEIGHT / 2
const STONE_RADIUS = Math.hypot(STONE_WIDTH, STONE_DEPTH) / 2
const TARGET = new Vector3(0, STONE_HALF_HEIGHT, 0)
const UP = new Vector3(0, 1, 0)

function footprint({ halfWidth: w, depth: d }: GateAnchor) {
  // The bevels keep the rear silhouette clear of the canonical exit on wide viewports.
  return [[-w, 0], [w, 0], [w * .68, -d * .17], [w * .18, -d],
    [-w * .20, -d * .91], [-w * .70, -d * .21]]
}

interface Gate {
  anchor: GateAnchor
  outline: Vector3[]
  sin: number
  cos: number
}

export interface Cover {
  left: number
  right: number
  insurance: boolean
}

export class BasaltGates {
  readonly root = new Group()
  private readonly gates: Gate[] = GATES.map(anchor => {
    const angle = MathUtils.degToRad(anchor.angle)
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    // The approved GLB retains the same opaque face and footprint as the route.
    const pose = new Matrix4().makeRotationY(angle).setPosition(sin * GATE_RADIUS, 0, cos * GATE_RADIUS)
    const outline = footprint(anchor).map(([x, z]) => new Vector3(x, 0, z).applyMatrix4(pose))
    return { anchor, outline, sin, cos }
  })
  private readonly vector = new Vector3()
  private readonly ray = new Vector3()
  private readonly viewUp = new Vector3()

  fit(camera: PerspectiveCamera, pose: CameraPreset) {
    const azimuth = MathUtils.degToRad(MathUtils.euclideanModulo(pose.azimuth, 360))
    const elevation = MathUtils.degToRad(pose.elevation)
    const sin = Math.sin(elevation)
    const cos = Math.cos(elevation)
    const halfFov = Math.tan(MathUtils.degToRad(pose.fov / 2))
    const vertical = 1 / (halfFov * pose.framing)
    const horizontal = 1 / (halfFov * camera.aspect * .86)
    // Fit the original block at all angles and keep the lens outside the gates.
    const top = STONE_HALF_HEIGHT * Math.abs(sin + cos * vertical) + STONE_RADIUS * Math.abs(cos - sin * vertical)
    const bottom = STONE_HALF_HEIGHT * Math.abs(sin - cos * vertical) + STONE_RADIUS * Math.abs(cos + sin * vertical)
    const width = STONE_HALF_HEIGHT * Math.abs(sin) + STONE_RADIUS * Math.hypot(cos, horizontal)
    const distance = Math.max(top, bottom, width, (GATE_RADIUS + .30) / cos)
    this.vector.set(Math.sin(azimuth) * cos, sin, Math.cos(azimuth) * cos)
    camera.position.copy(TARGET).addScaledVector(this.vector, distance)
    camera.lookAt(TARGET)
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }

  fullCover(camera: PerspectiveCamera, anchor: GateAnchor) {
    const gate = this.gates.find(gate => gate.anchor === anchor)
    return !!gate && this.fillsFrustum(camera, gate)
  }

  private fillsFrustum(camera: PerspectiveCamera, { anchor, sin, cos }: Gate) {
    const { x, y, z } = camera.position
    const gap = x * sin + z * cos - GATE_RADIUS
    const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2))
    if (gap <= camera.near) return false
    // The front is a convex opaque quad. All four corner rays must hit its interior.
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const ray = this.ray.set(sx * tangent * camera.aspect, sy * tangent, -1).applyQuaternion(camera.quaternion)
        const depth = -gap / (ray.x * sin + ray.z * cos)
        if (depth <= camera.near) return false
        const height = y + depth * ray.y
        const lateral = (x + depth * ray.x) * cos - (z + depth * ray.z) * sin
        if (Math.abs(lateral) >= anchor.halfWidth - .005 || height <= BOTTOM + .005 || height >= anchor.height - .005) {
          return false
        }
      }
    }
    return true
  }

  projectCover(camera: PerspectiveCamera, azimuth: number): Cover {
    let left = 1
    let right = 1
    for (const gate of this.gates) {
      if (Math.abs(angleOffset(azimuth, gate.anchor.angle)) > 35) continue
      if (this.fillsFrustum(camera, gate)) return { left: 0, right: 1, insurance: false }
      let min = 1
      let max = 0
      this.viewUp.copy(UP).transformDirection(camera.matrixWorldInverse)
      for (const point of gate.outline) {
        const corner = this.vector.copy(point).applyMatrix4(camera.matrixWorldInverse)
        const height = -corner.y / this.viewUp.y
        const depth = -(corner.z + height * this.viewUp.z)
        if (depth <= camera.near) continue
        const x = MathUtils.clamp((corner.x * camera.projectionMatrix.elements[0] / depth + 1) / 2, 0, 1)
        min = Math.min(min, x)
        max = Math.max(max, x)
      }
      if (max - min > right - left) {
        left = min
        right = max
      }
    }
    return { left, right, insurance: false }
  }
}
