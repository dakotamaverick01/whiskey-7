// Tier 3 photo-scanned cabin surfaces (NEON-019): CC0 1K ambientCG sets mapped in plane-local
// triplanar space via onBeforeCompile. Keeps per-look colours, riveted wall canvas, and bag vertex
// colours; ?tex=0 disables the whole pass for A/B comparison and iPhone fps checks.
import * as THREE from 'three';

const TEX_ROOT = 'assets/textures/';

const SETS = {
  skin: {
    id: 'PaintedMetal014',
    scale: 1.0,
    macroScale: 0.29,
    grimeScale: 0.28,
    colorAvg: 0.150,
    colorStrength: 0.42,
    normalStrength: 1.35,
    macroStrength: 0.35,
    roughAvg: 0.478,
    roughContrast: 0.85,
    grimeDarken: 0.36,
    grimeRough: 0.55,
    isFloor: 0.0,
  },
  metal: {
    id: 'Metal016',
    scale: 1.05,
    macroScale: 0.31,
    grimeScale: 0.29,
    colorAvg: 0.729,
    colorStrength: 0.52,
    normalStrength: 1.30,
    macroStrength: 0.30,
    roughAvg: 0.506,
    roughContrast: 0.90,
    grimeDarken: 0.32,
    grimeRough: 0.50,
    isFloor: 0.0,
  },
  wood: {
    id: 'DiamondPlate003',
    scale: 1.55,
    macroScale: 0.47,
    grimeScale: 0.28,
    colorAvg: 0.201,
    colorStrength: 0.65,
    normalStrength: 1.85,
    macroStrength: 0.32,
    roughAvg: 0.531,
    roughContrast: 1.05,
    grimeDarken: 0.44,
    grimeRough: 0.65,
    isFloor: 1.0,
  },
  kit: {
    id: 'Fabric030',
    scale: 5.5,
    macroScale: 1.7,
    grimeScale: 0.65,
    colorAvg: 0.111,
    colorStrength: 0.52,
    normalStrength: 1.25,
    macroStrength: 0.25,
    roughAvg: 0.728,
    roughContrast: 0.30,
    grimeDarken: 0.30,
    grimeRough: 0.35,
    isFloor: 0.0,
  },
};

const VERT_DECL = /* glsl */ `
varying vec3 vTriPos, vTriNorm, vObjViewX, vObjViewY, vObjViewZ;
`;

const VERT_BODY = /* glsl */ `
vec4 w7TriP = vec4( transformed, 1.0 );
vec3 w7TriN = objectNormal;
#ifdef USE_INSTANCING
  w7TriP = instanceMatrix * w7TriP;
  mat3 w7Im = mat3( instanceMatrix );
  w7TriN /= vec3( dot( w7Im[0], w7Im[0] ), dot( w7Im[1], w7Im[1] ), dot( w7Im[2], w7Im[2] ) );
  w7TriN = w7Im * w7TriN;
#endif
vTriPos = w7TriP.xyz;
vTriNorm = normalize( w7TriN );
vObjViewX = normalize( normalMatrix[0] );
vObjViewY = normalize( normalMatrix[1] );
vObjViewZ = normalize( normalMatrix[2] );
`;

const FRAG_DECL = /* glsl */ `
uniform sampler2D uTriColor, uTriNormal, uTriRough, uTriGrime;
uniform float uScale, uMacroScale, uGrimeScale;
uniform float uColorAvg, uColorStrength, uNormalStrength, uMacroStrength;
uniform float uRoughAvg, uRoughContrast, uGrimeDarken, uGrimeRough, uIsFloor;
varying vec3 vTriPos, vTriNorm, vObjViewX, vObjViewY, vObjViewZ;

vec3 w7TriWeights(vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  return w / max(w.x + w.y + w.z, 1e-4);
}
float w7TriF(sampler2D tex, vec3 p, vec3 w, float s) {
  return texture2D(tex, p.zy * s).r * w.x
       + texture2D(tex, p.xz * s).r * w.y
       + texture2D(tex, p.xy * s).r * w.z;
}
vec3 w7TriN(sampler2D tex, vec3 p, vec3 n, vec3 w, float s, float str) {
  vec3 tX = texture2D(tex, p.zy * s).xyz * 2.0 - 1.0;
  vec3 tY = texture2D(tex, p.xz * s).xyz * 2.0 - 1.0;
  vec3 tZ = texture2D(tex, p.xy * s).xyz * 2.0 - 1.0;
  tX.xy *= str; tY.xy *= str; tZ.xy *= str;
  vec3 nX = vec3(abs(tX.z) * n.x, tX.y + n.y, tX.x + n.z);
  vec3 nY = vec3(tY.x + n.x, abs(tY.z) * n.y, tY.y + n.z);
  vec3 nZ = vec3(tZ.x + n.x, tZ.y + n.y, abs(tZ.z) * n.z);
  return normalize(nX * w.x + nY * w.y + nZ * w.z);
}
`;

