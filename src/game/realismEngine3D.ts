import * as THREE from 'three';
import { audioEngine } from './audio';

export interface CoopHeistVaultDef {
  id: 'pizzeria_vault' | 'bank_vault' | 'hotel_vault';
  name: string;
  x: number;
  z: number;
  payout: number;
  accentColor: string;
}

export const COOP_HEIST_VAULTS: CoopHeistVaultDef[] = [
  {
    id: 'pizzeria_vault',
    name: "Freddy's Backoffice Vault",
    x: -64,
    z: -70,
    payout: 420,
    accentColor: '#f59e0b',
  },
  {
    id: 'bank_vault',
    name: 'Faz-National Bank Vault',
    x: 24,
    z: 71,
    payout: 550,
    accentColor: '#22c55e',
  },
  {
    id: 'hotel_vault',
    name: 'Grand Hotel Treasury Safe',
    x: 151,
    z: 66,
    payout: 480,
    accentColor: '#fbbf24',
  },
];

export const HEIST_EXTRACTION_SPOT = {
  id: 'heist_extract',
  name: 'South Highway Getaway Van',
  x: 0,
  z: 118,
};

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Avoid placing trees/rocks/grass over roads or landmark building pads. */
function isClearNatureSpot(x: number, z: number): boolean {
  // Roads
  if (Math.abs(z) < 11 || Math.abs(x) < 11) return false;
  if (z > -110 && z < -94) return false;
  if (z > 90 && z < 106) return false;
  if (x > -110 && x < -94) return false;
  if (x > 84 && x < 106) return false;
  if (z > -250 && z < -232) return false;
  if (z > 222 && z < 240) return false;
  if (x > -250 && x < -232) return false;
  if (x > 222 && x < 240) return false;

  // Inner town core (buildings & plazas)
  if (Math.abs(x) < 92 && Math.abs(z) < 92) return false;
  // Grand Hotel + Courtyard
  if (x > 118 && x < 206 && z > 24 && z < 126) return false;
  // Faz-Gear Shop
  if (x > 136 && x < 194 && z > -92 && z < -36) return false;
  // Dream House Estate
  if (x > -196 && x < -128 && z > 36 && z < 90) return false;
  // Route 87 Cafe
  if (x > -205 && x < -144 && z > -94 && z < -36) return false;
  // Whispering Lake water body
  if (x > -226 && x < -130 && z > 132 && z < 226) return false;
  // Roller Coaster Pier
  if (x > 96 && x < 168 && z > 106 && z < 185) return false;
  return true;
}

/** Soft radial glow canvas texture for streetlamp pools, fog banks, and contact shadows. */
function makeRadialGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor = 'rgba(0,0,0,0)'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural Grass + Soil Albedo and Bump textures so open ground reads like real turf instead of flat green plastic.
 */
