import {
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  FogExp2,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  WebGLRenderer,
} from 'three'
import { BURNT_ORANGE, IVORY, makeSculpture, STONE_DEPTH, STONE_HEIGHT, STONE_WIDTH } from './Sculpture'
import { STAGES, type StageId } from './stages'
import { TransitionDirector } from './TransitionDirector'
import { adjacentStage, ExhibitionPlayer, type PlaybackIntent } from './ExhibitionPlayer'
import { BasaltGates } from './BasaltGates'

const BEVEL = 0.045
const GRAPHITE = '#121210'
const SAND = '#211d19'
const SCAN_DURATION = 3000

interface SceneEvents {
  playback: (intent: PlaybackIntent, reduced: boolean) => void
  status: (status: 'ready' | 'fallback') => void
  commit: (stage: StageId, domReady: () => void) => void
  cover: (left: number, right: number, insurance: boolean) => void
  settled: () => void
}

function makeStoneGeometry() {
  const halfWidth = STONE_WIDTH / 2 - BEVEL
  const halfHeight = STONE_HEIGHT / 2 - BEVEL
  const profile = new Shape()
  profile.moveTo(-halfWidth, -halfHeight)
  profile.lineTo(halfWidth, -halfHeight)
  profile.lineTo(halfWidth, halfHeight)
  profile.lineTo(-halfWidth, halfHeight)
  profile.closePath()

  const depth = STONE_DEPTH - 2 * BEVEL
  const geometry = new ExtrudeGeometry(profile, {
    depth,
    bevelSize: BEVEL,
    bevelThickness: BEVEL,
    bevelSegments: 3,
  })
  geometry.translate(0, STONE_HEIGHT / 2, -depth / 2)
  return geometry
}

function makeMarbleMaterial() {
  const material = new MeshStandardMaterial({ color: IVORY, roughness: 0.8 })
  // Use local position so the same veins continue across the faces and bevels.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 labStonePosition;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nlabStonePosition = position;')
    shader.fragmentShader = `varying vec3 labStonePosition;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 p = labStonePosition;
        float warp = 0.56 * sin(2.8 * p.y + 2.0 * p.z)
                   + 0.22 * sin(8.0 * p.y - 7.0 * p.x + 5.0 * p.z);
        float band = sin(9.0 * (p.x + 0.43 * p.y + 0.64 * p.z) + warp);
        float vein = smoothstep(0.91, 1.0, band);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.83, 0.79, 0.74), vein * 0.48);
      `)
  }
  return material
}

