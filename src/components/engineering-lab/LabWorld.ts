import {
  Color, Euler, Group, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D,
  ShaderMaterial, SphereGeometry, Vector3, BackSide,
  type BufferGeometry,
} from 'three'
import { finishBasalt } from './labMaterials'
import type { LabTextures } from './labTextures'

// All footprints are outside the 7.73-unit observer orbit and the gate ring.
const landmarks = [
  { angle: 195, distance: 12.7, width: .85, height: .88, yaw: 12 },
  { angle: 209, distance: 16.4, width: .62, height: .72, yaw: -16 },
  { angle: 275, distance: 15.9, width: 1.12, height: .94, yaw: 34 },
  { angle: 311, distance: 22.8, width: 1.27, height: 1.18, yaw: -19 },
  { angle: 40, distance: 14.1, width: .90, height: .75, yaw: -7 },
  { angle: 53, distance: 19.3, width: .76, height: .83, yaw: 22 },
  { angle: 117, distance: 13.8, width: 1.06, height: .90, yaw: -25 },
  { angle: 141, distance: 25.6, width: 1.36, height: 1.09, yaw: 27 },
]

export class LabWorld {
  readonly root = new Group()
  private readonly stones: InstancedMesh<BufferGeometry, MeshStandardMaterial>
  private readonly air: Mesh<SphereGeometry, ShaderMaterial>

  constructor(gates: Group, textures: Pick<LabTextures, 'basalt'>, solarDirection: Vector3) {
    const faces: Mesh[] = []
    gates.children[0]?.traverse(object => { if (object instanceof Mesh) faces.push(object) })
    const shared = faces[0]?.geometry
    if (!shared || faces.some(({ geometry }) => !geometry.index ||
      geometry.getAttribute('position') !== shared.getAttribute('position') ||
      geometry.getAttribute('normal') !== shared.getAttribute('normal'))) {
      throw new Error('The basalt faces must share indexed vertices')
    }
    // The approved gate primitives share vertex accessors. Join their index lists
    // for a single distant material and one instanced draw without touching the gate.
    const silhouette = shared.clone().setIndex(faces.flatMap(({ geometry }) => Array.from(geometry.index!.array)))

    const material = new MeshStandardMaterial({ color: '#33302e' })
    this.stones = new InstancedMesh(silhouette, material, landmarks.length)
    this.stones.name = 'Distant basalt'
    const transform = new Object3D()
    const rotation = new Euler()
    for (const [index, landmark] of landmarks.entries()) {
      const angle = MathUtils.degToRad(landmark.angle)
      transform.position.set(Math.sin(angle) * landmark.distance, 0, Math.cos(angle) * landmark.distance)
      transform.scale.set(landmark.width, landmark.height, landmark.width * 1.65)
      rotation.set(0, angle + MathUtils.degToRad(landmark.yaw), 0)
      transform.quaternion.setFromEuler(rotation)
      transform.updateMatrix()
      this.stones.setMatrixAt(index, transform.matrix)
    }
    this.stones.computeBoundingSphere()
    this.root.add(this.stones)
    finishBasalt(this.root, textures)
    const compile = material.onBeforeCompile.bind(material)
    const key = material.customProgramCacheKey()
    // Keep the existing gate fog intact. The farther landmarks recede on their own scale.
    material.customProgramCacheKey = () => `${key}:distant`
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
        float hazeDepth = vFogDepth * 0.59;
        float haze = 1.0 - exp(-fogDensity * fogDensity * hazeDepth * hazeDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
      `)
    }

    // A broad world-fixed solar lobe behind the basalt and ground, with open alpha to the page.
    this.air = new Mesh(new SphereGeometry(76, 12, 8), new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        solarDirection: { value: solarDirection.clone().setY(.13 * solarDirection.length()).normalize() },
        solarColor: { value: new Color('#ad8466') },
      },
      vertexShader: `varying vec3 field;
        void main() { field = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 field;
        uniform vec3 solarDirection;
        uniform vec3 solarColor;
        void main() {
          vec3 direction = normalize(field);
          float light = smoothstep(0.18, 0.98, dot(direction, solarDirection));
          float horizon = smoothstep(-0.16, -0.02, direction.y) * (1.0 - smoothstep(0.025, 0.29, direction.y));
          gl_FragColor = vec4(solarColor, 0.17 * horizon * light);
          #include <colorspace_fragment>
        }`,
    }))
    this.air.name = 'Far solar atmosphere'
    this.air.renderOrder = -1
    this.root.name = 'Stationary Lab environment'
    this.root.add(this.air)
  }

  dispose() {
    this.stones.dispose()
    this.stones.geometry.dispose()
    this.stones.material.dispose()
    this.air.geometry.dispose()
    this.air.material.dispose()
  }
}
