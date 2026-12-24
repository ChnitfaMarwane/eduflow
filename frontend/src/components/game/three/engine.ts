import * as THREE from 'three';

// Track cached shared procedural textures so disposeScene does not destroy them.
const CACHED_PROCEDURAL_TEXTURES = new WeakSet<THREE.Texture>();
const textureCache = new Map<string, THREE.CanvasTexture>();
const studioEnvCache = new WeakMap<THREE.WebGLRenderer, THREE.WebGLRenderTarget>();
const textureToRenderTarget = new WeakMap<THREE.Texture, THREE.WebGLRenderTarget>();

/**
 * Safely checks whether WebGL (WebGL2 or WebGL1) is available in the current environment.
 * Safe to call in SSR, jsdom, and headless browser environments without throwing.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') {
      return false;
    }

    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');

    if (!gl) {
      return false;
    }

    // Release the temporary test context immediately if supported
    if ('getExtension' in gl && typeof gl.getExtension === 'function') {
      const loseExt = gl.getExtension('WEBGL_lose_context');
      loseExt?.loseContext();
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Creates a high-efficiency Three.js WebGLRenderer configured with capped DPR (<= 2),
 * ACESFilmic tone mapping, soft PCF shadows, sRGB output color space, and antialiasing.
 */
export function createRenderer(
  canvas: HTMLCanvasElement,
  alpha = true
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha,
    antialias: true,
    powerPreference: 'high-performance',
  });

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(Math.min(dpr, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  if (alpha) {
    renderer.setClearColor(0x000000, 0);
  }

  return renderer;
}

/**
 * Recursively disposes all geometries, materials, and non-cached textures attached to a
 * Three.js Scene (including scene.background and scene.environment textures) to prevent
 * GPU memory leaks while keeping shared procedural textures intact.
 */
export function disposeScene(scene: THREE.Scene): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  const disposeTexture = (tex: unknown): void => {
    if (
      tex instanceof THREE.Texture &&
      !CACHED_PROCEDURAL_TEXTURES.has(tex) &&
      !disposedTextures.has(tex)
    ) {
      disposedTextures.add(tex);
      const backingRT = textureToRenderTarget.get(tex);
      if (backingRT) {
        backingRT.dispose();
        textureToRenderTarget.delete(tex);
      } else {
        tex.dispose();
      }
    }
  };

  const disposeMaterial = (material: THREE.Material): void => {
    if (disposedMaterials.has(material)) return;
    disposedMaterials.add(material);

    for (const value of Object.values(material)) {
      disposeTexture(value);
    }

    if (material instanceof THREE.ShaderMaterial && material.uniforms) {
      for (const uniform of Object.values(material.uniforms)) {
        if (uniform && typeof uniform === 'object' && 'value' in uniform) {
          disposeTexture(uniform.value);
        }
      }
    }

    material.dispose();
  };

  scene.traverse((object) => {
    const meshLike = object as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };

    if (
      meshLike.geometry instanceof THREE.BufferGeometry &&
      !disposedGeometries.has(meshLike.geometry)
    ) {
      disposedGeometries.add(meshLike.geometry);
      meshLike.geometry.dispose();
    }

    if (meshLike.material) {
      if (Array.isArray(meshLike.material)) {
        for (const mat of meshLike.material) {
          disposeMaterial(mat);
        }
      } else {
        disposeMaterial(meshLike.material);
      }
    }
  });

  disposeTexture(scene.background);
  disposeTexture(scene.environment);
  scene.background = null;
  scene.environment = null;
  scene.clear();
}

/**
 * Builds a procedural HDR multi-panel studio & arcane-nebula lightroom and bakes it
 * into a PMREM cubemap environment applied to `scene.environment`.
 * Gives metallic armor plates, obsidian horns, crystal spires, and gold trims real
 * glossy PBR specular reflections with zero external HDRI files.
 *
 * Cached per WebGLRenderer by default so shared renderers reuse one GPU cubemap.
 */
