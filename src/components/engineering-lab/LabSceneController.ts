import {
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  FogExp2,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  Vector3,
  WebGLRenderer,
} from 'three'

const STONE_WIDTH = 1.46
const STONE_HEIGHT = 3.5
const STONE_DEPTH = 1.22
const BEVEL = 0.045
const GRAPHITE = '#121210'
const IVORY = '#f0eee7'
const BURNT_ORANGE = '#f58a53'
const SAND = '#211d19'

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
  private readonly target = new Vector3(0, STONE_HEIGHT / 2, 0)
  private readonly viewDirection = new Vector3(0.55, 0.19, 1).normalize()
  private readonly stone = new Mesh(makeStoneGeometry(), makeMarbleMaterial())
  private readonly ground = new Mesh(new PlaneGeometry(240, 240), new MeshStandardMaterial({
    color: SAND,
    roughness: 1,
  }))
  private readonly key = new DirectionalLight('#fff8ee', 2.2)
  private readonly mobile = window.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)')
  private resizeObserver?: ResizeObserver
  private resolution?: MediaQueryList
  private frameId?: number
  private active = false
  private disposed = false
  private contextLost = false
  private restoreAttempted = false

  static create(host: HTMLElement, onStatus: (status: 'ready' | 'fallback') => void) {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
    if (!context || context.isContextLost()) throw new Error('WebGL2 unavailable')

    let renderer: WebGLRenderer | undefined
    let controller: LabSceneController | undefined
    try {
      renderer = new WebGLRenderer({ canvas, context, alpha: false, antialias: true })
      controller = new LabSceneController(host, renderer, onStatus)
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
    private readonly onStatus: (status: 'ready' | 'fallback') => void,
  ) {}

  private initialize() {
    this.scene.background = new Color(GRAPHITE)
    this.scene.fog = new FogExp2(GRAPHITE, 0.044)
    this.stone.castShadow = true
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

    const rim = new DirectionalLight(BURNT_ORANGE, 2.6)
    rim.position.set(3, 3.8, -3)
    const fill = new HemisphereLight('#efede6', '#514238', 1.15)
    this.scene.add(this.stone, this.ground, this.key, rim, fill)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate = true

    const canvas = this.renderer.domElement
    canvas.style.cssText = 'display: block; width: 100%; height: 100%;'
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)
    this.host.append(canvas)

    this.resizeObserver = new ResizeObserver(this.requestFrame)
    this.resizeObserver.observe(this.host)
    this.mobile.addEventListener('change', this.requestFrame)
    this.watchResolution()
  }

  setActive(active: boolean) {
    this.active = active
    if (active) this.requestFrame()
    else this.cancelFrame()
  }

  private watchResolution = () => {
    this.resolution?.removeEventListener('change', this.watchResolution)
    this.resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    this.resolution.addEventListener('change', this.watchResolution)
    this.requestFrame()
  }

  private requestFrame = () => {
    // The scene is static under either motion preference. Draw only when invalidated.
    if (this.active && !document.hidden && !this.disposed && !this.contextLost && this.frameId === undefined) {
      this.frameId = requestAnimationFrame(this.render)
    }
  }

  private cancelFrame() {
    if (this.frameId === undefined) return
    cancelAnimationFrame(this.frameId)
    this.frameId = undefined
  }

  private render = () => {
    this.frameId = undefined
    if (!this.active || document.hidden || this.disposed || this.contextLost) return

    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (!width || !height) return

    try {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, this.mobile.matches ? 1 : 1.5)
      this.renderer.setDrawingBufferSize(width, height, pixelRatio)
      this.frameStone(width / height)
      this.renderer.render(this.scene, this.camera)
      if (!this.renderer.getContext().isContextLost()) this.onStatus('ready')
    } catch {
      this.onStatus('fallback')
      this.dispose()
    }
  }

  private frameStone(aspect: number) {
    this.camera.aspect = aspect
    this.camera.position.copy(this.target).add(this.viewDirection)
    this.camera.lookAt(this.target)
    const inverseView = this.camera.quaternion.clone().invert()
    const corner = new Vector3()
    const halfFov = Math.tan(this.camera.fov * Math.PI / 360)
    let distance = 0

    // Fit every corner against both frustum axes, including perspective foreshortening.
    for (const x of [-STONE_WIDTH / 2, STONE_WIDTH / 2]) {
      for (const y of [-STONE_HEIGHT / 2, STONE_HEIGHT / 2]) {
        for (const z of [-STONE_DEPTH / 2, STONE_DEPTH / 2]) {
          corner.set(x, y, z).applyQuaternion(inverseView)
          const fitWidth = Math.abs(corner.x) / (halfFov * aspect * 0.86)
          const fitHeight = Math.abs(corner.y) / (halfFov * 0.88)
          distance = Math.max(distance, corner.z + Math.max(fitWidth, fitHeight))
        }
      }
    }

    this.camera.position.copy(this.target).addScaledVector(this.viewDirection, distance)
    this.camera.updateProjectionMatrix()
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault()
    this.contextLost = true
    this.cancelFrame()
    this.onStatus('fallback')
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
    this.resolution?.removeEventListener('change', this.watchResolution)

    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)
    this.stone.geometry.dispose()
    this.stone.material.dispose()
    this.ground.geometry.dispose()
    this.ground.material.dispose()
    this.key.shadow.dispose()
    this.scene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    canvas.remove()
  }
}
