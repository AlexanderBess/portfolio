import { Color, PerspectiveCamera, type MeshStandardMaterial, type WebGLRenderer } from 'three'

const graphite = new Color('#100f10')
// Pad the moving window so native scrolling can advance between rendered frames.
const windowPadding = 96

export class LabCompositing {
  private readonly extendedCamera = new PerspectiveCamera()
  private readonly groundBlend = { value: 0 }
  private dirty = true
  private fullWidth = 0
  private fullHeight = 0
  private top = 0
  private height = 0
  private pixelRatio = 0
  active = false

  constructor(private readonly host: HTMLElement, readonly bounds: HTMLElement, private readonly renderer: WebGLRenderer) {}

  setActive(active: boolean) {
    this.active = active
    this.groundBlend.value = Number(active)
    this.invalidate()
  }

  invalidate() { this.dirty = true }

  get background() { return this.active ? null : graphite }

  attachGround(material: MeshStandardMaterial) {
    const compile = material.onBeforeCompile.bind(material)
    const cacheKey = material.customProgramCacheKey()
    material.transparent = true
    material.customProgramCacheKey = () => `${cacheKey}:descent-composite`
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.labGroundBlend = this.groundBlend
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float labGroundBlend;')
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          gl_FragColor.a *= 1.0 - labGroundBlend * smoothstep(19.0, 49.0, vFogDepth);`)
    }
  }

  size(width: number, height: number, pixelRatio: number) {
    if (width !== this.fullWidth || height !== this.fullHeight) this.dirty = true
    this.fullWidth = width
    this.fullHeight = height
    // Read the scroll position only when viewport geometry actually changes.
    if (this.dirty) {
      const viewTop = this.active ? this.host.getBoundingClientRect().top : 0
      const viewportHeight = window.innerHeight
      const above = Math.round(viewportHeight * 1.15)
      const below = Math.round(viewportHeight * .42)
      const first = this.active
        ? Math.min(height + below - 1, Math.max(-above, Math.floor(-viewTop / windowPadding) * windowPadding - windowPadding))
        : 0
      const last = this.active ? Math.min(height + below, first + viewportHeight + windowPadding * 3) : height
      this.host.style.setProperty('--lab-render-above', `${above}px`)
      this.host.style.setProperty('--lab-render-below', `${below}px`)
      this.renderer.domElement.style.position = this.active ? 'absolute' : ''
      this.renderer.domElement.style.top = this.active ? `${first + above}px` : ''
      this.renderer.domElement.style.height = this.active ? `${last - first}px` : '100%'
      this.top = first
      this.height = Math.max(1, last - first)
      this.dirty = false
    }
    const size = this.renderer.domElement
    if (size.width !== Math.floor(width * pixelRatio) || size.height !== Math.floor(this.height * pixelRatio) || this.pixelRatio !== pixelRatio) {
      this.renderer.setDrawingBufferSize(width, this.height, pixelRatio)
      this.pixelRatio = pixelRatio
    }
  }

  camera(camera: PerspectiveCamera) {
    if (!this.active) return camera

    // The original frame is a pixel-aligned subregion of the extended frustum.
    // Keep the original camera untouched for composition, gate tests and timing.
    this.extendedCamera.copy(camera, false)
    this.extendedCamera.setViewOffset(this.fullWidth, this.fullHeight, 0, this.top, this.fullWidth, this.height)
    return this.extendedCamera
  }
}