const FRAG_COLOR = /* glsl */ `
vec3 w7N = normalize(vTriNorm);
vec3 w7W = w7TriWeights(w7N);
vec3 w7Cab = uIsFloor > 0.5 ? vec3(vTriPos.x, 0.0, -vTriPos.y) : vTriPos;
float w7GrimeTex = w7TriF(uTriGrime, w7Cab + vec3(1.7, 0.4, 2.3), w7W, uGrimeScale);
float w7LowWall = 1.0 - smoothstep(0.05, 0.90, w7Cab.y);
float w7Edge = smoothstep(0.24, 0.78, abs(w7Cab.x));
float w7Door = 1.0 - smoothstep(0.45, 1.85, length(w7Cab - vec3(-0.95, 0.85, 3.30)));
float w7PosBias = uIsFloor > 0.5
  ? clamp(0.35 + 0.65 * w7Edge + 0.45 * w7Door, 0.0, 1.35)
  : clamp(0.28 + 0.60 * w7LowWall + 0.50 * w7Door, 0.0, 1.35);
float w7Grime = clamp(w7GrimeTex * w7PosBias, 0.0, 1.0);

float w7Col = w7TriF(uTriColor, vTriPos, w7W, uScale);
float w7Det = clamp(w7Col / max(uColorAvg, 0.02), 0.38, 1.75);
float w7Comp = 1.0 + 0.16 * uGrimeDarken;
diffuseColor.rgb *= mix(1.0, w7Det, uColorStrength) * (1.0 - w7Grime * uGrimeDarken) * w7Comp;
`;

const FRAG_ROUGH = /* glsl */ `
float w7R = w7TriF(uTriRough, vTriPos, w7W, uScale);
float w7RMod = clamp(roughnessFactor + (w7R - uRoughAvg) * uRoughContrast, 0.15, 0.98);
roughnessFactor = mix(w7RMod, 0.96, w7Grime * uGrimeRough);
`;

const FRAG_NORMAL = /* glsl */ `
vec3 w7N1 = w7TriN(uTriNormal, vTriPos, w7N, w7W, uScale, uNormalStrength);
vec3 w7N2 = w7TriN(uTriNormal, vTriPos + vec3(3.1, 1.7, 2.9), w7N1, w7W, uMacroScale, uMacroStrength);
vec3 w7NView = normalize(vObjViewX * w7N2.x + vObjViewY * w7N2.y + vObjViewZ * w7N2.z);
normal = normalize(w7NView * faceDirection);
`;

function loadTex(loader, relPath, isColor, maxAniso) {
  const t = loader.load(TEX_ROOT + relPath);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

function patchMaterial(mat, key, spec, loader, grimeTex, maxAniso) {
  if (!mat) return;
  const dir = spec.id + '/';
  const colorTex = loadTex(loader, dir + 'Color.jpg', true, maxAniso);
  const normalTex = loadTex(loader, dir + 'NormalGL.jpg', false, maxAniso);
  const roughTex = loadTex(loader, dir + 'Roughness.jpg', false, maxAniso);

  mat.customProgramCacheKey = () => 'w7-surf-' + key;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTriColor: { value: colorTex },
      uTriNormal: { value: normalTex },
      uTriRough: { value: roughTex },
      uTriGrime: { value: grimeTex },
      uScale: { value: spec.scale },
      uMacroScale: { value: spec.macroScale },
      uGrimeScale: { value: spec.grimeScale },
      uColorAvg: { value: spec.colorAvg },
      uColorStrength: { value: spec.colorStrength },
      uNormalStrength: { value: spec.normalStrength },
      uMacroStrength: { value: spec.macroStrength },
      uRoughAvg: { value: spec.roughAvg },
      uRoughContrast: { value: spec.roughContrast },
      uGrimeDarken: { value: spec.grimeDarken },
      uGrimeRough: { value: spec.grimeRough },
      uIsFloor: { value: spec.isFloor },
    });

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_DECL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_DECL)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL);
  };
  mat.needsUpdate = true;
}

export function applySurfaces(ctx) {
  if (new URLSearchParams(location.search).get('tex') === '0') return;
  const cabin = ctx?.cabin;
  if (!cabin) return;

  const maxAniso = Math.min(4, ctx.renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  const loader = new THREE.TextureLoader();
  const grimeTex = loadTex(loader, 'SurfaceImperfections017/Grime.jpg', false, maxAniso);

  patchMaterial(cabin.materials.skin, 'skin', SETS.skin, loader, grimeTex, maxAniso);
  patchMaterial(cabin.materials.metal, 'metal', SETS.metal, loader, grimeTex, maxAniso);
  patchMaterial(cabin.materials.wood, 'wood', SETS.wood, loader, grimeTex, maxAniso);

  const kitMesh = cabin.group.getObjectByName('kitBags');
  if (kitMesh?.material) {
    patchMaterial(kitMesh.material, 'kit', SETS.kit, loader, grimeTex, maxAniso);
  }
}
