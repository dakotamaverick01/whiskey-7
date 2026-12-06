// Crew hand props (?crew&props): D-ration chocolate bars (Port 3 broken, Starboard 6),
// cigarette with blooming flickering ember (Starboard 2), and rosary (Port 2).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CAST_PROPS = {
  'Port 2': 'rosary',
  'Port 3': 'chocolate_broken',
  'Starboard 2': 'cigarette',
  'Starboard 6': 'chocolate',
};

const emberUniforms = {
  uEmberColor: { value: new THREE.Color(14.0, 3.2, 0.35) },
  uEmberIntensity: { value: 0.85 },
};

let sharedMat = null;
let cigMat = null;
const geoCache = {};

function getSharedMaterial() {
  if (!sharedMat) {
    sharedMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.12,
    });
  }
  return sharedMat;
}

function getCigaretteMaterial() {
  if (!cigMat) {
    cigMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
    });
    cigMat.onBeforeCompile = (shader) => {
      shader.uniforms.uEmberColor = emberUniforms.uEmberColor;
      shader.uniforms.uEmberIntensity = emberUniforms.uEmberIntensity;
      shader.vertexShader = 'attribute float aEmissive;\nvarying float vEmissive;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n  vEmissive = aEmissive;',
        );
      shader.fragmentShader = 'uniform vec3 uEmberColor;\nuniform float uEmberIntensity;\nvarying float vEmissive;\n' +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uEmberColor * (vEmissive * uEmberIntensity);',
        );
    };
    cigMat.customProgramCacheKey = () => 'w7-crew-cigarette-v2';
  }
  return cigMat;
}

function prepPiece(raw, hex, emissive = null) {
  const g = raw.index ? raw.toNonIndexed() : raw;
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex).convertSRGBToLinear();
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  if (emissive !== null) {
    const em = new Float32Array(n);
    em.fill(emissive);
    g.setAttribute('aEmissive', new THREE.BufferAttribute(em, 1));
  }
  return g;
}

