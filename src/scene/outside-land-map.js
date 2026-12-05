// Real Cotentin ground layout (NEON-010): villages, roads, railways and Merderet floods
// painted once at load into a single 1024x2048 RGBA DataTexture (R=road, G=rail, B=flood, A=village).

export const MAP_BOUNDS = { xMin: -4500, xMax: 4500, yMin: -300, yMax: 10000 };
export const MAP_W = 1024;
export const MAP_H = 2048;

// 12 visible villages (game metres; -x = port/north, +y = along flight path from coast)
export const VILLAGES = [
  { name: 'Le Rozel', x: -403, y: 353, size: 0.6, rot: 0.25 },
  { name: 'Les Pieux', x: -2055, y: 590, size: 1.1, rot: -0.30 },
  { name: 'Saint-Germain-le-Gaillard', x: -792, y: 1145, size: 0.6, rot: 0.42 },
  { name: 'Grosville', x: -2278, y: 1710, size: 0.6, rot: -0.18 },
  { name: 'Bricquebec', x: -749, y: 3757, size: 1.3, rot: 0.15 },
  { name: 'Magneville', x: -60, y: 5317, size: 0.6, rot: -0.45 },
  { name: 'Hautteville-Bocage', x: 646, y: 6826, size: 0.6, rot: 0.32 },
  { name: 'Orglandes', x: 721, y: 7094, size: 0.7, rot: -0.22 },
  { name: 'Gourbesville', x: 864, y: 7648, size: 0.6, rot: 0.50 },
  { name: 'Amfreville', x: 1001, y: 8219, size: 0.6, rot: -0.15 },
  { name: 'Neuville-au-Plain', x: -453, y: 9014, size: 0.6, rot: 0.28 },
  { name: 'Sainte-Mere-Eglise', x: 700, y: 9403, size: 1.3, rot: 0.18 },
];

export const OFF_STRIP = {
  valognes: [-3839, 6347],
  stSauveur: [3232, 5841],
  montebourg: [-3234, 7988],
  sottevast: [-3877, 4208],
  chefDuPont: [2175, 9030],
  laFiere: [1180, 8671],
};

// Roads: gently curving polylines through village coordinates
export const ROADS = {
  n13: [
    [-4500, 7520],
    [-3234, 7988], // Montebourg
    [-1840, 8510],
    [-453, 9014],  // Neuville-au-Plain
    [700, 9403],   // Sainte-Mere-Eglise
    [2100, 9880],
    [3200, 10250],
  ],
  main: [
    // 1. Coast road: Le Rozel -> Les Pieux, extended parallel to coast
    [
      [4500, 320], [2800, 380], [1150, 305],
      [-403, 353],   // Le Rozel
      [-1240, 505],
      [-2055, 590],  // Les Pieux
      [-3300, 625], [-4500, 560],
    ],
    // 2. Les Pieux -> Saint-Germain-le-Gaillard -> Bricquebec (gentle curve inland)
    [
      [-2055, 590],  // Les Pieux
      [-1420, 830],
      [-792, 1145],  // Saint-Germain-le-Gaillard
      [-1040, 1980],
      [-980, 2910],
      [-749, 3757],  // Bricquebec
    ],
    // 3. Bricquebec -> Valognes
    [
      [-749, 3757],  // Bricquebec
      [-1680, 4490],
      [-2760, 5460],
      [-3839, 6347], // Valognes
    ],
    // 4. Valognes -> Saint-Sauveur-le-Vicomte (crosses under path around y ~ 6100)
    [
      [-3839, 6347], // Valognes
      [-2120, 6255],
      [-480, 6135],
      [1360, 6005],
      [3232, 5841],  // Saint-Sauveur-le-Vicomte
    ],
  ],
  // La Fiere causeway: thin pale raised line across the Merderet floods
  causeway: [
    [1001, 8219],  // Amfreville
    [1180, 8671],  // La Fiere
    [1105, 9030],
    [700, 9403],   // Sainte-Mere-Eglise
  ],
  // Narrow, winding bocage lanes
  lanes: [
    // Bricquebec -> Magneville -> Hautteville-Bocage -> Orglandes
    [
      [-749, 3757], [-510, 4210], [-210, 4560], [-290, 4940],
      [-60, 5317],   // Magneville
      [255, 5690], [175, 6110], [490, 6460],
      [646, 6826],   // Hautteville-Bocage
      [721, 7094],   // Orglandes
    ],
    // Orglandes -> Gourbesville -> Amfreville
    [
      [721, 7094], [935, 7365],
      [864, 7648],   // Gourbesville
      [755, 7935],
      [1001, 8219],  // Amfreville
    ],
    // Grosville -> Saint-Germain-le-Gaillard
    [
      [-2278, 1710], [-1780, 1625], [-1310, 1285], [-792, 1145],
    ],
    // Le Rozel -> Saint-Germain-le-Gaillard
    [
      [-403, 353], [-505, 645], [-745, 865], [-792, 1145],
    ],
  ],
};