export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options: { cachePerRenderer?: boolean; intensity?: number } = {}
): THREE.Texture | null {
  const { cachePerRenderer = true, intensity = 1.25 } = options;

  if (!renderer || !scene) {
    return null;
  }

  if (cachePerRenderer) {
    const cached = studioEnvCache.get(renderer);
    if (cached) {
      scene.environment = cached.texture;
      if ('environmentIntensity' in scene) {
        scene.environmentIntensity = intensity;
      }
      return cached.texture;
    }
  }

  let pmrem: THREE.PMREMGenerator | null = null;
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060a18);

  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  try {
    const addLightPanel = (
      width: number,
      height: number,
      position: [number, number, number],
      lookAt: [number, number, number],
      rgb: [number, number, number]
    ): void => {
      const geom = new THREE.PlaneGeometry(width, height);
      const color = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
      });
      disposableGeoms.push(geom);
      disposableMats.push(mat);

      const panel = new THREE.Mesh(geom, mat);
      panel.position.set(position[0], position[1], position[2]);
      panel.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      envScene.add(panel);
    };

    const addLightRing = (
      radius: number,
      tube: number,
      position: [number, number, number],
      rotation: [number, number, number],
      rgb: [number, number, number]
    ): void => {
      const geom = new THREE.TorusGeometry(radius, tube, 12, 48);
      const color = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
      const mat = new THREE.MeshBasicMaterial({ color });
      disposableGeoms.push(geom);
      disposableMats.push(mat);

      const ring = new THREE.Mesh(geom, mat);
      ring.position.set(position[0], position[1], position[2]);
      ring.rotation.set(rotation[0], rotation[1], rotation[2]);
      envScene.add(ring);
    };

    // Subtle deep-indigo enclosing studio dome so dark reflections keep rich chroma
    const domeGeom = new THREE.SphereGeometry(24, 24, 16);
    const domeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(0.14, 0.2, 0.36),
      side: THREE.BackSide,
    });
    disposableGeoms.push(domeGeom);
    disposableMats.push(domeMat);
    envScene.add(new THREE.Mesh(domeGeom, domeMat));

    // 1. Overhead cool pearl-white studio softbox (crisp top-plate metallic gleam)
    addLightPanel(12, 6, [0, 11, 1], [0, 0, 0], [3.8, 4.1, 4.8]);

    // 2. Front-right warm golden-solar key panel (makes gold filigree & beveled edges sing)
    addLightPanel(9, 7, [9, 6, 8], [0, 0, 0], [5.2, 4.2, 2.9]);

    // 3. Back-left electric arcane-cyan rim strip (sharp silhouette highlights on obsidian & steel)
    addLightPanel(10, 5.5, [-10, 4.5, -8], [0, 0, 0], [1.4, 4.4, 6.2]);

    // 4. Back-right royal amethyst-violet nebula panel (dramatic dark-fantasy sheen)
    addLightPanel(9, 6, [10, 3, -9], [0, 0, 0], [3.6, 1.3, 5.0]);

    // 5. Front-left emerald-teal secondary accent strip (cool crystal & jade speculars)
    addLightPanel(7, 4.5, [-9, 2.5, 7], [0, 0, 0], [0.9, 3.2, 2.8]);

    // 6. Crisp high-contrast specular catchlight ribbons (creates dynamic streaks on curved armor)
    addLightPanel(14, 1.1, [0, 7.5, 9.5], [0, 0, 0], [6.5, 6.8, 7.2]);
    addLightPanel(1.2, 11, [-11, 2, 0], [0, 0, 0], [2.4, 5.2, 6.8]);
    addLightPanel(1.2, 11, [11, 2, 0], [0, 0, 0], [5.8, 3.9, 2.1]);

    // 7. Overhead celestial halo ring for smooth curved-surface reflections
    addLightRing(7.5, 0.28, [0, 9.5, 0], [Math.PI * 0.5, 0, 0], [2.4, 3.2, 4.6]);

    // 8. Warm amber-indigo ground bounce panel so undersides never go flat black
    addLightPanel(18, 18, [0, -9, 0], [0, 0, 0], [1.05, 0.72, 0.58]);

    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envRT = pmrem.fromScene(envScene, 0.032);
    const envTexture = envRT.texture;

    if (cachePerRenderer) {
      CACHED_PROCEDURAL_TEXTURES.add(envTexture);
      studioEnvCache.set(renderer, envRT);
    } else {
      textureToRenderTarget.set(envTexture, envRT);
    }

    scene.environment = envTexture;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = intensity;
    }

    return envTexture;
  } catch {
    return null;
  } finally {
    pmrem?.dispose();
    for (const g of disposableGeoms) g.dispose();
    for (const m of disposableMats) m.dispose();
    envScene.clear();
  }
}

