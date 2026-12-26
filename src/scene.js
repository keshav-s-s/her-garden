import * as THREE from 'three';
import {
  createButterflyWingTexture,
  createFlowerAtlasTexture,
  createMoonTexture,
  createStarTexture,
} from './textures.js';
import { samplePortraitPetals } from './portraitSampler.js';

const GARDEN_PALETTE = [
  [1.0, 0.42, 0.68], // vibrant rose pink
  [1.0, 0.24, 0.44], // ruby red
  [1.0, 0.72, 0.34], // warm marigold
  [0.86, 0.56, 1.0], // soft lilac
  [1.0, 0.58, 0.46], // coral peach
  [1.0, 0.84, 0.54], // golden buttercup
  [0.98, 0.36, 0.76], // magenta blossom
];

const BUTTERFLY_PALETTE = [
  [0.42, 0.94, 1.0], // iridescent cyan
  [1.0, 0.54, 0.84], // rose pink
  [1.0, 0.84, 0.44], // warm gold
  [0.78, 0.58, 1.0], // violet
  [1.0, 0.94, 0.98], // pearl white
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Generates heart-shaped flower garden coordinates & colors on the ground plane (y ≈ 0).
 */
function generateHeartGarden(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  let s = 13379;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const borderCount = Math.floor(count * 0.14);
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
      ? 0.95 + rand() * 0.09
      : Math.pow(rand(), 0.54) * 0.95;

    const jitterX = (rand() - 0.5) * 0.42;
    const jitterZ = (rand() - 0.5) * 0.42;

    const x = hx * scale * rad + jitterX;
    const z = -hy * scale * rad + jitterZ;
    const hill =
      Math.sin(x * 0.24) * Math.cos(z * 0.24) * 0.35 +
      (rand() - 0.5) * 0.55;

    positions[i * 3] = x;
    positions[i * 3 + 1] = hill;
    positions[i * 3 + 2] = z;

    if (isBorder) {
      // Crisp luminous white-blush blossom outline
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.94 + rand() * 0.06;
      colors[i * 3 + 2] = 0.97 + rand() * 0.03;
      sizes[i] = 1.85 + rand() * 1.05;
    } else {
      const pal = GARDEN_PALETTE[Math.floor(rand() * GARDEN_PALETTE.length)];
      const shade = 0.78 + rand() * 0.32;
      colors[i * 3] = Math.min(1, pal[0] * shade);
      colors[i * 3 + 1] = Math.min(1, pal[1] * shade);
      colors[i * 3 + 2] = Math.min(1, pal[2] * shade);
      sizes[i] = 1.55 + rand() * 1.45;
    }

    seeds[i] = rand();
  }

  return { positions, colors, sizes, seeds };
}

