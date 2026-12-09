const STORAGE_KEY = 'portfolio.descent.v1'

export const descentDefaults = {
  enabled: true,
  motion: true,
  levels: { solar: 74, depth: 82, atmosphere: 53, parallax: 48, particles: 38 },
  effects: { breathing: true, suspendedMatter: true, depthDescent: true, spatialParallax: true },
}

export type DescentConfig = typeof descentDefaults

export const levelKeys = Object.keys(descentDefaults.levels) as (keyof DescentConfig['levels'])[]
export const effectKeys = Object.keys(descentDefaults.effects) as (keyof DescentConfig['effects'])[]

export function readDescentConfig(): DescentConfig {
  const config = structuredClone(descentDefaults)
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<DescentConfig> | null
    if (!saved) return config

    if (typeof saved.enabled === 'boolean') config.enabled = saved.enabled
    if (typeof saved.motion === 'boolean') config.motion = saved.motion
    for (const key of levelKeys) {
      const level = saved.levels?.[key]
      if (typeof level === 'number' && Number.isFinite(level)) {
        config.levels[key] = Math.round(Math.min(100, Math.max(0, level)))
      }
    }
    for (const key of effectKeys) {
      const effect = saved.effects?.[key]
      if (typeof effect === 'boolean') config.effects[key] = effect
    }
  } catch {
    // The preview still works if settings are malformed or storage is unavailable.
  }
  return config
}

export function saveDescentConfig(config: DescentConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Keep the current settings usable for this visit.
  }
}