/**
 * Releases a cached PMREM studio environment associated with a WebGLRenderer
 * when that renderer is being permanently disposed.
 */
export function disposeStudioEnvironment(renderer: THREE.WebGLRenderer): void {
  const cached = studioEnvCache.get(renderer);
  if (cached) {
    CACHED_PROCEDURAL_TEXTURES.delete(cached.texture);
    cached.dispose();
    studioEnvCache.delete(renderer);
  }
}

// ============================================================================
// Deterministic Procedural CanvasTexture Generators (Cached & Headless-Safe)
// ============================================================================

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function getOrCreateProceduralTexture(
  cacheKey: string,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture | null {
  const cached = textureCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  if (typeof document === 'undefined') {
    return null;
  }

  try {
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') {
      return null;
    }
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    draw(ctx, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.colorSpace = colorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;

    CACHED_PROCEDURAL_TEXTURES.add(texture);
    textureCache.set(cacheKey, texture);
    return texture;
  } catch {
    return null;
  }
}

/**
 * Generates a tileable hammered dark-steel bump & roughness texture with
 * forge-hammer divots, fine brushed grain, and subtle battle micro-scratches.
 */
export function getHammeredSteelTexture(): THREE.CanvasTexture | null {
  return getOrCreateProceduralTexture(
    'hammered-steel',
    256,
    THREE.NoColorSpace,
    2,
    2,
    (ctx, size) => {
      const rand = createSeededRandom(104729);
      ctx.fillStyle = '#7c7c7c';
      ctx.fillRect(0, 0, size, size);

      // Hammered forge dimples (wrapped across edges for tiling)
      for (let i = 0; i < 190; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 6 + rand() * 16;
        const shade = Math.floor(88 + rand() * 84);
        const rim = Math.min(255, shade + 42);

        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const cx = x + ox;
            const cy = y + oy;
            if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) {
              continue;
            }
            const grad = ctx.createRadialGradient(
              cx - r * 0.2,
              cy - r * 0.2,
              r * 0.1,
              cx,
              cy,
              r
            );
            grad.addColorStop(0, `rgba(${shade},${shade},${shade},0.55)`);
            grad.addColorStop(0.75, `rgba(${rim},${rim},${rim},0.28)`);
            grad.addColorStop(1, 'rgba(124,124,124,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Fine brushed directional steel striations
      for (let i = 0; i < 420; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 12 + rand() * 44;
        const v = rand() > 0.5 ? 195 : 55;
        ctx.strokeStyle = `rgba(${v},${v},${v},${0.06 + rand() * 0.12})`;
        ctx.lineWidth = 0.6 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y + (rand() - 0.5) * 4);
        ctx.stroke();
      }

      // Crisp micro-scratches
      for (let i = 0; i < 45; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const angle = rand() * Math.PI * 2;
        const len = 10 + rand() * 30;
        ctx.strokeStyle = 'rgba(235,235,235,0.22)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
        ctx.stroke();
      }
    }
  );
}

interface VoronoiCell {
  x: number;
  y: number;
}

function buildVoronoiPoints(count: number, size: number, seed: number): VoronoiCell[] {
  const rand = createSeededRandom(seed);
  const pts: VoronoiCell[] = [];
  for (let i = 0; i < count; i++) {
    pts.push({ x: rand() * size, y: rand() * size });
  }
  return pts;
}

function sampleWrappedVoronoiEdge(
  px: number,
  py: number,
  size: number,
  pts: VoronoiCell[]
): number {
  let d1 = Infinity;
  let d2 = Infinity;
  const half = size * 0.5;

  for (let i = 0; i < pts.length; i++) {
    let dx = Math.abs(px - pts[i].x);
    let dy = Math.abs(py - pts[i].y);
    if (dx > half) dx = size - dx;
    if (dy > half) dy = size - dy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < d1) {
      d2 = d1;
      d1 = dist;
    } else if (dist < d2) {
      d2 = dist;
    }
  }
  return d2 - d1;
}

/**
 * Generates a tileable cracked glowing magma emissive texture (incandescent fissures
 * between cooled volcanic basalt plates).
 */
