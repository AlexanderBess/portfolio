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

const BEVEL = 0.045
const GRAPHITE = '#121210'
const SAND = '#211d19'
const SCAN_DURATION = 3000

interface SceneEvents {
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
  private readonly director = new TransitionDirector()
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
    this.scene.add(this.sculpture.root, this.director.basalt, this.ground, this.key, this.rim, fill)
    this.renderer.localClippingEnabled = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.autoUpdate = false
    this.applyStage('concept')

    const canvas = this.renderer.domElement
    canvas.style.cssText = 'display: block; width: 100%; height: 100%;'
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)
    this.host.append(canvas)

    this.resizeObserver = new ResizeObserver(this.requestFrame)
    this.resizeObserver.observe(this.host)
    this.mobile.addEventListener('change', this.requestFrame)
    this.motion.addEventListener('change', this.requestFrame)
    this.watchResolution()
  }

  setActive(active: boolean) {
    this.active = active
    if (active) this.requestFrame()
    else this.cancelFrame()
  }

  requestStage(stage: StageId) {
    if (!this.ready || this.disposed || this.contextLost ||
        !this.director.request(stage, this.motion.matches, this.camera.aspect)) return false
    this.idlePaused = false
    this.requestFrame()
    return true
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
      const delta = this.lastTime === undefined || this.idlePaused ? 0 : Math.min(time - this.lastTime, 50)
      this.lastTime = time
      this.director.advance(delta, reduced)
      const cover = this.director.positionCamera(this.camera)
      this.events.cover(cover.left, cover.right, cover.insurance)
      if (this.director.shouldCommit()) {
        const domReady = this.director.commit()
        this.applyStage(this.director.currentStage)
        this.events.commit(this.director.currentStage, domReady)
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
      if ((!reduced && !this.idlePaused && this.director.hasIdleOrbit) || this.director.targetStage) this.requestFrame()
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
    this.ready = false
    this.idlePaused = true
    this.director.abort()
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
    this.motion.removeEventListener('change', this.requestFrame)
    this.resolution?.removeEventListener('change', this.watchResolution)

    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)
    this.sculpture.dispose()
    this.director.dispose()
    this.ground.geometry.dispose()
    this.ground.material.dispose()
    this.key.shadow.dispose()
    this.scene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    canvas.remove()
  }
}
