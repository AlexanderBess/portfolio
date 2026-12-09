import {
  Box3,
  Box3Helper,
  Group,
  InstancedMesh,
  type LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Plane,
  Vector3,
} from 'three'
import { type loadLabModels } from './labModels'
import { finishMarble } from './labMaterials'
import type { LabTextures } from './labTextures'
import { STAGES, type StageId } from './stages'

export const STONE_WIDTH = 1.46
// Tallest registered carving is 2.149887. Keep 0.15 units of quarry stock above it.
export const STONE_HEIGHT = 2.3
export const STONE_DEPTH = 1.22
export const BURNT_ORANGE = '#f58a53'

function makeScanMaterial(clip: Plane) {
  const material = new MeshBasicMaterial({ color: '#1a100b', clippingPlanes: [clip] })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vScanHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvScanHeight = position.y;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vScanHeight;')
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        float level = vScanHeight * 24.0;
        float pixel = clamp(fwidth(level), .01, .55);
        float contour = abs(fract(level + .5) - .5);
        float trace = (1.0 - smoothstep(.018, .018 + pixel, contour)) * .15 / (.15 + pixel);
        float major = 1.0 - step(.1, mod(floor(level + .5), 5.0));
        diffuseColor.rgb += vec3(.74, .252, .058) * trace * (.67 + .33 * major);
      `)
  }
  return material
}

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

type SculptureModels = Omit<Awaited<ReturnType<typeof loadLabModels>>, 'basaltModel' | 'landmarkModel'>

export function prepareConcept(concept: Group, textures: Pick<LabTextures, 'primordial'>) {
  concept.scale.y = STONE_HEIGHT / 3.5
  finishMarble(concept, textures, 'raw')
  concept.traverse(object => { if (object instanceof Mesh) object.castShadow = true })
}

export function makeSculpture(
  { conceptModel, deliveryModel, implementationModel, refinementModel, fragmentModel }: SculptureModels,
  textures: Pick<LabTextures, 'primordial' | 'fine'>,
  cinematic: boolean,
) {
  finishMarble(implementationModel, textures, 'raw')
  finishMarble(refinementModel, textures, 'raw', 'subtle', cinematic)
  finishMarble(deliveryModel, textures, 'satin', 'full', cinematic)
  finishMarble(fragmentModel, textures, 'raw')

  const root = new Group()
  const above = new Plane(new Vector3(0, 1, 0), 0)
  const below = new Plane(new Vector3(0, -1, 0), 0)
  const caps = new Map<MeshStandardMaterial, MeshStandardMaterial>()
  conceptModel.traverse(object => {
    if (!(object instanceof Mesh)) return
    const material: MeshStandardMaterial = object.material
    if (caps.has(material)) return
    const cap = material.clone()
    // Three does not clone custom shader hooks.
    cap.onBeforeCompile = material.onBeforeCompile
    cap.customProgramCacheKey = material.customProgramCacheKey
    cap.clippingPlanes = [above]
    caps.set(material, cap)
  })

  const scanMaterial = makeScanMaterial(below)
  const shadowMaterial = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const scan = new Group()
  const envelope = new Box3Helper(new Box3().setFromObject(conceptModel), '#a55f38')
  const outline = envelope.material as LineBasicMaterial
  outline.clippingPlanes = [below]
  outline.transparent = true
  outline.opacity = .25
  outline.depthWrite = false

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

  scan.add(
    scanCopy(conceptModel, () => shadowMaterial, 0, true),
    scanCopy(conceptModel, mesh => caps.get(mesh.material as MeshStandardMaterial)!),
    scanCopy(deliveryModel, () => scanMaterial),
    envelope,
  )

  const forms = {
    concept: conceptModel, architecture: scan, implementation: implementationModel,
    refinement: refinementModel, delivery: deliveryModel,
  }
  for (const model of [implementationModel, refinementModel, deliveryModel]) {
    model.traverse(object => { if (object instanceof Mesh) object.castShadow = true })
  }
  const debris = makeFragments(fragmentModel)
  root.add(...Object.values(forms), debris.root)

  return {
    root,
    // Architecture's local clipping variants are prepared by an actual draw.
    // The other forms can submit their links in parallel first.
    unclippedForms: [implementationModel, refinementModel, deliveryModel, debris.root],
    setStage(stage: StageId) {
      for (const id of Object.keys(forms) as StageId[]) forms[id].visible = id === stage
      debris.setCount(STAGES[stage].debris)
    },
    setScanHeight(height: number) {
      above.constant = -height
      below.constant = height
    },
    dispose() {
      debris.dispose()
      envelope.dispose()
      for (const material of [...caps.values(), scanMaterial, shadowMaterial]) {
        material.dispose()
      }
    },
  }
}