export function getMagmaEmissiveTexture(): THREE.CanvasTexture | null {
  return getOrCreateProceduralTexture(
    'magma-emissive',
    256,
    THREE.SRGBColorSpace,
    2,
    2,
    (ctx, size) => {
      const pts = buildVoronoiPoints(28, size, 88213);
      const rand = createSeededRandom(4419);
      const img = ctx.createImageData(size, size);
      const data = img.data;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const edge = sampleWrappedVoronoiEdge(x, y, size, pts);
          const jitter =
            Math.sin(x * 0.14 + y * 0.09) * 1.4 +
            Math.cos(x * 0.08 - y * 0.16) * 1.1;
          const crackDist = Math.max(0, edge + jitter);
          const glow = Math.max(0, 1 - crackDist / 7.5);
          const hot = glow * glow;

          const idx = (y * size + x) * 4;
          const grain = (rand() - 0.5) * 14;
          data[idx] = Math.min(255, Math.max(0, Math.floor(22 + glow * 235 + grain)));
          data[idx + 1] = Math.min(
            255,
            Math.max(0, Math.floor(6 + hot * 215 + glow * 35))
          );
          data[idx + 2] = Math.min(
            255,
            Math.max(0, Math.floor(hot * hot * 150))
          );
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }
  );
}

/**
 * Generates a matching tileable cracked volcanic rock bump texture with deep fissures
 * and coarse basalt crust relief.
 */
export function getMagmaBumpTexture(): THREE.CanvasTexture | null {
  return getOrCreateProceduralTexture(
    'magma-bump',
    256,
    THREE.NoColorSpace,
    2,
    2,
    (ctx, size) => {
      const pts = buildVoronoiPoints(28, size, 88213);
      const rand = createSeededRandom(7731);
      const img = ctx.createImageData(size, size);
      const data = img.data;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const edge = sampleWrappedVoronoiEdge(x, y, size, pts);
          const jitter =
            Math.sin(x * 0.14 + y * 0.09) * 1.4 +
            Math.cos(x * 0.08 - y * 0.16) * 1.1;
          const crackDist = Math.max(0, edge + jitter);
          const plateau = Math.min(1, crackDist / 9.0);
          const rockGrain =
            (Math.sin(x * 0.35) * Math.cos(y * 0.35) * 0.5 + 0.5) * 28 +
            (rand() - 0.5) * 32;
          const val = Math.min(
            255,
            Math.max(0, Math.floor(24 + plateau * 195 + rockGrain))
          );

          const idx = (y * size + x) * 4;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }
  );
}

/**
 * Convenience pair returning both the cracked glowing magma emissive and bump maps.
 */
export function getMagmaCrackTextures(): {
  emissiveMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  return {
    emissiveMap: getMagmaEmissiveTexture(),
    bumpMap: getMagmaBumpTexture(),
  };
}

/**
 * Generates a tileable frosted ice-vein bump texture with crystalline glacial facets
 * and branching fracture lines.
 */
