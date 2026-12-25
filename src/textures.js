import * as THREE from 'three';

/**
 * Generates a 2x2 high-resolution procedural flower blossom atlas (512x512).
 * Each quadrant is a distinct blossom rendered in crisp white/cream so vertex
 * colors tint every flower vividly.
 *
 * Quadrant 0 (TL): 5-petal cherry blossom
 * Quadrant 1 (TR): Layered rose / peony
 * Quadrant 2 (BL): 8-petal daisy / cosmos
 * Quadrant 3 (BR): Soft luminous blossom / glowing petal
 */
export function createFlowerAtlasTexture() {
  const size = 512;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Helper: draw soft ambient glow behind each blossom
  function drawHalo(cx, cy, r, alpha = 0.35) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.55, `rgba(255, 255, 255, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Quadrant 0 (Top-Left): 5-petal blossom ---
  {
    const cx = half * 0.5;
    const cy = half * 0.5;
    drawHalo(cx, cy, 112, 0.32);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      const grad = ctx.createRadialGradient(0, -48, 4, 0, -44, 62);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.7, 'rgba(255, 250, 252, 0.88)');
      grad.addColorStop(1, 'rgba(255, 240, 248, 0.0)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.bezierCurveTo(-36, -24, -42, -88, 0, -96);
      ctx.bezierCurveTo(42, -88, 36, -24, 0, -6);
      ctx.fill();
      ctx.restore();
    }

    // Warm bright center
    const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
    core.addColorStop(0, 'rgba(255, 255, 240, 1)');
    core.addColorStop(0.6, 'rgba(255, 245, 210, 0.75)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Quadrant 1 (Top-Right): Layered Rose ---
  {
    const cx = half * 1.5;
    const cy = half * 0.5;
    drawHalo(cx, cy, 114, 0.36);

    // Outer petals
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const grad = ctx.createRadialGradient(0, -44, 6, 0, -44, 58);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.72, 'rgba(255, 248, 252, 0.82)');
      grad.addColorStop(1, 'rgba(255, 240, 246, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -46, 40, 50, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Inner curled petals
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.ellipse(0, -24, 24, 30, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Quadrant 2 (Bottom-Left): 8-petal Daisy ---
  {
    const cx = half * 0.5;
    const cy = half * 1.5;
    drawHalo(cx, cy, 110, 0.3);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, -8, 0, -96);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.88)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -52, 20, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const core = ctx.createRadialGradient(cx, cy, 3, cx, cy, 26);
    core.addColorStop(0, 'rgba(255, 252, 225, 1)');
    core.addColorStop(0.65, 'rgba(255, 242, 200, 0.8)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Quadrant 3 (Bottom-Right): Soft glowing blossom disc (great for crisp portrait detail) ---
  {
    const cx = half * 1.5;
    const cy = half * 1.5;
    drawHalo(cx, cy, 112, 0.42);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const grad = ctx.createRadialGradient(0, -34, 4, 0, -34, 48);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.75, 'rgba(255, 252, 255, 0.72)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -34, 30, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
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

  // Outer atmospheric halo
  const halo = ctx.createRadialGradient(cx, cy, 70, cx, cy, 256);
  halo.addColorStop(0, 'rgba(255, 248, 232, 0.92)');
  halo.addColorStop(0.28, 'rgba(240, 224, 255, 0.42)');
  halo.addColorStop(0.55, 'rgba(180, 165, 255, 0.14)');
  halo.addColorStop(1, 'rgba(120, 110, 220, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Moon disc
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

  // Subtle lunar maria patches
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
