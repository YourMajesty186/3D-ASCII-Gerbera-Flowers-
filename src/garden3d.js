// Unified 6-stage 3D-to-ASCII gift experience (three.js -> hue-true micro-ASCII).
import * as THREE from "three";

// ---- Tuning knobs --------------------------------------------------------
export const LOOK = {
  glyphScale: 160,  // higher = smaller micro-characters, less ASCII-obvious
  supersample: 2,   // render resolution per character cell
  gain: 1.12,       // overall glyph density
  petalEvery: 1.3,  // seconds between falling petals (average)
  fallSpeed: 0.55,  // falling speed in world units per second
};
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const CH = ".,:;-~=+*xo#%@";

// 3 staggered gerbera ray-floret rings mounted OUTSIDE the central eye & pollen ring (rOff >= 0.29)
// so petals never poke through or cover the iconic concentric gerbera center ring:
//  0: outer wide rounded ray straps
//  1: staggered upper ray straps
//  2: signature shorter inner "trans-floret" crown ring framing the golden pollen ring
const RINGS = [
  { n: 28, len: 0.92, w: 0.96, phi: 1.56, off: 0.00, y: 0.000, rOff: 0.30, tint: 0.84 },
  { n: 26, len: 0.82, w: 0.90, phi: 1.44, off: 0.50, y: 0.024, rOff: 0.31, tint: 1.05 },
  { n: 24, len: 0.36, w: 0.56, phi: 1.02, off: 0.25, y: 0.056, rOff: 0.295, tint: 0.88 },
];

