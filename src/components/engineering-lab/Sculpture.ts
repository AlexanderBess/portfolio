import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Plane,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three'

export const STONE_WIDTH = 1.46
export const STONE_HEIGHT = 3.5
export const STONE_DEPTH = 1.22
export const IVORY = '#f0eee7'
export const BURNT_ORANGE = '#f58a53'

type Shape = [x: number, y: number, z: number, width: number, height: number, depth: number, tilt?: number]

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

export function makeSculpture(blockGeometry: BufferGeometry, blockMaterial: MeshStandardMaterial) {
  const root = new Group()
  const block = new Mesh(blockGeometry, blockMaterial)
  block.castShadow = true
  const marble = new MeshStandardMaterial({ color: IVORY, roughness: .8 })
  const rough = new MeshStandardMaterial({ color: '#d4cabc', roughness: .96, flatShading: true })
  const recess = new MeshStandardMaterial({ color: '#a99d8e', roughness: .85 })
  const sphere = new SphereGeometry(.5, 18, 12)
  const facet = new DodecahedronGeometry(.64)
  const cube = new BoxGeometry()
  const column = new CylinderGeometry(.5, .5, 1, 20)
  const bust = new Group()
  const remnants = new Group()
  const shell = new Group()

  function place(parent: Group, geometry: BufferGeometry, shape: Shape, material = marble) {
    const [x, y, z, width, height, depth, tilt = 0] = shape
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(width, height, depth)
    mesh.rotation.z = tilt
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }

  // The face, shoulders and plinth stay registered throughout the carving cycle.
  place(bust, cube, [0, .075, .02, .98, .15, .83])
  place(bust, column, [0, .22, .02, .88, .14, .73])
  place(bust, column, [0, .41, .02, .59, .34, .57])
  place(bust, column, [0, .59, .02, .80, .14, .73])
  place(bust, sphere, [0, .97, -.04, 1.02, .90, .72])
  place(bust, sphere, [-.365, 1.35, -.10, .65, .62, .71, -.36])
  place(bust, sphere, [.365, 1.35, -.10, .65, .62, .71, .36])
  place(bust, sphere, [0, 1.32, -.03, 1.12, .94, .80])
  place(bust, sphere, [0, 1.94, -.04, .39, .83, .43])
  place(bust, sphere, [0, 2.51, .01, .70, 1.08, .70])
  place(bust, sphere, [0, 2.88, -.10, .77, .65, .74])
  place(bust, sphere, [0, 2.39, .35, .17, .35, .30], marble).rotation.x = -.18
  place(bust, sphere, [0, 2.08, .16, .60, .54, .53])
  place(bust, sphere, [0, 2.13, .413, .24, .036, .025], recess)

  for (const side of [-1, 1]) {
    place(bust, sphere, [side * .34, 2.46, -.015, .16, .29, .21])
    place(bust, sphere, [side * .139, 2.55, .324, .18, .048, .046, side * -.12], recess)
    place(bust, sphere, [side * .139, 2.595, .327, .21, .061, .065, side * -.12])
    place(bust, sphere, [side * .096, 2.225, .39, .25, .086, .10, side * -.27])
  }

  const details = new Group()
  const random = seededRandom(61)
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * Math.PI * 2 + row * .25
      place(details, sphere, [
        Math.sin(angle) * (.31 - row * .065), 2.93 + row * .19 + random() * .08,
        -.10 + Math.cos(angle) * (.30 - row * .07), .20, .21, .20, angle,
      ])
    }
  }
  for (let i = -3; i <= 3; i++) {
    place(details, sphere, [i * .073, 2.015 + Math.abs(i) * .045, .33 - Math.abs(i) * .019, .13, .22, .16, i * .13])
  }
  for (let i = 0; i < 4; i++) {
    place(details, sphere, [-.19 + i * .10, 1.30 - i * .10, .342 - i * .02, .72 - i * .10, .10, .12, .64])
  }
  const brooch = place(details, column, [-.30, 1.42, .366, .19, .08, .19])
  brooch.rotation.x = Math.PI / 2
  bust.add(details)

  // Nested residual groups only subtract material as the shoulders and base emerge.
  place(shell, facet, [-.41, 1.03, -.12, .51, 1.68, .72, -.14], rough)
  place(shell, facet, [-.41, 1.48, .24, .51, 1.38, .58, .15], rough)
  place(shell, facet, [-.32, 1.97, -.20, .53, .90, .54, -.26], rough)
  place(shell, facet, [.20, .66, -.23, .77, 1.06, .50, .19], rough)
  place(remnants, facet, [-.41, .43, .29, .46, .58, .45, -.23], rough)
  place(remnants, facet, [.31, .39, -.22, .55, .54, .51, .28], rough)
  place(remnants, facet, [-.51, .91, .23, .29, .47, .39, .37], rough)

  const debris = new InstancedMesh(facet, rough, 50)
  const grain = new Object3D()
  const scatter = seededRandom(2026)
  for (let i = 0; i < debris.instanceMatrix.count; i++) {
    const angle = i * 2.39996 + scatter() * .36
    const radius = .83 + scatter() * 1.12
    const size = .040 + scatter() * (i < 16 ? .16 : .09)
    grain.position.set(Math.cos(angle) * radius, size * .26, Math.sin(angle) * radius * .85)
    grain.scale.set(size, size * .72, size * .92)
    grain.rotation.set(scatter() * Math.PI, scatter() * Math.PI, scatter() * Math.PI)
    grain.updateMatrix()
    debris.setMatrixAt(i, grain.matrix)
  }
  debris.instanceMatrix.needsUpdate = true
  debris.frustumCulled = false
  debris.castShadow = true

  const above = new Plane(new Vector3(0, 1, 0), 0)
  const below = new Plane(new Vector3(0, -1, 0), 0)
  const capMaterial = blockMaterial.clone()
  capMaterial.onBeforeCompile = blockMaterial.onBeforeCompile
  capMaterial.clippingPlanes = [above]
  const windowMaterial = new MeshBasicMaterial({
    color: BURNT_ORANGE, transparent: true, opacity: .16, depthWrite: false, clippingPlanes: [below],
  })
  const scanMaterial = new MeshStandardMaterial({
    color: '#ffc09c', emissive: '#ff661f', emissiveIntensity: .46, roughness: .86, clippingPlanes: [below],
  })
  const planeMaterial = new MeshBasicMaterial({
    color: '#f7935d', side: DoubleSide, transparent: true, opacity: .42, depthWrite: false,
  })
  const shadowMaterial = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const shadowBlock = new Mesh(blockGeometry, shadowMaterial)
  shadowBlock.castShadow = true
  const scan = new Group()
  const opaque = new Mesh(blockGeometry, capMaterial)
  const window = new Mesh(blockGeometry, windowMaterial)
  window.renderOrder = 2
  const inner = bust.clone()
  inner.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.material = scanMaterial
    object.castShadow = false
  })
  const sweep = new Mesh(new PlaneGeometry(STONE_WIDTH, STONE_DEPTH), planeMaterial)
  sweep.rotation.x = -Math.PI / 2
  sweep.renderOrder = 3
  scan.add(shadowBlock, opaque, window, inner, sweep)

  root.add(block, bust, shell, remnants, debris, scan)

  return {
    root, block, bust, shell, remnants, debris, scan, marble,
    setScanHeight(height: number) {
      above.constant = -height
      below.constant = height
      sweep.position.y = height
      sweep.visible = height < STONE_HEIGHT
    },
    dispose() {
      debris.dispose()
      for (const geometry of [blockGeometry, sphere, facet, cube, column, sweep.geometry]) geometry.dispose()
      const materials = [blockMaterial, marble, rough, recess, capMaterial, windowMaterial, scanMaterial, planeMaterial, shadowMaterial]
      for (const material of materials) material.dispose()
    },
  }
}
