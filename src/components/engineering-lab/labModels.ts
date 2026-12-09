import { Mesh, type Group, type Object3D, type Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import basalt from './assets/basalt-gates.glb?url'
import landmarks from './assets/basalt-landmarks.glb?url'
import concept from './assets/concept.glb?url'
import delivery from './assets/delivery.glb?url'
import fragments from './assets/marble-fragments.glb?url'
import implementation from './assets/implementation.glb?url'
import refinement from './assets/refinement.glb?url'

const models = {
  conceptModel: concept,
  basaltModel: basalt,
  landmarkModel: landmarks,
  deliveryModel: delivery,
  implementationModel: implementation,
  refinementModel: refinement,
  fragmentModel: fragments,
}

function meshes(root: Object3D) {
  const result: Mesh[] = []
  root.traverse(object => {
    if (object instanceof Mesh) result.push(object)
  })
  return result
}

export function disposeModels(roots: readonly Group[]) {
  const modelMeshes = roots.flatMap(meshes)
  const geometries = new Set(modelMeshes.map(mesh => mesh.geometry))
  const materials = new Set(modelMeshes.flatMap(mesh => mesh.material))
  const textures = new Set<Texture>()
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value)
    }
    material.dispose()
  }
  for (const geometry of geometries) geometry.dispose()
  for (const texture of textures) texture.dispose()
}

export async function loadLabModels<Name extends keyof typeof models>(names: readonly Name[], signal: AbortSignal) {
  const loader = new GLTFLoader()
  const results = await Promise.allSettled(
    names.map(async name => {
      const url = models[name]
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error(`Lab asset request failed (${response.status})`)
      const bytes = await response.arrayBuffer()
      signal.throwIfAborted()
      const { scene } = await loader.parseAsync(bytes, '')
      return [name, scene] as const
    }),
  )
  const entries = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  if (signal.aborted || entries.length !== results.length) {
    disposeModels(entries.map(([, scene]) => scene))
    throw signal.reason ?? new Error('Unable to load the Engineering Lab models')
  }
  return Object.fromEntries(entries) as Record<Name, Group>
}