function grid(nu, nv, fn) {
  const pos = [], col = [], idx = [];
  for (let a = 0; a <= nu; a++) {
    for (let b = 0; b <= nv; b++) {
      const o = fn(a / nu, (b / nv) * 2 - 1);
      pos.push(o[0], o[1], o[2]);
      if (o.length > 3) col.push(o[3], o[4], o[5]);
    }
  }
  for (let a = 0; a < nu; a++) {
    for (let b = 0; b < nv; b++) {
      const i = a * (nv + 1) + b;
      idx.push(i, i + 1, i + nv + 1, i + 1, i + nv + 2, i + nv + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (col.length) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---- Shared Botanical Geometries -----------------------------------------

// Authentic gerbera ray floret: broad parallel strap with a smooth rounded-blunt tip
// (never needle-pointy), twin silky lengthwise flutes, and natural soft outward arch.
const petalGeo = () => grid(14, 8, (uRaw, v) => {
  const u = Math.sin(uRaw * Math.PI * 0.5);
  const av = Math.abs(v);

  const body = lerp(0.32, 1.0, Math.pow(Math.min(1, u / 0.52), 0.60)) * (0.94 + 0.09 * Math.sin(u * Math.PI));
  const tipCap = u > 0.80
    ? Math.sqrt(Math.max(0.025, 1.0 - Math.pow((u - 0.80) / 0.20, 2)))
    : 1.0;
  const tipNotch = u > 0.94 ? 1.0 - 0.04 * Math.exp(-av * av * 18) * ((u - 0.94) / 0.06) : 1.0;
  const w = 0.088 * body * tipCap;

  const arch = -0.045 * Math.sin(Math.PI * u) + 0.115 * u * u * u;
  const flutes = (0.016 * Math.cos(av * Math.PI * 1.4) - 0.018 * v * v) * Math.sin(Math.PI * Math.min(1, u * 1.02));

  const baseAO = 0.24 + 0.76 * Math.pow(u, 0.52);
  const edgeDark = 1.0 - 0.30 * Math.pow(av, 2.4);
  const veinHighlight = 0.94 + 0.09 * Math.cos(av * Math.PI * 1.8) * Math.sin(Math.PI * u);
  const tipSoft = 0.92 + 0.08 * tipCap;
  const shade = clamp(baseAO * edgeDark * veinHighlight * tipSoft, 0.18, 1.0);
  return [arch + flutes, u * tipNotch, v * w, shade, shade, shade];
});

// Deeply lobed gerbera basal leaf with crisp pale-green central midrib
const leafGeo = () => grid(22, 8, (u, v) => {
  const av = Math.abs(v);
  const env = Math.sin(Math.PI * Math.pow(u, 0.74));
  const petiole = Math.min(1, u * 5.0 + 0.1);
  const lobes = u < 0.14 ? 0.42 : 0.42 + 0.58 * Math.pow(Math.sin((u - 0.12) * Math.PI * 5.5), 2);
  const w = 0.27 * env * lobes * petiole;
  const xArch = Math.pow(u, 1.32) * 0.94;
  const yArch = 1.08 * Math.sin(u * Math.PI * 0.64) + 0.04 * u;
  const cup = 0.07 * av * w + 0.025 * Math.sin(u * Math.PI * 5.5) * av;
  const midrib = Math.exp(-av * av * 42) * (1 - u * 0.55);
  const edgeBorder = 1.0 - 0.52 * Math.pow(av, 2.4);
  const lobeLight = 0.72 + 0.28 * lobes;
  const baseShadow = 0.58 + 0.42 * Math.min(1, u * 3.2);
  const k = edgeBorder * lobeLight * baseShadow;
  return [
    xArch, yArch + cup, v * w,
    clamp(0.11 * k + 0.36 * midrib, 0, 1),
    clamp(0.50 * k + 0.40 * midrib, 0, 1),
    clamp(0.11 * k + 0.16 * midrib, 0, 1),
  ];
});

// Iconic concentric Gerbera disc eye (color-matched per flower):
//   r 0.00..0.06  -> subtle central dimple
//   r 0.06..0.185 -> deep dark velvety core
//   r 0.185..0.285 -> raised cushion ring supporting the flower-matched pollen crown
//   r 0.285..0.345 -> crisp dark velvet outer collar separating the ring from the petals
const coreGeo = (pal) => grid(18, 36, (u, v) => {
  const phi = (v + 1) * Math.PI;
  const rad = 0.345 * u;
  const ripple = Math.sin(phi * 26) * 0.008;

  let y;
  if (u < 0.48) {
    // Soft dark central dome
    const t = u / 0.48;
    y = 0.135 - 0.022 * t * t + 0.005 * Math.sin(phi * 18 + u * 16);
  } else if (u < 0.80) {
    // Raised annular mound where the bright concentric ring sits
    const t = (u - 0.48) / 0.32;
    y = 0.112 + 0.036 * Math.sin(t * Math.PI) + ripple;
  } else {
    // Crisp beveled dark outer rim dropping cleanly into the petal socket
    const t = (u - 0.80) / 0.20;
    y = lerp(0.112, 0.048, t * t);
  }

  const speck = 0.78 + 0.22 * Math.sin(phi * 22 + u * 26);
  let r, g, b;
  if (u < 0.16) {
    r = pal.pip[0] * speck; g = pal.pip[1] * speck; b = pal.pip[2] * speck;
  } else if (u < 0.50) {
    r = pal.disc[0] * speck; g = pal.disc[1] * speck; b = pal.disc[2] * speck;
  } else if (u < 0.80) {
    const ringBand = Math.sin(((u - 0.50) / 0.30) * Math.PI);
    r = lerp(pal.cushionLo[0], pal.cushionHi[0], ringBand) * speck;
    g = lerp(pal.cushionLo[1], pal.cushionHi[1], ringBand) * speck;
    b = lerp(pal.cushionLo[2], pal.cushionHi[2], ringBand) * speck;
  } else {
    r = pal.trench[0] * speck; g = pal.trench[1] * speck; b = pal.trench[2] * speck;
  }
  return [Math.cos(phi) * rad, y, Math.sin(phi) * rad, clamp(r), clamp(g), clamp(b)];
});

// Sculpted ruffled pollen/floret ring sitting proudly inside the gerbera center (r = 0.175..0.285)
// Uses neutral luminance vertex colors so each flower's material tint stays true to its hue.
const pollenRingGeo = () => grid(10, 48, (u, v) => {
  const phi = (v + 1) * Math.PI;
  const rInner = 0.172, rOuter = 0.284;
  const radialWave = 1 + 0.045 * Math.sin(phi * 28);
  const rad = lerp(rInner, rOuter, u) * radialWave;
  const arch = Math.sin(u * Math.PI);
  const tuft = 0.014 * Math.pow(0.5 + 0.5 * Math.sin(phi * 28 + u * 6), 1.6);
  const y = 0.118 + 0.052 * arch + tuft;
  const shade = clamp(0.68 + 0.32 * arch + 0.12 * Math.sin(phi * 28), 0.52, 1.0);
  return [Math.cos(phi) * rad, y, Math.sin(phi) * rad, shade, shade, shade];
});

// Textured ashy-grey soil mound (same tonal family as the inside of the fallen gift box)
const moundGeo = () => grid(14, 28, (u, v) => {
  const theta = u * (Math.PI * 0.5);
  const phi = (v + 1) * Math.PI;
  const noise = 1 + 0.05 * Math.sin(phi * 5 + u * 6) + 0.03 * Math.cos(phi * 9 - u * 4);
  const x = Math.cos(phi) * Math.sin(theta) * 2.15 * noise;
  const z = Math.sin(phi) * Math.sin(theta) * 1.15 * noise;
  const y = Math.cos(theta) * 0.22 * noise;
  const k = 0.38 + 0.22 * Math.cos(theta) + 0.06 * Math.sin(phi * 7 + u * 10);
  return [x, y, z, k * 0.94, k * 0.89, k * 0.99];
});

// ---- Ribbon, Bouquet Paper & Envelope Geometries -------------------------

const bowLoopGeo = (len = 0.56, height = 0.28, halfW = 0.12) => grid(16, 4, (u, v) => {
  const s = Math.sin(u * Math.PI);
  const x = len * Math.pow(s, 0.85);
  const y = height * 0.65 * s + height * 0.55 * Math.sin(u * TAU);
  const w = (0.28 + 0.72 * s) * halfW;
  const z = v * w;
  const foldShade = clamp(0.45 + 0.55 * s * (u < 0.55 ? 1.05 : 0.72) * (1 - 0.18 * v * v), 0.32, 1.0);
  return [x, y, z, foldShade, foldShade, foldShade];
});

const ribbonTailGeo = (len = 0.95, halfW = 0.085) => grid(14, 4, (u, v) => {
  const x = 0.24 * Math.pow(u, 1.15) + 0.05 * Math.sin(u * Math.PI * 1.6);
  const y = -len * u;
  const z = 0.07 * Math.sin(u * Math.PI * 1.4) + 0.04 * u;
  const w = lerp(0.55, 1.18, u) * halfW;
  const notch = u > 0.88 ? 1 - (1 - Math.abs(v)) * ((u - 0.88) / 0.12) * 0.14 : 1;
  const shade = clamp((0.68 + 0.32 * Math.sin(u * Math.PI * 0.85)) * (1 - 0.22 * v * v), 0.45, 1);
  return [x + v * w * 0.35, y * notch, z + v * w, shade, shade, shade];
});

const ribbonHalfBandGeo = (side = 1, rX = 0.34, rZ = 0.30, h = 0.22) => grid(18, 3, (u, v) => {
  const ang = Math.PI * (1 - u) * side;
  const x = Math.sin(ang) * rX;
  const z = Math.cos(ang) * rZ;
  const y = v * (h / 2);
  const k = 0.78 + 0.22 * Math.cos(ang * 0.5);
  return [x, y, z, k, k, k];
});

const paperSheetGeo = (wBot = 0.24, wTop = 1.18, h = 2.65, cupDepth = 0.26, innerShade = 0.82) =>
  grid(16, 12, (u, v) => {
    const av = Math.abs(v);
    const width = lerp(wBot, wTop, Math.pow(u, 0.78));
    const x = v * width;
    const peak = 0.22 * (1 - Math.pow(av, 1.4)) * u;
    const y = u * h + peak;
    const pleats = 0.045 * Math.sin(v * Math.PI * 3.5) * u;
    const z = cupDepth * (av * av) * Math.pow(u, 0.85) + pleats;
    const baseAO = 0.56 + 0.44 * Math.pow(u, 0.55);
    const fold = 1.0 - 0.16 * Math.abs(Math.sin(v * Math.PI * 3.5)) * u;
    const rim = 1.0 + 0.14 * Math.pow(av, 2.2) + 0.12 * Math.pow(u, 3.0);
    const k = clamp(baseAO * fold * rim * innerShade, 0.42, 1.0);
    return [x, y, z, k, k * 0.985, k * 0.96];
  });

const skirtGeo = () => grid(14, 24, (u, v) => {
  const phi = (v + 1) * Math.PI;
  const ruffle = 1 + 0.15 * u * Math.sin(phi * 6 + 0.5) + 0.06 * u * Math.cos(phi * 11);
  const r = lerp(0.25, 0.68, Math.pow(u, 0.86)) * ruffle;
  const x = Math.cos(phi) * r;
  const z = Math.sin(phi) * r * 0.78;
  const y = -u * 1.06 - 0.05 * u * Math.sin(phi * 6);
  const crease = 0.78 + 0.22 * Math.sin(phi * 6 + 0.5);
  const k = clamp((0.64 + 0.36 * Math.pow(u, 0.5)) * crease, 0.45, 1.0);
  return [x, y, z, k, k * 0.98, k * 0.95];
});

const cardGeo = (w, h, opts = {}) => grid(opts.nu || 8, opts.nv || 8, (u, v) => {
  const x = v * (w / 2);
  const y = (u - 0.5) * h;
  const ax = Math.abs(v);
  const ay = Math.abs(u * 2 - 1);
  let k = 0.92 - 0.14 * Math.max(Math.pow(ax, 4), Math.pow(ay, 4));
  if (opts.lines) {
    const inBody = ax < 0.76 && u > 0.16 && u < 0.86;
    const lineWave = Math.sin(u * Math.PI * 15);
    const lineGap = (u > 0.48 && u < 0.54) ? 0 : 1;
    if (inBody && lineWave > 0.65 && lineGap) k *= 0.62;
  }
  if (opts.miniEnvelope) {
    const vLineY = 1.0 - (1.0 - ax) * 0.62;
    const distV = Math.abs(u - vLineY);
    if (distV < 0.075 && u > 0.34) k *= 0.42;
    if (ax > 0.88 || ay > 0.86) k *= 0.68;
  }
  return [x, y, 0, k, k * 0.97, k * 0.93];
});

const flapGeo = (w, drop, tipZ = 0.085) => grid(10, 10, (u, v) => {
  const halfW = (w / 2) * (1 - u);
  const x = v * halfW;
  const y = -u * drop;
  const z = u * tipZ;
  const edge = 1.0 - 0.24 * Math.pow(Math.abs(v), 2.5);
  const k = clamp((0.96 - 0.12 * u) * edge, 0.58, 1.0);
  return [x, y, z, k, k * 0.96, k * 0.92];
});

const frontPocketGeo = (w, h) => grid(10, 12, (u, v) => {
  const ax = Math.abs(v);
  const x = v * (w / 2);
  const topDip = (1 - ax) * 0.24;
  const y = lerp(-h / 2, h / 2 - topDip, u);
  const diag = Math.abs(u - (0.58 - ax * 0.52));
  const crease = diag < 0.055 ? 0.72 : 1.0;
  const border = 1.0 - 0.22 * Math.pow(Math.max(ax, Math.abs(u * 2 - 1)), 4);
  const k = clamp(0.92 * crease * border, 0.52, 1.0);
  return [x, y, 0, k, k * 0.96, k * 0.91];
});

const groundY = (x, z) => {
  const d2 = (x / 2.15) ** 2 + (z / 1.15) ** 2;
  return d2 < 1 ? 0.22 * Math.sqrt(1 - d2) : 0.03;
};

export function createGarden(colors, quality = 1) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // Sculptural 3-point + soft front fill lighting
  scene.add(new THREE.HemisphereLight(0xfff0f5, 0x160d1e, 0.34));
  const key = new THREE.DirectionalLight(0xfff5e8, 2.05);
  key.position.set(-5.8, 6.8, 5.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8eb8, 1.15);
  rim.position.set(5.2, 4.5, -5.8);
  scene.add(rim);
  const frontFill = new THREE.DirectionalLight(0xeef8e6, 0.45);
  frontFill.position.set(2.2, 2.4, 6.0);
  scene.add(frontFill);

// ---- Starry Night Sky (4-point sparkle stars & 5-point stars) ----------
  function makeStarGeo(points, rOuter, rInner, yStretch = 1.2) {
    const n = points * 2;
    const pos = [0, 0, 0];
    const col = [1.0, 1.0, 1.0];
    const idx = [];
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * TAU + (points === 5 ? Math.PI / 2 : 0);
      const isTip = k % 2 === 0;
      const r = isTip ? rOuter : rInner;
      pos.push(Math.cos(a) * r, Math.sin(a) * r * yStretch, 0);
      const lum = isTip ? 0.24 : 0.64;
      col.push(lum, lum, lum);
      if (k < n) idx.push(0, k + 1, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  const starGeos = [
    makeStarGeo(4, 0.44, 0.075, 1.24), // hero 4-point sparkle
    makeStarGeo(4, 0.29, 0.055, 1.22), // medium 4-point sparkle
    makeStarGeo(5, 0.38, 0.150, 1.15), // hero 5-point star
    makeStarGeo(5, 0.27, 0.110, 1.15), // medium 5-point star
    makeStarGeo(4, 0.19, 0.042, 1.20), // small companion sparkle
  ];
  const starTints = [0xfff6fa, 0xffd8e8, 0xffe9bd, 0xf4ecff];
  const skyGrp = new THREE.Group();
  scene.add(skyGrp);

  const stars = [];
  const starTarget = quality < 1 ? 38 : 52;
  let tries = 0;
  while (stars.length < starTarget && tries < 600) {
    tries++;
    const sx = (Math.random() - 0.5) * 26.4;
    const sy = -0.5 + Math.random() * 12.1;
    // Keep the center framing slightly clearer so stars border the flowers & letter cleanly
    if (Math.abs(sx) < 2.3 && sy > 1.5 && sy < 4.9 && Math.random() < 0.72) continue;
    if (stars.some((st) => Math.hypot(st.x - sx, st.y - sy) < 1.18)) continue;

    const roll = Math.random();
    const geoIdx = roll < 0.18 ? 0 : roll < 0.46 ? 1 : roll < 0.62 ? 2 : roll < 0.80 ? 3 : 4;
    const mat = new THREE.MeshBasicMaterial({
      color: starTints[Math.floor(Math.random() * starTints.length)],
      vertexColors: true,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(starGeos[geoIdx], mat);
    mesh.position.set(sx, sy, -11);
    if (geoIdx === 2 || geoIdx === 3) {
      mesh.rotation.z = (Math.random() - 0.5) * 0.55;
    }
    skyGrp.add(mesh);
    stars.push({
      x: sx,
      y: sy,
      mesh,
      mat,
      phase: Math.random() * TAU,
      speed: 1.1 + Math.random() * 1.5,
      baseScale: 0.88 + Math.random() * 0.26,
    });
  }

  // ---- STAGE 0 & 1: Articulated Exploding Gift Box -----------------------
  // Drops down onto the ground -> lid lifts off -> 4 hinged side walls fall flat open
  // revealing an ashy-grey inner color that seamlessly blends with the soil mound.
  const giftGrp = new THREE.Group();
  scene.add(giftGrp);

  const boxW = 1.84, boxH = 1.54, wallT = 0.045;
  const boxOuterMat = new THREE.MeshStandardMaterial({
    color: 0xf4dce2,
    emissive: 0x1b0b12,
    roughness: 0.62,
  });
  const boxInnerMat = new THREE.MeshStandardMaterial({
    color: 0x6f6775,
    emissive: 0x0d0a10,
    roughness: 0.94,
  });
  const boxLidMat = new THREE.MeshStandardMaterial({
    color: 0xfbe8ee,
    emissive: 0x1e0d14,
    roughness: 0.56,
  });
  const boxRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xd9264a,
    emissive: 0x26050d,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
  const boxBowMat = new THREE.MeshStandardMaterial({
    color: 0xe32d52,
    vertexColors: true,
    emissive: 0x26050d,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });

  const boxFloor = new THREE.Group();
  const floorTop = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.04, boxW), boxInnerMat);
  floorTop.position.y = 0.04;
  const floorBot = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.02, 0.03, boxW + 0.02), boxOuterMat);
  floorBot.position.y = 0.015;
  boxFloor.add(floorTop, floorBot);
  giftGrp.add(boxFloor);

  function makeHingedWall(axis, sign, posX, posZ, rotY) {
    const hinge = new THREE.Group();
    hinge.position.set(posX, 0.055, posZ);
    const panel = new THREE.Group();
    panel.rotation.y = rotY;
    const outer = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, wallT * 0.55), boxOuterMat);
    outer.position.set(0, boxH / 2, wallT * 0.28);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.02, boxH - 0.02, wallT * 0.55), boxInnerMat);
    inner.position.set(0, boxH / 2, -wallT * 0.28);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, boxH + 0.01, 0.018), boxRibbonMat);
    stripe.position.set(0, boxH / 2, wallT * 0.58);
    panel.add(outer, inner, stripe);
    hinge.add(panel);
    giftGrp.add(hinge);
    return { hinge, axis, sign };
  }

  const boxWalls = [
    makeHingedWall("x",  1,  0,         boxW / 2, 0),
    makeHingedWall("x", -1,  0,        -boxW / 2, Math.PI),
    makeHingedWall("z",  1, -boxW / 2,  0,       -Math.PI / 2),
    makeHingedWall("z", -1,  boxW / 2,  0,        Math.PI / 2),
  ];

  const lidGrp = new THREE.Group();
  lidGrp.position.set(0, boxH + 0.14, 0);
  giftGrp.add(lidGrp);

  lidGrp.add(new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 2.02), boxLidMat));
  lidGrp.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 2.07), boxRibbonMat));
  lidGrp.add(new THREE.Mesh(new THREE.BoxGeometry(2.07, 0.36, 0.34), boxRibbonMat));

  const bowTop = new THREE.Group();
  bowTop.position.set(0, 0.18, 0);
  lidGrp.add(bowTop);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), boxRibbonMat);
  knot.scale.set(1.1, 0.78, 1.1);
  knot.position.y = 0.06;
  bowTop.add(knot);

  const giftLoopGeo = bowLoopGeo(0.68, 0.36, 0.15);
  [0, Math.PI, 0.52, Math.PI + 0.52].forEach((ang, idx) => {
    const loop = new THREE.Mesh(giftLoopGeo, boxBowMat);
    loop.rotation.y = ang;
    if (idx >= 2) {
      loop.scale.set(0.78, 0.85, 0.85);
      loop.rotation.z = 0.18;
      loop.position.y = 0.04;
    }
    bowTop.add(loop);
  });

  const giftTailGeo = ribbonTailGeo(0.65, 0.095);
  [-1, 1].forEach((dir) => {
    const tail = new THREE.Mesh(giftTailGeo, boxBowMat);
    tail.position.set(dir * 0.08, 0.05, 0.18);
    tail.rotation.set(0.45, dir * 0.55, dir * 0.35);
    bowTop.add(tail);
  });

  // ---- SHARED BOTANICAL WORLD (Garden + Bouquet Root) --------------------
  const bouquetStage = new THREE.Group();
  scene.add(bouquetStage);

  const PG = petalGeo();
  const LG = leafGeo();
  const PRG = pollenRingGeo();
  const MG = moundGeo();

  const makePetalMat = (hex, tint = 1, extra = {}) => {
    const c = new THREE.Color(hex).multiplyScalar(tint);
    return new THREE.MeshStandardMaterial({
      color: c,
      vertexColors: true,
      emissive: c.clone().multiplyScalar(0.045),
      roughness: 0.54,
      metalness: 0.0,
      side: THREE.DoubleSide,
      ...extra,
    });
  };

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x52923c,
    emissive: 0x071504,
    roughness: 0.80,
    side: THREE.DoubleSide,
  });
  const bractMat = new THREE.MeshStandardMaterial({
    color: 0x437c30,
    emissive: 0x061204,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const moundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
  });

  // Ground group (ashy mound + outer grass + 9 basal leaves) — blooms inside fallen box, recedes on wrap
  const groundGrp = new THREE.Group();
  bouquetStage.add(groundGrp);

  const mound = new THREE.Mesh(MG, moundMat);
  groundGrp.add(mound);

  const grassCount = Math.round(28 * quality);
  const grassGeo = new THREE.ConeGeometry(0.024, 1, 4);
  grassGeo.translate(0, 0.5, 0);
  for (let i = 0; i < grassCount; i++) {
    const b = new THREE.Mesh(grassGeo, bractMat);
    const a = (i / grassCount) * TAU + (Math.random() - 0.5) * 0.25;
    const r = 1.15 + Math.random() * 0.95;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r * 0.52;
    b.position.set(gx, groundY(gx, gz) - 0.02, gz);
    b.scale.set(1, 0.14 + Math.random() * 0.18, 1);
    b.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * TAU, (Math.random() - 0.5) * 0.5);
    groundGrp.add(b);
  }

  const leafSpecs = [
    { x:  0.00, z:  0.40, yaw: -1.58, tilt:  0.22, rx:  0.00, len: 1.38, shade: 1.06 },
    { x: -0.26, z:  0.38, yaw: -2.18, tilt:  0.26, rx: -0.22, len: 1.46, shade: 0.84 },
    { x:  0.26, z:  0.40, yaw: -0.96, tilt:  0.24, rx:  0.22, len: 1.42, shade: 0.88 },
    { x: -0.44, z:  0.20, yaw: -2.72, tilt: -0.10, rx: -0.52, len: 1.56, shade: 1.02 },
    { x:  0.44, z:  0.20, yaw: -0.42, tilt: -0.10, rx:  0.52, len: 1.52, shade: 0.98 },
    { x: -0.50, z:  0.04, yaw: -3.04, tilt: -0.36, rx: -0.64, len: 1.42, shade: 0.70 },
    { x:  0.50, z:  0.04, yaw: -0.10, tilt: -0.36, rx:  0.64, len: 1.38, shade: 0.70 },
    { x: -0.24, z: -0.22, yaw:  2.42, tilt:  0.36, rx: -0.32, len: 1.42, shade: 0.56 },
    { x:  0.24, z: -0.22, yaw:  0.72, tilt:  0.36, rx:  0.32, len: 1.38, shade: 0.56 },
  ];

  const leaves = leafSpecs.map((spec, idx) => {
    const grp = new THREE.Group();
    grp.position.set(spec.x, groundY(spec.x, spec.z) - 0.02, spec.z);
    grp.rotation.order = "YXZ";
    grp.rotation.set(spec.rx, spec.yaw, spec.tilt);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setScalar(spec.shade),
      vertexColors: true,
      emissive: new THREE.Color(0x061805).multiplyScalar(spec.shade),
      roughness: 0.64,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(LG, mat);
    grp.add(m);
    groundGrp.add(grp);
    return { ...spec, grp, m, delay: (idx % 3) * 0.16 };
  });

  // ---- THE 3 GERBERAS (Authentic concentric disc + pollen ring + trans-florets + rounded straps) ----
  const N = 14, S = 10;
  const flowerSpecs = [
    {
      x: -0.34, z:  0.16, leanX: -1.04, leanZ: 0.18, H: 2.95, headScale: 0.78,
      hex: colors.yellow, ringHex: "#f59e0b", beadHex: "#fff0a6", innerTint: 0.80,
      collarHex: 0x261209, coreEmissive: 0x160904,
      eyePal: {
        pip: [0.22, 0.18, 0.08],
        disc: [0.16, 0.085, 0.045],
        cushionLo: [0.24, 0.13, 0.04],
        cushionHi: [0.66, 0.44, 0.09],
        trench: [0.15, 0.075, 0.04],
      },
      ph: 0.0, aimY: 0.24, aimX: 1.02, delay: 0.22,
      bxWaist: -0.09, bzWaist:  0.02, bHeadX: -0.52, bHeadY: 3.88, bHeadZ:  0.08, bAimX: 0.98, bAimY:  0.18,
    },
    {
      x:  0.00, z: -0.22, leanX:  0.02, leanZ: 0.10, H: 3.85, headScale: 0.96,
      hex: colors.red,    ringHex: "#ff3b5c", beadHex: "#ffc4d2", innerTint: 0.72,
      collarHex: 0x26060e, coreEmissive: 0x160409,
      eyePal: {
        pip: [0.22, 0.07, 0.10],
        disc: [0.15, 0.035, 0.055],
        cushionLo: [0.24, 0.05, 0.08],
        cushionHi: [0.68, 0.12, 0.22],
        trench: [0.14, 0.03, 0.05],
      },
      ph: 2.2, aimY: -0.04, aimX: 0.96, delay: 0.0,
      bxWaist:  0.02, bzWaist:  0.06, bHeadX:  0.24, bHeadY: 3.20, bHeadZ:  0.18, bAimX: 0.98, bAimY: -0.10,
    },
    {
      x:  0.34, z:  0.22, leanX:  0.92, leanZ: 0.20, H: 2.65, headScale: 0.62,
      hex: colors.orange, ringHex: "#ff7e1a", beadHex: "#ffd6a8", innerTint: 0.76,
      collarHex: 0x2a0e04, coreEmissive: 0x180702,
      eyePal: {
        pip: [0.24, 0.11, 0.04],
        disc: [0.17, 0.06, 0.025],
        cushionLo: [0.26, 0.09, 0.02],
        cushionHi: [0.72, 0.30, 0.06],
        trench: [0.16, 0.055, 0.022],
      },
      ph: 4.3, aimY: -0.26, aimX: 1.04, delay: 0.38,
      bxWaist:  0.08, bzWaist: -0.04, bHeadX:  0.26, bHeadY: 4.46, bHeadZ: -0.04, bAimX: 0.96, bAimY: -0.16,
    },
  ];

  const bractGeo = new THREE.SphereGeometry(0.42, 16, 8, 0, TAU, 0, Math.PI * 0.55);
  const darkRimGeo = new THREE.TorusGeometry(0.302, 0.030, 8, 32);
  const darkInnerGeo = new THREE.TorusGeometry(0.168, 0.022, 8, 28);
  const beadGeo = new THREE.SphereGeometry(0.032, 8, 6);

  const flowers = flowerSpecs.map((f) => {
    const pos = new Float32Array((N + 1) * S * 3);
    const idx = [];
    for (let i = 0; i < N; i++) {
      for (let s = 0; s < S; s++) {
        const a = i * S + s;
        const b = i * S + ((s + 1) % S);
        const c = a + S;
        const d = b + S;
        idx.push(a, c, b, b, c, d);
      }
    }
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    sgeo.setIndex(idx);
    const stem = new THREE.Mesh(sgeo, stemMat);
    stem.frustumCulled = false;
    bouquetStage.add(stem);

    const head = new THREE.Group();
    head.rotation.order = "YXZ";
    bouquetStage.add(head);

    const petals = [];
    RINGS.forEach((rg, ri) => {
      const ringTint = ri === 2 ? f.innerTint : rg.tint;
      const matA = makePetalMat(f.hex, ringTint * 1.03);
      const matB = makePetalMat(f.hex, ringTint * 0.90);
      for (let i = 0; i < rg.n; i++) {
        const spin = new THREE.Group();
        spin.rotation.y = ((i + rg.off) / rg.n) * TAU + (Math.random() - 0.5) * 0.04;
        spin.position.y = rg.y;
        const tilt = new THREE.Group();
        tilt.position.x = rg.rOff;
        const m = new THREE.Mesh(PG, i % 2 === 0 ? matA : matB);
        const lenJit = 0.96 + Math.random() * 0.08;
        m.scale.set(1, rg.len * lenJit, rg.w);
        tilt.add(m);
        spin.add(tilt);
        head.add(spin);
        petals.push({ tilt, rg, ri, jit: (Math.random() - 0.5) * 0.10 });
      }
    });

    const bract = new THREE.Mesh(bractGeo, bractMat);
    bract.rotation.x = Math.PI;
    bract.scale.set(1.06, 0.80, 1.06);
    bract.position.y = -0.02;
    head.add(bract);

    // ---- Iconic Concentric Gerbera Eye & Color-Matched Pollen Ring ----
    const eyeGrp = new THREE.Group();

    const flowerCoreMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: f.coreEmissive,
      roughness: 0.88,
    });
    const core = new THREE.Mesh(coreGeo(f.eyePal), flowerCoreMat);
    core.position.y = 0.015;
    eyeGrp.add(core);

    // Crisp dark velvet border rims inside & outside the ring so it pops clearly in ASCII on every color
    const flowerCollarMat = new THREE.MeshStandardMaterial({
      color: f.collarHex,
      emissive: new THREE.Color(f.collarHex).multiplyScalar(0.35),
      roughness: 0.92,
    });
    const innerRim = new THREE.Mesh(darkInnerGeo, flowerCollarMat);
    innerRim.rotation.x = Math.PI / 2;
    innerRim.position.y = 0.132;
    eyeGrp.add(innerRim);

    const outerRim = new THREE.Mesh(darkRimGeo, flowerCollarMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = 0.118;
    eyeGrp.add(outerRim);

    // Continuous sculpted bright golden/amber pollen ring
    const ringCol = new THREE.Color(f.ringHex);
    const pollenRingMat = new THREE.MeshStandardMaterial({
      color: ringCol,
      vertexColors: true,
      emissive: ringCol.clone().multiplyScalar(0.32),
      roughness: 0.44,
      side: THREE.DoubleSide,
    });
    const pollenRing = new THREE.Mesh(PRG, pollenRingMat);
    eyeGrp.add(pollenRing);

    // 28 bright pollen anther beads crowning the golden ring
    const beadCol = new THREE.Color(f.beadHex);
    const beadMat = new THREE.MeshStandardMaterial({
      color: beadCol,
      emissive: beadCol.clone().multiplyScalar(0.36),
      roughness: 0.38,
    });
    for (let b = 0; b < 28; b++) {
      const a = (b / 28) * TAU;
      const r = b % 2 === 0 ? 0.214 : 0.256;
      const bead = new THREE.Mesh(beadGeo, beadMat);
      bead.position.set(Math.cos(a) * r, 0.172 + (b % 2 ? -0.008 : 0.008), Math.sin(a) * r);
      bead.scale.set(1.05, 0.72, 1.05);
      eyeGrp.add(bead);
    }
    head.add(eyeGrp);

    return { ...f, pos, sgeo, stem, head, petals, eyeGrp };
  });

  // ---- ARTICULATED BOUQUET WRAPPER (Arrives flat from behind -> Hugs around -> Ribbon wraps) ----
  const wrapGrp = new THREE.Group();
  wrapGrp.position.set(0, 1.42, 0.02);
  bouquetStage.add(wrapGrp);

  const paperBackMat = new THREE.MeshStandardMaterial({
    color: 0xd9cfc6,
    vertexColors: true,
    emissive: 0x161210,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const paperFrontMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2ec,
    vertexColors: true,
    emissive: 0x1c1816,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const paperSkirtMat = new THREE.MeshStandardMaterial({
    color: 0xebe3da,
    vertexColors: true,
    emissive: 0x171311,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });

  const backWingGeo = paperSheetGeo(0.24, 1.24, 3.04, 0.22, 0.84);
  const sideWingGeo = paperSheetGeo(0.22, 1.08, 2.66, 0.18, 0.90);
  const frontPanelGeo = paperSheetGeo(0.24, 0.90, 1.04, -0.06, 0.98);

  const backCenter = new THREE.Mesh(backWingGeo, paperBackMat);
  wrapGrp.add(backCenter);

  const backLeft = new THREE.Mesh(sideWingGeo, paperFrontMat);
  wrapGrp.add(backLeft);

  const backRight = new THREE.Mesh(sideWingGeo, paperFrontMat);
  wrapGrp.add(backRight);

  const frontLeft = new THREE.Mesh(frontPanelGeo, paperFrontMat);
  wrapGrp.add(frontLeft);

  const frontRight = new THREE.Mesh(frontPanelGeo, paperFrontMat);
  wrapGrp.add(frontRight);

  const skirtMesh = new THREE.Mesh(skirtGeo(), paperSkirtMat);
  skirtMesh.position.y = 0.02;
  wrapGrp.add(skirtMesh);

  const bqRibbonGrp = new THREE.Group();
  wrapGrp.add(bqRibbonGrp);

  const bqRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xe66a88,
    vertexColors: true,
    emissive: 0x2c0b16,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
  const bqBowMat = new THREE.MeshStandardMaterial({
    color: 0xf07594,
    vertexColors: true,
    emissive: 0x2a0b15,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf4,
    emissive: 0x453b34,
    roughness: 0.18,
  });

  const bandLeftGeo = ribbonHalfBandGeo(-1, 0.38, 0.35, 0.22);
  const bandRightGeo = ribbonHalfBandGeo(1, 0.38, 0.35, 0.22);
  const bandTotalIdx = bandLeftGeo.index.count;
  const bandLeft = new THREE.Mesh(bandLeftGeo, bqRibbonMat);
  const bandRight = new THREE.Mesh(bandRightGeo, bqRibbonMat);
  bqRibbonGrp.add(bandLeft, bandRight);

  const bqBow = new THREE.Group();
  bqBow.position.set(0, -0.02, 0.36);
  bqRibbonGrp.add(bqBow);

  const bqLoopGeo = bowLoopGeo(0.54, 0.26, 0.11);
  [-1, 1].forEach((dir) => {
    const loop = new THREE.Mesh(bqLoopGeo, bqBowMat);
    loop.rotation.y = dir === 1 ? 0.18 : Math.PI - 0.18;
    loop.rotation.z = dir * -0.06;
    bqBow.add(loop);

    const innerLoop = new THREE.Mesh(bqLoopGeo, bqBowMat);
    innerLoop.scale.set(0.68, 0.72, 0.82);
    innerLoop.rotation.y = dir === 1 ? 0.42 : Math.PI - 0.42;
    innerLoop.position.set(0, 0.03, 0.04);
    bqBow.add(innerLoop);

    const tail = new THREE.Mesh(ribbonTailGeo(0.95, 0.075), bqBowMat);
    tail.position.set(dir * 0.04, -0.03, 0.05);
    tail.rotation.set(0.18, dir === 1 ? 0.22 : Math.PI - 0.22, dir * -0.1);
    bqBow.add(tail);
  });

  const pearlPin = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), pearlMat);
  pearlPin.position.set(0, 0.01, 0.07);
  bqBow.add(pearlPin);

  const accGrp = new THREE.Group();
  wrapGrp.add(accGrp);

  const twigMat = new THREE.MeshStandardMaterial({ color: 0x4b7d4e, emissive: 0x081608, roughness: 0.8 });
  const gypsoMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0x403830, roughness: 0.42 });
  const eucMat = new THREE.MeshStandardMaterial({ color: 0x629674, emissive: 0x0b1f14, roughness: 0.65, side: THREE.DoubleSide });

  const babyGeo = new THREE.SphereGeometry(0.055, 7, 6);
  const twigGeo = new THREE.CylinderGeometry(0.014, 0.02, 1, 5);
  twigGeo.translate(0, 0.5, 0);

  const gypsoSpots = [
    { x: -0.58, y: 2.15, z: -0.10, s: 1.05 },
    { x:  0.56, y: 2.08, z: -0.08, s: 1.0 },
    { x: -1.12, y: 1.38, z:  0.04, s: 0.95 },
    { x:  1.08, y: 1.28, z:  0.06, s: 0.95 },
    { x: -0.38, y: 1.32, z:  0.22, s: 0.88 },
    { x:  0.36, y: 1.25, z:  0.24, s: 0.88 },
  ];
  gypsoSpots.forEach((spItem, idx) => {
    const sprig = new THREE.Group();
    const len = Math.hypot(spItem.x, spItem.y);
    const stem = new THREE.Mesh(twigGeo, twigMat);
    stem.scale.set(1, len * 0.94, 1);
    stem.rotation.z = -Math.atan2(spItem.x, spItem.y);
    sprig.add(stem);

    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * TAU + idx * 0.8;
      const rad = k === 0 ? 0 : 0.14 + (k % 2) * 0.09;
      const bud = new THREE.Mesh(babyGeo, gypsoMat);
      bud.position.set(
        spItem.x + Math.cos(ang) * rad,
        spItem.y + Math.sin(ang) * rad * 0.78,
        spItem.z + (k % 3 - 1) * 0.07
      );
      bud.scale.setScalar(spItem.s * (0.75 + (k % 3) * 0.22));
      sprig.add(bud);
    }
    accGrp.add(sprig);
  });

  const eucLeafGeo = new THREE.CircleGeometry(0.13, 10);
  [
    { x: -1.05, y: 1.95, z: -0.18, tilt:  0.52 },
    { x:  1.02, y: 1.88, z: -0.18, tilt: -0.52 },
    { x: -0.74, y: 1.02, z:  0.14, tilt:  0.66 },
    { x:  0.72, y: 0.98, z:  0.14, tilt: -0.66 },
  ].forEach((es) => {
    const eg = new THREE.Group();
    const len = Math.hypot(es.x, es.y);
    const st = new THREE.Mesh(twigGeo, twigMat);
    st.scale.set(1.1, len, 1.1);
    st.rotation.z = -Math.atan2(es.x, es.y);
    eg.add(st);
    for (let p = 0; p < 4; p++) {
      const f = 0.45 + p * 0.17;
      [-1, 1].forEach((side) => {
        const lf = new THREE.Mesh(eucLeafGeo, eucMat);
        lf.position.set(es.x * f + side * 0.11, es.y * f + 0.04, es.z + 0.02);
        lf.rotation.set(0.2, side * 0.35, es.tilt + side * 0.4);
        lf.scale.set(0.85, 1.12, 1);
        eg.add(lf);
      });
    }
    accGrp.add(eg);
  });

  // ---- STAGE 3: Floating Small 3D Letters from the Bouquet ---------------
  const miniLettersGrp = new THREE.Group();
  bouquetStage.add(miniLettersGrp);

  const miniCardGeo = cardGeo(0.56, 0.38, { nu: 10, nv: 10, miniEnvelope: true });
  const miniSealGeo = new THREE.CircleGeometry(0.055, 10);
  const miniMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e8,
    vertexColors: true,
    emissive: 0x261d16,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const sealMat = new THREE.MeshStandardMaterial({
    color: 0xdc2648,
    emissive: 0x380712,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });

  const miniLetters = [...Array(7)].map((_, idx) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(miniCardGeo, miniMat));
    const seal = new THREE.Mesh(miniSealGeo, sealMat);
    seal.position.set(0, -0.02, 0.015);
    g.add(seal);
    g.visible = false;
    miniLettersGrp.add(g);
    return {
      g,
      phase: idx / 7,
      seed: idx * 1.9 + 0.4,
      driftX: (idx % 2 === 0 ? -1 : 1) * (0.28 + (idx % 3) * 0.24),
    };
  });

  // ---- STAGES 4 & 5: Main Rising / Opening 3D Envelope & Paper -----------
  const envGrp = new THREE.Group();
  envGrp.visible = false;
  scene.add(envGrp);

  const envW = 2.08, envH = 1.30;
  const envBackMat = new THREE.MeshStandardMaterial({
    color: 0xebdcca,
    vertexColors: true,
    emissive: 0x1c140e,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const envInnerMat = new THREE.MeshStandardMaterial({
    color: 0x8f7264,
    emissive: 0x120b09,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const envFrontMat = new THREE.MeshStandardMaterial({
    color: 0xf7ecdf,
    vertexColors: true,
    emissive: 0x221912,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const paperSheetMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf8,
    vertexColors: true,
    emissive: 0x26211c,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });

  const envBack = new THREE.Mesh(cardGeo(envW, envH), envBackMat);
  envBack.position.z = -0.04;
  envGrp.add(envBack);

  const envInner = new THREE.Mesh(new THREE.PlaneGeometry(envW * 0.94, envH * 0.92), envInnerMat);
  envInner.position.z = -0.028;
  envGrp.add(envInner);

  const letterSheet = new THREE.Mesh(cardGeo(envW * 0.88, envH * 0.86, { nu: 12, nv: 10, lines: true }), paperSheetMat);
  letterSheet.position.set(0, -0.04, 0.0);
  envGrp.add(letterSheet);

  const envFront = new THREE.Mesh(frontPocketGeo(envW, envH), envFrontMat);
  envFront.position.z = 0.045;
  envGrp.add(envFront);

  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, envH / 2, -0.024);
  envGrp.add(flapPivot);

  flapPivot.add(new THREE.Mesh(flapGeo(envW, envH * 0.62, 0.085), envFrontMat));
  const envSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.028, 16), sealMat);
  envSeal.rotation.x = Math.PI / 2;
  envSeal.position.set(0, -envH * 0.52, 0.088);
  flapPivot.add(envSeal);

  // ---- FALLING PETALS FROM THE SKY (Continuous from Step 2 -> 5) ---------
  const fallColors = [colors.yellow, colors.red, colors.orange];
  const pool = [...Array(18)].map(() => {
    const m = new THREE.Mesh(PG, makePetalMat(colors.yellow, 1, { transparent: true }));
    m.scale.set(1, 0.72, 0.84);
    m.rotation.order = "YXZ";
    m.visible = false;
    scene.add(m);
    return { m, state: 0, t: 0, ph: 0, vy: 0, spin: 0 };
  });

  // ---- ASCII Rendering Buffers & State -----------------------------------
  let cfg = "";
  let colCv, colCtx, atlas = [];
  let cols = 0, rows = 0, cwD = 0, chD = 0, ox = 0, oy = 0;
  let nextSpawn = 0, last = performance.now() / 1000, prevStep = -1;
  let boxSpinYaw = 0, boxStartYaw = 0;
  let camInfo = { visW: 10, visH: 6.6, camY: 2.35, dist: 12.2 };
  const projVec = new THREE.Vector3();
  const projLeft = new THREE.Vector3();
  const projRight = new THREE.Vector3();
  if (document.fonts) document.fonts.ready.then(() => { cfg = ""; });

  function setup(w, h, dpr) {
    const canvasW = Math.ceil(w * dpr);
    const canvasH = Math.ceil(h * dpr);
    const maxCells = quality < 1 ? 18000 : 42000;

    let fs = clamp(Math.round((Math.min(w, h * 1.35) / LOOK.glyphScale) * (quality < 1 ? 1.2 : 1)), 5, 8);
    let cw = fs * 0.54;
    let ch = fs * 0.92;
    while (Math.floor(w / cw) * Math.floor(h / ch) > maxCells && fs < 14) {
      fs += 0.5;
      cw = fs * 0.54;
      ch = fs * 0.92;
    }

    cwD = Math.max(2, Math.round(cw * dpr));
    chD = Math.max(3, Math.round(ch * dpr));
    cols = Math.max(1, Math.floor(canvasW / cwD));
    rows = Math.max(1, Math.floor(canvasH / chD));
    ox = Math.floor((canvasW - cols * cwD) / 2);
    oy = Math.floor((canvasH - rows * chD) / 2);

    const ss = quality < 1 ? 1 : LOOK.supersample;
    renderer.setSize(cols * ss, rows * ss, false);

    colCv = document.createElement("canvas");
    colCv.width = cols;
    colCv.height = rows;
    colCtx = colCv.getContext("2d", { willReadFrequently: true });

    const fontPx = Math.max(4, Math.round(fs * 1.15 * dpr));
    atlas = [...CH].map((chChar) => {
      const c = document.createElement("canvas");
      c.width = cwD;
      c.height = chD;
      const x = c.getContext("2d");
      x.fillStyle = "#fff";
      x.font = `700 ${fontPx}px "Courier Prime", monospace`;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(chChar, cwD / 2, chD / 2 + 0.5);
      return c;
    });

    cam.aspect = w / h;
    const dist = Math.max(12.2, 9.7 / cam.aspect);
    const visH = 2 * Math.tan((15 * Math.PI) / 180) * dist;
    const camY = 2.35 + Math.max(0, (visH - 6.6) * 0.16);
    cam.position.set(0, camY + 0.35, dist);
    cam.lookAt(0, camY - 0.05, 0);
    cam.updateProjectionMatrix();
    camInfo = { visW: visH * cam.aspect, visH, camY, dist };
  }

  function draw(canvasEl, {
    step = 0,
    time = 0,
    finished = false,
    reducedMotion = false,
    onEnvelopeFrame = null,
    bouquetSpin = 0,
    reboxTime = -1,
  }) {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, Math.max(0, now - last));
    last = now;

    const isRebox = reboxTime >= 0;

    if (step !== prevStep) {
      if (step === 1 && prevStep === 0) boxStartYaw = boxSpinYaw;
      if (step === 2 && prevStep < 2) nextSpawn = now + 0.25;
      prevStep = step;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!w || !h) return { canSpin: false };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key2 = `${w},${h},${dpr}`;
    if (key2 !== cfg) {
      cfg = key2;
      setup(w, h, dpr);
      canvasEl.width = Math.ceil(w * dpr);
      canvasEl.height = Math.ceil(h * dpr);
      canvasEl.style.width = `${w}px`;
      canvasEl.style.height = `${h}px`;
    }

    const motion = reducedMotion ? 0.28 : 1.0;
    const effTime = finished ? 99 : time;

    // Bouquet wrap factor: 0 in Step 1, smoothly 0 -> 1 in Step 2 (2.2s -> 5.8s), 1 in Steps 3..5 & rebox
    let wrapT = 0;
    if (isRebox || step >= 3) wrapT = 1;
    else if (step === 2) wrapT = clamp((effTime - 0.35) / 2.65);
    const wrapEase = easeInOut(wrapT);
    stars.forEach((st) => {
      const tw = 0.5 + 0.5 * Math.sin(now * st.speed * motion + st.phase);
      st.mat.opacity = 0.45 + 0.55 * tw;
      st.mesh.scale.setScalar(st.baseScale * (0.86 + 0.22 * tw));
    });
    
    // ---- 1. ARTICULATED GIFT BOX (Step 0 idle -> Step 1 open -> Rebox bouquet inside & close) ----
    const boxOut = 1 - ease(clamp(wrapT / 0.38));
    giftGrp.visible = isRebox || step === 0 || (step >= 1 && boxOut > 0.01);

    if (giftGrp.visible) {
      if (isRebox) {
        // Re-boxing sequence (0..3.15s):
        //   0.00..0.55s: open-top gift box rises beneath the lifted bouquet
        //   0.55..1.65s: bouquet glides smoothly inside the box
        //   1.62..2.38s: lid with red bow descends from above and closes on top
        //   2.42..3.15s: closed box floats smoothly into the exact Step 0 pose
        const boxInT = easeOut(clamp(reboxTime / 0.55));
        const lidIn = easeOut(clamp((reboxTime - 1.54) / 0.26));
        const lidCloseT = easeInOut(clamp((reboxTime - 1.62) / 0.76));
        const settleT = clamp((reboxTime - 2.34) / 0.22);
        const settleDip = Math.sin(settleT * Math.PI) * 0.055;
        const liftT = easeInOut(clamp((reboxTime - 2.42) / 0.73));
        const bob = Math.sin(now * 1.6 * motion) * 0.11;
        const tiltBob = Math.sin(now * 0.8 * motion) * 0.04;

        const boxY = lerp(lerp(-1.35, 0.05, boxInT), 1.56 + bob, liftT) - settleDip;
        const boxZ = lerp(0.02, 0.35, liftT);
        const boxRotX = lerp(0.18, 0.22 + tiltBob, liftT);
        const boxRotY = 0.18 + 0.42 * liftT;
        boxSpinYaw = boxRotY; // seamless handoff into Step 0 spin

        giftGrp.position.set(0, boxY, boxZ);
        giftGrp.rotation.set(boxRotX, boxRotY, 0);
        giftGrp.scale.setScalar(lerp(0.55, 1.0, boxInT));

        boxWalls.forEach((bw) => { bw.hinge.rotation.set(0, 0, 0); });

        lidGrp.visible = reboxTime >= 1.54;
        if (lidGrp.visible) {
          lidGrp.position.set(
            0,
            boxH + 0.14 + (1 - lidCloseT) * 2.55,
            -(1 - lidCloseT) * 0.55
          );
          lidGrp.rotation.set(
            -(1 - lidCloseT) * 0.42,
            (1 - lidCloseT) * 0.28,
            (1 - lidCloseT) * 0.08
          );
          lidGrp.scale.setScalar(Math.max(0.001, lidIn));
        }
      } else if (step === 0) {
        boxSpinYaw += dt * 0.58 * motion;
        const bob = Math.sin(now * 1.6 * motion) * 0.11;
        giftGrp.position.set(0, 1.56 + bob, 0.35);
        giftGrp.rotation.set(0.22 + Math.sin(now * 0.8 * motion) * 0.04, boxSpinYaw, 0);
        giftGrp.scale.setScalar(1);

        lidGrp.visible = true;
        lidGrp.position.set(0, boxH + 0.14, 0);
        lidGrp.rotation.set(0, 0, 0);
        lidGrp.scale.setScalar(1);

        boxWalls.forEach((bw) => { bw.hinge.rotation.set(0, 0, 0); });
      } else {
        // Only play the drop & open animation during Step 1; from Step 2 onward it stays already-opened!
        const boxTime = step === 1 ? effTime : 99;
        const dropT = easeInOut(clamp(boxTime / 0.90));
        const lidLiftT = easeOut(clamp((boxTime - 0.92) / 0.72));
        const lidFadeT = ease(clamp((boxTime - 1.38) / 0.45));
        const targetYaw = Math.round(boxStartYaw / (Math.PI / 2)) * (Math.PI / 2) + 0.12;

        giftGrp.position.set(
          0,
          lerp(1.56, 0.0, dropT) - (1 - boxOut) * 0.8,
          lerp(0.35, 0.02, dropT)
        );
        giftGrp.rotation.set(
          lerp(0.22, 0.0, dropT),
          lerp(boxStartYaw, targetYaw, dropT),
          0
        );
        giftGrp.scale.setScalar(boxOut);

        lidGrp.visible = lidFadeT < 0.99;
        if (lidGrp.visible) {
          lidGrp.position.set(0, boxH + 0.14 + lidLiftT * 2.35, -lidLiftT * 0.7);
          lidGrp.rotation.set(-lidLiftT * 0.65, lidLiftT * 0.45, lidLiftT * 0.12);
          lidGrp.scale.setScalar(Math.max(0.001, 1 - lidFadeT));
        }

        boxWalls.forEach((bw, idx) => {
          const wt = clamp((boxTime - 1.42 - idx * 0.055) / 0.78);
          let fall = wt < 0.82
            ? Math.pow(wt / 0.82, 2.2)
            : 1.0 - Math.sin(((wt - 0.82) / 0.18) * Math.PI) * 0.055;
          fall = clamp(fall, 0, 1.02);
          const angle = bw.sign * (Math.PI / 2) * fall;
          bw.hinge.rotation.x = bw.axis === "x" ? angle : 0;
          bw.hinge.rotation.z = bw.axis === "z" ? angle : 0;
        });
      }
    }

    // ---- 2. GARDEN & BOUQUET TIMELINES (Steps 1 -> 5 + Rebox tuck) ---------
    const reboxPrepT = isRebox ? easeInOut(clamp(reboxTime / 0.55)) : 0;
    const reboxTuckT = isRebox ? easeInOut(clamp((reboxTime - 0.55) / 1.10)) : 0;
    const showFlowers = isRebox ? reboxTuckT < 0.995 : step >= 1;
    bouquetStage.visible = showFlowers;

    let retreatT = 0;
    if (!isRebox) {
      if (step === 4) retreatT = ease(clamp(effTime / 1.25));
      else if (step === 5) retreatT = 1 - ease(clamp((effTime - 1.55) / 1.35));
    }

    if (showFlowers) {
      const growT = !isRebox && step === 1 ? effTime : 99;
      if (isRebox) {
        const bqY = lerp(lerp(0.0, 1.20, reboxPrepT), 0.06, reboxTuckT);
        const bqScale = lerp(lerp(1.0, 0.70, reboxPrepT), 0.22, reboxTuckT);
        bouquetStage.position.set(0, bqY, 0.02);
        bouquetStage.scale.setScalar(bqScale);
        bouquetStage.rotation.y = bouquetSpin + reboxTuckT * 0.35;
      } else {
        bouquetStage.position.set(0, -0.45 * retreatT, -1.85 * retreatT);
        bouquetStage.scale.setScalar(1);
        bouquetStage.rotation.y = Math.sin(now * 0.55 * motion) * 0.07 * wrapEase + bouquetSpin * (1 - retreatT);
      }

      const groundIn = ease(clamp((growT - 1.55) / 0.88));
      const groundOut = 1 - ease(clamp(wrapT / 0.42));
      const groundScale = groundIn * groundOut;
      groundGrp.visible = groundScale > 0.01;
      if (groundGrp.visible) {
        groundGrp.scale.setScalar(groundScale);
        groundGrp.position.y = -(1 - groundOut) * 0.75;
        leaves.forEach((l, idx) => {
          const lf = ease(clamp((growT - 1.95 - l.delay) / 2.65));
          l.m.visible = lf > 0.01;
          l.m.scale.setScalar(l.len * lf);
          const leafWind = Math.sin(now * 1.1 * motion + idx * 0.85) * 0.03 * lf;
          l.grp.rotation.z = l.tilt + leafWind;
        });
      }

      const gatherT = easeInOut(clamp(wrapT / 0.55));
      flowers.forEach((f) => {
        const gs = ease(clamp((growT - 2.45 - f.delay) / 3.8));
        const bT = ease(clamp((growT - 5.95 - f.delay * 0.65) / 4.0));
        const swayAmp = (0.12 + ease(clamp((growT - 5.0) / 4.0))) * motion;
        const wind = (Math.sin(now * 1.15 * motion + f.ph) * 0.62 + Math.sin(now * 2.5 * motion + f.ph * 1.7) * 0.24) * swayAmp;
        const baseY = groundY(f.x, f.z) - 0.03;

        let cx = f.x, cy = baseY, cz = f.z;
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const bend = t * t;
          const sCurve = Math.sin(t * Math.PI) * 0.07 * Math.sign(f.leanX || 1);
          const gy = baseY + f.H * gs * t;
          const gx = f.x + (f.leanX * bend + sCurve + wind * 0.38 * bend) * gs;
          const gz = f.z + f.leanZ * bend * gs;

          const by = lerp(0.46, f.bHeadY, t);
          let bx, bz;
          if (t >= 0.32) {
            const s = (t - 0.32) / 0.68;
            bx = lerp(f.bxWaist, f.bHeadX, Math.pow(s, 1.22)) + wind * 0.16 * s * s;
            bz = lerp(f.bzWaist, f.bHeadZ, s);
          } else {
            const s = (0.32 - t) / 0.32;
            bx = f.bxWaist - f.bHeadX * 0.20 * s;
            bz = f.bzWaist - f.bHeadZ * 0.16 * s;
          }

          const x = lerp(gx, bx, gatherT);
          const y = lerp(gy, by, gatherT);
          const z = lerp(gz, bz, gatherT);
          const sizeStemScale = lerp(0.84, 1.0, (f.headScale - 0.62) / 0.34);
          const r = lerp(0.112, 0.074, t) * lerp(1.0, 0.85, gatherT) * sizeStemScale;
          cx = x; cy = y; cz = z;
          for (let s = 0; s < S; s++) {
            const a = (s / S) * TAU;
            const k = (i * S + s) * 3;
            f.pos[k] = x + Math.cos(a) * r;
            f.pos[k + 1] = y;
            f.pos[k + 2] = z + Math.sin(a) * r;
          }
        }
        f.sgeo.attributes.position.needsUpdate = true;
        f.sgeo.computeVertexNormals();

        f.stem.visible = f.head.visible = gs > 0.02;
        f.head.position.set(cx, cy, cz);
        const aimX = lerp(f.aimX, f.bAimX, gatherT);
        const aimY = lerp(f.aimY, f.bAimY, gatherT);
        const headLean = lerp(-f.leanX * 0.14, -f.bHeadX * 0.16, gatherT);
        f.head.rotation.set(
          lerp(0.15, aimX, bT) + wind * lerp(0.08, 0.04, gatherT),
          aimY * bT,
          headLean - wind * lerp(0.20, 0.10, gatherT)
        );
        const bouquetHeadFactor = lerp(1.0, 0.74, gatherT);
        f.head.scale.setScalar(f.headScale * lerp(lerp(0.32, 0.56, gs), 1.0, bT) * bouquetHeadFactor);

        f.petals.forEach((p, i) => {
          const open = ease(clamp((bT - p.ri * 0.12 - (i % 7) * 0.011) / 0.52));
          p.tilt.position.x = p.rg.rOff * lerp(0.28, 1.0, open);
          p.tilt.rotation.z = -(lerp(-0.08, p.rg.phi, open) + p.jit * open);
        });

        const eye = ease(clamp((bT - 0.14) / 0.50));
        f.eyeGrp.visible = eye > 0.01;
        f.eyeGrp.scale.setScalar(eye);
      });

      // ---- WRAPPER ANIMATION: Arrives flat from behind -> Hugs around stems -> Ribbon wraps ----
      const arriveT = easeOut(clamp((wrapT - 0.08) / 0.36));
      const hugT = easeInOut(clamp((wrapT - 0.40) / 0.38));
      const accT = easeOut(clamp((wrapT - 0.54) / 0.30));
      const bandT = easeInOut(clamp((wrapT - 0.68) / 0.22));
      const bowT = easeOut(clamp((wrapT - 0.84) / 0.16));

      wrapGrp.visible = arriveT > 0.005;
      if (wrapGrp.visible) {
        wrapGrp.position.set(0, 1.42, 0.02);
        wrapGrp.scale.setScalar(1.18);

        backCenter.position.set(0, lerp(-0.35, -0.04, arriveT), lerp(-4.2, -0.32, arriveT));
        backCenter.rotation.set(lerp(0.0, -0.18, hugT), 0, 0);
        backCenter.scale.set(lerp(1.22, 1.0, hugT), lerp(0.88, 1.0, arriveT), lerp(0.12, 1.0, hugT));

        backLeft.position.set(
          lerp(-1.55, -0.24, hugT),
          lerp(-0.25, -0.02, arriveT),
          lerp(-4.0, -0.24, arriveT)
        );
        backLeft.rotation.set(lerp(0.0, -0.16, hugT), lerp(0.05, 0.36, hugT), lerp(0.06, 0.34, hugT));
        backLeft.scale.set(lerp(0.95, 1.0, hugT), lerp(0.86, 1.0, arriveT), lerp(0.12, 1.0, hugT));

        backRight.position.set(
          lerp(1.55, 0.24, hugT),
          lerp(-0.25, -0.02, arriveT),
          lerp(-4.0, -0.24, arriveT)
        );
        backRight.rotation.set(lerp(0.0, -0.16, hugT), lerp(-0.05, -0.36, hugT), lerp(-0.06, -0.34, hugT));
        backRight.scale.set(lerp(0.95, 1.0, hugT), lerp(0.86, 1.0, arriveT), lerp(0.12, 1.0, hugT));

        frontLeft.visible = arriveT > 0.25;
        frontRight.visible = arriveT > 0.25;
        const frontArc = Math.sin(hugT * Math.PI);
        frontLeft.position.set(
          lerp(-0.92, -0.14, hugT) - frontArc * 0.28,
          lerp(-0.18, -0.06, hugT),
          lerp(-2.2, 0.25, Math.pow(hugT, 0.85))
        );
        frontLeft.rotation.set(lerp(0.0, 0.48, hugT), lerp(1.45, 0.16, hugT), lerp(0.05, 0.28, hugT));
        frontLeft.scale.set(lerp(0.75, 1.0, hugT), lerp(0.85, 1.0, hugT), lerp(0.15, 1.0, hugT));

        frontRight.position.set(
          lerp(0.92, 0.14, hugT) + frontArc * 0.28,
          lerp(-0.18, -0.06, hugT),
          lerp(-2.2, 0.29, Math.pow(hugT, 0.85))
        );
        frontRight.rotation.set(lerp(0.0, 0.49, hugT), lerp(-1.45, -0.16, hugT), lerp(-0.05, -0.28, hugT));
        frontRight.scale.set(lerp(0.75, 1.0, hugT), lerp(0.85, 1.0, hugT), lerp(0.15, 1.0, hugT));

        const skirtT = easeOut(clamp((hugT - 0.18) / 0.82));
        skirtMesh.visible = skirtT > 0.01;
        skirtMesh.scale.set(lerp(0.18, 1.0, skirtT), lerp(0.25, 1.0, skirtT), lerp(0.18, 1.0, skirtT));
        skirtMesh.position.set(0, 0.02, lerp(-0.55, 0.0, skirtT));

        accGrp.visible = accT > 0.01;
        accGrp.scale.setScalar(Math.max(0.001, accT));
        accGrp.position.z = lerp(-0.65, 0.0, accT);

        bqRibbonGrp.visible = bandT > 0.005;
        if (bqRibbonGrp.visible) {
          const drawCount = Math.floor((bandT * bandTotalIdx) / 6) * 6;
          bandLeftGeo.setDrawRange(0, drawCount);
          bandRightGeo.setDrawRange(0, drawCount);
          bqBow.visible = bowT > 0.01;
          bqBow.scale.setScalar(Math.max(0.001, bowT));
        }
      }
    }

    // ---- 3. STEP 3 FLOATING SMALL LETTERS ----------------------------------
    const showMini = !isRebox && step === 3;
    miniLettersGrp.visible = showMini;
    if (showMini) {
      miniLetters.forEach((ml, idx) => {
        const startDelay = idx * 0.32;
        const localAge = finished ? 10 : time - startDelay;
        if (localAge < 0) {
          ml.g.visible = false;
          return;
        }
        ml.g.visible = true;
        const u = ((now * 0.24 * motion + ml.phase) % 1);
        const fadeIn = ease(clamp(u / 0.18)) * ease(clamp(localAge / 0.45));
        const fadeOut = 1 - ease(clamp((u - 0.78) / 0.22));
        const sc = Math.max(0.001, fadeIn * fadeOut * 0.92);
        ml.g.scale.setScalar(sc);
        ml.g.position.set(
          ml.driftX * u * 1.45 + Math.sin(now * 1.6 * motion + ml.seed) * 0.34 * u,
          2.35 + u * 3.05,
          0.48 + Math.cos(now * 1.2 * motion + ml.seed) * 0.28 + u * 0.35
        );
        ml.g.rotation.set(
          Math.sin(now * 1.4 * motion + ml.seed) * 0.26,
          Math.sin(now * 1.1 * motion + ml.seed * 1.3) * 0.55,
          Math.cos(now * 1.3 * motion + ml.seed) * 0.22
        );
      });
    }

    // ---- 4. STAGES 4 & 5 MAIN RISING / OPENING / CLOSING ENVELOPE ----------
    const showEnv = !isRebox && (step === 4 || step === 5);
    envGrp.visible = showEnv;
    let envState = null;

    if (showEnv) {
      let riseT = 0, flapT = 0, paperT = 0;
      if (step === 4) {
        riseT = easeOut(clamp(effTime / 1.15));
        flapT = ease(clamp((effTime - 0.95) / 0.85));
        paperT = easeOut(clamp((effTime - 1.55) / 1.05));
      } else {
        paperT = 1 - easeInOut(clamp(effTime / 0.95));
        flapT = 1 - ease(clamp((effTime - 0.85) / 0.80));
        riseT = 1 - ease(clamp((effTime - 1.55) / 1.30));
      }

      if (riseT <= 0.005) {
        envGrp.visible = false;
      } else {
        const envZ = lerp(0.35, 3.05, riseT);
        const distAtEnv = Math.max(4, camInfo.dist - envZ);
        const visHAtEnv = 2 * Math.tan((15 * Math.PI) / 180) * distAtEnv;
        const envScale = lerp(1.0, 1.34, clamp((0.88 - cam.aspect) / 0.45));
        const targetY = camInfo.camY - visHAtEnv * 0.21;
        const hover = Math.sin(now * 1.4 * motion) * 0.032 * riseT;

        envGrp.position.set(0, lerp(2.15, targetY, riseT) + hover, envZ);
        envGrp.scale.setScalar(lerp(0.24, envScale, riseT));
        envGrp.rotation.set(
          lerp(0.22, -0.04, riseT),
          Math.sin(now * 0.9 * motion) * 0.04 * riseT,
          0
        );
        flapPivot.rotation.x = -flapT * 3.16;
        letterSheet.position.y = -0.04 + paperT * 0.48;
        letterSheet.position.z = 0.002 + paperT * 0.01;

        envGrp.updateMatrixWorld(true);
        projVec.set(0, envH * 0.42, 0.045).applyMatrix4(envGrp.matrixWorld).project(cam);
        projLeft.set(-envW * 0.44, envH * 0.42, 0.045).applyMatrix4(envGrp.matrixWorld).project(cam);
        projRight.set(envW * 0.44, envH * 0.42, 0.045).applyMatrix4(envGrp.matrixWorld).project(cam);

        const slotY = clamp(((1 - projVec.y) * 0.5) * h, h * 0.48, h * 0.76);
        const slotW = clamp(Math.abs(projRight.x - projLeft.x) * 0.5 * w, 170, Math.min(w * 0.88, 440));
        envState = { visible: paperT > 0.005, paperT, slotY, slotW };
      }
    }

    if (onEnvelopeFrame) onEnvelopeFrame(envState);

    // ---- 5. FALLING PETALS FROM THE SKY (Continuous across Steps 2 -> 5, fades on rebox) ---
    const petalsOn = step >= 2;
    if (!petalsOn) {
      pool.forEach((p) => {
        if (p.state) { p.state = 0; p.m.visible = false; }
      });
    } else {
      if (!isRebox && now >= nextSpawn) {
        const p = pool.find((q) => q.state === 0);
        if (p) {
          p.state = 1;
          p.t = 0;
          p.ph = Math.random() * TAU;
          p.vy = LOOK.fallSpeed * (0.82 + Math.random() * 0.36) * (reducedMotion ? 0.5 : 1);
          p.spin = (Math.random() - 0.5) * 1.4 * motion;
          const c = fallColors[Math.floor(Math.random() * 3)];
          p.m.material.color.set(c);
          p.m.material.emissive.set(c).multiplyScalar(0.08);
          p.m.material.opacity = 1;
          const zRange = wrapT > 0.5 ? -2.4 - Math.random() * 1.8 : Math.random() * 2.0 - 0.8;
          p.m.position.set(
            (Math.random() - 0.5) * camInfo.visW * 0.88,
            camInfo.camY + camInfo.visH * 0.55 + 0.5,
            zRange
          );
          p.m.visible = true;
        }
        nextSpawn = now + LOOK.petalEvery * (0.55 + Math.random() * 0.9);
      }

      pool.forEach((p) => {
        if (!p.state) return;
        p.t += dt;
        if (isRebox) {
          p.m.material.opacity = Math.max(0, p.m.material.opacity - dt * 2.2);
          if (p.m.material.opacity <= 0.02) {
            p.state = 0;
            p.m.visible = false;
            return;
          }
        }
        if (p.state === 1) {
          p.m.position.y -= p.vy * dt;
          p.m.position.x += Math.sin(p.t * 1.25 + p.ph) * 0.38 * dt * motion;
          p.m.rotation.y += p.spin * dt;
          p.m.rotation.x = Math.sin(p.t * 1.7 + p.ph) * 0.85;
          p.m.rotation.z = Math.cos(p.t * 1.3 + p.ph) * 0.45;
          if (wrapT < 0.5) {
            const landY = groundY(p.m.position.x, p.m.position.z) + 0.03;
            if (p.m.position.y <= landY) {
              p.state = 2;
              p.t = 0;
              p.m.position.y = landY;
              p.m.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.18, p.m.rotation.y, 0);
            }
          } else if (p.m.position.y < camInfo.camY - camInfo.visH * 0.58) {
            p.state = 0;
            p.m.visible = false;
          }
        } else {
          p.m.material.opacity = 1 - clamp((p.t - 3) / 2);
          if (p.t > 5 || wrapT > 0.45) {
            p.state = 0;
            p.m.visible = false;
          }
        }
      });
    }

    // ---- 6. RENDER 3D -> HUE-PRESERVING MICRO-ASCII ------------------------
    renderer.render(scene, cam);
    colCtx.imageSmoothingEnabled = true;
    colCtx.drawImage(renderer.domElement, 0, 0, cols, rows);
    const imgData = colCtx.getImageData(0, 0, cols, rows);
    const px = imgData.data;

    const ctx = canvasEl.getContext("2d");
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

    const maxIdx = CH.length - 1;
    for (let y = 0; y < rows; y++) {
      const py = oy + y * chD;
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = px[i], g = px[i + 1], b = px[i + 2];
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (lum < 0.028) continue;

        const lv = clamp(Math.floor(Math.pow(lum, 0.84) * CH.length * LOOK.gain), 0, maxIdx);
        ctx.drawImage(atlas[lv], ox + x * cwD, py);

        const maxC = Math.max(r, g, b, 1);
        const lift = lerp(1.0, Math.pow(lum, 0.62) / (lum + 1e-4), 0.45);
        const mul = Math.min(255 / maxC, Math.min(1.65, lift));
        px[i] = r * mul;
        px[i + 1] = g * mul;
        px[i + 2] = b * mul;
      }
    }

    colCtx.putImageData(imgData, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(colCv, 0, 0, cols, rows, ox, oy, cols * cwD, rows * chD);
    ctx.globalCompositeOperation = "source-over";

    // Bouquet is horizontally spinnable once wrapped (end of Step 2, Step 3, and Step 5 after envelope lowers)
    const canSpin = !isRebox && (
      (step === 2 && wrapT >= 0.96) ||
      step === 3 ||
      (step === 5 && (finished || effTime >= 2.15))
    );
    return { canSpin };
  }

  function dispose() {
    const geos = new Set();
    const mats = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    renderer.dispose();
  }

  return { draw, dispose };
}
