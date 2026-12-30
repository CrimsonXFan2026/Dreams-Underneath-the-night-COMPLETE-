import * as THREE from 'three';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export function applyGraphicsQuality(opts: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  mount: HTMLElement;
  quality: GraphicsQuality;
  isSoftwareGl: boolean;
  envTex: THREE.Texture | null;
  baseFar: number;
  darkOut?: boolean;
}) {
  const { renderer, scene, camera, mount, quality, isSoftwareGl, envTex, baseFar, darkOut } = opts;
  const dpr = window.devicePixelRatio || 1;

  if (quality === 'low') {
    renderer.setPixelRatio(0.8);
    renderer.shadowMap.enabled = false;
    scene.environment = null;
    camera.far = Math.min(baseFar, 280);
  } else if (quality === 'medium') {
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(dpr, 1.25));
    renderer.shadowMap.enabled = false;
    scene.environment = darkOut ? null : envTex;
    camera.far = Math.min(baseFar, 460);
  } else {
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(dpr, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    scene.environment = darkOut ? null : envTex;
    camera.far = baseFar;
  }

  camera.updateProjectionMatrix();
  renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
}