export function makeGrassTerrainPbr(maxAniso: number) {
  const rand = seededRand(7741);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#0e1b11';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 1 + rand() * 2.5;
    const h = 3 + rand() * 7;
    const tone = rand();
    if (tone < 0.24) {
      ctx.fillStyle = 'rgba(38, 72, 36, 0.4)';
      bctx.fillStyle = '#bdbdbd';
    } else if (tone < 0.56) {
      ctx.fillStyle = 'rgba(20, 48, 24, 0.4)';
      bctx.fillStyle = '#9c9c9c';
    } else if (tone < 0.84) {
      ctx.fillStyle = 'rgba(11, 24, 14, 0.42)';
      bctx.fillStyle = '#5c5c5c';
    } else {
      ctx.fillStyle = 'rgba(54, 42, 26, 0.28)';
      bctx.fillStyle = '#484848';
    }
    ctx.fillRect(x, y, w, h);
    bctx.fillRect(x, y, w, h);
  }

  // Subtle clover/moisture patches so repetition vanishes from high altitude
  for (let i = 0; i < 28; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rad = 18 + rand() * 38;
    const grd = ctx.createRadialGradient(px, py, 2, px, py, rad);
    grd.addColorStop(0, rand() > 0.4 ? 'rgba(26,56,28,0.22)' : 'rgba(42,32,20,0.18)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(72, 72);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(72, 72);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

/**
 * Illuminated architectural window grid facade texture for skyline office blocks & distant towers.
 */
export function makeBuildingFacadeTexture(
  wallHex: string,
  warmHex: string,
  coolHex: string,
  maxAniso: number
) {
  const rand = seededRand(5150);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const e = document.createElement('canvas');
  e.width = 512;
  e.height = 512;
  const ectx = e.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  // Subtle architectural concrete seams & grime gradients
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 512, 3);
  }
  const bottomGrime = ctx.createLinearGradient(0, 420, 0, 512);
  bottomGrime.addColorStop(0, 'rgba(0,0,0,0)');
  bottomGrime.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = bottomGrime;
  ctx.fillRect(0, 420, 512, 92);

  const cols = 8;
  const rows = 8;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 10;
      const wy = r * rh + 12;
      const ww = cw - 20;
      const wh = rh - 24;

      // Dark metallic window frame
      ctx.fillStyle = '#090d16';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      const litRoll = rand();
      if (litRoll > 0.62) {
        const wGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        const eGrad = ectx.createLinearGradient(wx, wy, wx, wy + wh);
        if (litRoll > 0.84) {
          wGrad.addColorStop(0, warmHex);
          wGrad.addColorStop(1, '#78350f');
          eGrad.addColorStop(0, warmHex);
          eGrad.addColorStop(1, '#78350f');
        } else {
          wGrad.addColorStop(0, coolHex);
          wGrad.addColorStop(1, '#1e3a5f');
          eGrad.addColorStop(0, coolHex);
          eGrad.addColorStop(1, '#1e3a5f');
        }
        ctx.fillStyle = wGrad;
        ctx.fillRect(wx, wy, ww, wh);
        ectx.fillStyle = eGrad;
        ectx.fillRect(wx, wy, ww, wh);
        // Subtle blind slats
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ectx.fillStyle = 'rgba(0,0,0,0.3)';
        for (let b = 0; b < 3; b++) {
          ctx.fillRect(wx, wy + b * 7, ww, 2);
          ectx.fillRect(wx, wy + b * 7, ww, 2);
        }
      } else {
        // Dark reflective glass gradient
        const gGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gGrad.addColorStop(0, '#10192b');
        gGrad.addColorStop(0.5, '#070b14');
        gGrad.addColorStop(1, '#1b2842');
        ctx.fillStyle = gGrad;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Mullion crossbars
      ctx.fillStyle = 'rgba(10,14,22,0.75)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + wh * 0.52 - 1, ww, 2);
      ectx.fillStyle = '#000000';
      ectx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      ectx.fillRect(wx, wy + wh * 0.52 - 1, ww, 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAniso;

  return { map, emissiveMap };
}

/**
 * Procedural 3D held items attached to remote players' right hand or head (Freddy mask).
 */
export function buildHeldItemMesh(
  itemId: string,
  withSpotLight = false
): {
  group: THREE.Group;
  spotLight: THREE.SpotLight | null;
  target: THREE.Object3D | null;
  beamMesh: THREE.Mesh | null;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const g = <T extends THREE.BufferGeometry>(x: T) => {
    geos.push(x);
    return x;
  };
  const m = <T extends THREE.Material>(x: T) => {
    mats.push(x);
    return x;
  };

  let spotLight: THREE.SpotLight | null = null;
  let target: THREE.Object3D | null = null;
  let beamMesh: THREE.Mesh | null = null;

  if (itemId === 'flashlight' || itemId === 'flashlight_pack') {
    const body = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.055, 0.045, 0.34, 10)),
      m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.85 }))
    );
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.085, 0.058, 0.1, 12)),
      m(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 }))
    );
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.19;
    const lens = new THREE.Mesh(
      g(new THREE.CircleGeometry(0.075, 12)),
      m(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }))
    );
    lens.rotation.y = Math.PI;
    lens.position.z = -0.245;
    group.add(body, head, lens);

    beamMesh = new THREE.Mesh(
      g(new THREE.ConeGeometry(1.15, 5.2, 14, 1, true)),
      m(
        new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.09,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      )
    );
    beamMesh.rotation.x = Math.PI / 2;
    beamMesh.position.z = -2.85;
    group.add(beamMesh);

    if (withSpotLight) {
      spotLight = new THREE.SpotLight(0xfffbeb, 38, 22, Math.PI / 5.2, 0.52, 1.35);
      spotLight.position.set(0, 0, -0.25);
      target = new THREE.Object3D();
      target.position.set(0, -0.15, -10);
      group.add(target, spotLight);
      spotLight.target = target;
    }
  } else if (itemId === 'knife') {
    const grip = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.05, 0.06, 0.18)),
      m(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 }))
    );
    const guard = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.14, 0.03, 0.03)),
      m(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 }))
    );
    guard.position.z = -0.09;
    const blade = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.02, 0.07, 0.34)),
      m(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 }))
    );
    blade.position.z = -0.27;
    group.add(grip, guard, blade);
  } else if (itemId === 'pizza' || itemId === 'food_pizza') {
    const box = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.42, 0.07, 0.42)),
      m(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }))
    );
    const stripe = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.36, 0.075, 0.12)),
      m(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75 }))
    );
    group.add(box, stripe);
  } else if (itemId === 'soda' || itemId === 'coffee') {
    const can = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 12)),
      m(
        new THREE.MeshStandardMaterial({
          color: itemId === 'coffee' ? 0x78350f : 0xef4444,
          metalness: itemId === 'coffee' ? 0.15 : 0.65,
          roughness: 0.35,
        })
      )
    );
    const rim = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.068, 0.068, 0.025, 12)),
      m(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }))
    );
    rim.position.y = 0.105;
    group.add(can, rim);
  } else if (itemId === 'wrench') {
    const shaft = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.045, 0.03, 0.42)),
      m(new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 }))
    );
    shaft.position.z = -0.14;
    const jaw = new THREE.Mesh(
      g(new THREE.TorusGeometry(0.075, 0.025, 6, 12, Math.PI * 1.35)),
      m(new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.2 }))
    );
    jaw.rotation.x = Math.PI / 2;
    jaw.position.z = -0.36;
    group.add(shaft, jaw);
  } else if (itemId === 'medkit') {
    const caseMesh = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.3, 0.22, 0.14)),
      m(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }))
    );
    const crossH = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.14, 0.045, 0.15)),
      m(new THREE.MeshBasicMaterial({ color: 0xef4444 }))
    );
    const crossV = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.045, 0.14, 0.15)),
      m(new THREE.MeshBasicMaterial({ color: 0xef4444 }))
    );
    group.add(caseMesh, crossH, crossV);
  } else if (itemId === 'mask') {
    const head = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.58, 0.56, 0.56)),
      m(new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.72 }))
    );
    const muzzle = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.38, 0.2, 0.14)),
      m(new THREE.MeshStandardMaterial({ color: 0xb07c4f, roughness: 0.75 }))
    );
    muzzle.position.set(0, -0.1, -0.3);
    const nose = new THREE.Mesh(
      g(new THREE.BoxGeometry(0.14, 0.09, 0.08)),
      m(new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.35 }))
    );
    nose.position.set(0, -0.02, -0.37);
    const hatBrim = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 12)),
      m(new THREE.MeshStandardMaterial({ color: 0x111827 }))
    );
    hatBrim.position.y = 0.3;
    const hatTop = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.15, 0.17, 0.22, 12)),
      m(new THREE.MeshStandardMaterial({ color: 0x111827 }))
    );
    hatTop.position.y = 0.42;
    group.add(head, muzzle, nose, hatBrim, hatTop);
  } else if (itemId === 'fuse') {
    const tube = new THREE.Mesh(
      g(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10)),
      m(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45 }))
    );
    group.add(tube);
  }

  return {
    group,
    spotLight,
    target,
    beamMesh,
    dispose: () => {
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
    },
  };
}

