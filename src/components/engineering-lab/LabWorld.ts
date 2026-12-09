import {
  Color, Euler, Group, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D,
  ShaderMaterial, SphereGeometry, Vector3, BackSide,
  type BufferGeometry,
} from 'three'
import { finishBasalt } from './labMaterials'
import type { LabTextures } from './labTextures'

// All footprints are outside the 7.73-unit observer orbit and the gate ring.
const landmarks = [
  { angle: 195, distance: 12.7, width: .85, height: .88, yaw: 12, variant: 'Notched crown' },
  { angle: 209, distance: 16.4, width: .62, height: .72, yaw: -16, variant: 'Split shoulder' },
  { angle: 275, distance: 15.9, width: 1.12, height: .94, yaw: 34, variant: 'Notched crown' },
  { angle: 311, distance: 22.8, width: 1.27, height: 1.18, yaw: -19, variant: 'Split shoulder' },
  { angle: 40, distance: 14.1, width: .90, height: .75, yaw: -7, variant: 'Split shoulder' },
  { angle: 53, distance: 19.3, width: .76, height: .83, yaw: 22, variant: 'Notched crown' },
  { angle: 117, distance: 13.8, width: 1.06, height: .90, yaw: -25, variant: 'Split shoulder' },
  { angle: 141, distance: 25.6, width: 1.36, height: 1.09, yaw: 27, variant: 'Notched crown' },
]

const solarLobe = /* glsl */ `
  float labSolarLobe(float alignment) {
    return smoothstep(.06, .78, alignment);
  }
`

export class LabWorld {
  readonly root = new Group()
  private readonly stones: InstancedMesh<BufferGeometry, MeshStandardMaterial>[] = []
  private readonly stoneMaterial: MeshStandardMaterial
  private readonly air: Mesh<SphereGeometry, ShaderMaterial>

  constructor(model: Group, textures: Pick<LabTextures, 'basalt'>, solarDirection: Vector3) {
    const variants = ['Notched crown', 'Split shoulder'].map(name => {
      const mesh = model.children.find(object => object.userData.name === name)
      if (!(mesh instanceof Mesh)) throw new Error(`Missing basalt landmark: ${name}`)
      return { name, geometry: mesh.geometry }
    })
    const material = this.stoneMaterial = new MeshStandardMaterial({ color: '#343336' })
    const transform = new Object3D()
    const rotation = new Euler()
    for (const { name, geometry } of variants) {
      const placements = landmarks.filter(landmark => landmark.variant === name)
      // The loaded model owns the shared geometry and disposes it with the other GLBs.
      const stones = new InstancedMesh(geometry, material, placements.length)
      stones.name = name
      for (const [index, landmark] of placements.entries()) {
        const angle = MathUtils.degToRad(landmark.angle)
        transform.position.set(Math.sin(angle) * landmark.distance, 0, Math.cos(angle) * landmark.distance)
        transform.scale.set(landmark.width, landmark.height, landmark.width * 1.65)
        rotation.set(0, angle + MathUtils.degToRad(landmark.yaw), 0)
        transform.quaternion.setFromEuler(rotation)
        transform.updateMatrix()
        stones.setMatrixAt(index, transform.matrix)
      }
      stones.computeBoundingSphere()
      this.root.add(stones)
      this.stones.push(stones)
    }
    finishBasalt(this.root, textures, true)
    const compile = material.onBeforeCompile.bind(material)
    const key = material.customProgramCacheKey()
    const solarAzimuth = solarDirection.clone().setY(0).normalize()
    // Three applies fog after output color-space conversion.
    const warmHaze = new Color('#492b1d').convertLinearToSRGB()
    // Keep the existing gate fog intact. The farther landmarks recede on their own scale.
    material.customProgramCacheKey = () => `${key}:distant`
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.labSolarAzimuth = { value: solarAzimuth }
      shader.uniforms.labWarmHaze = { value: warmHaze }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 labSolarAzimuth;
          uniform vec3 labWarmHaze;
          ${solarLobe}
        `)
        .replace('#include <fog_fragment>', `
          float hazeDepth = vFogDepth * .63;
          float haze = 1.0 - exp(-fogDensity * fogDensity * hazeDepth * hazeDepth);
          vec3 sunView = mat3(viewMatrix) * labSolarAzimuth;
          float solar = labSolarLobe(dot(normalize(-vViewPosition), sunView));
          vec3 airColor = mix(fogColor, labWarmHaze, .44 * solar);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor, haze);
        `)
    }

    // A broad world-fixed solar lobe behind the basalt and ground, with open alpha to the page.
    this.air = new Mesh(new SphereGeometry(76, 12, 8), new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        solarDirection: { value: solarAzimuth },
        solarColor: { value: new Color('#955c40') },
      },
      vertexShader: `varying vec3 field;
        void main() { field = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec3 field;
        uniform vec3 solarDirection;
        uniform vec3 solarColor;
        ${solarLobe}
        void main() {
          vec3 direction = normalize(field);
          float light = labSolarLobe(dot(direction, solarDirection));
          float horizon = smoothstep(-0.16, -0.02, direction.y) * (1.0 - smoothstep(0.025, 0.29, direction.y));
          gl_FragColor = vec4(solarColor, .21 * horizon * light);
          #include <colorspace_fragment>
        }`,
    }))
    this.air.name = 'Far solar atmosphere'
    this.air.renderOrder = -1
    this.root.name = 'Stationary Lab environment'
    this.root.add(this.air)
  }

  dispose() {
    for (const stones of this.stones) stones.dispose()
    this.stoneMaterial.dispose()
    this.air.geometry.dispose()
    this.air.material.dispose()
  }
}
