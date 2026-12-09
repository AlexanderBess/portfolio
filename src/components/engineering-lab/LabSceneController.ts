import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector4,
  WebGLRenderer,
  type Group,
} from 'three'
import { BURNT_ORANGE, makeSculpture, prepareConcept, STONE_HEIGHT } from './Sculpture'
import { disposeModels, loadLabModels } from './labModels'
import { STAGES, STAGE_IDS, type StageId } from './stages'
import { TransitionDirector } from './TransitionDirector'
import { adjacentStage, ExhibitionPlayer, type PlaybackIntent } from './ExhibitionPlayer'
import { BasaltGates } from './BasaltGates'
import { finishBasalt, finishVolcanicSand } from './labMaterials'
import { disposeLabTextures, loadLabTextures, type LabTextures } from './labTextures'
import { LabCompositing } from './LabCompositing'
import { LabWorld } from './LabWorld'

const GRAPHITE = '#100f10'
const SCAN_DURATION = 3000

interface SceneEvents {
  playback: (intent: PlaybackIntent, reduced: boolean) => void
  playbackReady: (ready: boolean) => void
  status: (status: 'ready' | 'fallback') => void
  commit: (stage: StageId, domReady: () => void) => void
  cover: (left: number, right: number, insurance: boolean) => void
  settled: () => void
}

type LabModels = Awaited<ReturnType<typeof loadLabModels>>

