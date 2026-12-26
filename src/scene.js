import * as THREE from 'three';
import {
  createButterflyWingTexture,
  createFlowerAtlasTexture,
  createMoonTexture,
  createStarTexture,
} from './textures.js';
import { samplePortraitPetals } from './portraitSampler.js';
import { createHeartGarden3D } from './flower3d.js';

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

// Quintic C2-continuous smootherstep (zero acceleration jerks at start/end!)
function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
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

    this.isMobile =
      window.innerWidth < 768 ||
      /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    this.petalCount = this.isMobile ? config.mobilePetals : config.desktopPetals;
    this.butterflyCount = this.isMobile
      ? config.mobileButterflies
      : config.desktopButterflies;

    this.playing = false;
    this.elapsed = 0;
    this.lastTime = 0;
    this.revealShown = false;

    // Smooth critically-damped camera state (eliminates any frame jitter or sudden kinks)
    this.camPosCurrent = new THREE.Vector3(0, 27.5, 6.8);
    this.camLookCurrent = new THREE.Vector3(0, 0, 0);
    this.camPosTarget = new THREE.Vector3(0, 27.5, 6.8);
    this.camLookTarget = new THREE.Vector3(0, 0, 0);

    // Interactive parallax / gentle orbit state
    this.pointerDown = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.targetOrbitX = 0;
    this.targetOrbitY = 0;
    this.orbitX = 0;
    this.orbitY = 0;

    this._initRenderer();
    this._initLightsAndGarden3D();
    this._initEnvironment();
    this._initFireflies();
    this._initShootingStars();
    this._initBokeh();
    this._initButterflies();
    this._buildCameraPaths();
    this._bindEvents();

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
    this.pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      this.isMobile ? 2.25 : 2.5
    );
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x04020a, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05020d, 0.0105);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 240);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
    this.currentFov = 52;
    this.currentRoll = 0;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.flowerAtlas = createFlowerAtlasTexture(maxAniso);
    this.butterflyWingTex = createButterflyWingTexture(maxAniso);
    this.starTex = createStarTexture();
    this.moonTex = createMoonTexture();
  }

  /**
   * Real Three.js 3D CGI lighting + 1,800 sculpted 3D InstancedMesh flowers
   * + velvety moonlit midnight meadow ground plane.
   */
  _initLightsAndGarden3D() {
    // 1. Soft night-sky hemisphere fill (indigo sky above, warm rose ground bounce below)
    const hemi = new THREE.HemisphereLight(0xb8c8ff, 0x3a142d, 1.15);
    this.scene.add(hemi);

    // 2. Main directional moonlight from upper-right (creates real 3D petal highlights & shadows!)
    const moonLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    moonLight.position.set(18, 26, -16);
    this.scene.add(moonLight);

    // 3. Soft warm rim light from front-left so foreground 3D flowers pop during the low swoop
    const rimLight = new THREE.DirectionalLight(0xff9ad0, 1.15);
    rimLight.position.set(-14, 10, 18);
    this.scene.add(rimLight);

    // 4. Warm golden heart-center glow
    this.heartLight = new THREE.PointLight(0xffb8d8, 2.6, 28, 1.4);
    this.heartLight.position.set(0, 3.2, 0);
    this.scene.add(this.heartLight);

    // 5. True 3D sculpted CGI InstancedMesh flowers in the heart garden
    const count3D = this.isMobile ? 1050 : 1850;
    this.garden3D = createHeartGarden3D(count3D, GARDEN_PALETTE);
    this.scene.add(this.garden3D.mesh);

    // 6. Subtle dark velvet ground disc under the heart garden
    const groundGeo = new THREE.CircleGeometry(22, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x090414,
      roughness: 0.92,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.35;
    this.scene.add(this.ground);
  }

  _updateGarden3D(t, wakeT, dissolveT) {
    if (!this.garden3D) return;
    const { mesh, meta, dummy } = this.garden3D;

    const visible = dissolveT < 0.99;
    mesh.visible = visible;
    if (this.ground) {
      this.ground.visible = visible;
      this.ground.material.opacity = (1 - dissolveT) * 0.85;
    }
    if (!visible) return;

    mesh.material.opacity = 1 - dissolveT;
    this.heartLight.intensity = (1 - dissolveT) * (1.8 + wakeT * 1.2);

    // Animate 3D flowers blooming open, swaying in the night breeze, and lifting slightly as they dissolve into petals
    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      const w = smootherstep(m.radial * 0.65, m.radial * 0.65 + 0.35, wakeT);
      const swayX = Math.sin(t * 1.9 + m.x * 0.35 + m.seed * 6.0) * 0.08;
      const swayZ = Math.cos(t * 1.6 + m.z * 0.35 + m.seed * 6.0) * 0.08;
      const lift = dissolveT * (1.2 + m.seed * 2.8);

      dummy.position.set(m.x, m.y + lift, m.z);
      dummy.rotation.set(m.tiltX + swayX, m.rotY + dissolveT * 1.4, m.tiltZ + swayZ);
      const s = m.baseScale * (0.25 + 0.75 * w) * (1 - dissolveT * 0.45);
      dummy.scale.setScalar(Math.max(0.001, s));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Builds a single unified C2-smooth cinematic Catmull-Rom camera spline
   * tailored to the current viewport aspect ratio (phone or desktop).
   */
  _buildCameraPaths() {
    const aspect = window.innerWidth / window.innerHeight;
    const isNarrow = aspect < 0.85;
    const heartH = isNarrow ? 34 / Math.max(0.55, aspect * 1.25) : 25.5;
    // Slightly further for dramatic 40-deg telephoto portrait compression!
    const portraitDist = isNarrow ? 25.2 / Math.max(0.52, aspect * 1.22) : 26.8;
    this.portraitDist = portraitDist;
    this.heartHeight = heartH;

    // Dramatic cinema crane/drone spline:
    // High heart reveal -> sweeping banked dive right through the roses -> moonlit low skim -> grand crane-up to telephoto portrait
    this.camPosCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, heartH, 7.5),
        new THREE.Vector3(11.5, heartH * 0.65, 5.2),
        new THREE.Vector3(12.2, 8.2, -7.2),
        new THREE.Vector3(1.8, 2.2, -11.5),
        new THREE.Vector3(-9.8, 1.35, -3.2),
        new THREE.Vector3(-8.2, 3.2, 8.8),
        new THREE.Vector3(-2.4, 8.6, portraitDist * 0.78),
        new THREE.Vector3(0.0, 11.4, portraitDist),
      ],
      false,
      'centripetal',
      0.5
    );

    // Matching smooth look-at target spline
    this.camLookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.0, 0.4),
        new THREE.Vector3(0, 0.2, 0.2),
        new THREE.Vector3(0, 0.6, -0.4),
        new THREE.Vector3(0, 1.5, -1.2),
        new THREE.Vector3(0, 2.8, -1.8),
        new THREE.Vector3(0, 6.2, -1.0),
        new THREE.Vector3(0, 10.4, -0.2),
        new THREE.Vector3(0, 11.4, 0.0),
      ],
      false,
      'centripetal',
      0.5
    );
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
      uOpacity: { value: 0.28 },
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
          vTwinkle = 0.52 + 0.48 * sin(uTime * (1.1 + aSeed * 2.8) + aSeed * 40.0);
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
    this.moon.position.set(24.5, 25.0, -44);
    this.moon.scale.set(13.0, 13.0, 1);
    this.scene.add(this.moon);

    // 3. Soft romantic rose-violet moonlight aura behind the portrait
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 130, 195, 0.20)');
    grad.addColorStop(0.45, 'rgba(135, 72, 200, 0.11)');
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
    this.portraitAura.position.set(0, 11.8, -3.8);
    this.portraitAura.scale.set(24, 26, 1);
    this.scene.add(this.portraitAura);
  }

  /**
   * Soft drifting golden fireflies & moonlight pollen motes for rich atmospheric depth.
   */
  _initFireflies() {
    const count = this.isMobile ? 160 : 280;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const seed = new Float32Array(count);

    let s = 77311;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = 2.0 + Math.pow(rand(), 0.65) * 15.5;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.6 + rand() * 21.0;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.85;

      // Warm champagne gold & soft blush-rose fireflies
      if (rand() < 0.72) {
        col[i * 3] = 1.0;
        col[i * 3 + 1] = 0.88 + rand() * 0.1;
        col[i * 3 + 2] = 0.56 + rand() * 0.18;
      } else {
        col[i * 3] = 1.0;
        col[i * 3 + 1] = 0.68 + rand() * 0.16;
        col[i * 3 + 2] = 0.86 + rand() * 0.14;
      }

      size[i] = 1.2 + rand() * 2.8;
      seed[i] = rand();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

    this.fireflyUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uTex: { value: this.starTex },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.fireflyUniforms,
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
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vec3 p = position;
          // Gentle lazy floating firefly drift
          float t = uTime * (0.28 + aSeed * 0.25) + aSeed * 30.0;
          p.x += sin(t) * 1.15 + cos(t * 0.63) * 0.55;
          p.y += sin(t * 0.72 + 1.4) * 0.85 + mod(uTime * (0.18 + aSeed * 0.22) + aSeed * 22.0, 22.0) * 0.12 - 1.2;
          p.z += cos(t * 0.85) * 1.15;

          // Soft organic firefly pulse (fades gently in and out)
          float pulse = pow(0.5 + 0.5 * sin(uTime * (1.2 + aSeed * 2.1) + aSeed * 45.0), 1.8);
          vAlpha = 0.16 + 0.68 * pulse;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (150.0 / max(2.0, -mv.z)), 1.5, 28.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
    });

    this.fireflies = new THREE.Points(geo, mat);
    this.scene.add(this.fireflies);
  }

  /**
   * Graceful shooting stars streaking across the starry sky during the flight & reveal.
   */
  _initShootingStars() {
    this.shootingStars = [];
    const specs = [
      { delay: 5.2, period: 13.0, start: [-28, 34, -48], dir: [26, -11, 2], len: 7.5 },
      { delay: 9.4, period: 15.5, start: [30, 38, -52], dir: [-28, -12, 3], len: 8.5 },
      { delay: 14.2, period: 17.0, start: [-22, 36, -50], dir: [24, -9, 2], len: 7.0 },
      { delay: 19.5, period: 19.0, start: [24, 32, -46], dir: [-22, -10, 2], len: 6.5 },
    ];

    for (const sp of specs) {
      const positions = new Float32Array(6); // 2 vertices (head + tail)
      const colors = new Float32Array([
        1.0, 0.98, 0.92, // bright warm head
        0.55, 0.72, 1.0, // fading icy tail
      ]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.shootingStars.push({ ...sp, line, geo, mat });
    }
  }

  _updateShootingStars(t) {
    for (const st of this.shootingStars) {
      if (t < st.delay) {
        st.mat.opacity = 0;
        continue;
      }
      const cycle = (t - st.delay) % st.period;
      const dur = 1.15;
      if (cycle > dur) {
        st.mat.opacity = 0;
        continue;
      }
      const p = cycle / dur;
      const ease = 1 - Math.pow(1 - p, 2.2);
      const fade = Math.sin(p * Math.PI);

      const hx = st.start[0] + st.dir[0] * ease;
      const hy = st.start[1] + st.dir[1] * ease;
      const hz = st.start[2] + st.dir[2] * ease;

      const tailLen = st.len * (0.4 + 0.6 * fade);
      const dMag = Math.hypot(st.dir[0], st.dir[1], st.dir[2]) || 1;
      const pos = st.geo.attributes.position.array;
      pos[0] = hx;
      pos[1] = hy;
      pos[2] = hz;
      pos[3] = hx - (st.dir[0] / dMag) * tailLen;
      pos[4] = hy - (st.dir[1] / dMag) * tailLen;
      pos[5] = hz - (st.dir[2] / dMag) * tailLen;
      st.geo.attributes.position.needsUpdate = true;
      st.mat.opacity = fade * 0.85;
    }
  }

  /**
   * Soft out-of-focus foreground cinema bokeh orbs for shallow depth-of-field romance.
   */
  _initBokeh() {
    const bokehCanvas = document.createElement('canvas');
    bokehCanvas.width = 128;
    bokehCanvas.height = 128;
    const bctx = bokehCanvas.getContext('2d');
    const bg = bctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    bg.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    bg.addColorStop(0.68, 'rgba(255, 245, 252, 0.35)');
    bg.addColorStop(0.88, 'rgba(255, 255, 255, 0.42)'); // classic lens bokeh ring
    bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    bctx.fillStyle = bg;
    bctx.fillRect(0, 0, 128, 128);
    const bokehTex = new THREE.CanvasTexture(bokehCanvas);

    const count = this.isMobile ? 12 : 20;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const seed = new Float32Array(count);

    let s = 31415;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const palette = [
      [1.0, 0.72, 0.86], // soft rose
      [1.0, 0.86, 0.58], // warm gold
      [0.78, 0.68, 1.0], // dreamy lavender
    ];

    for (let i = 0; i < count; i++) {
      // Keep bokeh gently around the outer frame edges (never blocking her face)
      const angle = (i / count) * Math.PI * 2 + rand() * 0.4;
      const rad = 8.5 + rand() * 8.0;
      pos[i * 3] = Math.cos(angle) * rad;
      pos[i * 3 + 1] = 11.4 + Math.sin(angle) * (rad * 0.72);
      pos[i * 3 + 2] = 6.5 + rand() * 7.5;

      const p = palette[i % palette.length];
      col[i * 3] = p[0];
      col[i * 3 + 1] = p[1];
      col[i * 3 + 2] = p[2];

      size[i] = 14.0 + rand() * 20.0;
      seed[i] = rand();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

    this.bokehUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uTex: { value: bokehTex },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.bokehUniforms,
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
        varying float vPulse;

        void main() {
          vColor = aColor;
          vec3 p = position;
          p.x += sin(uTime * 0.25 + aSeed * 20.0) * 1.4;
          p.y += cos(uTime * 0.22 + aSeed * 16.0) * 1.1;
          vPulse = 0.55 + 0.45 * sin(uTime * 0.9 + aSeed * 30.0);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (110.0 / max(4.0, -mv.z)), 8.0, 120.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vPulse;

        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          float alpha = tex.a * uOpacity * vPulse * 0.14;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
    });

    this.bokeh = new THREE.Points(geo, mat);
    this.scene.add(this.bokeh);
  }

  _initButterflies() {
    const count = this.butterflyCount;

    // True 3D horizontal flexible-wing butterfly mesh!
    // Body lies along Z (head at +Z, tail at -Z); wings extend along X (left -X, right +X)
    // Split into inner wing (x: 0 -> 0.24) and outer wingtip (x: 0.24 -> 0.48) so the wingtip
    // flexes & trails naturally behind the wingbeat just like a real CGI butterfly!
    // aSide: -1 left, +1 right, 0 thorax; aFlex: 0 hinge, 0.45 mid-wing, 1.0 wingtip
    const wingVerts = new Float32Array([
      // Right inner wing (2 triangles)
      0.00, 0.0,  0.34,   0.24, 0.02,  0.34,   0.24, 0.02, -0.34,
      0.00, 0.0,  0.34,   0.24, 0.02, -0.34,   0.00, 0.0,  -0.34,
      // Right outer wingtip (2 triangles)
      0.24, 0.02,  0.34,  0.48, 0.0,   0.34,   0.48, 0.0,  -0.34,
      0.24, 0.02,  0.34,  0.48, 0.0,  -0.34,   0.24, 0.02, -0.34,
      // Left inner wing (mirrored across x = 0)
      0.00, 0.0,  0.34,  -0.24, 0.02, -0.34,  -0.24, 0.02,  0.34,
      0.00, 0.0,  0.34,   0.00, 0.0,  -0.34,  -0.24, 0.02, -0.34,
      // Left outer wingtip (mirrored across x = 0)
     -0.24, 0.02,  0.34, -0.48, 0.0,  -0.34,  -0.48, 0.0,   0.34,
     -0.24, 0.02,  0.34, -0.24, 0.02, -0.34,  -0.48, 0.0,  -0.34,
    ]);
    const wingUvs = new Float32Array([
      // Right inner
      0.0, 1.0,   0.5, 1.0,   0.5, 0.0,
      0.0, 1.0,   0.5, 0.0,   0.0, 0.0,
      // Right outer
      0.5, 1.0,   1.0, 1.0,   1.0, 0.0,
      0.5, 1.0,   1.0, 0.0,   0.5, 0.0,
      // Left inner
      0.0, 1.0,   0.5, 0.0,   0.5, 1.0,
      0.0, 1.0,   0.0, 0.0,   0.5, 0.0,
      // Left outer
      0.5, 1.0,   1.0, 0.0,   1.0, 1.0,
      0.5, 1.0,   0.5, 0.0,   1.0, 0.0,
    ]);
    const wingSides = new Float32Array([
      0,  1,  1,   0,  1,  0,
      1,  1,  1,   1,  1,  1,
      0, -1, -1,   0,  0, -1,
     -1, -1, -1,  -1, -1, -1,
    ]);
    const wingFlex = new Float32Array([
      0.0, 0.45, 0.45,   0.0, 0.45, 0.0,
      0.45, 1.0, 1.0,    0.45, 1.0, 0.45,
      0.0, 0.45, 0.45,   0.0, 0.0, 0.45,
      0.45, 1.0, 1.0,    0.45, 0.45, 1.0,
    ]);

    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute('position', new THREE.BufferAttribute(wingVerts, 3));
    baseGeo.setAttribute('uv', new THREE.BufferAttribute(wingUvs, 2));
    baseGeo.setAttribute('aSide', new THREE.BufferAttribute(wingSides, 1));
    baseGeo.setAttribute('aFlex', new THREE.BufferAttribute(wingFlex, 1));

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.attributes.position = baseGeo.attributes.position;
    instGeo.attributes.uv = baseGeo.attributes.uv;
    instGeo.attributes.aSide = baseGeo.attributes.aSide;
    instGeo.attributes.aFlex = baseGeo.attributes.aFlex;
    instGeo.instanceCount = count;

    const aOrigin = new Float32Array(count * 3);
    const aOrbit = new Float32Array(count * 3);
    const aColor = new Float32Array(count * 3);
    const aSeed = new Float32Array(count);
    const aScale = new Float32Array(count);

    let s = 55123;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < count; i++) {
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
      aOrigin[i * 3 + 1] = 0.5 + rand() * 2.8;
      aOrigin[i * 3 + 2] = -hy * 0.72 * rad;

      // Graceful outer halo around her portrait (keeps clear of her face & top edge)
      const frameAngle = rand() * Math.PI * 2;
      const frameRad = 6.6 + Math.pow(rand(), 0.78) * 6.0;
      aOrbit[i * 3] = frameRad;
      aOrbit[i * 3 + 1] = 11.8 + Math.sin(frameAngle) * (frameRad * 0.88);
      aOrbit[i * 3 + 2] = frameAngle;

      const pal = BUTTERFLY_PALETTE[Math.floor(rand() * BUTTERFLY_PALETTE.length)];
      aColor[i * 3] = pal[0];
      aColor[i * 3 + 1] = pal[1];
      aColor[i * 3 + 2] = pal[2];

      aSeed[i] = rand();
      const isHero = i < Math.floor(count * 0.18);
      aScale[i] = isHero ? 1.68 + rand() * 0.95 : 0.78 + rand() * 0.68;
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
        attribute float aFlex;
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
        varying float vSpec;
        varying float vIridescence;

        vec3 computeCenter(float t) {
          // Stage 1: Organic 3D meandering flight over the heart garden
          float a1 = t * (0.36 + aSeed * 0.32) + aSeed * 20.0;
          vec3 gardenPos = aOrigin + vec3(
            cos(a1) * (1.4 + uRoam * 2.8) + sin(a1 * 0.53 + aSeed * 7.0) * 1.1,
            uRoam * (1.2 + aSeed * 3.8) + sin(t * 1.3 + aSeed * 12.0) * 0.65,
            sin(a1 * 0.85) * (1.4 + uRoam * 2.8)
          );

          // Stage 2: Rising helical wind current with individual 3D drift
          float vAngle = t * (0.68 + aSeed * 0.48) + aSeed * 25.0 + uVortex * 3.4;
          float vRad = mix(length(gardenPos.xz), 3.6 + aSeed * 7.6, uVortex);
          vec3 vortexPos = vec3(
            cos(vAngle) * vRad,
            mix(gardenPos.y, 6.2 + aSeed * 13.5, uVortex),
            sin(vAngle) * vRad
          );

          // Stage 3: True 3D organic drifting loops around her portrait (never a flat 2D wheel!)
          float phase = aOrbit.z + t * (0.14 + aSeed * 0.14) * (aSeed > 0.5 ? 1.0 : -1.0);
          float rWobble = aOrbit.x + sin(t * 0.62 + aSeed * 19.0) * 1.1;
          float zDepth = cos(phase * 1.35 + aSeed * 11.0) * 3.4 + sin(t * 0.45 + aSeed * 23.0) * 1.8 - 0.6;
          vec3 framePos = vec3(
            cos(phase) * rWobble * 0.96,
            11.6 + sin(phase) * rWobble * 0.84 + cos(phase * 2.0 + aSeed * 9.0) * 0.75,
            zDepth
          );

          vec3 c = mix(gardenPos, vortexPos, uVortex);
          return mix(c, framePos, uFrame);
        }

        void main() {
          vColor = aColor;
          vUv = uv;

          // Realistic butterfly flutter-and-glide rhythm (3-4 graceful beats, then brief V-glide)
          float glideEnv = smoothstep(-0.35, 0.35, sin(uTime * (0.95 + aSeed * 0.55) + aSeed * 17.0));
          float flapSpeed = 7.5 + aSeed * 4.5;
          float phase = uTime * flapSpeed + aSeed * 35.0;
          // Wingtip lags slightly behind wing root (aFlex * 0.48 rad) for real flexible CGI wings!
          float beat = sin(phase - aFlex * 0.48);
          float flapAmp = mix(0.22, 1.05, glideEnv);
          float flapAngle = 0.24 + beat * flapAmp;

          // Flap UP & DOWN around the forward Z body axis (rotates X into Y!)
          vec3 localPos = position * aScale;
          float ca = cos(flapAngle * aSide);
          float sa = sin(flapAngle * aSide);
          vec3 wingPos = vec3(
            localPos.x * ca - localPos.y * sa,
            localPos.x * sa + localPos.y * ca,
            localPos.z
          );

          // Local wing surface normal (tilts dynamically as wing flaps up & down!)
          vec3 localNormal = normalize(vec3(-sa * aSide, ca, 0.12));

          // True 3D orthonormal flight basis (forward, right, up) with banking into turns
          vec3 p0 = computeCenter(uTime);
          vec3 p1 = computeCenter(uTime + 0.08);
          vec3 p2 = computeCenter(uTime + 0.16);

          vec3 fwd = normalize(p1 - p0 + vec3(0.0001, 0.0, 0.0001));
          vec3 accel = (p2 - 2.0 * p1 + p0);
          vec3 worldUp = vec3(0.0, 1.0, 0.0);
          vec3 right = normalize(cross(worldUp, fwd) + vec3(0.0001, 0.0, 0.0));
          vec3 up = cross(fwd, right);

          // Natural bank roll into horizontal turns
          float bank = clamp(dot(accel, right) * 32.0, -0.55, 0.55);
          float cb = cos(bank);
          float sb = sin(bank);
          vec3 bankedRight = right * cb + up * sb;
          vec3 bankedUp = -right * sb + up * cb;

          // Subtle aerodynamic lift on every wing downstroke
          p0 += bankedUp * (-sin(phase) * flapAmp * 0.11 * aScale);

          vec3 worldOffset = bankedRight * wingPos.x + bankedUp * wingPos.y + fwd * wingPos.z;
          vec3 worldPos = p0 + worldOffset;
          vec3 worldNormal = normalize(
            bankedRight * localNormal.x + bankedUp * localNormal.y + fwd * localNormal.z
          );

          // 3D CGI moonlight & iridescent view-angle Fresnel specular shimmer
          vec3 lightDir = normalize(vec3(0.45, 0.72, 0.52));
          vec3 viewDir = normalize(cameraPosition - worldPos);
          vec3 halfVec = normalize(lightDir + viewDir);
          float ndl = abs(dot(worldNormal, lightDir));
          float ndv = abs(dot(worldNormal, viewDir));
          vSpec = pow(max(0.0, abs(dot(worldNormal, halfVec))), 16.0) * 0.58;
          vIridescence = pow(1.0 - ndv, 2.2);
          vGlow = 0.62 + 0.38 * ndl;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uWingTex;
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vGlow;
        varying vec2 vUv;
        varying float vSpec;
        varying float vIridescence;

        void main() {
          vec4 tex = texture2D(uWingTex, vUv);
          float alpha = tex.a * uOpacity * 0.95;
          if (alpha < 0.05) discard;

          // Preserve dark velvety veins & bright pearl spots while adding iridescent CGI moonlight sheen
          float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
          vec3 iridShift = mix(vColor, vec3(0.75, 0.95, 1.0), vIridescence * 0.45);
          vec3 baseCol = mix(tex.rgb * iridShift, tex.rgb * 1.08, smoothstep(0.92, 1.0, lum) * 0.58);
          vec3 col = baseCol * (0.72 + vGlow * 0.34) + vec3(1.0, 0.96, 1.0) * vSpec * smoothstep(0.25, 0.8, lum);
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
        worldWidth: 11.2,
        worldHeight: 13.4,
        centerY: 11.8,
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
      uWake: { value: 1.0 },
      uShock: { value: 0.0 },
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
        uniform float uWake;
        uniform float uShock;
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

        // C2 quintic ease for silky petal takeoff and tender portrait settling
        float easeQuint(float x) {
          return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
        }

        void main() {
          // Outer petals peel off the ground first like a warm night breeze catching them
          float radial = clamp(length(position.xz) / 13.5, 0.0, 1.0);

          // Dramatic opening bloom-in wave from heart center outward
          float wakeWave = smoothstep(radial * 0.72, radial * 0.72 + 0.34, uWake);

          // Golden-rose shockwave right before the petals lift off
          float shockRing = exp(-pow((radial - uShock * 1.25) * 6.5, 2.0)) * step(0.01, uShock) * (1.0 - smoothstep(0.85, 1.0, uShock));

          float stagger = (1.0 - radial) * 0.22 + aSeed * 0.24;
          float mRaw = clamp((uMorph - stagger) / (1.0 - 0.46), 0.0, 1.0);
          float m = easeQuint(mRaw);
          vMorph = m;

          // Organic gentle wind rotation (faster flutter while drifting in the breeze)
          float flightSpin = sin(m * 3.14159265) * (1.8 + aSeed * 2.2);
          vRot = aSeed * 6.2831853 + sin(uTime * 0.55 + aSeed * 14.0) * 0.16 + flightSpin;

          // Layered night-breeze wave sweeping diagonally across the flower garden
          float windA = sin(position.x * 0.28 + position.z * 0.22 - uTime * 1.85);
          float windB = cos(position.x * 0.16 - position.z * 0.34 - uTime * 1.15);
          float breeze = (windA * 0.6 + windB * 0.4) * 0.5 + 0.5;
          float distFromCenter = length(position.xz);
          float beatWave = sin(distFromCenter * 0.65 - uTime * 2.6) * 0.5 + 0.5;

          vec3 gPos = position;
          gPos.x += windA * 0.14 * (1.0 - m);
          gPos.y += (breeze * 0.24 + beatWave * uBeat * 0.34 + shockRing * 1.35) * (1.0 - m);
          gPos.z += windB * 0.14 * (1.0 - m);

          // Portrait tender living breath (ultra-subtle on face, slightly freer on outer wreath)
          float portraitRad = length((aTargetPos.xy - vec2(0.0, 11.8)) / vec2(5.6, 6.7));
          float breathAmp = mix(0.022, 0.085, smoothstep(0.65, 1.15, portraitRad));
          vec3 pPos = aTargetPos;
          pPos.x += sin(uTime * 0.72 + aSeed * 25.0) * breathAmp;
          pPos.y += cos(uTime * 0.64 + aSeed * 19.0) * breathAmp;

          // Interpolate base position
          vec3 pos = mix(gPos, pPos, m);

          // Graceful organic wind-ribbon S-curve swirl during lift
          float arc = sin(m * 3.14159265);
          float swirlAngle = arc * (2.6 + aSeed * 2.2) * (0.5 + uVortex * 0.65);
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);
          vec2 swirledXZ = vec2(
            pos.x * cs - pos.z * sn,
            pos.x * sn + pos.z * cs
          );
          pos.x = mix(pos.x, swirledXZ.x * (1.0 + arc * 0.22), arc);
          pos.z = mix(pos.z, swirledXZ.y * (1.0 + arc * 0.22), arc);
          pos.y += arc * (2.2 + aSeed * 2.8) + sin(m * 6.2831853 + aSeed * 9.0) * 0.35 * arc;

          // Smooth color & size transition (warm golden flash on the takeoff shockwave)
          vec3 baseCol = mix(aGardenColor, aPortraitColor, smoothstep(0.22, 0.88, m));
          vColor = mix(baseCol, vec3(1.0, 0.88, 0.72), shockRing * 0.55 * (1.0 - m));
          vType = aType;

          // Soft dew-lit fairy twinkle
          float flicker = 0.74 + 0.26 * sin(uTime * (2.1 + aSeed * 4.2) + aSeed * 50.0);
          float beatGlow = 1.0 + uBeat * 0.18 * breeze * (1.0 - m * 0.75) + shockRing * 0.45;
          vGlow = mix(flicker * beatGlow * (0.28 + 0.72 * wakeWave), 0.94 + 0.09 * flicker, m);

          // Keep particle flowers subtle beneath the 3D sculpted CGI blossoms until takeoff,
          // then bloom into full lush swirling petals for the portrait reveal!
          float groundFactor = mix(0.42, 1.0, smoothstep(0.0, 0.25, m + shockRing));
          float size = mix(aGardenSize * (0.35 + 0.65 * wakeWave) * groundFactor, aPortraitSize, m);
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
          vec2 p = gl_PointCoord - 0.5;
          float cs = cos(vRot);
          float sn = sin(vRot);
          vec2 rp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs) + 0.5;

          if (rp.x < 0.02 || rp.x > 0.98 || rp.y < 0.02 || rp.y > 0.98) discard;

          float idx = floor(vType + 0.5);
          vec2 cell = vec2(mod(idx, 2.0), floor(idx / 2.0));
          vec2 uv = (rp + cell) * 0.5;

          vec4 tex = texture2D(uAtlas, uv);
          if (tex.a < 0.06) discard;

          // Sculptural 3D CGI flower shading:
          // Treat each blossom as a softly cupped 3D dome lit from upper-right moonlight
          vec2 d = (gl_PointCoord - 0.5) * 2.0;
          float r2 = dot(d, d);
          float nz = sqrt(max(0.05, 1.0 - min(0.95, r2)));
          vec3 N = normalize(vec3(d.x * 0.85, -d.y * 0.85, nz));

          // Moonlight key from upper-right + soft warm fill from below
          vec3 keyDir = normalize(vec3(0.55, 0.65, 0.52));
          float diffuse = max(0.0, dot(N, keyDir));
          // Velvety rim / subsurface translucency along thin outer petal edges
          float rim = pow(1.0 - nz, 2.2);
          float spec = pow(max(0.0, dot(N, normalize(keyDir + vec3(0.0, 0.0, 1.0)))), 18.0);

          // Stronger 3D sculptural contrast in garden & outer wreath, gentler on portrait face so skin tones stay faithful
          float cgiStrength = mix(1.0, 0.35, vMorph);
          float shade = mix(1.0, 0.56 + 0.58 * diffuse, cgiStrength);

          vec3 col = vColor * tex.rgb * vGlow * shade;
          // Warm translucent rim glow + silky dew specular highlight
          col += vColor * rim * 0.36 * cgiStrength;
          col += vec3(1.0, 0.96, 0.98) * spec * 0.28 * cgiStrength * tex.r;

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
    return aspect < 0.85 ? 1.18 : 1.0;
  }

  start() {
    this.playing = true;
    this.elapsed = 0;
    this.revealShown = false;
    this.targetOrbitX = 0;
    this.targetOrbitY = 0;
    this.orbitX = 0;
    this.orbitY = 0;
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
      this._buildCameraPaths();
      if (this.flowerUniforms) {
        this.flowerUniforms.uSizeScale.value = this._computeSizeScale();
      }
    };
    window.addEventListener('resize', this._onResize);

    const onDown = (x, y) => {
      this.pointerDown = true;
      this.lastPointerX = x;
      this.lastPointerY = y;
    };
    const onMove = (x, y) => {
      if (!this.pointerDown) {
        if (this.elapsed > 15.2 && !this.isMobile) {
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

  _updateTimeline(t, dt, beat) {
    // Brisk, rhythmic, silky ~11.5s cinematic pacing (no sluggish dragging!)
    const uLinear = clamp((t - 0.6) / 10.6, 0, 1);
    const camSplineU = smootherstep(0, 1, Math.pow(uLinear, 0.94));

    const wakeT = smootherstep(0.0, 2.0, t);
    const shockT = clamp((t - 5.2) / 1.9, 0, 1);
    const dissolve3D = smootherstep(5.4, 7.6, t);
    const morphT = smootherstep(5.6, 11.4, t);
    const vortexPeak = Math.sin(clamp((t - 5.4) / 5.6, 0, 1) * Math.PI);

    this._updateGarden3D(t, wakeT, dissolve3D);

    if (this.flowerUniforms) {
      this.flowerUniforms.uTime.value = t;
      this.flowerUniforms.uWake.value = wakeT;
      this.flowerUniforms.uShock.value = shockT;
      this.flowerUniforms.uMorph.value = morphT;
      this.flowerUniforms.uVortex.value = vortexPeak;
      this.flowerUniforms.uBeat.value = beat;
    }

    this.starUniforms.uTime.value = t;
    this.starUniforms.uOpacity.value = lerp(0.28, 0.96, smootherstep(2.2, 6.2, t));

    this.fireflyUniforms.uTime.value = t;
    this._updateShootingStars(t);
    this.bokehUniforms.uTime.value = t;
    this.bokehUniforms.uOpacity.value = smootherstep(7.4, 11.2, t);

    this.moon.material.opacity = smootherstep(2.8, 6.4, t) * 0.92;
    this.portraitAura.material.opacity = smootherstep(8.6, 11.6, t) * 0.88;

    this.butterflyUniforms.uTime.value = t;
    this.butterflyUniforms.uOpacity.value = smootherstep(2.4, 4.4, t);
    this.butterflyUniforms.uRoam.value = smootherstep(2.8, 5.6, t);
    this.butterflyUniforms.uVortex.value =
      smootherstep(5.2, 8.2, t) * (1 - smootherstep(9.0, 11.4, t));
    this.butterflyUniforms.uFrame.value = smootherstep(8.0, 11.6, t);

    // Sample unified cinematic Catmull-Rom camera spline
    this.camPosCurve.getPointAt(camSplineU, this.camPosTarget);
    this.camLookCurve.getPointAt(camSplineU, this.camLookTarget);

    // Dynamic Cinema Lens FOV:
    // Wide 52° -> exhilarating 58° during low 3D floral swoop -> intimate 40° telephoto portrait compression!
    const swoopFov = 52 + 6.5 * Math.sin(clamp((t - 1.6) / 4.4, 0, 1) * Math.PI);
    const targetFov = lerp(swoopFov, 40.5, smootherstep(5.8, 11.2, t));
    this.currentFov = lerp(this.currentFov, targetFov, 1 - Math.exp(-dt * 4.2));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Subtle Hollywood drone/Steadicam banking roll during the helical swoop
    const bankArc = Math.sin(clamp((t - 1.4) / 6.8, 0, 1) * Math.PI);
    const targetRoll = bankArc * Math.sin((t - 1.4) * 0.85) * 0.11;
    this.currentRoll = lerp(this.currentRoll, targetRoll, 1 - Math.exp(-dt * 3.8));

    // Blend in silky living breath & interactive drag parallax once arrived at portrait
    const arriveBlend = smootherstep(9.8, 11.8, t);
    const orbitDamp = 1 - Math.exp(-dt * 4.8);
    this.orbitX = lerp(this.orbitX, this.targetOrbitX, orbitDamp);
    this.orbitY = lerp(this.orbitY, this.targetOrbitY, orbitDamp);

    if (arriveBlend > 0.001) {
      const breatheX = Math.sin(t * 0.36) * 0.55;
      const breatheY = Math.cos(t * 0.28) * 0.3;
      const finalPos = new THREE.Vector3(
        Math.sin(this.orbitX) * this.portraitDist + breatheX,
        11.4 + this.orbitY * 6.0 + breatheY,
        Math.cos(this.orbitX) * this.portraitDist
      );
      this.camPosTarget.lerp(finalPos, arriveBlend);
      this.camLookTarget.lerp(new THREE.Vector3(0, 11.4, 0), arriveBlend);
    }

    // Crisp, buttery-smooth exponential camera damping
    const camDamp = 1 - Math.exp(-dt * 7.5);
    this.camPosCurrent.lerp(this.camPosTarget, camDamp);
    this.camLookCurrent.lerp(this.camLookTarget, camDamp);

    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
    this.camera.rotateZ(this.currentRoll);

    if (this.callbacks.onProgress) {
      this.callbacks.onProgress(t);
    }
    if (!this.revealShown && t >= 11.3) {
      this.revealShown = true;
      if (this.callbacks.onReveal) this.callbacks.onReveal();
    }
  }

  _animate(now) {
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.playing) {
      this.elapsed += dt;
      const beat = this.callbacks.getBeat
        ? this.callbacks.getBeat(this.elapsed)
        : 0.25;
      this._updateTimeline(this.elapsed, dt, beat);
    } else {
      const idleT = now * 0.001;
      this._updateGarden3D(idleT, 1.0, 0.0);
      if (this.flowerUniforms) {
        this.flowerUniforms.uTime.value = idleT;
        this.flowerUniforms.uMorph.value = 0;
        this.flowerUniforms.uBeat.value = 0.2 + 0.14 * Math.sin(idleT * 1.8);
      }
      this.starUniforms.uTime.value = idleT;
      this.fireflyUniforms.uTime.value = idleT;

      this.camPosTarget.set(
        Math.sin(idleT * 0.14) * 4.2,
        this.heartHeight,
        Math.cos(idleT * 0.14) * 6.8
      );
      this.camLookTarget.set(0, 0, 0.3);
      const idleDamp = 1 - Math.exp(-dt * 3.0);
      this.camPosCurrent.lerp(this.camPosTarget, idleDamp);
      this.camLookCurrent.lerp(this.camLookTarget, idleDamp);

      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
