export const STAGE_IDS = ['concept', 'architecture', 'implementation', 'refinement', 'delivery'] as const

export type StageId = typeof STAGE_IDS[number]

export interface CameraPreset {
  azimuth: number
  elevation: number
  fov: number
  framing: number
}

interface StagePreset {
  form: 'block' | 'scan' | 'bust'
  shell: boolean
  remnants: boolean
  debris: number
  roughness: number
  key: number
  rim: number
  camera: CameraPreset
}

export const STAGES = {
  concept: {
    form: 'block', shell: false, remnants: false, debris: 0, roughness: .8, key: 2.2, rim: 2.6,
    camera: { azimuth: 28, elevation: 9.5, fov: 33, framing: .88 },
  },
  architecture: {
    form: 'scan', shell: false, remnants: false, debris: 0, roughness: .8, key: 2.2, rim: 2.6,
    camera: { azimuth: 28, elevation: 9.5, fov: 33, framing: .88 },
  },
  implementation: {
    form: 'bust', shell: true, remnants: true, debris: 16, roughness: .84, key: 2.3, rim: 2.7,
    camera: { azimuth: 32, elevation: 9, fov: 33, framing: .90 },
  },
  refinement: {
    form: 'bust', shell: false, remnants: true, debris: 50, roughness: .68, key: 2.5, rim: 2.5,
    camera: { azimuth: 24, elevation: 8.5, fov: 33, framing: .91 },
  },
  delivery: {
    form: 'bust', shell: false, remnants: false, debris: 0, roughness: .48, key: 2.6, rim: 2.3,
    camera: { azimuth: 30, elevation: 4.5, fov: 37, framing: .91 },
  },
} as const satisfies Record<StageId, StagePreset>
