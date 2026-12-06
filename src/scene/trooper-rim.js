// Trooper rim-light shader & palette rim weights (split from anim-lab.js, NEON-054).
import * as THREE from 'three';

export const MAT_RIM = [.3, .68, .48, .96, .74, .14, .01, 1.2, .25, .48];
export const RIM_LOOKS = {
  a: new THREE.Color(0xe8b272),
  b: new THREE.Color(0xe83820),
  c: new THREE.Color(0x8ab4ea),
};

function getRimDebugMode() {
  const params = new URLSearchParams(location.search);
  if (!params.has('rimdebug')) return 0;
  return params.get('rimdebug') === 'w' ? 2 : 1;
}

export function makeTrooperSkinMaterial(ctx) {
  const rimDebug = getRimDebugMode();
  const rimUniforms = {
    uRimColor: { value: (RIM_LOOKS[ctx.lighting?.look] || RIM_LOOKS.a).clone() },
    uRimStrength: { value: 0.19 },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
    shader.vertexShader = 'attribute float aRimWeight;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vRimWeight = aRimWeight;\n  vObjNy = normalize(objectNormal).y;',
      );
    const applyLine = rimDebug === 2
      ? 'outgoingLight = vec3(clamp(vRimWeight, 0.0, 1.0) * 0.35);'
      : rimDebug === 1
        ? 'outgoingLight = w7Rim;'
        : 'outgoingLight += w7Rim;';
    shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nvarying float vRimWeight;\nvarying float vObjNy;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float w7NdV = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        float w7Fres = pow(1.0 - w7NdV, 2.8) * smoothstep(0.02, 0.14, w7NdV) * 0.92;
        float w7Up = 0.15 + 0.85 * smoothstep(-0.18, 0.40, vObjNy);
        float w7Lit = 0.35 + 0.65 * smoothstep(0.001, 0.014, dot(outgoingLight, vec3(0.299, 0.587, 0.114)));
        vec3 w7Rim = uRimColor * (w7Fres * w7Up * w7Lit * max(0.0, vRimWeight - 0.02) * uRimStrength);
        ${applyLine}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => (rimDebug ? `w7-trooper-skin-v3-dbg${rimDebug}` : 'w7-trooper-skin-v3');
  return { material, rimUniforms };
}

export function updateRimColor(rimUniforms, ctx, dt, story = false) {
  const target = RIM_LOOKS[ctx.lighting?.look] || RIM_LOOKS.a;
  if (!ctx.started || dt <= 0) rimUniforms.uRimColor.value.copy(target);
  else rimUniforms.uRimColor.value.lerp(target, 1 - Math.exp(-dt * (story ? 0.45 : 4.0)));
}
