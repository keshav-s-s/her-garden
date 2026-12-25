/**
 * Smart Portrait-to-Petal Sampler
 *
 * Converts any portrait image into thousands of glowing 3D flower-petal
 * particles with:
 *  - Soft elliptical portrait framing (melts room backgrounds into the night sky)
 *  - Sobel edge detection (places denser, crisper petals on eyes, smile, brows)
 *  - Gentle 2.5D depth relief for parallax/orbit viewing
 *  - A luminous floral halo of colored blossoms framing her portrait
 */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

const HALO_PALETTE = [
  [1.0, 0.56, 0.76], // rose pink
  [1.0, 0.74, 0.44], // warm marigold gold
  [0.98, 0.42, 0.58], // crimson rose
  [0.82, 0.62, 1.0], // soft lavender
  [1.0, 0.88, 0.72], // ivory blossom
  [1.0, 0.64, 0.52], // coral peach
];

export async function samplePortraitPetals(
  imageSrc,
  {
    count = 8800,
    focusX = 0.52,
    focusY = 0.44,
    zoom = 1.12,
    worldWidth = 11.2,
    worldHeight = 13.4,
    centerY = 12.0,
  } = {}
) {
  const img = await loadImage(imageSrc);

  // Offscreen sampling grid (portrait 5:6 aspect)
  const W = 280;
  const H = 336;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Cover-crop around (focusX, focusY) with zoom
  const targetAspect = W / H;
  const imgAspect = img.naturalWidth / img.naturalHeight;

  let cropW, cropH;
  if (imgAspect > targetAspect) {
    cropH = img.naturalHeight / zoom;
    cropW = cropH * targetAspect;
  } else {
    cropW = img.naturalWidth / zoom;
    cropH = cropW / targetAspect;
  }

  let sx = img.naturalWidth * focusX - cropW * 0.5;
  let sy = img.naturalHeight * focusY - cropH * 0.5;
  sx = Math.max(0, Math.min(img.naturalWidth - cropW, sx));
  sy = Math.max(0, Math.min(img.naturalHeight - cropH, sy));

  ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, W, H);
  const { data } = ctx.getImageData(0, 0, W, H);

  // Precompute luminance & Sobel edge map
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const edge = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const tl = lum[(y - 1) * W + (x - 1)];
      const t = lum[(y - 1) * W + x];
      const tr = lum[(y - 1) * W + (x + 1)];
      const l = lum[y * W + (x - 1)];
      const r = lum[y * W + (x + 1)];
      const bl = lum[(y + 1) * W + (x - 1)];
      const b = lum[(y + 1) * W + x];
      const br = lum[(y + 1) * W + (x + 1)];
      const gx = -tl - 2 * l - bl + tr + 2 * r + br;
      const gy = -tl - 2 * t - tr + bl + 2 * b + br;
      edge[y * W + x] = Math.min(1.0, Math.hypot(gx, gy) * 1.4);
    }
  }

  // Build weighted CDF for portrait core particles
  const coreCount = Math.floor(count * 0.84);
  const haloCount = count - coreCount;

  const weights = new Float32Array(W * H);
  let totalWeight = 0;

  for (let y = 0; y < H; y++) {
    const ny = (y / (H - 1)) * 2 - 1; // -1..1
    for (let x = 0; x < W; x++) {
      const nx = (x / (W - 1)) * 2 - 1; // -1..1
      const idx = y * W + x;

      // Soft portrait oval mask (slightly taller for hair & shoulders)
      const ellip = Math.hypot(nx * 1.06, (ny - 0.04) * 0.94);
      if (ellip > 1.0) {
        weights[idx] = 0;
        continue;
      }

      const ovalFade = Math.pow(Math.max(0, 1 - Math.pow(ellip, 2.3)), 0.75);

      // Gentle boost toward the center face region (eyes, nose, smile)
      const faceDist = Math.hypot(nx * 1.35, (ny + 0.02) * 1.15);
      const faceBoost = 1.0 + 1.15 * Math.exp(-faceDist * faceDist * 2.2);

      // Edge boost keeps eyes, bindi, eyelashes, and teeth crisp
      const e = edge[idx];
      const l = lum[idx];
      const brightnessFactor = 0.42 + 0.78 * Math.pow(l, 0.72);

      const w = ovalFade * faceBoost * (brightnessFactor + e * 1.65);
      weights[idx] = w;
      totalWeight += w;
    }
  }

  // Cumulative distribution
  const cdf = new Float32Array(W * H);
  let acc = 0;
  for (let i = 0; i < W * H; i++) {
    acc += weights[i] / (totalWeight || 1);
    cdf[i] = acc;
  }

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const flowerTypes = new Float32Array(count);

  // Deterministic PRNG for clean repeatable layout
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Sample portrait core particles via stratified CDF + sub-pixel jitter
  for (let i = 0; i < coreCount; i++) {
    const u = (i + rand()) / coreCount;
    // Binary search in CDF
    let lo = 0;
    let hi = W * H - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }

    const px = lo % W;
    const py = Math.floor(lo / W);

    const jx = (px + (rand() - 0.5) * 0.9) / (W - 1);
    const jy = (py + (rand() - 0.5) * 0.9) / (H - 1);

    const nx = jx * 2 - 1;
    const ny = -(jy * 2 - 1); // flip Y for 3D world

    const rRaw = data[lo * 4] / 255;
    const gRaw = data[lo * 4 + 1] / 255;
    const bRaw = data[lo * 4 + 2] / 255;
    const l = lum[lo];
    const e = edge[lo];

    // Gently lift shadow detail & warm saturation so the portrait glows at night
    const lift = 0.08;
    const gamma = 0.88;
    let r = Math.min(1.0, Math.pow(rRaw, gamma) * 1.06 + lift);
    let g = Math.min(1.0, Math.pow(gRaw, gamma) * 1.02 + lift * 0.82);
    let b = Math.min(1.0, Math.pow(bRaw, gamma) * 1.04 + lift * 0.92);

    // Subtle rosy luminescence near outer edges of the oval
    const ellip = Math.hypot(nx * 1.06, (-ny - 0.04) * 0.94);
    const rimMix = Math.max(0, (ellip - 0.68) / 0.32) * 0.42;
    const pal = HALO_PALETTE[Math.floor(rand() * HALO_PALETTE.length)];
    r = r * (1 - rimMix) + pal[0] * rimMix;
    g = g * (1 - rimMix) + pal[1] * rimMix;
    b = b * (1 - rimMix) + pal[2] * rimMix;

    // Gentle 2.5D sculptural depth (brighter facial planes step slightly forward)
    const dome = Math.max(0, 1 - ellip * ellip);
    const z = dome * 1.1 + l * 0.75 + (rand() - 0.5) * 0.22;

    positions[i * 3] = nx * (worldWidth * 0.5);
    positions[i * 3 + 1] = centerY + ny * (worldHeight * 0.5);
    positions[i * 3 + 2] = z;

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;

    // Smaller crisp petals on detailed facial features, lusher petals on hair/edges
    const faceFocus = Math.exp(-(nx * nx * 2.4 + ny * ny * 1.8));
    sizes[i] =
      0.56 +
      (1 - faceFocus) * 0.42 +
      (1 - e) * 0.16 +
      rand() * 0.24;

    // Prefer the soft blossom (3) in the core for clean readability, mixed with full flowers (0..2)
    flowerTypes[i] =
      faceFocus > 0.55 && rand() < 0.62
        ? 3
        : Math.floor(rand() * 4);
  }

  // Sample outer floral wreath / glowing blossom frame around the portrait
  for (let k = 0; k < haloCount; k++) {
    const i = coreCount + k;
    const angle = rand() * Math.PI * 2;
    const radiusSpread = 0.86 + Math.pow(rand(), 0.7) * 0.42;

    const nx = Math.cos(angle) * radiusSpread * 0.98;
    const ny = Math.sin(angle) * radiusSpread * 1.02 - 0.02;
    const z = -0.5 + (rand() - 0.5) * 2.4;

    positions[i * 3] = nx * (worldWidth * 0.5);
    positions[i * 3 + 1] = centerY + ny * (worldHeight * 0.5);
    positions[i * 3 + 2] = z;

    const pal = HALO_PALETTE[Math.floor(rand() * HALO_PALETTE.length)];
    const brightness = 0.75 + rand() * 0.35;
    colors[i * 3] = Math.min(1, pal[0] * brightness);
    colors[i * 3 + 1] = Math.min(1, pal[1] * brightness);
    colors[i * 3 + 2] = Math.min(1, pal[2] * brightness);

    sizes[i] = 0.85 + rand() * 0.95;
    flowerTypes[i] = Math.floor(rand() * 3); // distinct cherry blossom, rose, daisy
  }

  return { positions, colors, sizes, flowerTypes };
}