// 1944 US D-ration chocolate bar: ~10 x 4 x 2.5 cm, brown wax-paper wrapper + lighter label band.
// Broken variant (Port 3) exposes a jagged dark-chocolate end past the torn wrapper along +Y.
function buildChocolateGeo(broken) {
  const key = broken ? 'chocolate_broken' : 'chocolate';
  if (geoCache[key]) return geoCache[key];
  const parts = [];
  const wrapLen = broken ? 0.072 : 0.10;
  const wrapY = broken ? -0.014 : 0.0;

  const wrapper = new THREE.BoxGeometry(0.025, wrapLen, 0.04);
  wrapper.translate(0, wrapY, 0);
  parts.push(prepPiece(wrapper, 0x99704c));

  const label = new THREE.BoxGeometry(0.0264, 0.036, 0.0414);
  label.translate(0, wrapY - 0.004, 0);
  parts.push(prepPiece(label, 0xdec89c));

  const stripe = new THREE.BoxGeometry(0.0268, 0.032, 0.009);
  stripe.translate(0, wrapY - 0.004, 0.004);
  parts.push(prepPiece(stripe, 0x5c422c));

  if (broken) {
    // Exposed dark D-ration chocolate block + chipped bite step
    const chocMain = new THREE.BoxGeometry(0.022, 0.024, 0.036);
    chocMain.translate(0, 0.032, 0);
    parts.push(prepPiece(chocMain, 0x24120a));

    const chocTip = new THREE.BoxGeometry(0.020, 0.010, 0.020);
    chocTip.translate(0.001, 0.046, -0.007);
    parts.push(prepPiece(chocTip, 0x1a0d06));

    // Torn wax-paper cuff edge
    const cuff = new THREE.BoxGeometry(0.0266, 0.005, 0.0418);
    cuff.translate(0, 0.021, 0);
    parts.push(prepPiece(cuff, 0xad845c));
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  geoCache[key] = merged;
  return merged;
}

// Cigarette: 8.5 cm x 0.8 cm white paper, short tan tip, ash band, and ~4 mm glowing orange ember.
// Built along +Y so base (tan tip) is at y = 0 and glowing ember is at y = 0.085.
function buildCigaretteGeo() {
  if (geoCache.cigarette) return geoCache.cigarette;
  const r = 0.004;
  const parts = [];

  const tip = new THREE.CylinderGeometry(r, r, 0.018, 8, 1);
  tip.translate(0, 0.009, 0);
  parts.push(prepPiece(tip, 0xd4a46a, 0));

  const paper = new THREE.CylinderGeometry(r, r, 0.060, 8, 1);
  paper.translate(0, 0.018 + 0.030, 0);
  parts.push(prepPiece(paper, 0xf2eee4, 0));

  const ash = new THREE.CylinderGeometry(r * 0.96, r, 0.005, 8, 1);
  ash.translate(0, 0.078 + 0.0025, 0);
  parts.push(prepPiece(ash, 0x524c47, 0.25));

  const ember = new THREE.SphereGeometry(0.0046, 8, 6);
  ember.translate(0, 0.085, 0);
  parts.push(prepPiece(ember, 0xff6a1a, 1.0));

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  geoCache.cigarette = merged;
  return merged;
}

// Rosary: ~40 small dark beads (6 mm) on a loop draped from hand_r toward hand_l + pendant & crucifix.
// All merged into one geometry (1 draw call).
function buildRosaryGeo() {
  if (geoCache.rosary) return geoCache.rosary;
  const parts = [];
  const beadCount = 40;
  const beadR = 0.0034; // ~6.8 mm diameter

  // Loop in hand_r local space: anchored at palm (0,0,0), arcing forward (+Y, clear of reserve)
  // and across toward hand_l (+Z), with a gentle droop (-X).
  const loopPoint = (u) => {
    const a = u * Math.PI * 2;
    const s = 0.5 - 0.5 * Math.cos(a); // 0 at hand_r, 1 at far end near hand_l
    const side = Math.sin(a);
    const sag = Math.sin(s * Math.PI);
    const x = -0.014 * sag - 0.030 * s + 0.008 * side;
    const y = 0.085 * sag + 0.055 * s + 0.018 * side;
    const z = 0.19 * s + 0.016 * side;
    return new THREE.Vector3(x, y, z);
  };

  for (let i = 0; i < beadCount; i++) {
    const p = loopPoint(i / beadCount);
    const isOurFather = i % 10 === 0;
    const bead = new THREE.IcosahedronGeometry(isOurFather ? beadR * 1.2 : beadR, 0);
    bead.translate(p.x, p.y, p.z);
    parts.push(prepPiece(bead, isOurFather ? 0x7d583d : 0x523524));
  }

  // Centerpiece medal at bottom of drape
  const center = loopPoint(0.25).lerp(loopPoint(0.75), 0.5);
  center.x -= 0.010;
  center.y += 0.016;
  const medal = new THREE.CylinderGeometry(0.006, 0.006, 0.0025, 6);
  medal.rotateZ(Math.PI / 2);
  medal.translate(center.x, center.y, center.z);
  parts.push(prepPiece(medal, 0xd4bc84));

  // Short pendant drop (3 beads + crucifix) hanging down-forward in open view
  for (let k = 1; k <= 3; k++) {
    const b = new THREE.IcosahedronGeometry(beadR * 0.95, 0);
    b.translate(center.x - k * 0.009, center.y + k * 0.006, center.z);
    parts.push(prepPiece(b, 0x523524));
  }

  const cx = center.x - 0.044;
  const cy = center.y + 0.026;
  const cz = center.z;
  const crossV = new THREE.BoxGeometry(0.032, 0.0048, 0.0038);
  crossV.translate(cx, cy, cz);
  parts.push(prepPiece(crossV, 0xdec68c));

  const crossH = new THREE.BoxGeometry(0.0048, 0.0038, 0.022);
  crossH.translate(cx + 0.007, cy, cz);
  parts.push(prepPiece(crossH, 0xdec68c));

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  geoCache.rosary = merged;
  return merged;
}

function findHandR(man) {
  if (man?.bones?.hand_r) return man.bones.hand_r;
  let found = null;
  man?.root?.traverse((o) => {
    if (!found && o.isBone && o.name === 'hand_r') found = o;
  });
  return found;
}

export function attachProp(man, kind) {
  const hand = findHandR(man);
  if (!hand) return null;

  // Replace any prior prop on this hand so C2b can re-call safely.
  const prev = hand.getObjectByName('crewProp');
  if (prev) hand.remove(prev);

  let mesh = null;
  if (kind === 'chocolate' || kind === 'chocolate_broken') {
    const broken = kind === 'chocolate_broken' || (kind === 'chocolate' && man.seat === 'Port 3');
    mesh = new THREE.Mesh(buildChocolateGeo(broken), getSharedMaterial());
    mesh.position.set(0.018, 0.115, 0.008);
    mesh.rotation.set(-0.22, 0.12, -0.35);
  } else if (kind === 'cigarette') {
    mesh = new THREE.Mesh(buildCigaretteGeo(), getCigaretteMaterial());
    // Held between index and middle fingers, angled up (+X) and forward (+Y) clear of knee & reserve.
    mesh.position.set(0.010, 0.112, 0.018);
    mesh.rotation.set(-0.42, 0.0, -0.58);
  } else if (kind === 'rosary') {
    mesh = new THREE.Mesh(buildRosaryGeo(), getSharedMaterial());
    mesh.position.set(0.012, 0.104, 0.018);
  } else {
    return null;
  }

  mesh.name = 'crewProp';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  hand.add(mesh);
  return mesh;
}

export function create(ctx) {
  const params = new URLSearchParams(location.search);
  if (!params.has('props')) return { update() {} };

  let attached = false;
  let emberTarget = 0.85;
  let emberCur = 0.85;
  let flickerTimer = 0;

  return {
    update(dt, t) {
      if (!attached) {
        const men = ctx.crew?.men;
        if (!men || !men.length) return;
        for (const man of men) {
          const kind = CAST_PROPS[man.seat];
          if (kind) attachProp(man, kind);
        }
        attached = true;
      }

      // Gentle slow random ember flicker in [0.6, 1.0]
      flickerTimer -= dt;
      if (flickerTimer <= 0) {
        flickerTimer = 0.18 + Math.random() * 0.35;
        emberTarget = 0.62 + Math.random() * 0.36;
      }
      const k = 1 - Math.exp(-dt * 4.5);
      emberCur += (emberTarget - emberCur) * k;
      const breath = 0.04 * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 5.3);
      emberUniforms.uEmberIntensity.value = Math.min(1.0, Math.max(0.6, emberCur + breath));
    },
  };
}
