import { Mesh, MeshStandardMaterial, type Group } from 'three'
import type { LabSurface, LabTextures } from './labTextures'

type MarbleFinish = 'raw' | 'rough' | 'fine' | 'satin'
type Finish = MarbleFinish | 'basalt' | 'sand'
type SolarMarble = 'none' | 'subtle' | 'full'

const regions: Readonly<Partial<Record<string, MarbleFinish>>> = {
  RAW_STONE: 'raw',
  ROUGH_CARVING: 'rough',
  FINE_CARVING: 'fine',
  FINISHED_MARBLE: 'satin',
}

const ivory: Record<MarbleFinish, string> = {
  raw: '#ded8cc', rough: '#e1dace', fine: '#e8e1d5', satin: '#eee8dc',
}

const projection = /* glsl */ `
varying vec3 vLabPosition;
varying vec3 vLabNormal;
uniform sampler2D labColorMap;
uniform sampler2D labSurfaceMap;

struct LabSample {
  vec3 color;
  vec3 gradient;
  float roughness;
};

// RG is signed OpenGL normal XY. B holds linear roughness. Reconstruct
// positive Z after filtering, then convert the normal to a height slope.
vec2 labSurfaceSlope(vec3 packedSurface) {
  vec2 xy = (packedSurface.rg * 255.0 - 128.0) / 127.0;
  return -xy * inversesqrt(max(1.0 - dot(xy, xy), .16));
}

float labLuminance(vec3 color) {
  return dot(color, vec3(.2126, .7152, .0722));
}

LabSample labPlanar(sampler2D albedo, sampler2D surface, vec2 uv, vec2 dx, vec2 dy) {
  vec3 data = textureGrad(surface, uv, dx, dy).rgb;
  return LabSample(textureGrad(albedo, uv, dx, dy).rgb, vec3(labSurfaceSlope(data), 0.0), data.b);
}

LabSample labTriplanar(sampler2D albedo, sampler2D surface, vec3 p, vec3 weights) {
  // Skip projections that have faded out. Explicit gradients keep mip selection
  // valid when adjacent pixels use different axes.
  vec3 dx = dFdx(p);
  vec3 dy = dFdy(p);
  LabSample empty = LabSample(vec3(0.0), vec3(0.0), 0.0);
  LabSample x = empty;
  LabSample y = empty;
  LabSample z = empty;
  if (weights.x > 0.0) x = labPlanar(albedo, surface, p.yz, dx.yz, dy.yz);
  if (weights.y > 0.0) y = labPlanar(albedo, surface, p.zx, dx.zx, dy.zx);
  if (weights.z > 0.0) z = labPlanar(albedo, surface, p.xy, dx.xy, dy.xy);
  return LabSample(
    x.color * weights.x + y.color * weights.y + z.color * weights.z,
    x.gradient.zxy * weights.x + y.gradient.yzx * weights.y + z.gradient * weights.z,
    dot(vec3(x.roughness, y.roughness, z.roughness), weights)
  );
}

vec3 labBump(vec3 normal, vec2 slope, float faceDirection) {
  vec3 dx = dFdx(-vViewPosition);
  vec3 dy = dFdy(-vViewPosition);
  vec3 rx = cross(dy, normal);
  vec3 ry = cross(normal, dx);
  float det = dot(dx, rx) * faceDirection;
  vec3 gradient = slope.x * rx + slope.y * ry;
  return normalize(normal - sign(det) * gradient / max(abs(det), 1e-10));
}
`

// A localized tool pass on the worked regions. The stone grain comes from the
// maps. Only the tool marks use a height function, evaluated in marble_local.
const toolMarks = /* glsl */ `
vec4 labHash(vec4 p) {
  p = fract(p * .1031);
  p *= p + 33.33;
  return fract(p * (p + p));
}

float labToolNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 cells = dot(i, vec3(1.0, 57.0, 113.0)) + vec4(0.0, 1.0, 57.0, 58.0);
  vec4 corners = mix(labHash(cells), labHash(cells + 113.0), f.z);
  vec2 rows = mix(corners.xz, corners.yw, f.x);
  return mix(rows.x, rows.y, f.y);
}

vec2 labCarving(vec3 p, float stoneValue, float strength) {
  vec3 cut = vec3(p.x + .43 * p.z, p.y - .31 * p.z, p.z) * vec3(58.0, 29.0, 9.0);
  cut.x += .55 * sin(.58 * cut.z);
  float mark = smoothstep(.18, .45, labToolNoise(cut));
  float footprint = max(length(dFdx(cut)), length(dFdy(cut)));
  float visibility = 1.0 - smoothstep(.35, .95, footprint);
  return vec2(dFdx(mark), dFdy(mark)) * visibility * smoothstep(.09, .32, stoneValue) * strength;
}
`

const triplanarWeights = /* glsl */ `
  vec3 weights = abs(normalize(vLabNormal));
  weights *= weights;
  weights *= weights;
  weights *= smoothstep(vec3(.002), vec3(.025), weights);
  weights /= weights.x + weights.y + weights.z;
`