export class LabSceneController {
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(33, 1, 0.1, 160)
  private readonly sculpture = makeSculpture(makeStoneGeometry(), makeMarbleMaterial())
  private readonly basalt = new BasaltGates()
  private readonly director = new TransitionDirector(this.basalt)
  private readonly player = new ExhibitionPlayer()
  private readonly ground = new Mesh(new PlaneGeometry(240, 240), new MeshStandardMaterial({
    color: SAND,
    roughness: 1,
  }))
  private readonly key = new DirectionalLight('#fff8ee', 2.2)
  private readonly rim = new DirectionalLight(BURNT_ORANGE, 2.6)
  private readonly mobile = window.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)')
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private resizeObserver?: ResizeObserver
  private resolution?: MediaQueryList
  private frameId?: number
  private active = false
  private disposed = false
  private contextLost = false
  private restoreAttempted = false
  private ready = false
  private idlePaused = false
  private lastTime?: number
  private width = 0
  private height = 0
  private pixelRatio = 0

  static create(host: HTMLElement, events: SceneEvents) {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
    if (!context || context.isContextLost()) throw new Error('WebGL2 unavailable')

    let renderer: WebGLRenderer | undefined
    let controller: LabSceneController | undefined
    try {
      renderer = new WebGLRenderer({ canvas, context, alpha: false, antialias: true })
      controller = new LabSceneController(host, renderer, events)
      controller.initialize()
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
  ) {}

  private initialize() {
    this.scene.background = new Color(GRAPHITE)
    this.scene.fog = new FogExp2(GRAPHITE, 0.044)
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true

    this.key.position.set(-3.8, 6, 4)
    this.key.castShadow = true
    const { shadow } = this.key
    shadow.mapSize.set(1024, 1024)
    shadow.camera.left = -3
    shadow.camera.right = 3
    shadow.camera.top = 3
    shadow.camera.bottom = -3
    shadow.camera.far = 15
    shadow.normalBias = 0.018

    this.rim.position.set(3, 3.8, -3)
    const fill = new HemisphereLight('#efede6', '#514238', 1.15)
    this.scene.add(this.sculpture.root, this.basalt.root, this.ground, this.key, this.rim, fill)
    this.renderer.localClippingEnabled = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.autoUpdate = false
    this.applyStage('concept')
    if (this.motion.matches) this.director.freezeForStatic(this.camera, true)

    const canvas = this.renderer.domElement
    canvas.style.cssText = 'display: block; width: 100%; height: 100%;'
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)
    this.host.append(canvas)

    this.resizeObserver = new ResizeObserver(this.requestFrame)
    this.resizeObserver.observe(this.host)
    this.mobile.addEventListener('change', this.requestFrame)
    this.motion.addEventListener('change', this.handleMotionChange)
    this.notifyPlayback()
    this.watchResolution()
  }

  setActive(active: boolean) {
    this.active = active
    this.player.setVisible(active)
    if (active) this.requestFrame()
    else this.cancelFrame()
  }

  setPlaying(playing: boolean) {
    if (!this.ready || this.disposed || this.contextLost || this.motion.matches) return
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
    if (!this.ready || this.disposed || this.contextLost || !this.motion.matches ||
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

  private requestFrame = () => {
    if (this.active && !document.hidden && !this.disposed && !this.contextLost && this.frameId === undefined) {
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
    if (!this.active || document.hidden || this.disposed || this.contextLost) return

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
        this.renderer.setDrawingBufferSize(width, height, pixelRatio)
        this.camera.aspect = width / height
        this.camera.updateProjectionMatrix()
      }

      const reduced = this.motion.matches
      const delta = this.lastTime === undefined ? 0 : MathUtils.clamp(time - this.lastTime, 0, 50)
      this.lastTime = time
      const idleOrbit = !reduced && !this.idlePaused && this.player.intent === 'awaiting-start'
      const playing = !reduced && this.ready && this.player.running
      if (!reduced && !this.idlePaused) this.director.advance(delta, playing, idleOrbit)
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
        this.sculpture.setScanHeight(STONE_HEIGHT * progress)
      }
      this.renderer.render(this.scene, this.camera)
      if (this.renderer.getContext().isContextLost()) return
      if (!this.ready) {
        this.ready = true
        this.events.status('ready')
      }
      if (this.director.didRender()) this.events.settled()
      if ((!reduced && !this.idlePaused && (this.player.running || idleOrbit || this.director.wiping)) ||
          this.director.staticPending) this.requestFrame()
      else this.lastTime = undefined
    } catch {
      this.showFallback()
      this.dispose()
    }
  }

  private applyStage(stage: StageId) {
    const preset = STAGES[stage]
    const { block, scan, bust, shell, remnants, debris, marble } = this.sculpture
    block.visible = preset.form === 'block'
    scan.visible = preset.form === 'scan'
    bust.visible = preset.form === 'bust'
    shell.visible = preset.shell
    remnants.visible = preset.remnants
    debris.count = preset.debris
    debris.visible = preset.debris > 0
    marble.roughness = preset.roughness
    this.key.intensity = preset.key
    this.rim.intensity = preset.rim
    this.renderer.shadowMap.needsUpdate = true
  }

  private showFallback() {
    if (this.ready) this.director.freezeForStatic(this.camera, this.motion.matches)
    this.ready = false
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
    this.mobile.removeEventListener('change', this.requestFrame)
    this.motion.removeEventListener('change', this.handleMotionChange)
    this.resolution?.removeEventListener('change', this.watchResolution)

    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)
    this.sculpture.dispose()
    this.basalt.dispose()
    this.ground.geometry.dispose()
    this.ground.material.dispose()
    this.key.shadow.dispose()
    this.scene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    canvas.remove()
  }
}