export class HerGardenScene {
  constructor(canvas, config, callbacks = {}) {
    this.canvas = canvas;
    this.config = config;
    this.callbacks = callbacks;

    this.isMobile = window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    this.petalCount = this.isMobile ? config.mobilePetals : config.desktopPetals;
    this.butterflyCount = this.isMobile
      ? config.mobileButterflies
      : config.desktopButterflies;

    this.playing = false;
    this.elapsed = 0;
    this.lastTime = 0;
    this.revealShown = false;

    // Interactive parallax / gentle orbit state
    this.pointerDown = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.targetOrbitX = 0;
    this.targetOrbitY = 0;
    this.orbitX = 0;
    this.orbitY = 0;

    this._initRenderer();
    this._initEnvironment();
    this._initButterflies();
    this._bindEvents();

    // Start render loop (shows gentle idle heart garden behind the intro overlay)
    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.isMobile ? 2.25 : 2.5);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x04020a, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05020d, 0.011);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 220);
    this.camera.position.set(0, 27, 7);
    this.camera.lookAt(0, 0, 0);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.flowerAtlas = createFlowerAtlasTexture(maxAniso);
    this.butterflyWingTex = createButterflyWingTexture(maxAniso);
    this.starTex = createStarTexture();
    this.moonTex = createMoonTexture();
  }

  _initEnvironment() {
    // 1. Starry night sky dome
    const starCount = this.config.starsCount;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starSeed = new Float32Array(starCount);

    let s = 91827;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand() * 1.45 - 0.45);
      const r = 68 + rand() * 52;

      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) - 8;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 18;

      const tint = rand();
      if (tint < 0.2) {
        starCol[i * 3] = 0.85;
        starCol[i * 3 + 1] = 0.9;
        starCol[i * 3 + 2] = 1.0;
      } else if (tint < 0.35) {
        starCol[i * 3] = 1.0;
        starCol[i * 3 + 1] = 0.86;
        starCol[i * 3 + 2] = 0.94;
      } else {
        starCol[i * 3] = 1.0;
        starCol[i * 3 + 1] = 0.98;
        starCol[i * 3 + 2] = 0.94;
      }

      starSize[i] = 0.8 + Math.pow(rand(), 2.2) * 3.4;
      starSeed[i] = rand();
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));

    this.starUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0.25 },
      uPixelRatio: { value: this.pixelRatio },
      uTex: { value: this.starTex },
    };

    const starMat = new THREE.ShaderMaterial({
      uniforms: this.starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vColor = aColor;
          vTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + aSeed * 3.2) + aSeed * 40.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPixelRatio * (180.0 / max(1.0, -mv.z));
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          float alpha = tex.a * vTwinkle * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
    });

    this.stars = new THREE.Points(starGeo, starMat);
    this.scene.add(this.stars);

    // 2. Luminous Full Moon in the upper-right sky
    const moonMat = new THREE.SpriteMaterial({
      map: this.moonTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.moon = new THREE.Sprite(moonMat);
    this.moon.position.set(23.5, 24.5, -42);
    this.moon.scale.set(12.5, 12.5, 1);
    this.scene.add(this.moon);

    // 3. Soft purple-rose horizon nebula glow behind the portrait
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 120, 185, 0.24)');
    grad.addColorStop(0.45, 'rgba(130, 68, 195, 0.12)');
    grad.addColorStop(1, 'rgba(20, 8, 45, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 256);

    const auraTex = new THREE.CanvasTexture(glowCanvas);
    this.portraitAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: auraTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.portraitAura.position.set(0, 12.0, -3.5);
    this.portraitAura.scale.set(22, 24, 1);
    this.scene.add(this.portraitAura);
  }

  _initButterflies() {
    const count = this.butterflyCount;

    // UV-mapped 2-wing butterfly mesh (left & right hinged quads sampling our 512x512 HD wing texture)
    // aSide: -1 for left wing, +1 for right wing, 0 along the center thorax hinge
    const wingVerts = new Float32Array([
      // Right wing (2 triangles)
      0.0,  0.34, 0.0,   0.46,  0.34, 0.0,   0.46, -0.34, 0.0,
      0.0,  0.34, 0.0,   0.46, -0.34, 0.0,   0.0,  -0.34, 0.0,
      // Left wing (mirrored across x = 0)
      0.0,  0.34, 0.0,  -0.46, -0.34, 0.0,  -0.46,  0.34, 0.0,
      0.0,  0.34, 0.0,   0.0,  -0.34, 0.0,  -0.46, -0.34, 0.0,
    ]);
    const wingUvs = new Float32Array([
      // Right wing UVs (u=0 at body hinge -> u=1 at wingtip)
      0.0, 1.0,   1.0, 1.0,   1.0, 0.0,
      0.0, 1.0,   1.0, 0.0,   0.0, 0.0,
      // Left wing UVs (mirrored seamlessly from the same wing texture)
      0.0, 1.0,   1.0, 0.0,   1.0, 1.0,
      0.0, 1.0,   0.0, 0.0,   1.0, 0.0,
    ]);
    const wingSides = new Float32Array([
      0,  1,  1,
      0,  1,  0,
      0, -1, -1,
      0,  0, -1,
    ]);

    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute('position', new THREE.BufferAttribute(wingVerts, 3));
    baseGeo.setAttribute('uv', new THREE.BufferAttribute(wingUvs, 2));
    baseGeo.setAttribute('aSide', new THREE.BufferAttribute(wingSides, 1));

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.attributes.position = baseGeo.attributes.position;
    instGeo.attributes.uv = baseGeo.attributes.uv;
    instGeo.attributes.aSide = baseGeo.attributes.aSide;
    instGeo.instanceCount = count;

    const aOrigin = new Float32Array(count * 3);
    const aOrbit = new Float32Array(count * 3); // radius, height, angle around portrait
    const aColor = new Float32Array(count * 3);
    const aSeed = new Float32Array(count);
    const aScale = new Float32Array(count);

    let s = 55123;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      // Spawn inside the heart garden
      const t = rand() * Math.PI * 2;
      const sinT = Math.sin(t);
      const hx = 16 * sinT * sinT * sinT;
      const hy =
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t);
      const rad = Math.pow(rand(), 0.5) * 0.92;

      aOrigin[i * 3] = hx * 0.72 * rad;
      aOrigin[i * 3 + 1] = 0.6 + rand() * 3.5;
      aOrigin[i * 3 + 2] = -hy * 0.72 * rad;

      // Final portrait framing orbit (stays outside the face so it frames her!)
      const frameAngle = rand() * Math.PI * 2;
      const frameRad = 6.3 + Math.pow(rand(), 0.75) * 6.8;
      aOrbit[i * 3] = frameRad;
      aOrbit[i * 3 + 1] = 12.0 + Math.sin(frameAngle) * (frameRad * 0.92);
      aOrbit[i * 3 + 2] = frameAngle;

      const pal = BUTTERFLY_PALETTE[Math.floor(rand() * BUTTERFLY_PALETTE.length)];
      aColor[i * 3] = pal[0];
      aColor[i * 3 + 1] = pal[1];
      aColor[i * 3 + 2] = pal[2];

      aSeed[i] = rand();
      // ~18% hero large butterflies so intricate wing veins & pearl spots are unmistakably visible!
      const isHero = i < Math.floor(count * 0.18);
      aScale[i] = isHero ? 1.75 + rand() * 1.05 : 0.82 + rand() * 0.72;
    }

    instGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(aOrigin, 3));
    instGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(aOrbit, 3));
    instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(aColor, 3));
    instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
    instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(aScale, 1));

    this.butterflyUniforms = {
      uTime: { value: 0 },
      uRoam: { value: 0 },
      uVortex: { value: 0 },
      uFrame: { value: 0 },
      uOpacity: { value: 0 },
      uWingTex: { value: this.butterflyWingTex },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.butterflyUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute float aSide;
        attribute vec3 aOrigin;
        attribute vec3 aOrbit;
        attribute vec3 aColor;
        attribute float aSeed;
        attribute float aScale;

        uniform float uTime;
        uniform float uRoam;
        uniform float uVortex;
        uniform float uFrame;

        varying vec3 vColor;
        varying float vGlow;
        varying vec2 vUv;
        varying float vFlapLight;

        void main() {
          vColor = aColor;
          vUv = uv;

          // Wing flapping around body axis
          float flapSpeed = 8.5 + aSeed * 6.5;
          float flapWave = sin(uTime * flapSpeed + aSeed * 35.0);
          float flap = flapWave * 1.12;
          vFlapLight = 0.86 + 0.24 * abs(flapWave);

          vec3 localPos = position * aScale;
          float s = sin(flap * aSide);
          float c = cos(flap * aSide);
          vec3 wingPos = vec3(
            localPos.x * c - localPos.z * s,
            localPos.y,
            localPos.x * s + localPos.z * c
          );

          // Stage 1: Roaming softly over the heart garden
          float roamAngle = uTime * (0.4 + aSeed * 0.55) + aSeed * 20.0;
          vec3 gardenPos = aOrigin + vec3(
            cos(roamAngle) * (1.2 + uRoam * 2.4),
            uRoam * (1.5 + aSeed * 4.2) + sin(uTime * 1.6 + aSeed * 12.0) * 0.7,
            sin(roamAngle) * (1.2 + uRoam * 2.4)
          );

          // Stage 2: Swirling upward vortex lift
          float vAngle = uTime * (1.1 + aSeed * 0.8) + aSeed * 25.0 + uVortex * 4.5;
          float vRad = mix(length(gardenPos.xz), 3.0 + aSeed * 7.5, uVortex);
          vec3 vortexPos = vec3(
            cos(vAngle) * vRad,
            mix(gardenPos.y, 6.0 + aSeed * 15.0, uVortex),
            sin(vAngle) * vRad
          );

          // Stage 3: Graceful glowing halo orbiting around her portrait
          float orbAngle = aOrbit.z + uTime * (0.12 + aSeed * 0.14);
          vec3 framePos = vec3(
            cos(orbAngle) * aOrbit.x * 0.92,
            12.0 + sin(orbAngle) * aOrbit.x * 0.98,
            sin(uTime * 0.8 + aSeed * 18.0) * 2.6 - 0.8
          );

          vec3 worldCenter = mix(gardenPos, vortexPos, uVortex);
          worldCenter = mix(worldCenter, framePos, uFrame);

          // Subtle heading rotation
          float yaw = orbAngle + 1.57;
          float cy = cos(yaw);
          float sy = sin(yaw);
          vec3 rotWing = vec3(
            wingPos.x * cy - wingPos.z * sy,
            wingPos.y,
            wingPos.x * sy + wingPos.z * cy
          );

          vGlow = 0.72 + 0.28 * sin(uTime * 3.0 + aSeed * 30.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(worldCenter + rotWing, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uWingTex;
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vGlow;
        varying vec2 vUv;
        varying float vFlapLight;

        void main() {
          vec4 tex = texture2D(uWingTex, vUv);
          float alpha = tex.a * uOpacity * 0.92;
          if (alpha < 0.05) discard;

          // Rich jewel wing coloration preserving bold dark veins and crisp white pearl spots
          vec3 tinted = mix(tex.rgb * vColor * 0.98, tex.rgb, smoothstep(0.93, 1.0, tex.r) * 0.55);
          vec3 col = tinted * vFlapLight * (0.85 + vGlow * 0.16);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.butterflies = new THREE.Mesh(instGeo, mat);
    this.butterflies.frustumCulled = false;
    this.scene.add(this.butterflies);
  }

  /**
   * Loads (or reloads) the portrait image and builds the main flower-petal system.
   */
  async loadPhoto(imageSrc) {
    const [garden, portrait] = await Promise.all([
      Promise.resolve(generateHeartGarden(this.petalCount)),
      samplePortraitPetals(imageSrc, {
        count: this.petalCount,
        focusX: this.config.portraitFocusX,
        focusY: this.config.portraitFocusY,
        zoom: this.config.portraitZoom,
        worldWidth: 11.4,
        worldHeight: 13.6,
        centerY: 12.0,
      }),
    ]);

    if (this.flowers) {
      this.scene.remove(this.flowers);
      this.flowers.geometry.dispose();
      this.flowers.material.dispose();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(garden.positions, 3));
    geo.setAttribute('aTargetPos', new THREE.BufferAttribute(portrait.positions, 3));
    geo.setAttribute('aGardenColor', new THREE.BufferAttribute(garden.colors, 3));
    geo.setAttribute('aPortraitColor', new THREE.BufferAttribute(portrait.colors, 3));
    geo.setAttribute('aGardenSize', new THREE.BufferAttribute(garden.sizes, 1));
    geo.setAttribute('aPortraitSize', new THREE.BufferAttribute(portrait.sizes, 1));
    geo.setAttribute('aType', new THREE.BufferAttribute(portrait.flowerTypes, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(garden.seeds, 1));

    this.flowerUniforms = {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uVortex: { value: 0 },
      uBeat: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uSizeScale: { value: this._computeSizeScale() },
      uAtlas: { value: this.flowerAtlas },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.flowerUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute vec3 aTargetPos;
        attribute vec3 aGardenColor;
        attribute vec3 aPortraitColor;
        attribute float aGardenSize;
        attribute float aPortraitSize;
        attribute float aType;
        attribute float aSeed;

        uniform float uTime;
        uniform float uMorph;
        uniform float uVortex;
        uniform float uBeat;
        uniform float uPixelRatio;
        uniform float uSizeScale;

        varying vec3 vColor;
        varying float vType;
        varying float vGlow;
        varying float vMorph;
        varying float vRot;

        void main() {
          // Staggered wave morph from ground heart to portrait
          float stagger = aSeed * 0.34;
          float m = clamp((uMorph - stagger) / (1.0 - 0.34), 0.0, 1.0);
          m = m * m * (3.0 - 2.0 * m);
          vMorph = m;
          vRot = aSeed * 6.2831853 + sin(uTime * 0.65 + aSeed * 14.0) * 0.18;

          // Garden gentle breathing + beat-reactive radial ripple
          float distFromCenter = length(position.xz);
          float ripple = sin(distFromCenter * 0.85 - uTime * 3.4) * 0.5 + 0.5;
          float rippleLift = ripple * (0.18 + uBeat * 0.45) * (1.0 - m);

          vec3 gPos = position;
          gPos.y += rippleLift + sin(uTime * 1.4 + aSeed * 18.0) * 0.08 * (1.0 - m);

          // Portrait gentle living micro-float (kept tiny so facial features stay crisp)
          vec3 pPos = aTargetPos;
          pPos.x += sin(uTime * 0.9 + aSeed * 25.0) * 0.035;
          pPos.y += cos(uTime * 0.8 + aSeed * 19.0) * 0.035;

          // Interpolate position
          vec3 pos = mix(gPos, pPos, m);

          // Swirling vortex arc during the lift
          float arc = sin(m * 3.14159265);
          float swirlAngle = arc * (3.6 + aSeed * 2.8) * (0.55 + uVortex * 0.75);
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);
          vec2 swirledXZ = vec2(
            pos.x * cs - pos.z * sn,
            pos.x * sn + pos.z * cs
          );
          pos.x = mix(pos.x, swirledXZ.x * (1.0 + arc * 0.28), arc);
          pos.z = mix(pos.z, swirledXZ.y * (1.0 + arc * 0.28), arc);
          pos.y += arc * (2.6 + aSeed * 3.2);

          // Color & size transition
          vColor = mix(aGardenColor, aPortraitColor, smoothstep(0.25, 0.88, m));
          vType = aType;

          // Fairy-light twinkle (stronger in garden, softer in portrait so skin stays smooth)
          float flicker = 0.68 + 0.34 * sin(uTime * (2.6 + aSeed * 5.2) + aSeed * 50.0);
          float beatGlow = 1.0 + uBeat * 0.24 * ripple * (1.0 - m * 0.7);
          vGlow = mix(flicker * beatGlow, 0.94 + 0.12 * flicker, m);

          float size = mix(aGardenSize, aPortraitSize, m);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;

          float distAtten = 270.0 / max(1.2, -mv.z);
          gl_PointSize = clamp(size * uSizeScale * uPixelRatio * distAtten, 2.4, 210.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying vec3 vColor;
        varying float vType;
        varying float vGlow;
        varying float vMorph;
        varying float vRot;

        void main() {
          // Rotate each blossom organically around its center
          vec2 p = gl_PointCoord - 0.5;
          float cs = cos(vRot);
          float sn = sin(vRot);
          vec2 rp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs) + 0.5;

          // Guard against bleeding across atlas quadrants when rotated
          if (rp.x < 0.02 || rp.x > 0.98 || rp.y < 0.02 || rp.y > 0.98) discard;

          // Pick quadrant in 2x2 HD flower atlas
          float idx = floor(vType + 0.5);
          vec2 cell = vec2(mod(idx, 2.0), floor(idx / 2.0));
          vec2 uv = (rp + cell) * 0.5;

          vec4 tex = texture2D(uAtlas, uv);
          if (tex.a < 0.06) discard;

          vec3 col = vColor * tex.rgb * vGlow;
          // Gentle floral bloom highlight in the garden
          col += vColor * (1.0 - vMorph) * 0.14 * tex.a;

          float alpha = tex.a * mix(0.96, 0.93, vMorph);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.flowers = new THREE.Points(geo, mat);
    this.flowers.frustumCulled = false;
    this.scene.add(this.flowers);
  }

  _computeSizeScale() {
    const aspect = window.innerWidth / window.innerHeight;
    // Slightly larger point size on narrow mobile viewports so portrait stays lush
    return aspect < 0.85 ? 1.18 : 1.0;
  }

  start() {
    this.playing = true;
    this.elapsed = 0;
    this.revealShown = false;
    this.targetOrbitX = 0;
    this.targetOrbitY = 0;
  }

  replay() {
    this.start();
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.flowerUniforms) {
        this.flowerUniforms.uSizeScale.value = this._computeSizeScale();
      }
    };
    window.addEventListener('resize', this._onResize);

    // Gentle drag parallax (works for both mouse & touch)
    const onDown = (x, y) => {
      this.pointerDown = true;
      this.lastPointerX = x;
      this.lastPointerY = y;
    };
    const onMove = (x, y) => {
      if (!this.pointerDown) {
        // Subtle hover parallax on desktop once portrait is revealed
        if (this.elapsed > 13.5 && !this.isMobile) {
          const nx = (x / window.innerWidth - 0.5) * 2;
          const ny = (y / window.innerHeight - 0.5) * 2;
          this.targetOrbitX = nx * 0.22;
          this.targetOrbitY = ny * 0.14;
        }
        return;
      }
      const dx = (x - this.lastPointerX) / window.innerWidth;
      const dy = (y - this.lastPointerY) / window.innerHeight;
      this.lastPointerX = x;
      this.lastPointerY = y;
      this.targetOrbitX = clamp(this.targetOrbitX + dx * 1.4, -0.55, 0.55);
      this.targetOrbitY = clamp(this.targetOrbitY + dy * 1.0, -0.32, 0.32);
    };
    const onUp = () => {
      this.pointerDown = false;
    };

    this.canvas.addEventListener('pointerdown', (e) => onDown(e.clientX, e.clientY));
    window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  _updateTimeline(t, beat) {
    const aspect = window.innerWidth / window.innerHeight;
    // Responsive framing distances so heart & portrait fit beautifully on phones AND desktops
    const heartHeight = aspect < 0.85 ? 36 / Math.max(0.55, aspect * 1.25) : 27.5;
    const portraitDist = aspect < 0.85 ? 21.5 / Math.max(0.52, aspect * 1.22) : 22.2;

    // Smooth phase envelopes
    const spiralT = smoothstep(2.4, 7.6, t);
    const liftT = smoothstep(7.4, 12.2, t);
    const morphT = smoothstep(8.2, 13.8, t);
    const vortexPeak = Math.sin(clamp((t - 7.6) / 5.8, 0, 1) * Math.PI);

    // Update shaders
    if (this.flowerUniforms) {
      this.flowerUniforms.uTime.value = t;
      this.flowerUniforms.uMorph.value = morphT;
      this.flowerUniforms.uVortex.value = vortexPeak;
      this.flowerUniforms.uBeat.value = beat;
    }

    this.starUniforms.uTime.value = t;
    this.starUniforms.uOpacity.value = lerp(0.22, 0.96, smoothstep(3.5, 8.5, t));

    this.moon.material.opacity = smoothstep(4.2, 8.8, t) * 0.92;
    this.portraitAura.material.opacity = smoothstep(10.8, 14.5, t) * 0.82;

    this.butterflyUniforms.uTime.value = t;
    this.butterflyUniforms.uOpacity.value = smoothstep(3.8, 6.2, t);
    this.butterflyUniforms.uRoam.value = smoothstep(4.2, 7.6, t);
    this.butterflyUniforms.uVortex.value = smoothstep(7.2, 10.6, t) * (1 - smoothstep(11.6, 14.2, t));
    this.butterflyUniforms.uFrame.value = smoothstep(10.4, 14.4, t);

    // Camera Choreography
    // 1. Overhead heart -> spiral swoop right down into the lush HD flowers
    const angle = spiralT * Math.PI * 2.0 + t * 0.04 * (1 - liftT);
    const radius = lerp(5.2, 8.4, spiralT);
    const spiralCam = new THREE.Vector3(
      Math.sin(angle) * radius,
      lerp(heartHeight, 1.35, Math.pow(spiralT, 0.85)),
      Math.cos(angle) * radius
    );

    const spiralLook = new THREE.Vector3(
      0,
      lerp(0.0, 2.8, smoothstep(4.5, 7.6, t)),
      lerp(0.5, -1.5, spiralT)
    );

    // 2. Lift up to face her glowing floral portrait
    this.orbitX = lerp(this.orbitX, this.targetOrbitX, 0.05);
    this.orbitY = lerp(this.orbitY, this.targetOrbitY, 0.05);

    const breatheX = Math.sin(t * 0.35) * 0.45;
    const breatheY = Math.cos(t * 0.28) * 0.25;

    const finalCam = new THREE.Vector3(
      Math.sin(this.orbitX) * portraitDist + breatheX,
      11.2 + this.orbitY * 6.5 + breatheY,
      Math.cos(this.orbitX) * portraitDist
    );
    const finalLook = new THREE.Vector3(0, 11.2, 0);

    const camPos = spiralCam.lerp(finalCam, liftT);
    const lookAt = spiralLook.lerp(finalLook, liftT);

    this.camera.position.copy(camPos);
    this.camera.lookAt(lookAt);

    // Notify UI callbacks
    if (this.callbacks.onProgress) {
      this.callbacks.onProgress(t);
    }
    if (!this.revealShown && t >= 13.6) {
      this.revealShown = true;
      if (this.callbacks.onReveal) this.callbacks.onReveal();
    }
  }

  _animate(now) {
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.playing) {
      this.elapsed += dt;
      const beat = this.callbacks.getBeat ? this.callbacks.getBeat(this.elapsed) : 0.25;
      this._updateTimeline(this.elapsed, beat);
    } else {
      // Gentle idle animation behind the intro card
      const idleT = now * 0.001;
      if (this.flowerUniforms) {
        this.flowerUniforms.uTime.value = idleT;
        this.flowerUniforms.uMorph.value = 0;
        this.flowerUniforms.uBeat.value = 0.2 + 0.15 * Math.sin(idleT * 2.0);
      }
      this.starUniforms.uTime.value = idleT;
      const aspect = window.innerWidth / window.innerHeight;
      const heartHeight = aspect < 0.85 ? 36 / Math.max(0.55, aspect * 1.25) : 27.5;
      this.camera.position.set(
        Math.sin(idleT * 0.16) * 4.5,
        heartHeight,
        Math.cos(idleT * 0.16) * 6.5
      );
      this.camera.lookAt(0, 0, 0);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
