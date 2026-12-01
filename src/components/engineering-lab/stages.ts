export const STAGE_IDS = ['concept', 'architecture', 'implementation', 'refinement', 'delivery'] as const

export type StageId = typeof STAGE_IDS[number]

export interface CameraPreset {
  azimuth: number
  elevation: number
  fov: number
  framing: number
}

const ORBIT_CAMERA: CameraPreset = { azimuth: 28, elevation: 9.5, fov: 33, framing: .88 }

interface StagePreset {
  debris: number
  key: number
  rim: number
  camera: CameraPreset
}

export const STAGES = {
  concept: {
    debris: 0, key: 2.2, rim: 2.6,
    camera: ORBIT_CAMERA,
  },
  architecture: {
    debris: 0, key: 2.2, rim: 2.6,
    camera: ORBIT_CAMERA,
  },
  implementation: {
    debris: 16, key: 2.3, rim: 2.7,
    camera: ORBIT_CAMERA,
  },
  refinement: {
    debris: 50, key: 2.5, rim: 2.5,
    camera: ORBIT_CAMERA,
  },
  delivery: {
    debris: 0, key: 2.6, rim: 2.3,
    camera: { azimuth: 30, elevation: 4.5, fov: 37, framing: .91 },
  },
} as const satisfies Record<StageId, StagePreset>
