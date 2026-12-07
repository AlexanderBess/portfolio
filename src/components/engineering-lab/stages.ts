export const STAGE_IDS = ['concept', 'architecture', 'implementation', 'refinement', 'delivery'] as const

export type StageId = typeof STAGE_IDS[number]

interface StagePreset {
  debris: number
  key: number
  rim: number
}

export const STAGES = {
  concept: {
    debris: 0, key: 2.9, rim: 1.3,
  },
  architecture: {
    debris: 0, key: 2.5, rim: 1.15,
  },
  implementation: {
    debris: 16, key: 3.0, rim: 1.5,
  },
  refinement: {
    debris: 50, key: 3.25, rim: 1.35,
  },
  delivery: {
    debris: 0, key: 3.55, rim: 1.5,
  },
} as const satisfies Record<StageId, StagePreset>
