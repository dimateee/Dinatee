// Сцена для рендера анимаций: свет, тень на полу, камера с автоподбором кадра.
import * as THREE from "three";
import { COLORS, createFigure, applyPose, colorMuscles, poseAt, D } from "./engine.js";
import { PROPS } from "./props.js";
import { EXERCISES as BASE, EXTRA } from "./exercises.js";
const EXERCISES = { ...BASE, ...EXTRA };

const W = 720, H = 480;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

let scene, camera, fig, props, def;

function build(id) {
  def = EXERCISES[id];
  if (!def) throw new Error("нет упражнения " + id);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9bec6, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(1.4, 5.5, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -2.5; key.shadow.camera.right = 2.5; key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -2.5;
  key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7); rim.position.set(-3, 2.5, -2.5); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.13 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  fig = createFigure();
  scene.add(fig.root);
  colorMuscles(fig, def.primary, def.secondary);
  props = (def.props || []).map(([type, opts]) => { const p = PROPS[type](fig, opts || {}); scene.add(p.obj); return p; });
  camera = new THREE.PerspectiveCamera(def.cam?.fov || 30, W / H, 0.05, 50);
  fitCamera();
}

function poseFrame(t) {
  const st = applyPose(fig, poseAt(def.keys, t));
  for (const p of props) p.update(st);
  return st;
}

// Подбор камеры: собираем рамку фигуры и «подвижных» снарядов по нескольким кадрам
function fitCamera() {
  // Точки для кадра: углы рамок каждой отдельной детали (фигуры и «подвижных» снарядов) по нескольким кадрам —
  // это намного точнее общей рамки, которая при взгляде под углом сильно завышает размер.
  const pts = [];
  const collect = (obj) => obj.traverse((m) => {
    if (!m.isMesh || !m.visible) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(m.matrixWorld));
  });
  for (const t of [0, 0.12, 0.25, 0.37, 0.5, 0.62, 0.75, 0.87]) {
    poseFrame(t);
    fig.root.updateMatrixWorld(true);
    collect(fig.root);
    for (const p of props) if (p.fit) { p.obj.updateMatrixWorld(true); collect(p.obj); }
  }
  for (const b of def.cam?.include || []) pts.push(new THREE.Vector3(...b));
  const yaw = (def.cam?.yaw ?? 30) * D, pitch = (def.cam?.pitch ?? 8) * D;
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const target = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  const margin = def.cam?.margin ?? 0.9;
  let dist = 4;
  for (let it = 0; it < 8; it++) {
    camera.position.copy(target).add(dir.clone().multiplyScalar(dist));
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const c of pts) { const p = c.clone().project(camera); minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const span = Math.max((maxX - minX) / 2, (maxY - minY) / 2);
    const offX = (maxX + minX) / 2, offY = (maxY + minY) / 2;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const h = Math.tan((camera.fov * D) / 2) * dist;
    target.add(right.multiplyScalar(offX * h * camera.aspect)).add(up.multiplyScalar(offY * h));
    dist *= span / margin;
  }
  camera.position.copy(target).add(dir.clone().multiplyScalar(dist));
  camera.lookAt(target);
}

window.RITM_ANIM = {
  list: () => Object.keys(BASE),
  meta: (id) => ({ seconds: EXERCISES[id].seconds || 2.8, name: EXERCISES[id].name }),
  setup: (id) => { build(id); return true; },
  frame: (t) => { poseFrame(t); renderer.render(scene, camera); return renderer.domElement.toDataURL("image/png"); },
  ready: true,
};