const sandSurface = /* glsl */ `
  vec2 groundUV = vLabPosition.xy * .36;
  LabSample sampleData = labPlanar(labColorMap, labSurfaceMap, groundUV, dFdx(groundUV), dFdy(groundUV));
  float tone = labLuminance(sampleData.color);
  float contact = smoothstep(.40, 1.12, length(vLabPosition.xy * vec2(1.0, 1.45)));
  float pool = exp(-.105 * dot(vLabPosition.xy, vLabPosition.xy));
  diffuseColor.rgb *= (.48 + 1.90 * tone) * mix(.21, 1.0, pool) * mix(.49, 1.0, contact);
  float labRoughness = .81 + .24 * sampleData.roughness;
  vec3 labGradient = sampleData.gradient * .46;
`

const basaltSurface = /* glsl */ `
  ${triplanarWeights}
  LabSample sampleData = labTriplanar(labColorMap, labSurfaceMap, vLabPosition * .64, weights);
  diffuseColor.rgb *= .12 + 5.3 * labLuminance(sampleData.color);
  float labRoughness = .79 + .19 * sampleData.roughness;
  vec3 labGradient = sampleData.gradient * .47;
`

const cinematicSandSurface = /* glsl */ `
  vec2 groundUV = vLabPosition.xy * .36;
  // The study's second layer uses a 26-degree rotation and 0.56 scale.
  mat2 coarseMapping = .56 * mat2(.898794, .438371, -.438371, .898794);
  vec2 coarseUV = coarseMapping * groundUV + vec2(.37, .61);
  vec2 dx = dFdx(groundUV);
  vec2 dy = dFdy(groundUV);
  LabSample coarse = labPlanar(labColorMap, labSurfaceMap, coarseUV, coarseMapping * dx, coarseMapping * dy);
  float distanceFade = 1.0 - smoothstep(10.0, 29.0, length(vViewPosition));
  float fineWeight = .65 * distanceFade;
  float tone = labLuminance(coarse.color);
  float relief = coarse.roughness;
  // Keep the coarse bed and the fine ripple relief at separate strengths.
  vec2 slope = coarse.gradient.xy * coarseMapping * (.35 * distanceFade);
  if (fineWeight > 0.0) {
    LabSample fine = labPlanar(labColorMap, labSurfaceMap, groundUV, dx, dy);
    tone = mix(tone, labLuminance(fine.color), fineWeight);
    relief = mix(relief, fine.roughness, fineWeight);
    slope += fine.gradient.xy * (1.25 * fineWeight);
  }
  float contact = smoothstep(.40, 1.12, length(vLabPosition.xy * vec2(1.0, 1.45)));
  float pool = exp(-.045 * dot(vLabPosition.xy, vLabPosition.xy));
  float contrast = mix(.83, .64 + 2.0 * tone, distanceFade);
  diffuseColor.rgb *= contrast * mix(.30, 1.0, pool) * mix(.55, 1.0, contact);
  float labRoughness = .68 + .22 * relief;
  vec3 labGradient = vec3(slope, 0.0);
`

const cinematicBasaltSurface = /* glsl */ `
  ${triplanarWeights}
  LabSample sampleData = labTriplanar(labColorMap, labSurfaceMap, vLabPosition * .64, weights);
  float tone = labLuminance(sampleData.color);
  diffuseColor.rgb *= (.19 + 3.15 * tone) * vec3(.90, .94, 1.03);
  float labRoughness = .62 + .24 * sampleData.roughness;
  vec3 labGradient = sampleData.gradient * .52;
`

function marbleSurface(finish: MarbleFinish, polish: number, solar: SolarMarble, cinematic: boolean) {
  const raw = polish < 1 ? /* glsl */ `
    LabSample raw = labTriplanar(labColorMap, labSurfaceMap, stone * vec3(.52, .52, .32), weights);
    float rawValue = labLuminance(raw.color);
    vec3 rawColor = .53 + 1.37 * raw.color;
    vec3 rawGradient = raw.gradient * ${finish === 'raw' ? '.55' : '.38'};
    float rawRoughness = .25 + .69 * raw.roughness;
  ` : ''
  const fine = polish > 0 ? /* glsl */ `
    LabSample fine = labTriplanar(${polish < 1 ? 'labFineColor, labFineSurface' : 'labColorMap, labSurfaceMap'}, stone * .48 + vec3(.11, .38, .20), weights);
    vec3 fineColor = ${cinematic ? 'fine.color' : 'mix(vec3(.74), fine.color * 2.0, .66)'};
    vec3 fineGradient = fine.gradient * ${cinematic ? '.15' : '.24'};
    float fineRoughness = ${cinematic
      ? (solar === 'full' ? 'mix(.29, .56, fine.roughness)' : 'fine.roughness')
      : '.43 + .60 * fine.roughness'};
  ` : ''
  const layers = polish === 0 ? 'raw' : polish === 1 ? 'fine' : undefined
  const factor = polish.toFixed(2)
  const blend = (attribute: string) => layers ? layers + attribute : `mix(raw${attribute}, fine${attribute}, ${factor})`
  const solarTint = !cinematic && polish > 0 && solar !== 'none' ? /* glsl */ `
    // Traces follow darker minerals already present in Marble 012.
    float inclusion = 1.0 - smoothstep(.25, .43, labLuminance(fine.color));
    color = mix(color, color * vec3(1.18, .89, .62), inclusion * ${solar === 'subtle' ? '.12' : '.37'});
  ` : ''
  return /* glsl */ `
    ${triplanarWeights}
    vec3 stone = vLabPosition;
    ${raw}
    ${fine}
    vec3 color = ${blend('Color')};
    ${solarTint}
    diffuseColor.rgb *= color;
    float labRoughness = ${blend('Roughness')};
    vec3 labGradient = ${blend('Gradient')};
  `
}

