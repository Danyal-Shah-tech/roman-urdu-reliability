// The cricket pitch, built in three.js and saved as pictures. Every stump is its own picture, once for
// each call, so that the page can put up exactly the wicket that a product's reviews deserve.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const RADIUS = 0.2;
const HEIGHT = 3.3;
const VIEW = { w: 1440, h: 860 }; // the whole pitch, in page pixels
const CROP = { x: 560, y: 90, w: 460, h: 620 }; // the part around one stump
const BLUE = '#1737c4';
const RED = '#d81f16';

const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function texture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'), w, h);
  const made = new THREE.CanvasTexture(canvas);
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.anisotropy = 8;
  made.colorSpace = THREE.SRGBColorSpace;
  return made;
}

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function wood(word, seed, ink) {
  const g = random(seed);
  return texture(1024, 2700, (c, w, h) => {
    c.fillStyle = '#dc9f52';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = g() * w;
      const strength = 0.05 + g() * 0.13;
      c.strokeStyle = g() < 0.6 ? `rgba(120,62,18,${strength})` : `rgba(255,214,146,${strength})`;
      c.lineWidth = 0.7 + g() * 3.4;
      c.beginPath();
      c.moveTo(x, 0);
      for (let y = 0, at = x; y <= h; y += 90) c.lineTo((at += (g() - 0.5) * 9), y);
      c.stroke();
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(90,50,18,${0.08 + g() * 0.18})`;
      const y = g() * h;
      c.fillRect(g() * w, y, 2 + g() * 34, 2 + g() * 3);
    }
    for (const y of [300, 338, 2420, 2458]) {
      c.fillStyle = 'rgba(84,44,14,.72)';
      c.fillRect(0, y, w, 10);
      c.fillStyle = 'rgba(255,240,208,.5)';
      c.fillRect(0, y + 10, w, 4);
    }
    // The word, painted up the stump on the side that faces the camera.
    c.translate(w * 0.5, h * 0.52);
    c.rotate(-Math.PI / 2);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '250px Dela';
    c.scale(Math.min(1.12, 1880 / c.measureText(word).width), 1.1);
    c.fillText(word, 0, 8);
  });
}

function stump(word, seed, ink) {
  const profile = [[0.02, -0.72], [0.13, -0.42], [RADIUS, 0], [RADIUS, HEIGHT - 0.22], [RADIUS - 0.006, HEIGHT - 0.13], [0.16, HEIGHT - 0.05], [0.1, HEIGHT - 0.012], [0.001, HEIGHT]]; // prettier-ignore
  const geometry = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    72,
  );
  const { uv, position } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), Math.max(0, Math.min(1, position.getY(i) / HEIGHT)));
  const group = new THREE.Group();
  add(group, geometry, new THREE.MeshPhysicalMaterial({ map: wood(word, seed, ink), roughness: 0.52, clearcoat: 0.35, clearcoatRoughness: 0.4 })).rotation.y = Math.PI;
  return group;
}

function bail() {
  const half = [[0, 0.42], [0.035, 0.41], [0.04, 0.3], [0.075, 0.26], [0.085, 0.1], [0.07, 0]]; // prettier-ignore
  const profile = [...half.map(([x, y]) => [x, -y]), ...half.slice(0, -1).reverse()].map(([x, y]) => new THREE.Vector2(x, y));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), new THREE.MeshPhysicalMaterial({ color: '#cf8f42', roughness: 0.45, clearcoat: 0.4 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A tennis ball wound with white electrical tape, the way street cricket is played, with one red strip for a seam. */
function tapeBall() {
  const group = new THREE.Group();
  const r = 0.42;
  add(group, new THREE.SphereGeometry(r, 96, 64), new THREE.MeshPhysicalMaterial({ color: '#f3f2ee', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  const strip = (color, axis, offset, width, lift) => {
    const points = Array.from({ length: 11 }, (_, i) => {
      const angle = offset + (i / 10 - 0.5) * width;
      const out = r + (i % 10 ? lift : 0.001);
      return new THREE.Vector2(Math.cos(angle) * out, Math.sin(angle) * out);
    });
    const material = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
    add(group, new THREE.LatheGeometry(points, 96), material).quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...axis).normalize());
  };
  strip('#f7f6f2', [0.3, 1, 0.2], 0.3, 0.5, 0.006);
  strip('#efeee9', [1, 0.35, 0.3], -0.25, 0.46, 0.009);
  strip('#f9f8f4', [-0.5, 0.6, 0.8], 0.1, 0.5, 0.012);
  strip('#f1f0eb', [0.2, -0.4, 1], 0.55, 0.42, 0.012);
  strip('#e0261c', [0.62, 0.7, 0.1], 0, 0.3, 0.018);
  return group;
}

function clods(scene, count, spread, seed) {
  const g = random(seed);
  const earth = new THREE.MeshStandardMaterial({ color: '#96481f', roughness: 1 });
  for (let i = 0; i < count; i++) {
    const size = 0.014 + g() ** 3.2 * 0.085;
    const angle = g() * 6.3;
    const away = 0.12 + g() ** 1.6 * spread;
    const up = g() < 0.42 ? g() ** 2 * spread : 0;
    const clod = add(scene, new THREE.IcosahedronGeometry(size, 0), earth, Math.cos(angle) * away, size * 0.6 + up, 0.1 + Math.sin(angle) * away * 0.7);
    clod.rotation.set(g() * 6, g() * 6, g() * 6);
    clod.scale.set(1, 0.7 + g() * 0.5, 1);
  }
}

function set(size, scale) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(scale);
  renderer.setSize(size.w, size.h);
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.3;
  const sun = new THREE.DirectionalLight('#fff3df', 2.7);
  sun.position.set(-5.2, 7.2, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun, new THREE.HemisphereLight('#9fc2ff', '#b4632f', 0.6));
  const camera = new THREE.PerspectiveCamera(30, VIEW.w / VIEW.h, 0.1, 200);
  camera.position.set(0, 0.62, 11.2);
  camera.lookAt(0, 1.55, 0);
  return { renderer, scene, camera };
}

/** The ground can't be in these pictures, only the shadow that falls on it. */
function shadowOnly(scene) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ color: '#3c1503', opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  // Hides whatever is under the ground without drawing the ground itself.
  const cover = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
  cover.rotation.x = floor.rotation.x;
  cover.position.y = -0.012;
  cover.renderOrder = -1;
  scene.add(floor, cover);
}

function take({ renderer, scene, camera }, crop) {
  camera.setViewOffset(VIEW.w, VIEW.h, crop.x, crop.y, crop.w, crop.h);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

/** One stump: "in" stands, "close" has been brushed, "out" is knocked back. */
export async function piece({ word, state, seed = 11, scale = 1.5 }) {
  await document.fonts.load('40px Dela');
  const shot = set(CROP, scale);
  const one = stump(word, seed, state === 'out' ? RED : BLUE);
  if (state === 'out') {
    one.rotation.set(-0.3, 0, -0.42);
    one.position.set(-0.16, 0.12, -0.25);
    clods(shot.scene, 150, 1.15, seed + 3);
  } else if (state === 'close') {
    one.rotation.set(-0.06, 0, -0.115);
    one.position.set(-0.03, 0.02, -0.03);
    clods(shot.scene, 46, 0.42, seed + 3);
  } else {
    one.rotation.set(0, 0, 0.006);
  }
  shot.scene.add(one);
  shadowOnly(shot.scene);
  return take(shot, CROP);
}

export function bailPiece({ state, scale = 1.5 }) {
  const crop = { x: 610, y: 60, w: 220, h: 190 };
  const shot = set(crop, scale);
  const one = bail();
  one.position.set(0, HEIGHT + 0.045, 0);
  one.rotation.z = Math.PI / 2;
  one.scale.set(1, 1.5, 1);
  if (state === 'up') {
    one.rotation.set(0.4, 0.3, Math.PI / 2 + 0.62);
    one.scale.setScalar(1.3);
  }
  shot.scene.add(one);
  return take(shot, crop);
}

/** Without its shadow, because the ball spins and a shadow doesn't. */
export function ballPiece({ scale = 1.5 }) {
  const crop = { x: 610, y: 500, w: 220, h: 230 };
  const shot = set(crop, scale);
  const one = tapeBall();
  one.position.set(0, 0.42, 0.9);
  one.rotation.set(0.35, 0.5, 0.2);
  shot.scene.add(one);
  return take(shot, crop);
}

export function ground({ w = 2560, scale = 1 }) {
  const g = random(77);
  const crop = { x: (VIEW.w - w) / 2, y: 0, w, h: VIEW.h };
  const shot = set(crop, scale);
  const clay = texture(2048, 2048, (c, W, H) => {
    c.fillStyle = '#b4632f';
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26000; i++) {
      c.fillStyle = g() < 0.5 ? `rgba(84,36,14,${g() * 0.2})` : `rgba(226,150,92,${g() * 0.22})`;
      const size = 1 + g() * 5;
      c.fillRect(g() * W, g() * H, size * 2, size);
    }
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = `rgba(92,50,22,${0.2 + g() * 0.25})`;
      c.lineWidth = 1 + g() * 2;
      let x = g() * W;
      let y = g() * H;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 9; j++) c.lineTo((x += (g() - 0.5) * 90), (y += (g() - 0.5) * 90));
      c.stroke();
    }
  });
  clay.repeat.set(14, 9);
  const bumps = clay.clone();
  bumps.colorSpace = THREE.NoColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshStandardMaterial({ map: clay, bumpMap: bumps, bumpScale: 1.6, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -8;
  shot.scene.add(floor);
  const chalk = texture(4096, 128, (c, W, H) => {
    for (let i = 0; i < 30000; i++) {
      c.fillStyle = `rgba(255,255,255,${0.35 + g() * 0.6})`;
      c.fillRect(g() * W, H / 2 + (g() + g() + g() - 1.5) * H * 0.42, 3 + g() * 16, 2 + g() * 5);
    }
  });
  const crease = new THREE.Mesh(new THREE.PlaneGeometry(46, 0.42), new THREE.MeshStandardMaterial({ map: chalk, transparent: true, roughness: 1 }));
  crease.rotation.x = -Math.PI / 2;
  crease.position.set(0, 0.006, 1.05);
  shot.scene.add(crease);
  return take(shot, crop);
}

/** Where things are in page pixels, so the page can line the pictures up. */
export function places() {
  const { camera } = set({ w: 10, h: 10 }, 1);
  camera.updateMatrixWorld();
  const at = (x, y, z) => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return [Math.round((v.x + 1) * VIEW.w * 5) / 10, Math.round((1 - v.y) * VIEW.h * 5) / 10];
  };
  return JSON.stringify({ foot: at(0, 0, 0), top: at(0, HEIGHT, 0), oneUnit: at(1, 0, 0)[0] - at(0, 0, 0)[0], horizon: at(0, 0, -38)[1], ballFoot: at(0, 0, 0.9), crease: at(0, 0, 1.05) });
}