export function getIceVeinBumpTexture(): THREE.CanvasTexture | null {
  return getOrCreateProceduralTexture(
    'ice-vein-bump',
    256,
    THREE.NoColorSpace,
    2,
    2,
    (ctx, size) => {
      const rand = createSeededRandom(314159);
      ctx.fillStyle = '#9e9e9e';
      ctx.fillRect(0, 0, size, size);

      // Crystalline angular facet planes
      for (let i = 0; i < 65; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const r = 14 + rand() * 34;
        const sides = 4 + Math.floor(rand() * 3);
        const shade = Math.floor(115 + rand() * 105);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.28)`;
        ctx.beginPath();
        for (let s = 0; s < sides; s++) {
          const a = (s / sides) * Math.PI * 2 + rand() * 0.4;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Sharp branching ice fracture veins
      for (let i = 0; i < 42; i++) {
        let x = rand() * size;
        let y = rand() * size;
        let angle = rand() * Math.PI * 2;
        const steps = 4 + Math.floor(rand() * 5);

        ctx.strokeStyle = 'rgba(245,245,245,0.65)';
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < steps; s++) {
          const seg = 10 + rand() * 24;
          angle += (rand() - 0.5) * 0.9;
          x += Math.cos(angle) * seg;
          y += Math.sin(angle) * seg;
          ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Dark recessed fracture shadow alongside bright crystal ridge
        ctx.strokeStyle = 'rgba(30,30,30,0.45)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
  );
}

/**
 * Generates a tileable dragon/reptile overlapping scale bump texture with raised
 * dorsal ridges and deeply recessed scale seams.
 */
export function getDragonScaleBumpTexture(): THREE.CanvasTexture | null {
  return getOrCreateProceduralTexture(
    'dragon-scale-bump',
    256,
    THREE.NoColorSpace,
    3,
    3,
    (ctx, size) => {
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, size, size);

      const cols = 8;
      const rows = 10;
      const cellW = size / cols;
      const cellH = size / rows;

      for (let row = -1; row <= rows + 1; row++) {
        const offsetX = row % 2 === 0 ? 0 : cellW * 0.5;
        for (let col = -1; col <= cols + 1; col++) {
          const cx = col * cellW + offsetX;
          const cy = row * cellH;
          const rx = cellW * 0.54;
          const ry = cellH * 0.68;

          const grad = ctx.createRadialGradient(
            cx,
            cy - ry * 0.2,
            rx * 0.1,
            cx,
            cy,
            Math.max(rx, ry)
          );
          grad.addColorStop(0, '#f0f0f0');
          grad.addColorStop(0.65, '#969696');
          grad.addColorStop(1, '#1a1a1a');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, cy - ry);
          ctx.quadraticCurveTo(cx + rx, cy - ry * 0.15, cx, cy + ry);
          ctx.quadraticCurveTo(cx - rx, cy - ry * 0.15, cx, cy - ry);
          ctx.closePath();
          ctx.fill();

          // Dark scale border crease
          ctx.strokeStyle = 'rgba(12,12,12,0.85)';
          ctx.lineWidth = 2.0;
          ctx.stroke();

          // Central raised scale keel
          ctx.strokeStyle = 'rgba(250,250,250,0.45)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy - ry * 0.65);
          ctx.lineTo(cx, cy + ry * 0.55);
          ctx.stroke();
        }
      }
    }
  );
}

/**
 * Generates a tileable weathered desert sandstone bump texture with wind-carved
 * sedimentary strata, pitted erosion, and subtle stone fissures.
 */
export function getSandstoneBumpTexture(): THREE.CanvasTexture | null {
  return getOrCreateProceduralTexture(
    'sandstone-bump',
    256,
    THREE.NoColorSpace,
    2,
    2,
    (ctx, size) => {
      const rand = createSeededRandom(271828);
      const img = ctx.createImageData(size, size);
      const data = img.data;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * Math.PI * 2;
          const ny = (y / size) * Math.PI * 2;

          // Undulating horizontal sedimentary strata
          const warp = Math.sin(nx * 2 + Math.cos(ny)) * 0.35;
          const strata =
            Math.sin((ny * 6 + warp * 4)) * 0.45 +
            Math.sin((ny * 14 + nx * 1.0)) * 0.25 +
            Math.cos((ny * 3 - nx * 2)) * 0.2;

          // Fine wind-eroded sand grit
          const grit = (rand() - 0.5) * 0.45;
          const val = Math.min(
            255,
            Math.max(0, Math.floor(132 + strata * 58 + grit * 60))
          );

          const idx = (y * size + x) * 4;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      // Subtle weathered erosion pits and wind-carved grooves
      for (let i = 0; i < 95; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const w = 6 + rand() * 24;
        const h = 1.2 + rand() * 2.4;
        ctx.fillStyle =
          rand() > 0.4 ? 'rgba(35,35,35,0.28)' : 'rgba(225,225,225,0.2)';
        ctx.fillRect(x, y, w, h);
      }
    }
  );
}

// ============================================================================
// Reusable Sculpted Geometry Builders
// ============================================================================

/**
 * Builds a tapered, organically curved 3D horn along a CatmullRomCurve3 spline
 * with subtle growth ridges and a sharp tip.
 * Root starts at (0, 0, 0) and sweeps upward (+Y) and backward/outward.
 */
export function createCurvedHornGeometry(
  length = 0.8,
  baseRadius = 0.1,
  curl = 0.7
): THREE.BufferGeometry {
  const safeLen = Math.max(0.05, length);
  const safeRadius = Math.max(0.008, baseRadius);
  const c = curl;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(safeLen * 0.14 * c, safeLen * 0.34, -safeLen * 0.12 * c),
    new THREE.Vector3(safeLen * 0.24 * c, safeLen * 0.68, -safeLen * 0.38 * c),
    new THREE.Vector3(safeLen * 0.16 * c, safeLen * 0.94, -safeLen * 0.26 * c),
    new THREE.Vector3(safeLen * 0.05 * c, safeLen * 1.05, -safeLen * 0.02 * c),
  ]);

  const tubularSegments = 24;
  const radialSegments = 10;
  const geometry = new THREE.TubeGeometry(
    curve,
    tubularSegments,
    safeRadius,
    radialSegments,
    false
  );

  const pos = geometry.attributes.position;
  const ringVerts = radialSegments + 1;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, center);

    // Smooth taper to a sharp tip with subtle organic horn rings
    const taper = Math.pow(1 - u, 0.82);
    const ridge = 1 + Math.sin(u * Math.PI * 14) * 0.06 * (1 - u);
    const scale = Math.max(0.018, taper * ridge);

    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      vertex.fromBufferAttribute(pos, idx);
      vertex.sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(idx, vertex.x, vertex.y, vertex.z);
    }
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds an extruded, beveled jagged bat/dragon wing membrane with scalloped trailing
 * bays, an upper thumb claw, and sculpted aerodynamic camber + bone-strut ridges.
 * Wing root is at x = 0 and extends along +X up to `span`.
 */
export function createBatWingGeometry(
  span = 1.6,
  height = 1.0
): THREE.BufferGeometry {
  const s = Math.max(0.2, span);
  const h = Math.max(0.2, height);

  const shape = new THREE.Shape();
  // Start at shoulder joint (0, 0)
  shape.moveTo(0, 0);
  // Leading arm bone rising to wrist thumb claw
  shape.quadraticCurveTo(s * 0.22, h * 0.42, s * 0.44, h * 0.56);
  // Sharp upper thumb spur
  shape.lineTo(s * 0.48, h * 0.72);
  shape.lineTo(s * 0.53, h * 0.56);
  // Outer sweeping wingtip
  shape.quadraticCurveTo(s * 0.78, h * 0.52, s, h * 0.26);
  // Jagged scalloped trailing membrane bays (3 finger tips)
  shape.quadraticCurveTo(s * 0.82, h * 0.02, s * 0.74, -h * 0.34);
  shape.quadraticCurveTo(s * 0.62, -h * 0.14, s * 0.46, -h * 0.46);
  shape.quadraticCurveTo(s * 0.34, -h * 0.2, s * 0.18, -h * 0.42);
  shape.quadraticCurveTo(s * 0.08, -h * 0.24, 0, -h * 0.28);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.025, s * 0.025),
    bevelEnabled: true,
    bevelThickness: Math.max(0.015, s * 0.016),
    bevelSize: Math.max(0.012, s * 0.012),
    bevelSegments: 2,
    curveSegments: 10,
  });

  // Sculpt aerodynamic camber and raised leading-edge bone ridge
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = Math.min(1, Math.max(0, x / s));
    const camber = Math.sin(nx * Math.PI) * s * 0.11;
    // Slight sweep backward along outer wingtip
    const sweepBack = -nx * nx * s * 0.16;
    // Raised ridge along leading edge bone
    const leadingRidge = y > h * 0.22 ? 0.022 * s : 0;

    pos.setZ(i, z + camber + sweepBack + (z > 0 ? leadingRidge : -leadingRidge * 0.4));
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds an extruded, diamond-beveled fantasy serrated greatsword blade.
 * Base rests at y = 0 and blade extends along +Y up to `length`.
 */
export function createSerratedBladeGeometry(
  length = 1.2,
  width = 0.18
): THREE.BufferGeometry {
  const L = Math.max(0.2, length);
  const W = Math.max(0.04, width);
  const halfW = W * 0.5;

  const shape = new THREE.Shape();
  // Ricasso base
  shape.moveTo(-halfW * 0.62, 0);
  shape.lineTo(halfW * 0.62, 0);

  // Right serrated edge (wicked fantasy teeth climbing toward tip)
  shape.lineTo(halfW * 0.78, L * 0.14);
  shape.lineTo(halfW * 0.56, L * 0.2);
  shape.lineTo(halfW * 1.02, L * 0.34);
  shape.lineTo(halfW * 0.72, L * 0.42);
  shape.lineTo(halfW * 1.08, L * 0.58);
  shape.lineTo(halfW * 0.78, L * 0.66);
  shape.lineTo(halfW * 0.96, L * 0.8);
  // Sharp greatsword point
  shape.lineTo(0, L);

  // Left mirrored serrated edge
  shape.lineTo(-halfW * 0.96, L * 0.8);
  shape.lineTo(-halfW * 0.78, L * 0.66);
  shape.lineTo(-halfW * 1.08, L * 0.58);
  shape.lineTo(-halfW * 0.72, L * 0.42);
  shape.lineTo(-halfW * 1.02, L * 0.34);
  shape.lineTo(-halfW * 0.56, L * 0.2);
  shape.lineTo(-halfW * 0.78, L * 0.14);
  shape.closePath();

  const depth = Math.max(0.012, W * 0.11);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.max(0.012, W * 0.12),
    bevelSize: Math.max(0.01, W * 0.08),
    bevelSegments: 2,
    curveSegments: 6,
  });

  // Center blade thickness on Z = 0
  geometry.translate(0, 0, -depth * 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds an anatomical V-tapered armored breastplate using LatheGeometry
 * with sculpted sternum ridge, broad pectoral flare, and narrow waist.
 * Centered vertically from y = 0 (waist) to y = height (collar).
 */
export function createSculptedTorsoGeometry(
  width = 0.6,
  height = 0.65
): THREE.BufferGeometry {
  const halfW = Math.max(0.1, width * 0.5);
  const H = Math.max(0.2, height);

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(halfW * 0.56, 0.0),
    new THREE.Vector2(halfW * 0.64, H * 0.14),
    new THREE.Vector2(halfW * 0.74, H * 0.34),
    new THREE.Vector2(halfW * 0.94, H * 0.58),
    new THREE.Vector2(halfW * 1.04, H * 0.78),
    new THREE.Vector2(halfW * 0.92, H * 0.92),
    new THREE.Vector2(halfW * 0.58, H),
    new THREE.Vector2(halfW * 0.42, H),
  ];

  const geometry = new THREE.LatheGeometry(profile, 20);

  // Sculpt anatomical front-to-back proportion, pectoral ridge, and back taper
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const ny = Math.min(1, Math.max(0, y / H));
    const chestBand = Math.sin(ny * Math.PI);

    // Narrower depth (Z) than width (X), with heroic V-shaped sternum ridge on +Z
    let newZ = z * 0.72;
    if (z > 0) {
      const sternum = Math.max(0, 1 - Math.abs(x) / (halfW * 0.85));
      newZ += sternum * chestBand * halfW * 0.22;
    } else {
      // Slightly sculpted spine recess on back (-Z)
      const spine = Math.max(0, 1 - Math.abs(x) / (halfW * 0.45));
      newZ += spine * chestBand * halfW * 0.06;
    }

    pos.setZ(i, newZ);
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// ============================================================================
// Shared PBR Material Builders (Wired with Procedural Maps)
// ============================================================================

/**
 * Sleek forged/hammered metallic armor material (defaults to dark cobalt steel).
 */
export function createMetallicArmorMaterial(
  color: THREE.ColorRepresentation = 0x1b2a4a,
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const steelTex = getHammeredSteelTexture();
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.85,
    roughness: 0.28,
    bumpMap: steelTex ?? undefined,
    bumpScale: steelTex ? 0.032 : 0,
    roughnessMap: steelTex ?? undefined,
    ...options,
  });
}

/**
 * Luminous emissive core material for visors, runes, arcane crystals, and energy blades.
 */
export function createEmissiveCoreMaterial(
  color: THREE.ColorRepresentation = 0x38bdf8,
  intensity = 2.2,
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.16,
    metalness: 0.12,
    ...options,
  });
}

/**
 * Sculpted dark volcanic obsidian stone material with cracked rock bump detail.
 */
export function createObsidianMaterial(
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const magmaBump = getMagmaBumpTexture();
  return new THREE.MeshStandardMaterial({
    color: 0x12151f,
    metalness: 0.44,
    roughness: 0.36,
    bumpMap: magmaBump ?? undefined,
    bumpScale: magmaBump ? 0.055 : 0,
    ...options,
  });
}

/**
 * Translucent, frosted glacial ice crystal material with clearcoat, transmission,
 * and procedural ice-vein bump relief.
 */
export function createIceCrystalMaterial(
  color: THREE.ColorRepresentation = 0x7dd3fc,
  options: Partial<THREE.MeshPhysicalMaterialParameters> = {}
): THREE.MeshPhysicalMaterial {
  const iceTex = getIceVeinBumpTexture();
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.08,
    transmission: 0.52,
    thickness: 0.85,
    ior: 1.31,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    bumpMap: iceTex ?? undefined,
    bumpScale: iceTex ? 0.045 : 0,
    ...options,
  });
}

/**
 * Burnished, chased royal/desert gold material for filigree, trims, crowns, and gilded relics.
 */
export function createDesertGoldMaterial(
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const steelTex = getHammeredSteelTexture();
  return new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.14,
    metalness: 0.9,
    roughness: 0.24,
    bumpMap: steelTex ?? undefined,
    bumpScale: steelTex ? 0.022 : 0,
    roughnessMap: steelTex ?? undefined,
    ...options,
  });
}

/**
 * Molten volcanic magma material with cracked glowing emissive veins and basalt bump relief.
 */
export function createMagmaMaterial(
  intensity = 2.4,
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const { emissiveMap, bumpMap } = getMagmaCrackTextures();
  return new THREE.MeshStandardMaterial({
    color: 0x2a1410,
    emissive: 0xff4500,
    emissiveIntensity: intensity,
    emissiveMap: emissiveMap ?? undefined,
    bumpMap: bumpMap ?? undefined,
    bumpScale: bumpMap ? 0.08 : 0,
    roughness: 0.42,
    metalness: 0.14,
    ...options,
  });
}

/**
 * Sculpted dragon/reptile scale PBR material wired with procedural scale bump relief.
 */
export function createDragonScaleMaterial(
  color: THREE.ColorRepresentation = 0x3b1219,
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const scaleTex = getDragonScaleBumpTexture();
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.35,
    roughness: 0.38,
    bumpMap: scaleTex ?? undefined,
    bumpScale: scaleTex ? 0.075 : 0,
    ...options,
  });
}

/**
 * Weathered desert sandstone PBR material wired with wind-carved sedimentary bump relief.
 */
export function createSandstoneMaterial(
  color: THREE.ColorRepresentation = 0xc2955d,
  options: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  const sandstoneTex = getSandstoneBumpTexture();
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.08,
    roughness: 0.78,
    bumpMap: sandstoneTex ?? undefined,
    bumpScale: sandstoneTex ? 0.065 : 0,
    ...options,
  });
}

export interface LightingRigOptions {
  keyColor?: THREE.ColorRepresentation;
  rimColor?: THREE.ColorRepresentation;
  hemisphereSky?: THREE.ColorRepresentation;
  hemisphereGround?: THREE.ColorRepresentation;
  intensity?: number;
}

/**
 * Adds a balanced 3-point + hemisphere lighting rig to a scene for crisp PBR highlights.
 */
export function createStandardLightingRig(
  scene: THREE.Scene,
  options: LightingRigOptions = {}
): THREE.Group {
  const {
    keyColor = 0xffffff,
    rimColor = 0x38bdf8,
    hemisphereSky = 0xbae6fd,
    hemisphereGround = 0x1e1b4b,
    intensity = 1,
  } = options;

  const rig = new THREE.Group();
  rig.name = 'StandardLightingRig';

  const hemi = new THREE.HemisphereLight(
    hemisphereSky,
    hemisphereGround,
    0.75 * intensity
  );
  rig.add(hemi);

  const keyLight = new THREE.DirectionalLight(keyColor, 1.8 * intensity);
  keyLight.position.set(4, 7, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 25;
  keyLight.shadow.bias = -0.0005;
  rig.add(keyLight);

  const rimLight = new THREE.DirectionalLight(rimColor, 1.25 * intensity);
  rimLight.position.set(-4, 4, -5);
  rig.add(rimLight);

  const fillLight = new THREE.PointLight(0xf59e0b, 0.55 * intensity, 14);
  fillLight.position.set(-3, 2, 3);
  rig.add(fillLight);

  scene.add(rig);
  return rig;
}
