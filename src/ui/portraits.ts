import * as THREE from 'three';
import { BUILDING_MODELS } from '../render/buildingModels';
import { SURF_COLOR, SURF_NORMAL, SURF_PARS, SURF_SURF, SURF_VERT, SURF_VERT_PARS } from '../render/look';
import { cobbleTex, litterTex, noiseTex } from '../render/textures';
import { MB } from '../render/mb';
import { UNIT_MODELS } from '../render/unitModels';

// Portrety na medalionach to te same modele, które chodzą po polu bitwy.

let R: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; mat: THREE.Material; glow: THREE.Material; rim: THREE.DirectionalLight; key: THREE.DirectionalLight } | null | undefined;

function stage() {
  if (R !== undefined) return R;
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.35;
    r.setPixelRatio(1);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uNoise: { value: noiseTex() }, uCobble: { value: cobbleTex() }, uLitter: { value: litterTex() } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; ${SURF_VERT_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp = position; ${SURF_VERT}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D uNoise, uCobble, uLitter; float nightAt(vec2 p){ return 0.0; } ${SURF_PARS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${SURF_COLOR}`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${SURF_SURF} metalnessFactor *= 0.55;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SURF_NORMAL}`);
    };
    const scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xffd9a0, 5), rim = new THREE.DirectionalLight(0xff9a40, 6);
    key.position.set(5, 6, 4);
    rim.position.set(-5, 3, -4);
    scene.add(key, rim, new THREE.HemisphereLight(0x9fb4e8, 0x5a4030, 1.5));
    R = { r, scene, cam: new THREE.PerspectiveCamera(24, 1, 0.1, 200), mat, glow: new THREE.MeshBasicMaterial({ vertexColors: true }), key, rim };
  } catch { R = null; }
  return R;
}

const WIDE = new Set(['konni', 'wilki', 'bies', 'zmij', 'niedzwiedzie', 'miotacz']);

export const hasPortrait = (key: string) => key in UNIT_MODELS;
export const hasBuilding = (key: string, side: 0 | 1) => key === 'lair' || `${side ? 'n' : 'g'}_${key}` in BUILDING_MODELS;

/** rysuje model na przezroczystym tle; zwraca null, gdy przeglądarka nie ma WebGL */
export function portrait(key: string, side: 0 | 1, w: number, h: number, full = false): HTMLCanvasElement | null {
  const s = stage();
  if (!s) return null;
  const sides = MB.sides;
  MB.sides = 18;
  const unit = key in UNIT_MODELS, m = unit ? UNIT_MODELS[key]() : BUILDING_MODELS[key === 'lair' ? 'lair' : `${side ? 'n' : 'g'}_${key}`]();
  MB.sides = sides;
  const g = m.geometry(), gg = m.glowGeometry(), body = new THREE.Mesh(g, s.mat), root = new THREE.Group();
  root.add(body);
  if (gg) root.add(new THREE.Mesh(gg, s.glow));
  s.scene.add(root);
  g.computeBoundingBox();
  const b = g.boundingBox!, H = b.max.y - Math.max(0, b.min.y), c = new THREE.Vector3((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2), size = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  const cold = side === 1;
  s.key.color.set(cold ? 0xe6edff : 0xffdcaa);
  s.rim.color.set(cold ? 0x36e0d0 : 0xff8a30);
  let dir: THREE.Vector3, y: number, span: number;
  if (!unit) { dir = new THREE.Vector3(0.82, 0.62, 0.72); y = H * 0.42; span = Math.max(H * 1.02, size * 0.98); if (key === 'wall' || key === 'gate') { c.z = key === 'gate' ? 0 : 3; span = key === 'gate' ? 21 : 13; } }
  else if (full) { dir = new THREE.Vector3(1, 0.12, 0.42); y = H * 0.52; span = H * 1.12; }
  else if (WIDE.has(key)) { dir = new THREE.Vector3(1, 0.32, 0.8); y = H * (key === 'konni' ? 0.62 : 0.5); span = Math.max(H, size) * (key === 'konni' ? 0.72 : 0.86); if (key === 'bies') { y = H * 0.66; span = H * 0.66; } if (key === 'zmij') { y = 6.2; span = 5.4; c.x = 1.1; c.z = 0; } if (key === 'konni') c.x = 0.5; }
  else { dir = new THREE.Vector3(1, 0.16, 0.5); y = Math.min(H, 2.35) * 0.76; span = 1.28; c.x = 0.05; if (key === 'racibor' || key === 'morzyslaw') { y = 1.9; span = 1.42; } }
  // broń w prawej ręce zasłaniałaby twarz, więc bohaterów widać od lewej
  const left = ['racibor', 'mirawa', 'morzyslaw', 'druz', 'upiory'].includes(key);
  if (left) dir.z *= -1;
  s.key.position.z = left ? -4 : 4;
  s.rim.position.z = left ? 4 : -4;
  dir.normalize();
  const at = new THREE.Vector3(c.x, Math.max(0, b.min.y) + y, unit && !WIDE.has(key) ? 0 : c.z), d = span / 2 / Math.tan((s.cam.fov * Math.PI) / 360);
  s.cam.aspect = w / h;
  s.cam.position.copy(at).addScaledVector(dir, d);
  s.cam.lookAt(at);
  s.cam.updateProjectionMatrix();
  s.r.setSize(w, h, false);
  s.r.setClearColor(0, 0);
  s.r.render(s.scene, s.cam);
  s.scene.remove(root);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d')!.drawImage(s.r.domElement, 0, 0);
  g.dispose();
  gg?.dispose();
  return out;
}
