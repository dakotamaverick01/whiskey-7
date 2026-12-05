// GLSL helper functions for Normandy night land (NEON-008):
// Multi-orientation bocage hedgerow lattice, blackout villages with church steeple shadows,
// and scattered Normandy farmsteads.

export const GROUND_Y = -150;

export const VERT = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const FRAG_HELPERS = /* glsl */ `
const vec2 MOON_G = vec2(-0.9578, 0.2873); // normalize(vec2(-300, 90)) in (g.x, g.y)

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

vec2 rot2(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// Multi-orientation Normandy bocage (100-400 m irregular rectangular fields).
// Large parish patches (~1050 m) pick distinct orientations; inside each patch,
// staggered rows and irregular subdivisions give exact metre distances to hedges.
// Returns: x = dist to hedge (m), y = field ID, z = moon-facing dot (-1..1), w = patch edge.
vec4 sampleBocage(vec2 g, vec2 warp, float coastOpen) {
  const float PATCH = 1050.0;
  vec2 gp = (g + warp * 115.0) / PATCH;
  vec2 pi = floor(gp);
  vec2 pf = fract(gp);

  float d1 = 99.0;
  float d2 = 99.0;
  vec2 bestId = pi;
  vec2 bestCenter = vec2(0.0);
  vec2 bestDir = vec2(1.0, 0.0);

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 nb = vec2(float(dx), float(dy));
      vec2 cid = pi + nb;
      vec2 jitter = 0.16 + 0.68 * hash22(cid);
      vec2 diff = nb + jitter - pf;
      float dist = length(diff);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
        bestId = cid;
        bestCenter = (cid + jitter) * PATCH;
        bestDir = diff;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }

  float patchEdgeM = (d2 - d1) * PATCH * 0.52;
  vec2 patchNorm = normalize(bestDir + vec2(1e-4));

  float pRnd = hash21(bestId + 4.7);
  float angle = pRnd * 1.5708 + 0.14 * (hash21(bestId + 19.3) - 0.5);
  float ca = cos(angle), sa = sin(angle);

  vec2 rel = g - bestCenter;
  vec2 lp = vec2(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y);
  lp += warp * 52.0;
  lp.y += sin(lp.x * 0.0045 + pRnd * 6.283) * 26.0;

  float rowH = mix(165.0, 235.0, hash21(bestId + 11.2));
  float wy = lp.y + sin(lp.y * 0.011 + pRnd * 5.0) * 18.0;
  float rowF = wy / rowH;
  float rowId = floor(rowF);
  float yLow = 0.0;
  float yHigh = rowH;
  float yLocal = fract(rowF) * rowH;

  float rSeed = hash21(vec2(rowId, hash21(bestId) * 97.3));
  float colW = mix(175.0, 315.0, rSeed);
  float colOff = hash21(vec2(rowId + 31.7, bestId.x * 13.1 + bestId.y * 7.3)) * colW;
  float colF = (lp.x + colOff) / colW;
  float colId = floor(colF);
  float xLocal = fract(colF) * colW;
  float xLow = 0.0;
  float xHigh = colW;

  vec2 cellKey = vec2(colId + bestId.x * 37.0, rowId + bestId.y * 53.0);
  float subR = hash21(cellKey);
  float subId = 0.0;

  if (coastOpen > 0.25 && subR < 0.40 * coastOpen) {
    float sx = mix(0.32, 0.68, hash21(cellKey + 9.1)) * colW;
    if (xLocal < sx) { xHigh = sx; subId = 1.0; }
    else { xLow = sx; subId = 2.0; }
  } else if (coastOpen > 0.25 && subR < 0.68 * coastOpen) {
    float sy = mix(0.32, 0.68, hash21(cellKey + 15.7)) * rowH;
    if (yLocal < sy) { yHigh = sy; subId = 3.0; }
    else { yLow = sy; subId = 4.0; }
  }

  float cellW = xHigh - xLow;
  float cellH = yHigh - yLow;
  float subR2 = hash21(cellKey + subId * 13.7 + 41.2);
  if (coastOpen > 0.5 && cellW > 185.0 && subR2 < 0.32) {
    float sx2 = mix(xLow + 75.0, xHigh - 75.0, hash21(cellKey + 71.3));
    if (xLocal < sx2) { xHigh = sx2; subId += 10.0; }
    else { xLow = sx2; subId += 20.0; }
  } else if (coastOpen > 0.5 && cellH > 165.0 && subR2 > 0.72) {
    float sy2 = mix(yLow + 70.0, yHigh - 70.0, hash21(cellKey + 83.9));
    if (yLocal < sy2) { yHigh = sy2; subId += 30.0; }
    else { yLow = sy2; subId += 40.0; }
  }

  float dMin = xLocal - xLow;
  vec2 nLoc = vec2(1.0, 0.0);
  float dR = xHigh - xLocal;
  float dB = yLocal - yLow;
  float dT = yHigh - yLocal;
  if (dR < dMin) { dMin = dR; nLoc = vec2(-1.0, 0.0); }
  if (dB < dMin) { dMin = dB; nLoc = vec2(0.0, 1.0); }
  if (dT < dMin) { dMin = dT; nLoc = vec2(0.0, -1.0); }

  vec2 nWorld = vec2(ca * nLoc.x + sa * nLoc.y, -sa * nLoc.x + ca * nLoc.y);
  if (patchEdgeM < dMin) {
    dMin = patchEdgeM;
    nWorld = patchNorm;
  }

  float moonDot = dot(nWorld, MOON_G);
  float fieldId = hash21(cellKey + vec2(subId * 17.3, bestId.x * 5.7 - bestId.y * 11.1));
  return vec4(dMin, fieldId, moonDot, smoothstep(26.0, 4.0, patchEdgeM));
}

// Dark Normandy village (strict blackout: no lights).
// Returns: x = building mask, y = pale roof, z = cast shadow (incl. steeple), w = road/square.
vec4 evalVillage(vec2 g, vec2 center, float rotAngle, float scale) {
  vec2 d = g - center;
  float maxR = 175.0 * scale;
  if (dot(d, d) > maxR * maxR) return vec4(0.0);

  vec2 lp = rot2(d, rotAngle) / scale;
  float env = 1.0 - smoothstep(105.0, 165.0, length(lp));
  if (env <= 0.001) return vec4(0.0);

  float mainRd = 1.0 - smoothstep(3.2, 6.2, abs(lp.y + sin(lp.x * 0.022) * 7.0));
  float crossRd = 1.0 - smoothstep(2.6, 5.2, abs(lp.x - 10.0 + sin(lp.y * 0.025) * 6.0));
  float sqDist = max(abs(lp.x - 8.0) - 18.0, abs(lp.y - 4.0) - 14.0);
  float square = 1.0 - smoothstep(0.0, 4.0, sqDist);
  float roadMask = clamp(max(max(mainRd, crossRd * 0.85), square), 0.0, 1.0) * env;

  float build = 0.0;
  float roof = 0.0;
  float shad = 0.0;

  if (roadMask < 0.35 && length(lp) < 135.0) {
    const float LOT = 24.0;
    vec2 lid = floor(lp / LOT);
    if (hash21(lid + center * 0.013) < 0.62) {
      vec2 lpos = (fract(lp / LOT) - 0.5) * LOT - (hash22(lid + 17.4) - 0.5) * 6.0;
      float bw = mix(4.2, 7.8, hash21(lid + 3.1));
      float bh = mix(3.6, 6.8, hash21(lid + 8.9));
      vec2 qb = abs(lpos) - vec2(bw, bh);
      build = (1.0 - smoothstep(0.0, 1.6, max(qb.x, qb.y))) * env;
      vec2 mLoc = rot2(MOON_G, rotAngle);
      float slope = dot(lpos, mLoc) / max(bw, 1.0);
      roof = build * mix(0.32, 0.92, smoothstep(-0.6, 0.7, slope));

      vec2 qs = abs(lpos + mLoc * 5.5) - vec2(bw, bh);
      shad = (1.0 - smoothstep(0.0, 2.2, max(qs.x, qs.y))) * (1.0 - build) * env * 0.65;
    }
  }

  // Church beside the square: larger pale roof + long thin dark steeple shadow (+X)
  vec2 cp = lp - vec2(-12.0, 20.0);
  vec2 nave = abs(cp) - vec2(12.5, 5.2);
  vec2 trans = abs(cp - vec2(-3.0, 0.0)) - vec2(4.5, 9.2);
  float church = 1.0 - smoothstep(0.0, 1.5, min(max(nave.x, nave.y), max(trans.x, trans.y)));
  if (church > 0.01) {
    vec2 mLoc = rot2(MOON_G, rotAngle);
    build = max(build, church);
    roof = max(roof, church * mix(0.55, 1.15, smoothstep(-0.5, 0.6, dot(cp, mLoc) * 0.12)));
  }

  vec2 towerWorld = center + rot2(vec2(-20.0, 20.0) * scale, -rotAngle);
  vec2 sd = g - towerWorld;
  vec2 shDir = -MOON_G;
  vec2 shPerp = vec2(-shDir.y, shDir.x);
  float along = dot(sd, shDir);
  float across = abs(dot(sd, shPerp));
  float shLen = 62.0 * scale;
  float shHalfW = mix(3.4, 1.1, clamp(along / shLen, 0.0, 1.0)) * scale;
  float steepleShad =
    smoothstep(0.0, 4.0, along) *
    (1.0 - smoothstep(shLen - 10.0, shLen, along)) *
    (1.0 - smoothstep(shHalfW, shHalfW + 2.2, across));
  shad = max(shad, steepleShad * (1.0 - church) * 0.88);

  return vec4(build, roof, shad, roadMask);
}

// Scattered Normandy stone farmstead (blackout: no lights)
vec2 farmCluster(vec2 g) {
  const float CELL = 520.0;
  vec2 id = floor(g / CELL);
  if (hash21(id + 2.3) > 0.34) return vec2(0.0);
  vec2 lp = (fract(g / CELL) - 0.5) * CELL - (hash22(id + 11.7) - 0.5) * 260.0;
  if (dot(lp, lp) > 36.0 * 36.0) return vec2(0.0);

  vec2 b1 = abs(lp) - vec2(6.5, 4.2);
  vec2 b2 = abs(lp - vec2(11.0, -7.5)) - vec2(4.2, 5.5);
  vec2 b3 = abs(lp - vec2(-9.5, 8.0)) - vec2(4.0, 3.8);
  float d = min(max(b1.x, b1.y), min(max(b2.x, b2.y), max(b3.x, b3.y)));
  float body = 1.0 - smoothstep(0.0, 1.8, d);
  float roof = body * smoothstep(4.0, -4.0, dot(lp, MOON_G)) * 0.75;
  return vec2(body, roof);
}

// Evaluates only the single nearest village among the 12 real Cotentin settlements
// (all footprints are disjoint; gated by map.a > 0.02 in the fragment shader).
vec4 evalNearestVillage(vec2 g) {
  if (g.y < 6000.0) {
    if (g.y < 1450.0) {
      if (g.y < 900.0) {
        return g.x < -1200.0
          ? evalVillage(g, vec2(-2055.0, 590.0), -0.30, 1.1)
          : evalVillage(g, vec2(-403.0, 353.0), 0.25, 0.6);
      }
      return evalVillage(g, vec2(-792.0, 1145.0), 0.42, 0.6);
    }
    if (g.y < 2700.0) return evalVillage(g, vec2(-2278.0, 1710.0), -0.18, 0.6);
    if (g.y < 4500.0) return evalVillage(g, vec2(-749.0, 3757.0), 0.15, 1.3);
    return evalVillage(g, vec2(-60.0, 5317.0), -0.45, 0.6);
  }
  if (g.y < 7930.0) {
    if (g.y < 6955.0) return evalVillage(g, vec2(646.0, 6826.0), 0.32, 0.6);
    if (g.y < 7380.0) return evalVillage(g, vec2(721.0, 7094.0), -0.22, 0.7);
    return evalVillage(g, vec2(864.0, 7648.0), 0.50, 0.6);
  }
  if (g.y < 8620.0) return evalVillage(g, vec2(1001.0, 8219.0), -0.15, 0.6);
  if (g.y < 9150.0) return evalVillage(g, vec2(-453.0, 9014.0), 0.28, 0.6);
  return evalVillage(g, vec2(700.0, 9403.0), 0.18, 1.3);
}
`;

