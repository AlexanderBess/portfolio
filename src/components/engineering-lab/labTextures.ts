import { NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from 'three'
import primordialColor from './assets/materials/primordial-color.webp?url'
import primordialSurface from './assets/materials/primordial-surface.png?url'
import fineColor from './assets/materials/fine-color.webp?url'
import fineSurface from './assets/materials/fine-surface.png?url'
import solarColor from './assets/materials/solar-marble-color.webp?url'
import solarSurface from './assets/materials/solar-marble-surface.png?url'
import basaltColor from './assets/materials/basalt-color.webp?url'
import basaltSurface from './assets/materials/basalt-surface.png?url'
import sandColor from './assets/materials/sand-color.webp?url'
import sandSurface from './assets/materials/sand-surface.png?url'

const maps = {
  primordial: [primordialColor, primordialSurface],
  fine: [fineColor, fineSurface],
  solarMarble: [solarColor, solarSurface],
  basalt: [basaltColor, basaltSurface],
  sand: [sandColor, sandSurface],
} as const

export interface LabSurface {
  color: Texture<ImageBitmap>
  surface: Texture<ImageBitmap>
}

export type LabTextures = Record<keyof typeof maps, LabSurface>

async function loadTexture(url: string, color: boolean, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Lab texture request failed (${response.status})`)
  const blob = await response.blob()
  signal.throwIfAborted()
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
  })
  const texture = new Texture(bitmap)
  texture.name = url
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function disposeTexture(texture: Texture<ImageBitmap>) {
  texture.dispose()
  texture.image?.close()
}

export function disposeLabTextures(textures: Partial<LabTextures>) {
  for (const { color, surface } of Object.values(textures)) {
    disposeTexture(color)
    disposeTexture(surface)
  }
}

async function loadSurface([color, surface]: readonly [string, string], signal: AbortSignal): Promise<LabSurface> {
  const results = await Promise.allSettled(
    [loadTexture(color, true, signal), loadTexture(surface, false, signal)],
  )
  const textures = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  if (signal.aborted || textures.length !== results.length) {
    textures.forEach(disposeTexture)
    throw signal.reason ?? new Error('Unable to load the Engineering Lab textures')
  }
  return { color: textures[0], surface: textures[1] }
}

export async function loadLabTextures<Name extends keyof LabTextures>(names: readonly Name[], signal: AbortSignal) {
  const results = await Promise.allSettled(
    names.map(async name => [name, await loadSurface(maps[name], signal)] as const),
  )
  const entries = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
  const textures = Object.fromEntries(entries) as Pick<LabTextures, Name>
  if (signal.aborted || entries.length !== results.length) {
    disposeLabTextures(textures)
    throw signal.reason ?? new Error('Unable to load the Engineering Lab textures')
  }
  return textures
}
