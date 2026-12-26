import * as THREE from 'three';

/**
 * Builds a true 3D sculpted CGI flower geometry with:
 *  - Outer ring of 6 curved, cupped 3D petals
 *  - Inner staggered ring of 5 steeper curved 3D petals
 *  - Raised 3D golden pollen core dome
 *  - Vertex colors so petals take per-instance flower tint while the core stays warm gold
 *  - Smooth computed 3D vertex normals so Three.js PBR lights create real CGI shading & specular sheen!
 */
export function createSculptedFlowerGeometry() {
  const positions = [];
  const colors = [];
  const indices = [];

  function addQuad(v0, v1, v2, v3, c0, c1, c2, c3) {
    const base = positions.length / 3;
    positions.push(...v0, ...v1, ...v2, ...v3);
    colors.push(...c0, ...c1, ...c2, ...c3);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  function addPetal(angle, length, width, tiltUp, curlDown, yOffset, shadeBase) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Transform local petal point (along radial r, lateral w, height h) into 3D flower space
    const pt = (r, w, h) => [
      r * cosA - w * sinA,
      yOffset + h,
      r * sinA + w * cosA,
    ];

    // 3 lengthwise segments for a smooth curved, cupped 3D petal
    const r0 = 0.04;
    const r1 = length * 0.38;
    const r2 = length * 0.76;
    const r3 = length;

    const w0 = width * 0.22;
    const w1 = width * 0.54;
    const w2 = width * 0.46;
    const w3 = width * 0.14;

    const h0 = 0.0;
    const h1 = length * tiltUp * 0.45;
    const h2 = length * tiltUp * 0.85 - curlDown * 0.08;
    const h3 = length * tiltUp * 0.92 - curlDown * 0.24;

    const cup1 = width * 0.14;
    const cup2 = width * 0.11;

    const cBase = [shadeBase, shadeBase * 0.96, shadeBase * 0.98];
    const cMid = [0.96, 0.96, 0.98];
    const cTip = [1.0, 1.0, 1.0];

    // Segment 1 (base -> mid1)
    addQuad(
      pt(r0, -w0, h0),
      pt(r1, -w1, h1 + cup1),
      pt(r1, w1, h1 + cup1),
      pt(r0, w0, h0),
      cBase, cMid, cMid, cBase
    );
    // Segment 2 (mid1 -> mid2)
    addQuad(
      pt(r1, -w1, h1 + cup1),
      pt(r2, -w2, h2 + cup2),
      pt(r2, w2, h2 + cup2),
      pt(r1, w1, h1 + cup1),
      cMid, cTip, cTip, cMid
    );
    // Segment 3 (mid2 -> rounded tip)
    addQuad(
      pt(r2, -w2, h2 + cup2),
      pt(r3, -w3, h3),
      pt(r3, w3, h3),
      pt(r2, w2, h2 + cup2),
      cTip, cTip, cTip, cTip
    );
  }

  // Outer lush ring (6 wide cupped petals)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPetal(a, 0.56, 0.34, 0.36, 0.22, 0.04, 0.72);
  }

  // Inner steeper rose-cupped ring (5 overlapping petals)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.32;
    addPetal(a, 0.38, 0.26, 0.62, 0.12, 0.08, 0.65);
  }

  // Raised 3D golden center dome (octagonal pyramid-dome)
  const centerBase = positions.length / 3;
  const coreColorTop = [1.0, 0.92, 0.65];
  const coreColorRim = [0.95, 0.78, 0.42];
  positions.push(0, 0.22, 0);
  colors.push(...coreColorTop);
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    positions.push(Math.cos(a) * 0.12, 0.12, Math.sin(a) * 0.12);
    colors.push(...coreColorRim);
  }
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    indices.push(centerBase, centerBase + 1 + next, centerBase + 1 + i);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a lush 3D CGI Heart Garden using InstancedMesh with real PBR moonlight shading.
 */
export function createHeartGarden3D(count, palette) {
  const geo = createSculptedFlowerGeometry();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.06,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1.0,
    emissive: new THREE.Color(0x280d22),
    emissiveIntensity: 0.35,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const meta = [];

  let s = 24681;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const borderCount = Math.floor(count * 0.16);
  const scale = 0.76;

  for (let i = 0; i < count; i++) {
    const t = rand() * Math.PI * 2;
    const sinT = Math.sin(t);
    const hx = 16 * sinT * sinT * sinT;
    const hy =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    const isBorder = i < borderCount;
    const rad = isBorder
      ? 0.94 + rand() * 0.09
      : Math.pow(rand(), 0.56) * 0.94;

    const x = hx * scale * rad + (rand() - 0.5) * 0.48;
    const z = -hy * scale * rad + (rand() - 0.5) * 0.48;
    const y =
      Math.sin(x * 0.24) * Math.cos(z * 0.24) * 0.35 +
      (rand() - 0.5) * 0.28;

    const baseScale = isBorder ? 0.72 + rand() * 0.38 : 0.62 + rand() * 0.52;
    const rotY = rand() * Math.PI * 2;
    const tiltX = (rand() - 0.5) * 0.32;
    const tiltZ = (rand() - 0.5) * 0.32;

    dummy.position.set(x, y, z);
    dummy.rotation.set(tiltX, rotY, tiltZ);
    dummy.scale.setScalar(baseScale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    if (isBorder) {
      color.setRGB(1.0, 0.95 + rand() * 0.05, 0.97 + rand() * 0.03);
    } else {
      const pal = palette[Math.floor(rand() * palette.length)];
      const shade = 0.78 + rand() * 0.32;
      color.setRGB(
        Math.min(1, pal[0] * shade),
        Math.min(1, pal[1] * shade),
        Math.min(1, pal[2] * shade)
      );
    }
    mesh.setColorAt(i, color);

    meta.push({
      x,
      y,
      z,
      baseScale,
      rotY,
      tiltX,
      tiltZ,
      radial: Math.min(1, Math.hypot(x, z) / 13.5),
      seed: rand(),
    });
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return { mesh, meta, dummy };
}
