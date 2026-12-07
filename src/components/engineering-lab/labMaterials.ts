import { Mesh, MeshStandardMaterial, type Group } from 'three'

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
  raw: '#c7c1b2', rough: '#d6cebf', fine: '#e3dccf', satin: '#eee6d8',
}

// Samples are expressed in scene units. All surfaces share the same derivative
// bump path, so highlights change without moving vertices or affecting shadows.
const surfaceFunctions = /* glsl */ `
varying vec3 vLabPosition;

vec4 labHash(vec4 p) {
  p = fract(p * .1031);
  p *= p + 33.33;
  return fract(p * (p + p));
}

float labNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 cells = dot(i, vec3(1.0, 57.0, 113.0)) + vec4(0.0, 1.0, 57.0, 58.0);
  vec4 corners = mix(labHash(cells), labHash(cells + 113.0), f.z);
  vec2 rows = mix(corners.xz, corners.yw, f.x);
  return mix(rows.x, rows.y, f.y);
}

float labDetailVisibility(float footprint) {
  return 1.0 - smoothstep(.35, .95, footprint);
}

// Fade the slope after differentiating the height to avoid nested derivatives.
vec2 labSlope(float height, float visibility) {
  return vec2(dFdx(height), dFdy(height)) * visibility;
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

const marbleBody = /* glsl */ `
vec3 stone = vLabPosition;
float footprint = max(length(dFdx(stone)), length(dFdy(stone)));
float body = labNoise(stone * vec3(4.1, 3.1, 1.9));
float mineralHeight = labNoise(stone * 19.0 + body * .8);
float mineralDetail = labDetailVisibility(footprint * 19.0);
float mineral = mix(.5, mineralHeight, mineralDetail);
vec3 strata = vec3(stone.x + .64 * stone.z, stone.y, stone.z - .37 * stone.x);
float cloud = labNoise(strata * vec3(3.5, 4.2, 11.0) + body * 1.4);
diffuseColor.rgb *= mix(vec3(.78, .75, .72), vec3(1.03, 1.015, .99), .66 * body + .34 * cloud);
`

const finishes: Record<Finish, string> = {
  raw: /* glsl */ `
    float bed = labNoise(strata * vec3(13.0, 14.0, 8.0) + cloud * 1.8);
    float cleavage = smoothstep(.26, .65, bed + .12 * body);
    float detail = labDetailVisibility(footprint * 17.0);
    float crystal = smoothstep(.34, .74, mineralHeight);
    vec2 labGradient = labSlope(.0019 * cleavage, detail) + labSlope(.00055 * crystal, mineralDetail);
    float labRoughness = .88 + mineral * .10;
    diffuseColor.rgb *= .89 + .16 * cloud + detail * (.11 * cleavage + .042 * (crystal - .5));
  `,
  rough: /* glsl */ `
    // Stagger and vary the depth of blows along the worked surface.
    vec3 struck = stone * vec3(31.0, 28.0, 37.0);
    struck.x += .57 * sin(.41 * struck.z + body * 5.0) + body * 1.7;
    float strike = labNoise(struck);
    float bruise = smoothstep(.24, .64, strike);
    float point = 1.0 - smoothstep(.12, .39, strike);
    float detail = labDetailVisibility(footprint * 37.0);
    float worked = .25 + .75 * smoothstep(.33, .67, cloud);
    vec2 labGradient = labSlope(.0014 * bruise - .0029 * point, detail * worked) + labSlope(.0008 * mineralHeight, mineralDetail);
    float labRoughness = .72 + .15 * mineral;
    diffuseColor.rgb *= .99 + detail * worked * (.05 * (bruise - .5) - .075 * point);
  `,
  fine: /* glsl */ `
    // Long, shallow cuts follow a diagonal tool pass in the registered stone.
    vec3 cut = vec3(stone.x + .43 * stone.z, stone.y - .31 * stone.z, stone.z);
    float passes = labNoise(cut * vec3(81.0, 64.0, 13.0) + .8 * body);
    float detail = labDetailVisibility(footprint * 81.0);
    vec2 labGradient = labSlope(.0011 * passes, detail) + labSlope(.0010 * mineralHeight, mineralDetail);
    float labRoughness = .60 + .13 * cloud + .10 * (passes - .5) * detail;
    diffuseColor.rgb *= 1.0 + .09 * (passes - .5) * detail;
  `,
  satin: /* glsl */ `
    vec2 labGradient = labSlope(.0006 * mineralHeight, mineralDetail);
    float labRoughness = .41 + .12 * cloud;
    diffuseColor.rgb += vec3(.035, .025, .013) * smoothstep(.29, .75, cloud);
  `,
  basalt: /* glsl */ `
    vec3 rock = vLabPosition;
    float footprint = max(length(dFdx(rock)), length(dFdy(rock)));
    float cooled = labNoise(rock * vec3(7.0, 6.0, 3.0));
    float pores = labNoise(rock * 34.0 + cooled * 1.8);
    float grain = smoothstep(.15, .47, pores);
    float detail = labDetailVisibility(footprint * 34.0);
    diffuseColor.rgb *= .16 + .14 * cooled - .026 * (1.0 - grain) * detail;
    vec2 labGradient = labSlope(.0032 * cooled, 1.0) + labSlope(.0010 * grain, detail);
    float labRoughness = .95 + .045 * cooled;
  `,
  sand: /* glsl */ `
    // The plane's local XY is the ground plane. The ripples vary in spacing
    // and peter out between wind lanes. Fine grains fade below a pixel.
    vec2 ground = vLabPosition.xy;
    float footprint = max(length(dFdx(ground)), length(dFdy(ground)));
    float drift = labNoise(vec3(ground * .62, 2.4));
    float lane = .55 * ground.x + ground.y;
    float rippleFade = labDetailVisibility(fwidth(lane) * 4.1);
    float ripple = sin(25.7 * lane + 1.7 * sin(2.0 * ground.x) + 3.0 * drift) * smoothstep(.2, .68, drift);
    float grain = labNoise(vec3(ground * 97.0, 4.1));
    float detail = labDetailVisibility(footprint * 97.0);
    float contact = smoothstep(.40, 1.12, length(ground * vec2(1.0, 1.45)));
    float pool = exp(-.105 * dot(ground, ground));
    diffuseColor.rgb *= mix(.21, 1.0, pool) * mix(.49, 1.0, contact);
    diffuseColor.rgb *= .83 + .27 * drift + .17 * (grain - .5) * detail + .11 * ripple * rippleFade;
    vec2 labGradient = labSlope(.0019 * ripple, rippleFade) + labSlope(.0014 * grain, detail);
    float labRoughness = .96 + .06 * (grain - .5) * detail;
  `,
}

const solarVeins = /* glsl */ `
float labSeam(float distanceToSeam, float width, float pixelWidth) {
  float edge = max(pixelWidth * .65, .0005);
  return (1.0 - smoothstep(width, width + edge, abs(distanceToSeam))) * width / (width + edge);
}
`

function solarColor(strength: number) {
  return /* glsl */ `
    // Fold the mineral beds in the same volume as the host rock. Each bed
    // splits and reconnects as the displacement crosses its parent seam.
    float fold = labNoise(strata * vec3(2.7, 3.2, 3.1) + vec3(4.0, 9.0, 2.0));
    float sheet = dot(stone, vec3(.50, -.43, -.61)) + .26 * fold + .045 * cloud;
    float pixel = fwidth(sheet);
    float mainBed = sheet + .36;
    float primary = min(abs(mainBed), abs(sheet - .10));
    float width = mix(.0024, .012, smoothstep(.26, .78, cloud));
    float seam = labSeam(primary, width, pixel) * smoothstep(.15, .62, fold);
    float fork = mainBed + .094 * (fold - .44) * smoothstep(.18, .69, body);
    float branches = labSeam(fork, width * .47, fwidth(fork)) * smoothstep(.21, .67, cloud);
    branches = max(branches, labSeam(sheet + .77 + .06 * body, width * .42, pixel) * smoothstep(.27, .67, fold));
    float halo = labSeam(primary + .012 * (cloud - .5), width + .025, pixel) * .28 * smoothstep(.21, .73, body);
    vec3 copper = vec3(.38, .135, .060);
    vec3 amber = vec3(.68, .36, .12);
    vec3 gold = vec3(.79, .56, .26);
    vec3 vein = mix(mix(copper, amber, fold), gold, smoothstep(.43, .86, mineral));
    float deposit = max(seam, max(halo, branches * .71));
    float labInclusion = ${strength} * deposit;
    diffuseColor.rgb = mix(diffuseColor.rgb, vein, labInclusion);
  `
}

function applySurface(material: MeshStandardMaterial, finish: Finish, solar: SolarMarble = 'none') {
  const marble = finish !== 'sand' && finish !== 'basalt'
  const coordinates = finish === 'sand' ? 'position' : 'vec3(position.x, -position.z, position.y)'
  const veins = solar === 'none' ? '' : solarColor(solar === 'subtle' ? .29 : .88)
  material.metalness = 0
  material.customProgramCacheKey = () => `lab-surface:${finish}:${solar}`
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLabPosition;')
      // Capture before instance and model transforms. In particular, moving a
      // fragment must carry the marks along with it.
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLabPosition = ${coordinates};`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + surfaceFunctions + (solar === 'none' ? '' : solarVeins))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' +
        (marble ? marbleBody : '') + finishes[finish] + veins)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = labRoughness;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = labBump(normal, labGradient, faceDirection);')
    if (solar !== 'none') {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = .30 * labInclusion;\nroughnessFactor -= .13 * labInclusion;')
    }
  }
}

export function finishMarble(model: Group, defaultFinish: 'raw' | 'satin', solar: SolarMarble = 'none') {
  const materials = standardMaterials(model)
  for (const material of materials) {
    const region = regions[material.name.replace(/\.\d+$/, '')]
    // Keep the original clay value differences on the Concept facets.
    if (region) material.color.set(ivory[region])
    applySurface(material, region ?? defaultFinish, solar)
  }
}

export function finishBasalt(model: Group) {
  for (const material of standardMaterials(model)) {
    // Keep the GLB's dark facet values and its opaque depth-writing surfaces.
    applySurface(material, 'basalt')
  }
}

export function makeVolcanicSand() {
  const material = new MeshStandardMaterial({ color: '#16191e', roughness: 1, toneMapped: false })
  applySurface(material, 'sand')
  return material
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
