import * as THREE from 'three';

/**
 * Generates a 2048x2048 High-Definition 2x2 botanical flower atlas (1024x1024 per blossom).
 * Each blossom has layered shaded petals, fine radial veins, notched/ruffled edges,
 * and delicate golden stamens so every flower looks crisp and sculptural up close.
 *
 * Quadrant 0 (TL): HD 5-petal Sakura / Cherry Blossom with notched tips & stamens
 * Quadrant 1 (TR): HD Multi-layered Velvet Garden Rose
 * Quadrant 2 (BL): HD 12-petal Fluted Cosmos / Daisy with textured pollen core
 * Quadrant 3 (BR): HD Lush Peony / Lotus Blossom (silky detail for portrait mosaic)
 */
export function createFlowerAtlasTexture(maxAnisotropy = 4) {
  const size = 2048;
  const half = size / 2; // 1024 per cell
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  function drawHalo(cx, cy, r, alpha = 0.24) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.55, `rgba(255, 250, 255, ${alpha * 0.35})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStamens(cx, cy, count, innerR, outerR) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 2) * 0.08;
      const len = outerR * (0.76 + (i % 3) * 0.11);
      const x1 = cx + Math.cos(a) * innerR;
      const y1 = cy + Math.sin(a) * innerR;
      const x2 = cx + Math.cos(a) * len;
      const y2 = cy + Math.sin(a) * len;

      ctx.strokeStyle = 'rgba(255, 244, 210, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Luminous pollen anther tip
      const dot = ctx.createRadialGradient(x2, y2, 1, x2, y2, 11);
      dot.addColorStop(0, 'rgba(255, 252, 224, 1)');
      dot.addColorStop(0.6, 'rgba(255, 232, 165, 0.85)');
      dot.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(x2, y2, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- Quadrant 0 (Top-Left): HD 5-Petal Sakura Blossom ---
  {
    const cx = half * 0.5;
    const cy = half * 0.5;
    drawHalo(cx, cy, 455, 0.22);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      // Soft petal drop shadow for depth between overlapping petals
      ctx.shadowColor = 'rgba(90, 60, 80, 0.28)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 6;

      // Sculpted notched sakura petal
      const grad = ctx.createLinearGradient(0, -16, 0, -415);
      grad.addColorStop(0, 'rgba(225, 218, 228, 0.96)');
      grad.addColorStop(0.28, 'rgba(255, 253, 255, 0.99)');
      grad.addColorStop(0.84, 'rgba(255, 255, 255, 0.97)');
      grad.addColorStop(1, 'rgba(255, 248, 252, 0.85)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(-155, -88, -195, -310, -48, -405);
      ctx.quadraticCurveTo(-12, -372, 0, -356); // classic sakura notch
      ctx.quadraticCurveTo(12, -372, 48, -405);
      ctx.bezierCurveTo(195, -310, 155, -88, 0, -18);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // Delicate botanical veins
      ctx.strokeStyle = 'rgba(185, 175, 198, 0.24)';
      ctx.lineWidth = 3.0;
      for (let v = -2; v <= 2; v++) {
        ctx.beginPath();
        ctx.moveTo(0, -35);
        ctx.quadraticCurveTo(v * 34, -205, v * 52, -345 + Math.abs(v) * 18);
        ctx.stroke();
      }

      // Crisp luminous petal rim highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    drawStamens(cx, cy, 18, 24, 132);

    const core = ctx.createRadialGradient(cx, cy, 6, cx, cy, 64);
    core.addColorStop(0, 'rgba(255, 250, 215, 1)');
    core.addColorStop(0.55, 'rgba(255, 232, 175, 0.9)');
    core.addColorStop(1, 'rgba(255, 232, 175, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 64, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Quadrant 1 (Top-Right): HD Multi-Layered Velvet Rose ---
  {
    const cx = half * 1.5;
    const cy = half * 0.5;
    drawHalo(cx, cy, 460, 0.24);

    const rings = [
      { count: 8, dist: 215, rx: 185, ry: 205, bright: 0.98, shade: 0.78, rotOffset: 0.0 },
      { count: 7, dist: 152, rx: 145, ry: 162, bright: 0.96, shade: 0.70, rotOffset: 0.45 },
      { count: 6, dist: 96, rx: 105, ry: 118, bright: 0.94, shade: 0.62, rotOffset: 0.92 },
      { count: 5, dist: 48, rx: 66, ry: 76, bright: 0.92, shade: 0.56, rotOffset: 1.4 },
    ];

    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const a = (i / ring.count) * Math.PI * 2 + ring.rotOffset;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);

        ctx.shadowColor = 'rgba(45, 20, 42, 0.34)';
        ctx.shadowBlur = 24;

        const g = ctx.createRadialGradient(0, -ring.dist - ring.ry * 0.28, 12, 0, -ring.dist, ring.ry * 1.12);
        const hi = Math.round(255 * ring.bright);
        const lo = Math.round(255 * ring.shade);
        g.addColorStop(0, `rgba(${hi}, ${hi}, ${hi}, 1)`);
        g.addColorStop(0.68, `rgba(${Math.round((hi + lo) * 0.52)}, ${Math.round((hi + lo) * 0.5)}, ${Math.round((hi + lo) * 0.53)}, 0.98)`);
        g.addColorStop(1, `rgba(${lo}, ${lo - 8}, ${lo + 4}, 0.94)`);

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, -ring.dist, ring.rx, ring.ry, 0.14, 0, Math.PI * 2);
        ctx.fill();

        // Curled sunlit petal edge
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.arc(0, -ring.dist, ring.rx * 0.94, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Spiral rosebud center
    const bud = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
    bud.addColorStop(0, 'rgba(255, 255, 255, 1)');
    bud.addColorStop(0.5, 'rgba(230, 215, 228, 0.92)');
    bud.addColorStop(1, 'rgba(195, 180, 198, 0)');
    ctx.fillStyle = bud;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Quadrant 2 (Bottom-Left): HD 12-Petal Fluted Cosmos / Daisy ---
  {
    const cx = half * 0.5;
    const cy = half * 1.5;
    drawHalo(cx, cy, 450, 0.2);

    for (let layer = 0; layer < 2; layer++) {
      const count = 12;
      const offset = layer === 0 ? 0 : Math.PI / count;
      const scale = layer === 0 ? 1.0 : 0.86;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + offset;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);

        ctx.shadowColor = 'rgba(60, 40, 70, 0.25)';
        ctx.shadowBlur = 16;

        const g = ctx.createLinearGradient(0, -40, 0, -420 * scale);
        g.addColorStop(0, 'rgba(218, 212, 224, 0.95)');
        g.addColorStop(0.32, 'rgba(255, 255, 255, 0.99)');
        g.addColorStop(0.88, 'rgba(255, 252, 255, 0.96)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
        ctx.fillStyle = g;

        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.bezierCurveTo(-56 * scale, -140 * scale, -74 * scale, -335 * scale, -16 * scale, -415 * scale);
        ctx.quadraticCurveTo(0, -425 * scale, 16 * scale, -415 * scale);
        ctx.bezierCurveTo(74 * scale, -335 * scale, 56 * scale, -140 * scale, 0, -42);
        ctx.closePath();
        ctx.fill();

        // Center flute crease
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(185, 178, 198, 0.28)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, -56);
        ctx.lineTo(0, -370 * scale);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Textured golden pollen disc
    const disc = ctx.createRadialGradient(cx, cy, 10, cx, cy, 108);
    disc.addColorStop(0, 'rgba(255, 248, 200, 1)');
    disc.addColorStop(0.65, 'rgba(255, 224, 140, 0.98)');
    disc.addColorStop(0.92, 'rgba(220, 185, 110, 0.92)');
    disc.addColorStop(1, 'rgba(220, 185, 110, 0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.fill();

    // Fine pollen dots in golden-angle phyllotaxis
    for (let p = 0; p < 55; p++) {
      const r = Math.sqrt(p / 55) * 86;
      const theta = p * 2.39996;
      const px = cx + Math.cos(theta) * r;
      const py = cy + Math.sin(theta) * r;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(255, 255, 238, 0.92)' : 'rgba(230, 190, 110, 0.72)';
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Quadrant 3 (Bottom-Right): HD Lush Peony / Lotus Blossom ---
  {
    const cx = half * 1.5;
    const cy = half * 1.5;
    drawHalo(cx, cy, 455, 0.30);

    // Outer lush ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.shadowColor = 'rgba(65, 45, 70, 0.22)';
      ctx.shadowBlur = 18;

      const g = ctx.createRadialGradient(0, -185, 20, 0, -175, 215);
      g.addColorStop(0, 'rgba(255, 255, 255, 1)');
      g.addColorStop(0.65, 'rgba(250, 246, 252, 0.95)');
      g.addColorStop(1, 'rgba(232, 224, 238, 0.75)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, -185, 148, 195, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Inner overlapping ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const g = ctx.createRadialGradient(0, -108, 12, 0, -108, 132);
      g.addColorStop(0, 'rgba(255, 255, 255, 1)');
      g.addColorStop(0.75, 'rgba(248, 244, 250, 0.94)');
      g.addColorStop(1, 'rgba(235, 228, 240, 0.4)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, -108, 108, 128, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const core = ctx.createRadialGradient(cx, cy, 8, cx, cy, 125);
    core.addColorStop(0, 'rgba(255, 255, 252, 1)');
    core.addColorStop(0.55, 'rgba(255, 250, 242, 0.92)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

/**
 * Generates a High-Definition 512x512 single butterfly wing texture (right wing,
 * mirrored automatically onto the left wing via UVs) with scalloped swallowtail
 * silhouette, delicate dark-velvet wing veins, pearlescent iridescent sheen,
 * and luminous wingtip pearl spots.
 */
export function createButterflyWingTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Wing attaches along the left edge (x = 12), extending right to x = 492.
  // Upper forewing (y = 24..285) + lower scalloped hindwing (y = 235..486)

  function traceForewing() {
    ctx.beginPath();
    ctx.moveTo(14, 250);
    ctx.bezierCurveTo(60, 120, 245, 22, 435, 38);
    ctx.bezierCurveTo(498, 46, 502, 138, 456, 212);
    ctx.bezierCurveTo(418, 272, 260, 292, 14, 278);
    ctx.closePath();
  }

  function traceHindwing() {
    ctx.beginPath();
    ctx.moveTo(14, 272);
    ctx.bezierCurveTo(215, 265, 378, 295, 392, 372);
    ctx.bezierCurveTo(400, 424, 336, 466, 265, 452);
    // Graceful swallowtail scallop
    ctx.bezierCurveTo(235, 488, 178, 496, 152, 458);
    ctx.bezierCurveTo(92, 446, 32, 374, 14, 272);
    ctx.closePath();
  }

  function paintWing(traceFn, isUpper) {
    ctx.save();
    traceFn();
    ctx.clip();

    // High-contrast iridescent gradient (vivid glowing center -> deep jewel -> bold velvet black border)
    const g = ctx.createRadialGradient(
      95,
      isUpper ? 210 : 315,
      14,
      235,
      isUpper ? 165 : 365,
      isUpper ? 360 : 255
    );
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.56, 'rgba(248, 250, 255, 0.98)');
    g.addColorStop(0.76, 'rgba(175, 185, 215, 0.96)');
    g.addColorStop(0.87, 'rgba(22, 16, 36, 0.98)');
    g.addColorStop(1, 'rgba(12, 8, 22, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // Subtle iridescent shimmer band across wing
    const sheen = ctx.createLinearGradient(40, isUpper ? 60 : 260, 440, isUpper ? 270 : 450);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.36)');
    sheen.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    // Bold dark-velvet wing venation (reads clearly even at mid-distance)
    ctx.strokeStyle = 'rgba(18, 12, 32, 0.84)';
    ctx.lineCap = 'round';

    const veins = isUpper
      ? [
          [18, 250, 190, 128, 430, 56, 11],
          [18, 254, 220, 165, 470, 108, 9],
          [18, 260, 240, 206, 466, 174, 8.5],
          [18, 266, 225, 248, 415, 236, 8],
          [18, 272, 175, 272, 330, 276, 7],
        ]
      : [
          [18, 278, 195, 295, 378, 344, 9],
          [18, 282, 190, 338, 355, 416, 8.5],
          [18, 288, 155, 372, 250, 456, 8],
          [18, 294, 105, 392, 168, 452, 7.5],
        ];

    for (const [x0, y0, cx1, cy1, x2, y2, w] of veins) {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, x2, y2);
      ctx.stroke();
    }

    // Crisp luminous pearl spots along the dark velvet outer margin
    const spots = isUpper
      ? [
          [420, 64, 20],
          [454, 98, 18],
          [464, 138, 17],
          [450, 178, 16],
          [422, 216, 15],
          [384, 246, 14],
        ]
      : [
          [360, 354, 16],
          [346, 398, 16],
          [304, 428, 15],
          [246, 438, 15],
          [190, 446, 14],
        ];

    for (const [sx, sy, sr] of spots) {
      const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
      sg.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      sg.addColorStop(0.6, 'rgba(255, 250, 255, 0.78)');
      sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Soft outer rim glow
    ctx.save();
    traceFn();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  paintWing(traceHindwing, false);
  paintWing(traceForewing, true);

  // Delicate butterfly body / thorax along left hinge
  const bodyGrad = ctx.createLinearGradient(0, 175, 0, 355);
  bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  bodyGrad.addColorStop(0.5, 'rgba(70, 58, 92, 0.95)');
  bodyGrad.addColorStop(1, 'rgba(35, 28, 52, 0.9)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(14, 265, 11, 78, 0, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

/**
 * Generates a luminous full moon with soft craters and ethereal glow halo.
 */
export function createMoonTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const halo = ctx.createRadialGradient(cx, cy, 70, cx, cy, 256);
  halo.addColorStop(0, 'rgba(255, 248, 232, 0.92)');
  halo.addColorStop(0.28, 'rgba(240, 224, 255, 0.42)');
  halo.addColorStop(0.55, 'rgba(180, 165, 255, 0.14)');
  halo.addColorStop(1, 'rgba(120, 110, 220, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.clip();

  const disc = ctx.createRadialGradient(cx - 24, cy - 24, 10, cx, cy, 96);
  disc.addColorStop(0, '#fffdf5');
  disc.addColorStop(0.65, '#f4ebd8');
  disc.addColorStop(1, '#d7cbe8');
  ctx.fillStyle = disc;
  ctx.fillRect(cx - 96, cy - 96, 192, 192);

  const craters = [
    [-26, -18, 28, 0.08],
    [22, -28, 22, 0.07],
    [18, 20, 32, 0.09],
    [-34, 24, 20, 0.06],
    [2, -4, 18, 0.05],
    [-8, 36, 24, 0.06],
  ];
  for (const [ox, oy, r, a] of craters) {
    const g = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, r);
    g.addColorStop(0, `rgba(115, 105, 145, ${a})`);
    g.addColorStop(1, 'rgba(115, 105, 145, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft twinkling star sprite.
 */
export function createStarTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 58);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(248, 240, 255, 0.85)');
  grad.addColorStop(0.5, 'rgba(200, 190, 255, 0.22)');
  grad.addColorStop(1, 'rgba(180, 170, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