function applySurface(
  material: MeshStandardMaterial,
  finish: Finish,
  primary: LabSurface,
  fragment: string,
  variant = '',
  fine?: LabSurface,
) {
  const planar = finish === 'sand'
  const coordinates = planar ? 'position' : 'vec3(position.x, -position.z, position.y)'
  const normals = planar ? 'normal' : 'vec3(normal.x, -normal.z, normal.y)'
  const worked = finish === 'rough' || finish === 'fine'
  material.metalness = 0
  material.customProgramCacheKey = () => `lab-pbr:${finish}:${variant}`
  material.onBeforeCompile = shader => {
    shader.uniforms.labColorMap = { value: primary.color }
    shader.uniforms.labSurfaceMap = { value: primary.surface }
    if (fine) {
      shader.uniforms.labFineColor = { value: fine.color }
      shader.uniforms.labFineSurface = { value: fine.surface }
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLabPosition;\nvarying vec3 vLabNormal;')
      // Read before model and instance transforms so the texture stays on the stone.
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLabPosition = ${coordinates};\nvLabNormal = ${normals};`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + projection +
        (fine ? '\nuniform sampler2D labFineColor;\nuniform sampler2D labFineSurface;\n' : '') +
        (worked ? toolMarks : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragment)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = labRoughness;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        vec2 labSlope = vec2(dot(labGradient, dFdx(vLabPosition)), dot(labGradient, dFdy(vLabPosition)));
        ${worked ? `labSlope += labCarving(vLabPosition, rawValue, ${finish === 'rough' ? '.0015' : '.00055'});` : ''}
        normal = labBump(normal, labSlope, faceDirection);
      `)
  }
}

export function finishMarble(
  model: Group,
  textures: Pick<LabTextures, 'primordial'> & Partial<Pick<LabTextures, 'fine'>>,
  defaultFinish: 'raw' | 'satin',
  solar: SolarMarble = 'none',
  cinematic = false,
) {
  for (const material of standardMaterials(model)) {
    const region = regions[material.name.replace(/\.\d+$/, '')]
    const finish = region ?? defaultFinish
    // Keep the original value differences on the Concept facets.
    if (region) material.color.set(ivory[region])
    const polish = finish === 'satin' ? (solar === 'subtle' ? .79 : 1)
      : finish === 'fine' ? (solar === 'subtle' ? .62 : solar === 'full' ? .88 : 0)
        : 0
    const primary = polish === 1 ? textures.fine : textures.primordial
    if (!primary || (polish > 0 && !textures.fine)) throw new Error('Fine Marble is unavailable')
    const blend = polish > 0 && polish < 1 ? textures.fine : undefined
    const tint = polish > 0 ? solar : 'none'
    if (cinematic && polish > 0) {
      material.emissive.set(0x000000)
      if (polish === 1) material.color.set(0xffffff)
    }
    applySurface(material, finish, primary, marbleSurface(finish, polish, tint, cinematic),
      `${polish}:${tint}:${cinematic}`, blend)
  }
}

export function finishBasalt(model: Group, textures: Pick<LabTextures, 'basalt'>, cinematic = false) {
  for (const material of standardMaterials(model)) {
    applySurface(material, 'basalt', textures.basalt, cinematic ? cinematicBasaltSurface : basaltSurface, String(cinematic))
  }
}

export function finishVolcanicSand(material: MeshStandardMaterial, textures: Pick<LabTextures, 'sand'>, cinematic = false) {
  applySurface(material, 'sand', textures.sand, cinematic ? cinematicSandSurface : sandSurface, String(cinematic))
}

function standardMaterials(model: Group) {
  const materials = new Set<MeshStandardMaterial>()
  model.traverse(object => {
    if (!(object instanceof Mesh)) return
    for (const material of [object.material].flat()) {
      if (material instanceof MeshStandardMaterial) materials.add(material)
    }
  })
  return materials
}