export class LabSceneController {
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(33, 1, 0.1, 160)
  private readonly assetRequest = new AbortController()
  private readonly models: Partial<LabModels> = {}
  private readonly textures: Partial<LabTextures> = {}
  private concept?: Group
  private sculpture?: ReturnType<typeof makeSculpture>
  private readonly basalt = new BasaltGates()
  private readonly director = new TransitionDirector(this.basalt)
  private readonly player = new ExhibitionPlayer()
  private readonly ground = new Mesh(new PlaneGeometry(240, 240),
    new MeshStandardMaterial({ color: '#16191e', roughness: 1, toneMapped: false }))
  private readonly key = new DirectionalLight('#ffecd8')
  private readonly rim = new DirectionalLight(BURNT_ORANGE)
  private readonly mobile = window.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)')
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private resizeObserver?: ResizeObserver
  private resolution?: MediaQueryList
  private frameId?: number
  private active = false
  private nearby = false
  private disposed = false
  private contextLost = false
  private restoreAttempted = false
  private ready = false
  private openingCompiled = false
  private stageProgramsQueued = false
  private warmStageIndex = 1
  private playbackPrepared = false
  private readonly viewport = new Vector4()
  private idlePaused = false
  private lastTime?: number
  private width = 0
  private height = 0
  private pixelRatio = 0
  private readonly compositing?: LabCompositing
  private world?: LabWorld
  private compositeObserver?: IntersectionObserver
  private compositeVisible = false
  private compositeFrame = false

  static create(host: HTMLElement, events: SceneEvents, spatial?: { bounds: HTMLElement; active: boolean }) {
    const canvas = document.createElement('canvas')
    const alpha = !!spatial
    const context = canvas.getContext('webgl2', { alpha, antialias: true })
    if (!context || context.isContextLost()) throw new Error('WebGL2 unavailable')

    let renderer: WebGLRenderer | undefined
    let controller: LabSceneController | undefined
    try {
      renderer = new WebGLRenderer({ canvas, context, alpha, antialias: true })
      controller = new LabSceneController(host, renderer, events, spatial)
      controller.initialize()
      void controller.loadAssets()
      return controller
    } catch (error) {
      if (controller) {
        controller.dispose()
      } else {
        renderer?.dispose()
        context.getExtension('WEBGL_lose_context')?.loseContext()
      }
      throw error
    }
  }

  private constructor(
    private readonly host: HTMLElement,
    private readonly renderer: WebGLRenderer,
    private readonly events: SceneEvents,
    spatial?: { bounds: HTMLElement; active: boolean },
  ) {
    if (spatial) {
      this.compositing = new LabCompositing(host, spatial.bounds, renderer)
      this.compositing.setActive(spatial.active)
    }
  }

  private initialize() {
    const cinematic = !!this.compositing
    this.scene.background = this.compositing ? this.compositing.background : new Color(GRAPHITE)
    this.scene.fog = new FogExp2(cinematic ? '#100f12' : GRAPHITE, cinematic ? .076 : .084)
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true

    this.key.position.set(-4.6, 7.8, 4.2)
    this.key.castShadow = true
    const { shadow } = this.key
    shadow.mapSize.set(1024, 1024)
    shadow.camera.left = -3
    shadow.camera.right = 3
    shadow.camera.top = 3
    shadow.camera.bottom = -3
    shadow.camera.far = 15
    shadow.normalBias = .006
    shadow.radius = 5

    this.rim.position.set(3.7, 4.1, -3.8)
    if (cinematic) {
      // Use the existing shadow caster for the solar light and the second
      // directional light for the study's broad reflected fill.
      this.key.position.set(3.7, 2.65, -3.8)
      this.key.color.set('#ff975f')
      this.rim.position.set(-3.4, 3, 4.2)
      this.rim.color.set('#fff2e8')
    }
    const fill = cinematic
      ? new HemisphereLight('#c6cbd6', '#776d66', .74)
      : new HemisphereLight('#c8c5d0', '#5b5350', .88)
    this.scene.add(this.basalt.root, this.ground, this.key, this.rim, fill)
    this.renderer.localClippingEnabled = true
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.autoUpdate = false
    if (this.motion.matches) this.director.freezeForStatic(this.camera, true)

    const canvas = this.renderer.domElement
    canvas.style.cssText = 'display: block; width: 100%; height: 100%;'
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)
    const { compositing } = this
    const surface = compositing?.bounds ?? this.host
    surface.append(canvas)

    this.resizeObserver = new ResizeObserver(this.handleLayout)
    this.resizeObserver.observe(this.host)
    if (compositing) {
      const page = this.host.closest('main')
      if (page) this.resizeObserver.observe(page)
      this.compositeObserver = new IntersectionObserver(([entry]) => {
        this.compositeVisible = entry.isIntersecting
        this.handleLayout()
      })
      this.compositeObserver.observe(compositing.bounds)
      window.addEventListener('scroll', this.handleScroll, { passive: true })
      window.addEventListener('resize', this.handleLayout)
    }
    this.mobile.addEventListener('change', this.requestFrame)
    this.motion.addEventListener('change', this.handleMotionChange)
    this.notifyPlayback()
    this.watchResolution()
  }

  private async loadAssets() {
    try {
      const cinematic = !!this.compositing
      const [opening, environment] = await this.loadBatch(
        cinematic ? ['conceptModel', 'basaltModel', 'landmarkModel'] : ['conceptModel', 'basaltModel'],
        ['primordial', 'basalt', 'sand'],
      )
      if (this.disposed) return
      const { conceptModel, basaltModel } = opening
      prepareConcept(conceptModel, environment)
      finishBasalt(basaltModel, environment, cinematic)
      finishVolcanicSand(this.ground.material, environment, cinematic)
      this.compositing?.attachGround(this.ground.material)
      if (this.compositing) {
        this.world = new LabWorld(opening.landmarkModel, environment, this.key.position)
        this.world.root.visible = this.compositing.active
        this.scene.add(this.world.root)
      }
      this.basalt.root.add(basaltModel)
      this.concept = conceptModel
      this.scene.add(conceptModel)
      this.applyStage(this.director.currentStage)
      this.requestFrame()

      const polishedMap = cinematic ? 'solarMarble' : 'fine'
      const [later, finish] = await this.loadBatch(
        ['deliveryModel', 'implementationModel', 'refinementModel', 'fragmentModel'], [polishedMap],
      )
      if (this.disposed) return
      this.sculpture = makeSculpture({ conceptModel, ...later },
        { ...environment, fine: finish[polishedMap] }, cinematic)
      this.scene.add(this.sculpture.root)
      this.applyStage(this.director.currentStage)
      this.requestFrame()
    } catch {
      if (this.disposed) return
      this.showFallback()
      this.dispose()
    }
  }

  private loadBatch<Model extends keyof LabModels, Surface extends keyof LabTextures>(
    models: readonly Model[],
    textures: readonly Surface[],
  ) {
    const { signal } = this.assetRequest
    // Store each fulfilled batch as it arrives so aborts and partial failures
    // release both groups even when they settle in different orders.
    return Promise.all([
      loadLabModels(models, signal).then(loaded => {
        if (this.disposed) disposeModels(Object.values(loaded))
        else Object.assign(this.models, loaded)
        return loaded
      }),
      loadLabTextures(textures, signal).then(loaded => {
        if (this.disposed) disposeLabTextures(loaded)
        else Object.assign(this.textures, loaded)
        return loaded
      }),
    ])
  }

  setNearby(nearby: boolean) {
    this.nearby = nearby
    if (nearby) this.requestFrame()
    else if (!this.active) this.cancelFrame()
  }

  setActive(active: boolean) {
    this.active = active
    this.player.setVisible(active)
    if (!active) this.cancelFrame()
    this.handleLayout()
  }

  setSpatialActive(active: boolean) {
    if (!this.compositing || this.compositing.active === active) return
    this.compositing.setActive(active)
    this.scene.background = this.compositing.background
    if (this.world) this.world.root.visible = active
    this.compositeFrame = this.compositeVisible
    this.requestFrame()
  }

  private handleLayout = () => {
    if (this.compositing?.active) {
      this.compositing.invalidate()
      this.compositeFrame = this.compositeVisible
    }
    this.requestFrame()
  }

  private handleScroll = () => {
    if (this.compositing?.active && this.compositeVisible) this.handleLayout()
  }

  setPlaying(playing: boolean) {
    if (!this.ready || !this.playbackPrepared || this.disposed || this.contextLost || this.motion.matches) return
    if (playing === (this.player.intent === 'playing')) return
    if (!playing) {
      this.player.pause()
      this.director.pauseMotion()
    } else {
      this.player.play(() => this.director.begin(this.camera))
      this.idlePaused = false
      if (!this.director.wiping) this.lastTime = undefined
    }
    this.notifyPlayback()
    this.requestFrame()
  }

  stepStage(direction: -1 | 1) {
    if (!this.ready || !this.playbackPrepared || this.disposed || this.contextLost || !this.motion.matches ||
        !this.director.requestStatic(adjacentStage(this.director.currentStage, direction))) return false
    this.player.selectStaticStage()
    this.notifyPlayback()
    this.requestFrame()
    return true
  }

  selectFallbackStage(stage: StageId) {
    // Fallback stays interactive until the first successful recovery frame.
    if (!this.disposed && !this.ready) {
      this.director.acceptFallbackStage(stage)
      this.player.selectStaticStage()
      this.applyStage(stage)
      this.notifyPlayback()
    }
  }

  private notifyPlayback() {
    this.events.playback(this.player.intent, this.motion.matches)
  }

  private handleMotionChange = () => {
    this.player.pause()
    this.idlePaused = true
    this.lastTime = undefined
    if (this.motion.matches) this.director.freezeForStatic(this.camera, true)
    this.notifyPlayback()
    this.requestFrame()
  }

  private watchResolution = () => {
    this.resolution?.removeEventListener('change', this.watchResolution)
    this.resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    this.resolution.addEventListener('change', this.watchResolution)
    this.requestFrame()
  }

  private get preparing() {
    return this.nearby && (!this.ready || (!!this.sculpture && !this.playbackPrepared))
  }

  private requestFrame = () => {
    if (this.concept && (this.sculpture || this.director.currentStage === 'concept') &&
        (this.active || this.preparing || this.compositeFrame) && !document.hidden &&
        !this.disposed && !this.contextLost && this.frameId === undefined) {
      this.frameId = requestAnimationFrame(this.render)
    }
  }

  private cancelFrame() {
    this.lastTime = undefined
    if (this.frameId === undefined) return
    cancelAnimationFrame(this.frameId)
    this.frameId = undefined
  }

  private render = (time: number) => {
    this.frameId = undefined
    const compositeFrame = this.compositeFrame
    this.compositeFrame = false
    if (!this.concept || (!this.active && !this.preparing && !compositeFrame) || document.hidden || this.disposed || this.contextLost) return

    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (!width || !height) {
      this.lastTime = undefined
      return
    }

    try {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, this.mobile.matches ? 1 : 1.5)
      if (width !== this.width || height !== this.height || pixelRatio !== this.pixelRatio) {
        this.width = width
        this.height = height
        this.pixelRatio = pixelRatio
        if (!this.compositing) this.renderer.setDrawingBufferSize(width, height, pixelRatio)
        this.camera.aspect = width / height
        this.camera.updateProjectionMatrix()
      }
      this.compositing?.size(width, height, pixelRatio)

      if (!this.ready && !this.restoreAttempted && !this.prepareOpeningPrograms()) {
        this.requestFrame()
        return
      }

      const reduced = this.motion.matches
      const delta = this.lastTime === undefined ? 0 : MathUtils.clamp(time - this.lastTime, 0, 50)
      this.lastTime = this.active ? time : undefined
      const idleOrbit = this.active && !reduced && !this.idlePaused && this.player.intent === 'awaiting-start'
      const playing = !reduced && this.ready && this.player.running
      if (!reduced && !this.idlePaused && (!compositeFrame || this.active || this.preparing)) {
        this.director.advance(delta, playing, idleOrbit)
      }
      const cover = this.director.positionCamera(this.camera)
      this.events.cover(cover.left, cover.right, cover.insurance)
      const commit = this.director.takeCommit(this.camera)
      if (commit) {
        this.applyStage(commit.stage)
        this.events.commit(commit.stage, commit.acknowledge)
      }

      if (this.director.currentStage === 'architecture') {
        if (reduced) this.director.stageElapsed = Math.max(this.director.stageElapsed, SCAN_DURATION)
        const progress = MathUtils.clamp(this.director.stageElapsed / SCAN_DURATION, 0, 1)
        this.sculpture?.setScanHeight(STONE_HEIGHT * progress)
      }

      if (this.ready && this.sculpture && this.warmStageIndex < STAGE_IDS.length) {
        if (!this.stageProgramsQueued) {
          for (const root of this.sculpture.unclippedForms) {
            this.renderer.compile(root, this.camera, this.scene)
          }
          this.stageProgramsQueued = true
        }
        if (this.programsLinked()) this.warmNextStage()
      }
      if (!this.ready || !this.compositing || this.active || compositeFrame || this.compositeVisible) {
        this.renderer.render(this.scene, this.compositing?.camera(this.camera) ?? this.camera)
      }
      if (this.renderer.getContext().isContextLost()) return
      if (!this.ready) {
        this.ready = true
        this.events.status('ready')
      }
      if (!this.playbackPrepared && this.warmStageIndex === STAGE_IDS.length) {
        this.playbackPrepared = true
        this.events.playbackReady(true)
      }
      if (this.director.didRender()) this.events.settled()
      if (this.preparing || (this.active && (
        (!reduced && !this.idlePaused && (this.player.running || idleOrbit || this.director.wiping)) ||
        this.director.staticPending
      ))) this.requestFrame()
      else this.lastTime = undefined
    } catch {
      this.showFallback()
      this.dispose()
    }
  }

  private prepareOpeningPrograms() {
    if (!this.openingCompiled && this.concept) {
      for (const root of [this.concept, this.basalt.root, this.ground]) {
        this.renderer.compile(root, this.camera, this.scene)
      }
      if (this.world?.root.visible) this.renderer.compile(this.world.root, this.camera, this.scene)
      this.openingCompiled = true
    }
    return this.programsLinked()
  }

  private programsLinked() {
    const { renderer } = this
    // Poll in the controller's cancellable frame callback. The renderer's
    // async polling can outlive a disposed material or lost WebGL context.
    const gl = renderer.getContext()
    const parallel = gl.getExtension('KHR_parallel_shader_compile')
    return !parallel || (renderer.info.programs ?? []).every(program =>
      gl.getProgramParameter(program.program as WebGLProgram, parallel.COMPLETION_STATUS_KHR),
    )
  }

  private warmNextStage() {
    const stage = STAGE_IDS[this.warmStageIndex]
    this.renderer.getViewport(this.viewport)
    this.renderer.setViewport(0, 0, 1, 1)
    this.applyStage(stage)
    try {
      // Use the display framebuffer so clipping, lighting and color-space
      // variants match playback. Restore and redraw the live pose this frame.
      this.renderer.render(this.scene, this.camera)
      this.warmStageIndex++
    } finally {
      this.renderer.setViewport(this.viewport)
      this.applyStage(this.director.currentStage)
    }
  }

  private applyStage(stage: StageId) {
    const preset = STAGES[stage]
    this.sculpture?.setStage(stage)
    this.key.intensity = preset.key * (this.compositing ? .94 : 1)
    this.rim.intensity = preset.rim * (this.compositing ? 1.65 : 1)
    this.renderer.shadowMap.needsUpdate = true
  }

  private showFallback() {
    if (this.ready) this.director.freezeForStatic(this.camera, this.motion.matches)
    this.ready = false
    this.playbackPrepared = false
    this.events.playbackReady(false)
    this.idlePaused = true
    this.player.pause()
    this.notifyPlayback()
    this.events.cover(1, 1, false)
    this.events.settled()
    this.events.status('fallback')
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault()
    this.contextLost = true
    this.cancelFrame()
    this.showFallback()
    if (this.restoreAttempted) this.dispose()
  }

  private handleContextRestored = () => {
    if (!this.contextLost || this.restoreAttempted || this.disposed) return
    this.restoreAttempted = true
    this.contextLost = false
    this.warmStageIndex = 0
    this.stageProgramsQueued = false
    if (this.motion.matches) this.director.freezeForStatic(this.camera, true)
    this.key.shadow.dispose()
    this.key.shadow.map = null
    this.key.shadow.mapPass = null
    this.renderer.shadowMap.needsUpdate = true
    this.requestFrame()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.cancelFrame()
    this.resizeObserver?.disconnect()
    this.compositeObserver?.disconnect()
    if (this.compositing) {
      window.removeEventListener('scroll', this.handleScroll)
      window.removeEventListener('resize', this.handleLayout)
    }
    this.mobile.removeEventListener('change', this.requestFrame)
    this.motion.removeEventListener('change', this.handleMotionChange)
    this.resolution?.removeEventListener('change', this.watchResolution)

    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)
    this.assetRequest.abort()
    this.sculpture?.dispose()
    this.world?.dispose()
    disposeModels(Object.values(this.models))
    this.ground.geometry.dispose()
    this.ground.material.dispose()
    disposeLabTextures(this.textures)
    this.key.shadow.dispose()
    this.scene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    canvas.remove()
  }
}
