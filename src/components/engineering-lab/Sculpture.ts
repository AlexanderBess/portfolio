import {
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Plane,
  PlaneGeometry,
  Vector3,
} from 'three'
import { type loadLabModels } from './labModels'
import { STAGES, type StageId } from './stages'

export const STONE_WIDTH = 1.46
export const STONE_HEIGHT = 3.5
export const STONE_DEPTH = 1.22
export const BURNT_ORANGE = '#f58a53'

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

function makeFragments(model: Group) {
  const root = new Group()
  model.updateMatrixWorld(true)
  const variantCount = model.children.length
  const maxCount = STAGES.refinement.debris
  const capacity = Math.ceil(maxCount / variantCount)
  const variants = model.children.map(variant => {
    const primitives: { instances: InstancedMesh; transform: Matrix4 }[] = []
    variant.traverse(object => {
      if (!(object instanceof Mesh)) return
      const instances = new InstancedMesh(object.geometry, object.material, capacity)
      instances.name = variant.name
      instances.castShadow = true
      root.add(instances)
      primitives.push({ instances, transform: object.matrixWorld })
    })
    return primitives
  })

  const grain = new Object3D()
  const scatter = seededRandom(2026)
  const matrix = new Matrix4()
  for (let index = 0; index < maxCount; index++) {
    const angle = index * 2.39996 + scatter() * .36
    const radius = .96 + scatter() * .99
    grain.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius * .85)
    grain.rotation.y = scatter() * 2 * Math.PI
    grain.scale.setScalar(.8 + scatter() * .4)
    grain.updateMatrix()
    for (const { instances, transform } of variants[index % variantCount]) {
      instances.setMatrixAt(Math.floor(index / variantCount), matrix.multiplyMatrices(grain.matrix, transform))
    }
  }
  return {
    root,
    setCount(count: number) {
      root.visible = count > 0
      variants.forEach((primitives, index) => {
        const countForVariant = Math.ceil((count - index) / variantCount)
        for (const { instances } of primitives) {
          instances.count = countForVariant
          instances.visible = countForVariant > 0
          if (instances.visible) instances.computeBoundingSphere()
        }
      })
    },
    dispose() {
      for (const primitives of variants) {
        for (const { instances } of primitives) instances.dispose()
      }
    },
  }
}

type SculptureModels = Awaited<ReturnType<typeof loadLabModels>>

export function makeSculpture({ conceptModel, deliveryModel, implementationModel, refinementModel, fragmentModel }: SculptureModels) {
  const root = new Group()
  const above = new Plane(new Vector3(0, 1, 0), 0)
  const below = new Plane(new Vector3(0, -1, 0), 0)
  const caps = new Map<MeshStandardMaterial, MeshStandardMaterial>()
  conceptModel.traverse(object => {
    if (!(object instanceof Mesh)) return
    const material: MeshStandardMaterial = object.material
    if (caps.has(material)) return
    const cap = material.clone()
    cap.clippingPlanes = [above]
    caps.set(material, cap)
  })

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
  const scan = new Group()

  function scanCopy(model: Group, materialFor: (mesh: Mesh) => Mesh['material'], renderOrder = 0, castShadow = false) {
    const copy = model.clone()
    copy.traverse(object => {
      if (!(object instanceof Mesh)) return
      object.material = materialFor(object)
      object.castShadow = castShadow
      object.renderOrder = renderOrder
    })
    return copy
  }

  const sweep = new Mesh(new PlaneGeometry(STONE_WIDTH, STONE_DEPTH), planeMaterial)
  sweep.rotation.x = -Math.PI / 2
  sweep.renderOrder = 3
  scan.add(
    scanCopy(conceptModel, () => shadowMaterial, 0, true),
    scanCopy(conceptModel, mesh => caps.get(mesh.material as MeshStandardMaterial)!),
    scanCopy(conceptModel, () => windowMaterial, 2),
    scanCopy(deliveryModel, () => scanMaterial),
    sweep,
  )

  const forms = {
    concept: conceptModel, architecture: scan, implementation: implementationModel,
    refinement: refinementModel, delivery: deliveryModel,
  }
  for (const model of [conceptModel, implementationModel, refinementModel, deliveryModel]) {
    model.traverse(object => { if (object instanceof Mesh) object.castShadow = true })
  }
  const debris = makeFragments(fragmentModel)
  root.add(...Object.values(forms), debris.root)

  return {
    root,
    setStage(stage: StageId) {
      for (const id of Object.keys(forms) as StageId[]) forms[id].visible = id === stage
      debris.setCount(STAGES[stage].debris)
    },
    setScanHeight(height: number) {
      above.constant = -height
      below.constant = height
      sweep.position.y = height
      sweep.visible = height < STONE_HEIGHT
    },
    dispose() {
      debris.dispose()
      sweep.geometry.dispose()
      for (const material of [...caps.values(), windowMaterial, scanMaterial, planeMaterial, shadowMaterial]) {
        material.dispose()
      }
    },
  }
}
