import { STAGE_IDS, type StageId } from './stages'

export type PlaybackIntent = 'awaiting-start' | 'playing' | 'paused'

export function adjacentStage(stage: StageId, direction = 1) {
  return STAGE_IDS[(STAGE_IDS.indexOf(stage) + direction + STAGE_IDS.length) % STAGE_IDS.length]
}

export class ExhibitionPlayer {
  intent: PlaybackIntent = 'awaiting-start'
  private visible = false

  get running() {
    return this.visible && this.intent === 'playing'
  }

  setVisible(visible: boolean) {
    this.visible = visible
  }

  play(begin: () => void) {
    if (this.intent === 'awaiting-start') begin()
    this.intent = 'playing'
  }

  pause() {
    if (this.intent === 'playing') this.intent = 'paused'
  }

  selectStaticStage() {
    this.intent = 'paused'
  }
}