// Railways: straight-ish lines (Paris-Cherbourg east of Merderet; Sottevast-Bricquebec-St-Sauveur branch)
export const RAILWAYS = [
  // Paris-Cherbourg main line
  [
    [-4500, 7745],
    [-3234, 7988], // Montebourg
    [-300, 8550],
    [2175, 9030],  // Chef-du-Pont
    [4500, 9485],
  ],
  // Branch: Sottevast -> Bricquebec -> Saint-Sauveur-le-Vicomte
  [
    [-4500, 4300],
    [-3877, 4208], // Sottevast
    [-2320, 3960],
    [-749, 3757],  // Bricquebec
    [1220, 4760],
    [3232, 5841],  // Saint-Sauveur-le-Vicomte
    [4500, 6505],
  ],
];

// Merderet river centre line (extended softly to map edges)
export const MERDERET = [
  [-4500, 6810],
  [-2370, 7601],
  [-1126, 8050],
  [-112, 8358],
  [1180, 8671], // La Fiere
  [2036, 8949],
  [4500, 9690],
];

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function traceCatmull(ctx, pts, tension = 0.5) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const k = tension / 3;
    ctx.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
      p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k,
      p2[0], p2[1]
    );
  }
}

function strokeLayered(ctx, pts, passes, tension = 0.5) {
  traceCatmull(ctx, pts, tension);
  for (const [width, color] of passes) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

function paintMerderetFloods(ctx) {
  // Slightly shifted west (-35 m y) where the river approaches the railway embankment on the east side
  const floodPts = MERDERET.map(([x, y]) => [x, y - 35]);
  // Additive ('lighter') passes: 92 + 88 + 75 = 255 in B channel
  strokeLayered(ctx, floodPts, [
    [760, 'rgb(0,0,92)'],
    [540, 'rgb(0,0,88)'],
    [270, 'rgb(0,0,75)'],
  ], 0.45);

  // Ragged flooded meadow lobes along both banks (seeded, deterministic)
  const rng = makeRng(6061944);
  for (let i = 0; i < MERDERET.length - 1; i++) {
    const [x0, y0] = MERDERET[i];
    const [x1, y1] = MERDERET[i + 1];
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(3, Math.floor(segLen / 280));
    const nx = -(y1 - y0) / segLen;
    const ny = (x1 - x0) / segLen;
    for (let s = 0; s < steps; s++) {
      const f = (s + 0.2 + rng() * 0.6) / steps;
      const cx = x0 + (x1 - x0) * f;
      const cy = y0 + (y1 - y0) * f;
      for (const side of [-1, 1]) {
        const off = side < 0 ? (150 + rng() * 210) : (90 + rng() * 140);
        const rx = 140 + rng() * 150;
        const ry = 100 + rng() * 115;
        const lx = cx + nx * side * off;
        const ly = cy + ny * side * off;
        const ang = rng() * Math.PI;
        ctx.fillStyle = 'rgb(0,0,90)';
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgb(0,0,75)';
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx * 0.62, ry * 0.62, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function buildGroundMapTexture(THREE) {
  const t0 = performance.now();
  const canvas = document.createElement('canvas');
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Opaque black base so A=255 during RGB painting (prevents premultiplied alpha loss)
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  const sx = MAP_W / (MAP_BOUNDS.xMax - MAP_BOUNDS.xMin);
  const sy = MAP_H / (MAP_BOUNDS.yMax - MAP_BOUNDS.yMin);

  ctx.save();
  ctx.scale(sx, sy);
  ctx.translate(-MAP_BOUNDS.xMin, -MAP_BOUNDS.yMin);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 'lighter' adds per channel independently (fast & never clobbers other channels)
  ctx.globalCompositeOperation = 'lighter';

  // B channel: Merderet floods
  paintMerderetFloods(ctx);

  // R channel: lanes (68+84=152), main roads (72+93+70=235), N13 (78+102+75=255), causeway (75+150=225)
  const lanePasses = [
    [24, 'rgb(68,0,0)'],
    [12, 'rgb(84,0,0)'],
  ];
  for (const pts of ROADS.lanes) strokeLayered(ctx, pts, lanePasses, 0.55);

  const mainPasses = [
    [36, 'rgb(72,0,0)'],
    [22, 'rgb(93,0,0)'],
    [13, 'rgb(70,0,0)'],
  ];
  for (const pts of ROADS.main) strokeLayered(ctx, pts, mainPasses, 0.45);

  strokeLayered(ctx, ROADS.n13, [
    [42, 'rgb(78,0,0)'],
    [26, 'rgb(102,0,0)'],
    [15, 'rgb(75,0,0)'],
  ], 0.3);

  strokeLayered(ctx, ROADS.causeway, [
    [26, 'rgb(75,0,0)'],
    [13, 'rgb(150,0,0)'],
  ], 0.25);

  // G channel: railways (115+65+75=255)
  const railPasses = [
    [32, 'rgb(0,115,0)'],
    [18, 'rgb(0,65,0)'],
    [8, 'rgb(0,75,0)'],
  ];
  for (const pts of RAILWAYS) strokeLayered(ctx, pts, railPasses, 0.2);

  ctx.restore();

  // Extract RGB and write independent A channel for the 12 village footprints
  const img = ctx.getImageData(0, 0, MAP_W, MAP_H);
  const data = img.data;
  for (let i = 3; i < data.length; i += 4) data[i] = 0;

  const invSx = (MAP_BOUNDS.xMax - MAP_BOUNDS.xMin) / MAP_W;
  const invSy = (MAP_BOUNDS.yMax - MAP_BOUNDS.yMin) / MAP_H;
  for (const v of VILLAGES) {
    const rInner = 175 * v.size + 6;
    const rOuter = rInner + 28;
    const x0 = Math.max(0, Math.floor((v.x - rOuter - MAP_BOUNDS.xMin) * sx));
    const x1 = Math.min(MAP_W - 1, Math.ceil((v.x + rOuter - MAP_BOUNDS.xMin) * sx));
    const y0 = Math.max(0, Math.floor((v.y - rOuter - MAP_BOUNDS.yMin) * sy));
    const y1 = Math.min(MAP_H - 1, Math.ceil((v.y + rOuter - MAP_BOUNDS.yMin) * sy));
    for (let py = y0; py <= y1; py++) {
      const wy = MAP_BOUNDS.yMin + (py + 0.5) * invSy;
      const dy = wy - v.y;
      for (let px = x0; px <= x1; px++) {
        const wx = MAP_BOUNDS.xMin + (px + 0.5) * invSx;
        const dist = Math.hypot(wx - v.x, dy);
        if (dist < rOuter) {
          const a = dist <= rInner ? 255 : Math.round(255 * (1 - (dist - rInner) / (rOuter - rInner)));
          const o = (py * MAP_W + px) * 4 + 3;
          if (a > data[o]) data[o] = a;
        }
      }
    }
  }

  const texture = new THREE.DataTexture(data, MAP_W, MAP_H, THREE.RGBAFormat);
  texture.flipY = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  return { texture, canvas, paintMs: performance.now() - t0 };
}