export interface RealismEngineHandle {
  group: THREE.Group;
  update: (opts: {
    dt: number;
    time: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    weather: 'clear' | 'rain' | 'storm' | 'outage';
    timeMode: 'auto' | 'day' | 'sunset' | 'midnight';
  }) => void;
  setHeistBeacon: (
    active: boolean,
    x: number,
    z: number,
    colorHex?: number,
    extractActive?: boolean
  ) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _fogDay = new THREE.Color(0x6e9ed1);
const _fogSunset = new THREE.Color(0x5a3040);
const _fogNight = new THREE.Color(0x091324);
const _fogStorm = new THREE.Color(0x0b1320);
const _fogOutage = new THREE.Color(0x04060b);
const _targetFogColor = new THREE.Color();

/**
 * Next-Gen Outdoor & Indoor Atmosphere Realism Engine:
 * - Procedural GLSL Sky Dome (twinkling starfield, cratered Moon + Mie halo, Sun + golden scattering, silver-lined volumetric clouds, storm lightning)
 * - 2-Layer Distant Mountain Ridges beyond the playable frontier (zero floating box world)
 * - 200+ Instanced Multi-Tier Pine Forest Groves, 80 Instanced Mossy Boulders, 260 Instanced Grass/Shrub Tufts
 * - Warm Sodium-Vapor Streetlamp Ground Glow Pools + Circling Moth/Firefly Particles
 * - Drifting Low Ground Mist Fog Banks around Lake & Forest Edges
 * - Diagonal Falling Rain Streak Curtain + Ground Splashes + Storm Lightning Flash & Thunder
 * - Reflective Wet Rain Puddles + Co-op Vault Heist Sky Beam & Extraction Beacon
 */
export function createRealismEngine3D(
  scene: THREE.Scene,
  options: { outdoor: boolean; isSoftwareGl: boolean; maxAniso: number }
): RealismEngineHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T) => {
    texs.push(t);
    return t;
  };

  let skyUniforms: {
    uTime: { value: number };
    uDayMix: { value: number };
    uSunsetMix: { value: number };
    uStormMix: { value: number };
    uOutageMix: { value: number };
    uFlash: { value: number };
  } | null = null;
  let skyDome: THREE.Mesh | null = null;
  let lightningLight: THREE.DirectionalLight | null = null;
  let lightningCooldown = 5.5;
  let lightningFlash = 0;

  const puddleMats: THREE.MeshStandardMaterial[] = [];
  const lampPoolMats: THREE.MeshBasicMaterial[] = [];
  const fogBankMeshes: { mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }[] = [];

  let rainLines: THREE.LineSegments | null = null;
  const RAIN_COUNT = options.outdoor ? (options.isSoftwareGl ? 180 : 420) : 0;

  // Co-op Heist Beacon + Extraction Beacon
  let heistBeaconGroup: THREE.Group | null = null;
  let heistRingMat: THREE.MeshBasicMaterial | null = null;
  let heistBeamMat: THREE.MeshBasicMaterial | null = null;
  let extractBeaconGroup: THREE.Group | null = null;

  if (options.outdoor) {
    // 1. Next-Gen Procedural GLSL Atmospheric Sky Dome
    skyUniforms = {
      uTime: { value: 0 },
      uDayMix: { value: 0 },
      uSunsetMix: { value: 0 },
      uStormMix: { value: 0 },
      uOutageMix: { value: 0 },
      uFlash: { value: 0 },
    };

    const skyMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uDayMix;
          uniform float uSunsetMix;
          uniform float uStormMix;
          uniform float uOutageMix;
          uniform float uFlash;
          varying vec3 vWorldDir;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          float fbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 5; i++) {
              v += a * noise(p);
              p = p * 2.04 + vec2(1.7, 9.2);
              a *= 0.48;
            }
            return v;
          }

          void main() {
            vec3 d = normalize(vWorldDir);
            float h = clamp(d.y, 0.0, 1.0);

            // Base atmospheric gradient per time of day
            vec3 nightZenith = vec3(0.014, 0.026, 0.072);
            vec3 nightHoriz = vec3(0.06, 0.11, 0.21);

            vec3 sunsetZenith = vec3(0.11, 0.07, 0.24);
            vec3 sunsetHoriz = vec3(0.68, 0.26, 0.21);

            vec3 dayZenith = vec3(0.10, 0.32, 0.68);
            vec3 dayHoriz = vec3(0.49, 0.71, 0.92);

            vec3 zenith = mix(nightZenith, sunsetZenith, uSunsetMix);
            zenith = mix(zenith, dayZenith, uDayMix);
            vec3 horiz = mix(nightHoriz, sunsetHoriz, uSunsetMix);
            horiz = mix(horiz, dayHoriz, uDayMix);

            vec3 col = mix(horiz, zenith, pow(h, 0.48));

            // Atmospheric horizon scattering band
            float glowBand = exp(-abs(d.y) * 8.5);
            col += vec3(0.32, 0.14, 0.06) * uSunsetMix * glowBand;
            col += vec3(0.06, 0.11, 0.19) * (1.0 - uDayMix) * glowBand;

            // Crisp twinkling procedural starfield at night
            float nightVis = clamp(1.0 - uDayMix * 1.1 - uSunsetMix * 0.65 - uStormMix * 0.85, 0.0, 1.0);
            if (d.y > 0.04 && nightVis > 0.01) {
              vec2 starGrid = floor((d.xz / (d.y + 0.35)) * 185.0);
              vec2 starLocal = fract((d.xz / (d.y + 0.35)) * 185.0) - 0.5;
              float sr = hash21(starGrid);
              if (sr > 0.986) {
                float twinkle = 0.6 + 0.4 * sin(uTime * (2.0 + sr * 5.0) + sr * 80.0);
                float spot = exp(-dot(starLocal, starLocal) * 28.0);
                vec3 starCol = mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 0.92, 0.78), fract(sr * 37.0));
                col += starCol * spot * twinkle * nightVis * smoothstep(0.04, 0.25, d.y) * 1.35;
              }
            }

            // Moon disc with maria craters + corona halo
            vec3 moonDir = normalize(vec3(0.40, 0.42, -0.81));
            float mDot = max(dot(d, moonDir), 0.0);
            float moonMask = (1.0 - uDayMix * 0.85) * (1.0 - uStormMix * 0.78);
            col += vec3(0.38, 0.50, 0.82) * pow(mDot, 18.0) * 0.42 * moonMask;
            if (mDot > 0.9986 && moonMask > 0.05) {
              float limb = smoothstep(0.9986, 0.9991, mDot);
              float crater = fbm(d.xy * 110.0);
              vec3 moonSurf = mix(vec3(0.68, 0.74, 0.86), vec3(0.97, 0.98, 1.0), crater);
              col = mix(col, moonSurf, limb * moonMask);
            }

            // Sun disc + golden Mie glare during Day / Sunset
            vec3 sunDir = normalize(vec3(-0.52, mix(0.38, 0.14, uSunsetMix), -0.78));
            float sDot = max(dot(d, sunDir), 0.0);
            float sunMask = clamp(uDayMix + uSunsetMix, 0.0, 1.0) * (1.0 - uStormMix * 0.72);
            vec3 sunTint = mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.46, 0.18), uSunsetMix);
            col += sunTint * pow(sDot, 10.0) * 0.36 * sunMask;
            col += sunTint * smoothstep(0.9985, 0.9994, sDot) * 1.9 * sunMask;

            // Multi-octave volumetric clouds with directional backlit silver lining
            if (d.y > 0.02) {
              vec2 cloudUv = d.xz / (d.y + 0.18) * 1.45 + vec2(uTime * 0.011, uTime * 0.0045);
              float c = fbm(cloudUv);
              float cLight = fbm(cloudUv + normalize(moonDir.xz + 0.001) * 0.09);
              float rim = clamp((c - cLight) * 2.4 + 0.35, 0.0, 1.0);
              float cloudMask = smoothstep(0.45 - uStormMix * 0.18, 0.78, c) * smoothstep(0.02, 0.22, d.y);

              vec3 baseCloud = mix(vec3(0.10, 0.14, 0.24), vec3(0.84, 0.89, 0.96), uDayMix);
              baseCloud = mix(baseCloud, vec3(0.56, 0.26, 0.30), uSunsetMix * 0.72);
              baseCloud = mix(baseCloud, vec3(0.06, 0.08, 0.12), uStormMix * 0.78);

              vec3 edgeGlow = mix(vec3(0.32, 0.44, 0.72), vec3(1.0, 0.98, 0.94), uDayMix);
              edgeGlow = mix(edgeGlow, vec3(1.0, 0.56, 0.30), uSunsetMix);
              edgeGlow += vec3(0.55, 0.72, 1.0) * uFlash;

              vec3 finalCloud = mix(baseCloud, edgeGlow, rim * 0.42);
              col = mix(col, finalCloud, cloudMask * (0.58 + uStormMix * 0.32));
            }

            // Storm lightning sky pulse + Outage darkening
            col += vec3(0.48, 0.62, 0.92) * uFlash * (0.28 + h * 0.35);
            col = mix(col, vec3(0.035, 0.055, 0.095), uStormMix * 0.58);
            col = mix(col, vec3(0.008, 0.009, 0.015), uOutageMix * 0.86);

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );

    skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(760, 36, 22)), skyMat);
    group.add(skyDome);

    // Real-time directional lightning flash light for storms
    lightningLight = new THREE.DirectionalLight(0xc7dcff, 0);
    lightningLight.position.set(-140, 190, -180);
    group.add(lightningLight);

    // 2. Two-Layer Distant Rolling Mountain Ridges (eliminates flat edge void)
    const ridgeNearGeo = trackGeo(new THREE.ConeGeometry(88, 46, 7));
    const ridgeNearMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1713,
        roughness: 0.96,
        metalness: 0.02,
      })
    );
    const ridgeFarGeo = trackGeo(new THREE.ConeGeometry(130, 82, 7));
    const ridgeFarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f1928,
        roughness: 0.98,
        metalness: 0.01,
      })
    );
    const rand = seededRand(9921);
    const nearCount = 48;
    const farCount = 38;
    const nearInst = new THREE.InstancedMesh(ridgeNearGeo, ridgeNearMat, nearCount);
    const farInst = new THREE.InstancedMesh(ridgeFarGeo, ridgeFarMat, farCount);
    for (let i = 0; i < nearCount; i++) {
      const ang = (i / nearCount) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const dist = 565 + rand() * 55;
      _dummy.position.set(Math.cos(ang) * dist, 14 + rand() * 8, Math.sin(ang) * dist);
      _dummy.scale.set(1.0 + rand() * 1.4, 0.78 + rand() * 1.35, 1.0 + rand() * 1.1);
      _dummy.rotation.set(0, rand() * Math.PI, 0);
      _dummy.updateMatrix();
      nearInst.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < farCount; i++) {
      const ang = (i / farCount) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const dist = 665 + rand() * 65;
      _dummy.position.set(Math.cos(ang) * dist, 28 + rand() * 14, Math.sin(ang) * dist);
      _dummy.scale.set(1.1 + rand() * 1.6, 0.85 + rand() * 1.5, 1.0 + rand() * 1.3);
      _dummy.rotation.set(0, rand() * Math.PI, 0);
      _dummy.updateMatrix();
      farInst.setMatrixAt(i, _dummy.matrix);
    }
    nearInst.computeBoundingSphere();
    farInst.computeBoundingSphere();
    group.add(nearInst, farInst);

    // 3. Instanced Dense Multi-Tier Pine Forests (220 trees with color/scale variation)
    const PINE_COUNT = 220;
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 4.2, 6));
    const pineTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.94 }));
    const pineCone1Geo = trackGeo(new THREE.ConeGeometry(2.65, 4.1, 7));
    const pineCone2Geo = trackGeo(new THREE.ConeGeometry(2.0, 3.5, 7));
    const pineCone3Geo = trackGeo(new THREE.ConeGeometry(1.3, 2.7, 7));
    const pineLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 }));

    const trunkInst = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, PINE_COUNT);
    const c1Inst = new THREE.InstancedMesh(pineCone1Geo, pineLeafMat, PINE_COUNT);
    const c2Inst = new THREE.InstancedMesh(pineCone2Geo, pineLeafMat, PINE_COUNT);
    const c3Inst = new THREE.InstancedMesh(pineCone3Geo, pineLeafMat, PINE_COUNT);

    const leafPalette = [0x0f2e1d, 0x133822, 0x194228, 0x0d261a, 0x1e4624];
    let placedPines = 0;
    let tries = 0;
    const treePositions: [number, number][] = [];
    while (placedPines < PINE_COUNT && tries < 2400) {
      tries++;
      const angle = rand() * Math.PI * 2;
      const radius = 115 + Math.pow(rand(), 0.72) * 380;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      if (!isClearNatureSpot(tx, tz)) continue;

      const sc = 0.78 + rand() * 0.68;
      const ry = rand() * Math.PI * 2;

      _dummy.position.set(tx, 2.1 * sc, tz);
      _dummy.rotation.set(0, ry, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(placedPines, _dummy.matrix);

      _dummy.position.set(tx, 4.4 * sc, tz);
      _dummy.updateMatrix();
      c1Inst.setMatrixAt(placedPines, _dummy.matrix);

      _dummy.position.set(tx, 6.4 * sc, tz);
      _dummy.updateMatrix();
      c2Inst.setMatrixAt(placedPines, _dummy.matrix);

      _dummy.position.set(tx, 8.1 * sc, tz);
      _dummy.updateMatrix();
      c3Inst.setMatrixAt(placedPines, _dummy.matrix);

      _tmpColor.setHex(leafPalette[Math.floor(rand() * leafPalette.length)]);
      c1Inst.setColorAt(placedPines, _tmpColor);
      c2Inst.setColorAt(placedPines, _tmpColor);
      c3Inst.setColorAt(placedPines, _tmpColor);

      treePositions.push([tx, tz]);
      placedPines++;
    }
    trunkInst.count = c1Inst.count = c2Inst.count = c3Inst.count = placedPines;
    if (c1Inst.instanceColor) c1Inst.instanceColor.needsUpdate = true;
    if (c2Inst.instanceColor) c2Inst.instanceColor.needsUpdate = true;
    if (c3Inst.instanceColor) c3Inst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    c1Inst.computeBoundingSphere();
    c2Inst.computeBoundingSphere();
    c3Inst.computeBoundingSphere();
    group.add(trunkInst, c1Inst, c2Inst, c3Inst);

    // 4. Instanced Faceted Boulders & Mossy Rocks (80 scattered outcrops)
    const ROCK_COUNT = 80;
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.15, 0));
    const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.06 }));
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
    const rockPalette = [0x334155, 0x3f4752, 0x475569, 0x2c3e35, 0x4b5563];
    let placedRocks = 0;
    tries = 0;
    while (placedRocks < ROCK_COUNT && tries < 1000) {
      tries++;
      const rx = (rand() - 0.5) * 680;
      const rz = (rand() - 0.5) * 680;
      if (!isClearNatureSpot(rx, rz)) continue;
      const sx = 0.6 + rand() * 1.9;
      const sy = 0.4 + rand() * 1.05;
      const sz = 0.6 + rand() * 1.8;
      _dummy.position.set(rx, sy * 0.45, rz);
      _dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      _dummy.scale.set(sx, sy, sz);
      _dummy.updateMatrix();
      rockInst.setMatrixAt(placedRocks, _dummy.matrix);
      _tmpColor.setHex(rockPalette[Math.floor(rand() * rockPalette.length)]);
      rockInst.setColorAt(placedRocks, _tmpColor);
      placedRocks++;
    }
    rockInst.count = placedRocks;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    group.add(rockInst);

    // 5. Instanced Grass Tufts & Low Bushes near Town Edges & Pine Bases (260 clusters)
    const GRASS_COUNT = 260;
    const tuftGeo = trackGeo(new THREE.PlaneGeometry(1.1, 0.72));
    const tuftMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        side: THREE.DoubleSide,
      })
    );
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, GRASS_COUNT);
    const grassColors = [0x1c4524, 0x16381e, 0x244f28, 0x1d3b1e];
    let gIdx = 0;
    for (let i = 0; i < GRASS_COUNT; i++) {
      let gx = 0;
      let gz = 0;
      if (i < treePositions.length * 1.1 && treePositions.length > 0) {
        const base = treePositions[i % treePositions.length];
        gx = base[0] + (rand() - 0.5) * 8;
        gz = base[1] + (rand() - 0.5) * 8;
      } else {
        gx = (rand() - 0.5) * 420;
        gz = (rand() - 0.5) * 420;
      }
      if (!isClearNatureSpot(gx, gz)) continue;
      const gsc = 0.7 + rand() * 0.75;
      _dummy.position.set(gx, 0.34 * gsc, gz);
      _dummy.rotation.set(0, rand() * Math.PI, 0);
      _dummy.scale.set(gsc, gsc, gsc);
      _dummy.updateMatrix();
      tuftInst.setMatrixAt(gIdx, _dummy.matrix);
      _tmpColor.setHex(grassColors[Math.floor(rand() * grassColors.length)]);
      tuftInst.setColorAt(gIdx, _tmpColor);
      gIdx++;
    }
    tuftInst.count = gIdx;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.computeBoundingSphere();
    group.add(tuftInst);

    // 6. Reflective Wet Asphalt Road Puddles (glossy sheen surges during rain/storm)
    const puddleGeo = trackGeo(new THREE.CircleGeometry(3.2, 18));
    const puddleCoords: [number, number, number][] = [
      [-18, -2, 1.4],
      [28, 3, 1.25],
      [3, -44, 1.55],
      [-4, 52, 1.35],
      [-54, -22, 1.7],
      [56, -24, 1.45],
      [148, 22, 1.5],
      [-150, 26, 1.35],
      [-95, -52, 1.6],
      [96, 48, 1.5],
      [22, 98, 1.45],
      [-64, -96, 1.5],
      [0, 22, 1.4],
      [-26, 4, 1.2],
      [48, -4, 1.35],
    ];
    puddleCoords.forEach(([px, pz, sc], idx) => {
      const pm = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0e1f33,
          roughness: 0.06,
          metalness: 0.85,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(puddleGeo, pm);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = idx * 1.1;
      mesh.scale.set(sc, sc * 0.72, 1);
      mesh.position.set(px, 0.048, pz);
      puddleMats.push(pm);
      group.add(mesh);
    });

    // 7. Warm Sodium-Vapor Streetlamp Ground Glow Pools along Boulevards
    const glowTex = trackTex(
      makeRadialGlowTexture('rgba(255,214,132,0.52)', 'rgba(255,180,82,0.18)', 'rgba(0,0,0,0)')
    );
    const glowPoolGeo = trackGeo(new THREE.PlaneGeometry(11.5, 11.5));
    const lampSpots: [number, number][] = [];
    for (let d = -84; d <= 84; d += 28) {
      if (Math.abs(d) < 10) continue;
      lampSpots.push([d, -7.8], [d, 7.8], [-7.8, d], [7.8, d]);
    }
    lampSpots.push([-90, -52], [-90, 52], [90, -52], [90, 52]);
    lampSpots.forEach(([lx, lz]) => {
      const lm = trackMat(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const pool = new THREE.Mesh(glowPoolGeo, lm);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx, 0.055, lz);
      lampPoolMats.push(lm);
      group.add(pool);
    });

    // 8. Drifting Low Ground Fog Mist Banks (lakefront & forest outskirts)
    const mistTex = trackTex(
      makeRadialGlowTexture('rgba(165,190,224,0.18)', 'rgba(110,138,178,0.08)', 'rgba(0,0,0,0)')
    );
    const mistGeo = trackGeo(new THREE.PlaneGeometry(42, 42));
    const mistMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    const mistCenters: [number, number][] = [
      [-172, 175],
      [-145, 148],
      [138, 138],
      [-115, -112],
      [118, -115],
      [0, -135],
      [0, 142],
      [-145, 0],
      [148, 0],
    ];
    mistCenters.forEach(([mx, mz], i) => {
      const m = new THREE.Mesh(mistGeo, mistMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(mx, 0.85 + (i % 3) * 0.45, mz);
      group.add(m);
      fogBankMeshes.push({
        mesh: m,
        baseX: mx,
        baseZ: mz,
        speed: 0.16 + (i % 4) * 0.04,
        phase: i * 1.4,
      });
    });

    // 9. Diagonal Falling Rain Streak Curtain (visible during rain / storm)
    const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 48;
      const ry = Math.random() * 20;
      const rz = (Math.random() - 0.5) * 48;
      const idx = i * 6;
      rainPositions[idx] = rx;
      rainPositions[idx + 1] = ry;
      rainPositions[idx + 2] = rz;
      rainPositions[idx + 3] = rx - 0.14;
      rainPositions[idx + 4] = ry - 1.1;
      rainPositions[idx + 5] = rz - 0.06;
    }
    const rainGeo = trackGeo(new THREE.BufferGeometry());
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    group.add(rainLines);

    // 10. Extra Street Detail: Hydrants, Plaza Benches & Rooftop HVAC Units
    const hydrantMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.48 }));
    const benchWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 }));
    const benchIronMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 }));
    const hvacMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.46, metalness: 0.68 }));

    const hydrants: [number, number][] = [
      [-12, -10],
      [12, 10],
      [-38, -10],
      [42, 10],
      [144, 42],
      [-146, 42],
    ];
    const hydBodyGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.78, 8));
    const hydCapGeo = trackGeo(new THREE.SphereGeometry(0.2, 8, 6));
    hydrants.forEach(([hx, hz]) => {
      const hb = new THREE.Mesh(hydBodyGeo, hydrantMat);
      hb.position.set(hx, 0.39, hz);
      const hc = new THREE.Mesh(hydCapGeo, hydrantMat);
      hc.position.set(hx, 0.78, hz);
      group.add(hb, hc);
    });

    const benchSeatGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.14, 0.65));
    const benchBackGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.45, 0.12));
    const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.56));
    [
      [12, 14, 0],
      [-12, -14, Math.PI],
      [14, -12, -Math.PI / 2],
      [-14, 12, Math.PI / 2],
    ].forEach(([bx, bz, rot]) => {
      const bg = new THREE.Group();
      const seat = new THREE.Mesh(benchSeatGeo, benchWoodMat);
      seat.position.y = 0.46;
      const back = new THREE.Mesh(benchBackGeo, benchWoodMat);
      back.position.set(0, 0.72, -0.26);
      const legL = new THREE.Mesh(benchLegGeo, benchIronMat);
      legL.position.set(-0.9, 0.22, 0);
      const legR = new THREE.Mesh(benchLegGeo, benchIronMat);
      legR.position.set(0.9, 0.22, 0);
      bg.add(seat, back, legL, legR);
      bg.position.set(bx, 0, bz);
      bg.rotation.y = rot;
      group.add(bg);
    });

    const hvacGeo = trackGeo(new THREE.BoxGeometry(2.6, 1.1, 2.2));
    [
      [-61, 6.9, -68],
      [62, 6.3, -64],
      [-55, 6.5, 65],
      [166, 6.4, -58],
    ].forEach(([vx, vy, vz]) => {
      const hv = new THREE.Mesh(hvacGeo, hvacMat);
      hv.position.set(vx, vy, vz);
      group.add(hv);
    });

    // 11. Co-op Vault Heist Sky Beam & Extraction Beacon
    heistBeaconGroup = new THREE.Group();
    heistRingMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    heistBeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    const hRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.5, 2.15, 28)), heistRingMat);
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.y = 0.08;
    const hBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.35, 38, 12, 1, true)), heistBeamMat);
    hBeam.position.y = 19;
    heistBeaconGroup.add(hRing, hBeam);
    heistBeaconGroup.visible = false;
    group.add(heistBeaconGroup);

    extractBeaconGroup = new THREE.Group();
    extractBeaconGroup.position.set(HEIST_EXTRACTION_SPOT.x, 0, HEIST_EXTRACTION_SPOT.z);
    const exRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(2.1, 2.9, 28)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }))
    );
    exRing.rotation.x = -Math.PI / 2;
    exRing.position.y = 0.09;
    const exBeam = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.2, 1.9, 44, 14, 1, true)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      )
    );
    exBeam.position.y = 22;
    extractBeaconGroup.add(exRing, exBeam);
    extractBeaconGroup.visible = false;
    group.add(extractBeaconGroup);
  }

  // 12. Floating Atmospheric Dust Motes / Fireflies (Works Outdoor & Indoor)
  const MOTE_COUNT = options.isSoftwareGl ? 100 : 220;
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  const moteSeeds = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 44;
    motePositions[i * 3 + 1] = 0.4 + Math.random() * 4.5;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    moteSeeds[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: options.outdoor ? 0xfef3c7 : 0xe2e8f0,
      size: options.outdoor ? 0.14 : 0.09,
      transparent: true,
      opacity: options.outdoor ? 0.44 : 0.34,
      depthWrite: false,
    })
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // 13. Rain Ground Splash Ring Particles (visible during outdoor rain/storm)
  const SPLASH_COUNT = options.outdoor ? 150 : 0;
  const splashPositions = new Float32Array(SPLASH_COUNT * 3);
  let splashPoints: THREE.Points | null = null;
  if (SPLASH_COUNT > 0) {
    for (let i = 0; i < SPLASH_COUNT; i++) {
      splashPositions[i * 3] = (Math.random() - 0.5) * 46;
      splashPositions[i * 3 + 1] = 0.08;
      splashPositions[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    const spGeo = trackGeo(new THREE.BufferGeometry());
    spGeo.setAttribute('position', new THREE.BufferAttribute(splashPositions, 3));
    const spMat = trackMat(
      new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.25,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    splashPoints = new THREE.Points(spGeo, spMat);
    splashPoints.visible = false;
    group.add(splashPoints);
  }

  scene.add(group);

  const update: RealismEngineHandle['update'] = ({
    dt,
    time,
    playerX,
    playerY,
    playerZ,
    weather,
    timeMode,
  }) => {
    const rainActive = weather === 'rain' || weather === 'storm';

    // Dynamic storm lightning flash & thunder rumble
    if (weather === 'storm' && options.outdoor) {
      lightningCooldown -= dt;
      if (lightningCooldown <= 0) {
        lightningFlash = 1.0;
        lightningCooldown = 5.5 + Math.random() * 8.5;
        audioEngine.playThunderRumble();
      }
    }
    lightningFlash = Math.max(0, lightningFlash - dt * 2.9);
    if (lightningLight) {
      lightningLight.intensity = lightningFlash * 4.2;
    }

    if (skyDome && skyUniforms) {
      skyDome.position.set(playerX, playerY, playerZ);
      skyUniforms.uTime.value = time;

      let targetDay = 0;
      let targetSunset = 0;
      if (timeMode === 'day') targetDay = 1;
      else if (timeMode === 'sunset') targetSunset = 1;
      else if (timeMode === 'auto') {
        const phase = (Math.sin(time * 0.035) + 1) * 0.5;
        targetSunset = phase * 0.72;
      }

      const targetStorm = weather === 'rain' ? 0.52 : weather === 'storm' ? 1.0 : 0.0;
      const targetOutage = weather === 'outage' ? 1.0 : 0.0;

      const lerpAmt = Math.min(1, dt * 2.5);
      skyUniforms.uDayMix.value = THREE.MathUtils.lerp(skyUniforms.uDayMix.value, targetDay, lerpAmt);
      skyUniforms.uSunsetMix.value = THREE.MathUtils.lerp(skyUniforms.uSunsetMix.value, targetSunset, lerpAmt);
      skyUniforms.uStormMix.value = THREE.MathUtils.lerp(skyUniforms.uStormMix.value, targetStorm, lerpAmt);
      skyUniforms.uOutageMix.value = THREE.MathUtils.lerp(skyUniforms.uOutageMix.value, targetOutage, lerpAmt);
      skyUniforms.uFlash.value = lightningFlash;

      // Seamlessly match scene fog & sky background to true atmospheric horizon color
      _targetFogColor.copy(_fogNight);
      _targetFogColor.lerp(_fogSunset, skyUniforms.uSunsetMix.value);
      _targetFogColor.lerp(_fogDay, skyUniforms.uDayMix.value);
      _targetFogColor.lerp(_fogStorm, skyUniforms.uStormMix.value * 0.78);
      _targetFogColor.lerp(_fogOutage, skyUniforms.uOutageMix.value * 0.85);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_targetFogColor, lerpAmt);
      }
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_targetFogColor, lerpAmt);
      }
    }

    // Wet puddle reflection sheen
    const targetPuddleOpacity = weather === 'storm' ? 0.82 : weather === 'rain' ? 0.65 : 0.16;
    for (let i = 0; i < puddleMats.length; i++) {
      puddleMats[i].opacity = THREE.MathUtils.lerp(
        puddleMats[i].opacity,
        targetPuddleOpacity,
        Math.min(1, dt * 2)
      );
    }

    // Dim streetlamp glow pools in bright daytime, brighten at night/storm/rain
    const targetPoolOpacity =
      timeMode === 'day' ? 0.08 : weather === 'outage' ? 0.04 : rainActive ? 0.74 : 0.56;
    for (let i = 0; i < lampPoolMats.length; i++) {
      lampPoolMats[i].opacity = THREE.MathUtils.lerp(
        lampPoolMats[i].opacity,
        targetPoolOpacity,
        Math.min(1, dt * 2.2)
      );
    }

    // Gently drift low ground mist fog banks
    for (let i = 0; i < fogBankMeshes.length; i++) {
      const fb = fogBankMeshes[i];
      fb.mesh.position.x = fb.baseX + Math.sin(time * fb.speed + fb.phase) * 7.5;
      fb.mesh.position.z = fb.baseZ + Math.cos(time * fb.speed * 0.8 + fb.phase) * 5.2;
    }

    // Drift dust motes near player
    const mAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
    const mArr = mAttr.array as Float32Array;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const idx = i * 3;
      mArr[idx] += Math.sin(time * 0.6 + moteSeeds[i]) * dt * 0.35;
      mArr[idx + 1] += Math.cos(time * 0.85 + moteSeeds[i]) * dt * 0.18;
      mArr[idx + 2] += Math.cos(time * 0.5 + moteSeeds[i]) * dt * 0.35;
      if (Math.abs(mArr[idx] - playerX) > 24) mArr[idx] = playerX + (Math.random() - 0.5) * 40;
      if (Math.abs(mArr[idx + 2] - playerZ) > 24) mArr[idx + 2] = playerZ + (Math.random() - 0.5) * 40;
      if (mArr[idx + 1] < 0.2 || mArr[idx + 1] > playerY + 5.5) {
        mArr[idx + 1] = playerY + 0.4 + Math.random() * 4.0;
      }
    }
    mAttr.needsUpdate = true;

    // Falling diagonal rain streak curtain
    if (rainLines) {
      rainLines.visible = rainActive;
      if (rainActive) {
        const rAttr = rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
        const rArr = rAttr.array as Float32Array;
        const fallSpeed = weather === 'storm' ? 32 : 24;
        const windX = weather === 'storm' ? -4.2 : -1.8;
        const streakLen = weather === 'storm' ? 1.5 : 1.05;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const idx = i * 6;
          rArr[idx] += windX * dt;
          rArr[idx + 1] -= fallSpeed * dt;
          if (rArr[idx + 1] < playerY - 1 || Math.abs(rArr[idx] - playerX) > 26 || Math.abs(rArr[idx + 2] - playerZ) > 26) {
            rArr[idx] = playerX + (Math.random() - 0.5) * 48;
            rArr[idx + 1] = playerY + 10 + Math.random() * 14;
            rArr[idx + 2] = playerZ + (Math.random() - 0.5) * 48;
          }
          rArr[idx + 3] = rArr[idx] + windX * 0.045;
          rArr[idx + 4] = rArr[idx + 1] - streakLen;
          rArr[idx + 5] = rArr[idx + 2];
        }
        rAttr.needsUpdate = true;
      }
    }

    // Rain splash droplets near player on street surface
    if (splashPoints) {
      splashPoints.visible = rainActive && playerY < 8;
      if (splashPoints.visible) {
        const sAttr = splashPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const sArr = sAttr.array as Float32Array;
        for (let i = 0; i < SPLASH_COUNT; i++) {
          const idx = i * 3;
          sArr[idx + 1] -= dt * 2.1;
          if (sArr[idx + 1] <= 0.05) {
            sArr[idx] = playerX + (Math.random() - 0.5) * 44;
            sArr[idx + 1] = 0.22 + Math.random() * 0.35;
            sArr[idx + 2] = playerZ + (Math.random() - 0.5) * 44;
          }
        }
        sAttr.needsUpdate = true;
      }
    }

    // Pulse heist beacons
    if (heistBeaconGroup && heistBeaconGroup.visible && heistBeamMat) {
      heistBeamMat.opacity = 0.14 + Math.sin(time * 5.2) * 0.06;
    }
  };

  const setHeistBeacon: RealismEngineHandle['setHeistBeacon'] = (
    active,
    x,
    z,
    colorHex = 0xf59e0b,
    extractActive = false
  ) => {
    if (heistBeaconGroup) {
      heistBeaconGroup.visible = active && !extractActive;
      heistBeaconGroup.position.set(x, 0, z);
      if (heistRingMat) heistRingMat.color.setHex(colorHex);
      if (heistBeamMat) heistBeamMat.color.setHex(colorHex);
    }
    if (extractBeaconGroup) {
      extractBeaconGroup.visible = active && extractActive;
    }
  };

  const dispose = () => {
    scene.remove(group);
    geos.forEach((x) => x.dispose());
    mats.forEach((x) => x.dispose());
    texs.forEach((x) => x.dispose());
  };

  return {
    group,
    update,
    setHeistBeacon,
    dispose,
  };
}
