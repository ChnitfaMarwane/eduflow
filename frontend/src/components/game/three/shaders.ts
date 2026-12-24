import * as THREE from 'three';

// ============================================================================
// Shared GLSL Noise & Utility Chunks (WebGL1 & WebGL2 Compatible, 60fps Fast)
// ============================================================================

const GLSL_NOISE_HELPERS = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm3(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    value += amp * valueNoise(p);
    p = rot * p * 2.05 + vec2(13.7, 7.3);
    amp *= 0.5;
  }
  return value;
}
`;

// ============================================================================
// 1. 360° Volumetric Nebula / Aurora / Eclipse Sky Dome Shader
// ============================================================================

export interface SkyDomeShaderOptions {
  topColor?: THREE.ColorRepresentation;
  midColor?: THREE.ColorRepresentation;
  horizonColor?: THREE.ColorRepresentation;
  accentColor?: THREE.ColorRepresentation;
  eclipseStrength?: number;
  auroraStrength?: number;
  sunDirection?: THREE.Vector3;
}

/**
 * Creates a 360° inverted-sphere custom GLSL ShaderMaterial rendering:
 * - Multi-band atmospheric horizon/zenith sky gradient
 * - Dual-layer twinkling deep-space starfield
 * - Animated volumetric aurora ribbons & cosmic nebula wisps
 * - Glowing horizon sun & corona rays
 * - Swirling crimson-violet Abyssal Black Hole / Eclipse (when `uEclipseStrength > 0`)
 */
export function createSkyDomeShader(
  options: SkyDomeShaderOptions = {}
): THREE.ShaderMaterial {
  const {
    topColor = 0x040714,
    midColor = 0x0f1f44,
    horizonColor = 0x164e63,
    accentColor = 0x38bdf8,
    eclipseStrength = 0.0,
    auroraStrength = 0.85,
    sunDirection = new THREE.Vector3(0.0, 0.22, -0.975).normalize(),
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uTopColor: { value: new THREE.Color(topColor) },
      uMidColor: { value: new THREE.Color(midColor) },
      uHorizonColor: { value: new THREE.Color(horizonColor) },
      uAccentColor: { value: new THREE.Color(accentColor) },
      uEclipseStrength: { value: eclipseStrength },
      uAuroraStrength: { value: auroraStrength },
      uSunDirection: { value: sunDirection.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;

      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uAccentColor;
      uniform float uEclipseStrength;
      uniform float uAuroraStrength;
      uniform vec3 uSunDirection;

      varying vec3 vDirection;

      ${GLSL_NOISE_HELPERS}

      vec3 computeStars(vec3 dir, float time) {
        vec3 stars = vec3(0.0);

        // Layer 1: bright primary stars
        vec3 p1 = dir * 135.0;
        vec3 id1 = floor(p1);
        vec3 f1 = fract(p1) - 0.5;
        float h1 = hash31(id1);
        if (h1 > 0.968) {
          float dist = length(f1);
          float spark = smoothstep(0.24, 0.0, dist);
          float twinkle = 0.65 + 0.35 * sin(time * (2.2 + h1 * 4.5) + h1 * 90.0);
          vec3 tint = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.92, 0.78), fract(h1 * 31.7));
          stars += tint * spark * spark * twinkle * 1.45;
        }

        // Layer 2: dense fine star dust
        vec3 p2 = dir * 240.0;
        vec3 id2 = floor(p2);
        vec3 f2 = fract(p2) - 0.5;
        float h2 = hash31(id2 + 19.3);
        if (h2 > 0.962) {
          float dist = length(f2);
          float spark = smoothstep(0.28, 0.0, dist);
          float twinkle = 0.6 + 0.4 * sin(time * (3.1 + h2 * 5.0) + h2 * 140.0);
          stars += vec3(0.85, 0.93, 1.0) * spark * twinkle * 0.65;
        }

        return stars;
      }

      void main() {
        vec3 dir = normalize(vDirection);
        float y = dir.y;
        float eclipse = clamp(uEclipseStrength, 0.0, 1.0);
        float auroraAmt = max(0.0, uAuroraStrength);

        // 1. Rich multi-band sky dome gradient
        float upBand = clamp(y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.36, upBand));
        sky = mix(sky, uTopColor, smoothstep(0.26, 0.88, upBand));

        // Lower hemisphere deep abyssal reflection below horizon
        if (y < 0.0) {
          vec3 nadir = uTopColor * 0.45 + uMidColor * 0.2;
          sky = mix(uHorizonColor * 0.85, nadir, smoothstep(0.0, -0.45, y));
        }

        // Luminous horizon atmospheric band
        float horizonGlow = exp(-abs(y) * 9.5);
        sky += mix(uHorizonColor, uAccentColor, 0.42) * horizonGlow * 0.38;

        // 2. Volumetric cosmic nebula & drifting aurora ribbons
        float upperMask = smoothstep(-0.04, 0.24, y);
        vec2 domeUv = dir.xz / (max(y, 0.06) + 0.32);

        // Deep nebula clouds
        float neb1 = fbm3(domeUv * 1.35 + vec2(uTime * 0.018, -uTime * 0.012));
        float neb2 = fbm3(domeUv * 2.4 - vec2(uTime * 0.024, uTime * 0.015) + neb1 * 1.2);
        float nebulaDensity = smoothstep(0.38, 0.82, neb1 * 0.55 + neb2 * 0.45) * upperMask;
        vec3 nebulaTint = mix(uMidColor * 1.6, uAccentColor, 0.58);
        sky += nebulaTint * nebulaDensity * (0.28 + 0.16 * auroraAmt);

        // Flowing aurora curtains
        if (auroraAmt > 0.001) {
          vec2 aUv = domeUv * vec2(1.4, 0.85);
          float warp = fbm3(aUv * 1.6 + vec2(uTime * 0.06, -uTime * 0.04));
          float ribbonA = sin(aUv.x * 3.2 + warp * 5.2 + uTime * 0.32);
          float ribbonB = sin(aUv.x * 2.1 - aUv.y * 1.8 + warp * 4.4 - uTime * 0.24);
          float curtainA = pow(max(0.0001, 1.0 - abs(ribbonA)), 3.2);
          float curtainB = pow(max(0.0001, 1.0 - abs(ribbonB)), 3.6);
          float verticalFade = smoothstep(0.04, 0.34, y) * (1.0 - smoothstep(0.58, 0.96, y));

          vec3 auroraSecondary = vec3(
            uAccentColor.b * 0.85 + 0.15,
            uAccentColor.r * 0.55 + 0.35,
            uAccentColor.g * 0.9 + 0.2
          );
          vec3 auroraCol = mix(uAccentColor, auroraSecondary, smoothstep(0.15, 0.72, y + warp * 0.25));
          float auroraVal = (curtainA * 0.72 + curtainB * 0.55) * verticalFade;
          sky += auroraCol * auroraVal * auroraAmt * 0.92;
        }

        // 3. Twinkling deep-space stars (strongest at upper altitudes)
        float starMask = smoothstep(-0.02, 0.26, y) * (1.0 - horizonGlow * 0.65);
        vec3 stars = computeStars(dir, uTime) * starMask;

        // 4. Celestial focal body: Sun Corona -> Abyssal Black Hole / Eclipse
        vec3 sunDir = normalize(uSunDirection);
        vec3 upRef = abs(sunDir.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 tangent = normalize(cross(upRef, sunDir));
        vec3 bitangent = cross(sunDir, tangent);

        float cosAngle = dot(dir, sunDir);
        vec2 planePos = vec2(dot(dir, tangent), dot(dir, bitangent));
        float r = length(planePos);
        float theta = atan(planePos.y, planePos.x + 0.00001);

        // Glowing horizon sun & corona (dimmed smoothly as eclipse takes over)
        float sunVis = (1.0 - eclipse * 0.88) * step(0.0, cosAngle);
        if (sunVis > 0.001) {
          float sunDisc = smoothstep(0.095, 0.032, r);
          float innerCorona = exp(-r * 8.5);
          float outerHalo = exp(-r * 2.8);
          float rays = 0.75 + 0.25 * sin(theta * 10.0 + uTime * 0.45) * sin(theta * 6.0 - uTime * 0.28);
          vec3 sunCoreCol = mix(vec3(1.0, 0.96, 0.86), uAccentColor, 0.25);
          vec3 coronaCol = mix(uHorizonColor * 1.4 + vec3(0.35, 0.22, 0.1), uAccentColor, 0.4);
          sky += (sunCoreCol * sunDisc * 1.85 + coronaCol * innerCorona * 0.85 * rays + coronaCol * outerHalo * 0.26) * sunVis;
        }

        // Add stars before black hole event horizon occlusion
        sky += stars;

        // 5. Swirling Crimson-Violet Abyssal Black Hole / Eclipse
        if (eclipse > 0.001 && cosAngle > -0.15) {
          // Subtle crimson-violet void atmospheric wash
          float voidWash = exp(-r * 2.2) * eclipse;
          sky += vec3(0.42, 0.05, 0.32) * voidWash * 0.45;

          // Swirling accretion vortex filaments around the event horizon
          float swirlAngle = theta + 3.4 / (r + 0.14) - uTime * 1.15;
          vec2 swirlUv = vec2(cos(swirlAngle), sin(swirlAngle)) * (2.6 * r + 0.4);
          float vortexNoise = fbm3(swirlUv + vec2(uTime * 0.35, -uTime * 0.25));
          float spiralArms = 0.5 + 0.5 * sin(theta * 4.0 + 7.5 / (r + 0.22) - uTime * 1.65);

          float accretionEnvelope = exp(-abs(r - 0.22) * 8.2) * smoothstep(0.11, 0.165, r);
          vec3 crimson = vec3(0.96, 0.12, 0.32);
          vec3 violet = vec3(0.54, 0.18, 0.96);
          vec3 hotCore = vec3(1.0, 0.76, 0.55);

          vec3 vortexCol = mix(violet, crimson, clamp(vortexNoise * 1.25, 0.0, 1.0));
          vortexCol = mix(vortexCol, hotCore, smoothstep(0.68, 0.98, vortexNoise * spiralArms));

          // Tilted relativistic equatorial accretion disk
          vec2 diskPos = vec2(
            planePos.x * 0.94 + planePos.y * 0.34,
            (-planePos.x * 0.34 + planePos.y * 0.94) * 3.9
          );
          float diskR = length(diskPos);
          float diskBand = exp(-abs(diskR - 0.24) * 14.0) * smoothstep(0.12, 0.18, diskR);
          float doppler = 0.75 + 0.45 * smoothstep(-0.25, 0.25, diskPos.x);
          vec3 diskCol = mix(crimson, hotCore, 0.48) * diskBand * doppler * (0.7 + 0.5 * vortexNoise);

          // Razor-sharp glowing photon ring hugging the black hole rim
          float photonRing = exp(-abs(r - 0.142) * 58.0);
          vec3 ringCol = mix(crimson, vec3(1.0, 0.9, 0.95), 0.58) * photonRing * 2.15;

          // Pitch-black gravitational singularity core
          float eventHorizon = smoothstep(0.146, 0.118, r);
          sky = mix(sky, vec3(0.008, 0.004, 0.018), eventHorizon * eclipse);

          // Composite glowing eclipse layers
          sky += (vortexCol * accretionEnvelope * (0.75 + 0.95 * spiralArms * vortexNoise) * 1.45
               + diskCol * 1.15
               + ringCol) * eclipse;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
}

// ============================================================================
// 2. Infinite Animated Liquid-Energy / Cloud-Sea Plane Shader
// ============================================================================

export interface EnergySeaShaderOptions {
  colorA?: THREE.ColorRepresentation;
  colorB?: THREE.ColorRepresentation;
  glowColor?: THREE.ColorRepresentation;
  opacity?: number;
  waveHeight?: number;
}

/**
 * Creates a seamless infinite-feeling animated liquid-energy / glowing cloud-sea
 * ShaderMaterial for placement beneath floating islands:
 * - Procedural multi-wave vertex swells (damped cleanly to zero at outer rim)
 * - Layered glowing caustic veins & arcane energy grid shimmer
 * - Soft radial horizon alpha fade (zero hard plane edges!)
 */
export function createEnergySeaShader(
  options: EnergySeaShaderOptions = {}
): THREE.ShaderMaterial {
  const {
    colorA = 0x051126,
    colorB = 0x0d3659,
    glowColor = 0x38bdf8,
    opacity = 0.92,
    waveHeight = 0.45,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uGlowColor: { value: new THREE.Color(glowColor) },
      uOpacity: { value: opacity },
      uWaveHeight: { value: waveHeight },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveHeight;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vElevation;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);

        float radial = length(uv - vec2(0.5)) * 2.0;
        float rimDamp = 1.0 - smoothstep(0.55, 0.95, radial);

        float waveA = sin(worldPos.x * 0.14 + uTime * 1.15) * cos(worldPos.z * 0.12 - uTime * 0.85);
        float waveB = sin((worldPos.x * 0.08 - worldPos.z * 0.11) + uTime * 1.55) * 0.55;
        float waveC = cos((worldPos.x * 0.22 + worldPos.z * 0.19) - uTime * 1.9) * 0.25;
        float elevation = (waveA + waveB + waveC) * uWaveHeight * rimDamp;

        worldPos.y += elevation;
        vWorldPos = worldPos.xyz;
        vElevation = elevation;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uGlowColor;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vElevation;

      ${GLSL_NOISE_HELPERS}

      void main() {
        // Soft radial fade guarantees zero visible square plane edges
        float radial = length(vUv - vec2(0.5)) * 2.0;
        float edgeFade = 1.0 - smoothstep(0.42, 0.96, radial);
        if (edgeFade <= 0.002) {
          discard;
        }

        vec2 p = vWorldPos.xz * 0.085;

        // Layered drifting liquid-cloud noise
        float n1 = fbm3(p + vec2(uTime * 0.08, -uTime * 0.06));
        float n2 = fbm3(p * 1.85 - vec2(uTime * 0.11, uTime * 0.09) + n1 * 1.15);
        float cloudMix = clamp(n1 * 0.5 + n2 * 0.5 + vElevation * 0.22, 0.0, 1.0);

        // Glowing liquid caustic veins (dual-ridge interference)
        float ridge1 = 1.0 - abs(sin(p.x * 2.8 + n1 * 4.5 + uTime * 0.75) * cos(p.y * 2.5 - n2 * 4.0 - uTime * 0.55));
        float caustics = pow(clamp(ridge1, 0.0001, 1.0), 5.5);

        // Subtle animated arcane energy grid shimmering beneath the waves
        vec2 gridCoord = abs(fract(vWorldPos.xz * 0.16 - 0.5) - 0.5) / 0.5;
        float gridLine = 1.0 - smoothstep(0.0, 0.085, min(gridCoord.x, gridCoord.y));
        float gridPulse = 0.45 + 0.55 * sin(vWorldPos.z * 0.15 - uTime * 1.8 + n1 * 3.0);
        float arcaneGrid = gridLine * gridPulse * (0.28 + 0.55 * smoothstep(0.35, 0.85, n2));

        // Grazing Fresnel horizon shimmer
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 approxNormal = normalize(vec3(
          (n1 - 0.5) * 0.35,
          1.0,
          (n2 - 0.5) * 0.35
        ));
        float fresnel = pow(clamp(1.0 - max(dot(approxNormal, viewDir), 0.0), 0.0001, 1.0), 2.8);

        // Combine liquid base, caustic veins, arcane grid & Fresnel mist glow
        vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.18, 0.86, cloudMix));
        vec3 color = baseCol;
        color += uGlowColor * caustics * 0.88;
        color += uGlowColor * arcaneGrid * 0.55;
        color += mix(uColorB, uGlowColor, 0.65) * fresnel * 0.65;
        color += vec3(1.0) * (caustics * caustics) * 0.35;

        // Smooth edge feathering into atmospheric horizon
        float alpha = edgeFade * uOpacity * (0.76 + 0.24 * fresnel);
        gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

// ============================================================================
// 3. Additive Fresnel Rim-Glow Aura Shader
// ============================================================================

/**
 * Creates an additive Fresnel rim-glow ShaderMaterial (`pow(1 - abs(dot(N, V)), 2.5)`)
 * for glowing energy shields, boss dark-matter halos, runic blade edges, and shockwave rings.
 */
export function createFresnelAuraMaterial(
  color: THREE.ColorRepresentation,
  intensity = 1.6
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uFresnelPower: { value: 2.5 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uFresnelPower;

      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 n = normalize(vViewNormal);
        vec3 v = normalize(vViewDir);

        float ndotv = abs(dot(n, v));
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), uFresnelPower);

        // Subtle flowing arcane energy shimmer along surface
        float scan = 0.86 + 0.14 * sin(vLocalPos.y * 12.0 - uTime * 4.5 + vLocalPos.x * 5.0);
        float energy = fresnel * scan;

        // White-hot outer rim highlight over rich colored aura
        vec3 hotColor = mix(uColor, vec3(1.0, 0.99, 1.0), fresnel * 0.42);
        vec3 finalColor = hotColor * energy * uIntensity;
        float alpha = clamp(energy * uOpacity, 0.0, 1.0);

        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// ============================================================================
// 4. Animated Crescent Energy Slash Wave Shader
// ============================================================================

export interface SlashWaveMaterialOptions {
  opacity?: number;
  intensity?: number;
}

/**
 * Creates an animated crescent energy slash ShaderMaterial with a razor-bright
 * white-hot cutting core, wispy speed-line streaks, and smoothly fading energy trail.
 * Designed for crescent arc ribbon meshes where `uv.x` runs along the arc (0 -> 1)
 * and `uv.y` runs radially from inner edge (0) to outer blade edge (1).
 */
export function createSlashWaveMaterial(
  color: THREE.ColorRepresentation,
  options: SlashWaveMaterialOptions = {}
): THREE.ShaderMaterial {
  const { opacity = 1.0, intensity = 2.2 } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0.0 },
      uProgress: { value: 0.5 },
      uOpacity: { value: opacity },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uIntensity;

      varying vec2 vUv;

      ${GLSL_NOISE_HELPERS}

      void main() {
        // Taper gracefully at both tips of the crescent arc (uv.x: 0 -> 1)
        float head = 1.0 - smoothstep(0.86, 1.0, vUv.x);
        float tailFade = smoothstep(0.0, 0.62, vUv.x);
        float arcEnvelope = pow(max(0.0001, tailFade), 1.35) * head;

        // Animated sweeping wave front along the arc
        float sweepCenter = clamp(uProgress, 0.0, 1.0);
        float sweepDelta = (vUv.x - (0.35 + sweepCenter * 0.55)) * 2.6;
        float sweepBoost = 0.62 + 0.55 * exp(-(sweepDelta * sweepDelta));

        // Wispy flowing speed-line streaks along the blade wake
        float streakNoise = valueNoise(vec2(vUv.x * 7.5 - uTime * 7.5, vUv.y * 16.0));
        float fineStreak = valueNoise(vec2(vUv.x * 16.0 - uTime * 12.0, vUv.y * 28.0));
        float streaks = 0.65 + 0.55 * streakNoise + 0.25 * fineStreak;

        // Radial profile (uv.y: 0 = soft inner wake, 1 = outer cutting tip)
        float innerSoft = smoothstep(0.0, 0.35, vUv.y);
        float outerSoft = 1.0 - smoothstep(0.92, 1.0, vUv.y);
        float bodyGlow = innerSoft * outerSoft * pow(max(0.0001, vUv.y), 1.15);

        // Razor-sharp white-hot cutting core near outer edge
        float coreDelta = (vUv.y - 0.84) * 8.5;
        float coreLine = exp(-(coreDelta * coreDelta)) * smoothstep(0.14, 0.72, vUv.x) * head;

        float totalMask = clamp((bodyGlow * streaks * 0.85 + coreLine * 1.25) * arcEnvelope * sweepBoost, 0.0, 1.5);
        vec3 col = mix(uColor, vec3(1.0, 0.99, 1.0), clamp(coreLine * 0.92 + bodyGlow * 0.22, 0.0, 1.0));
        vec3 finalCol = col * totalMask * uIntensity;
        float alpha = clamp(totalMask * uOpacity, 0.0, 1.0);

        if (alpha <= 0.003) {
          discard;
        }

        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
