// Движок анимаций упражнений RITM: процедурная 3D-фигура с мышцами, 2-звенная IK для рук и ног,
// снаряды и тренажёры из простых форм, автоподбор камеры. Всё своё — без сторонних моделей.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const D = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Палитра (светлый «студийный» стиль) ----------
export const COLORS = {
  bg: 0xf4f5f7,
  skin: 0xd9dce1,
  muscle: 0xd0d4da,
  primary: 0xe8502c,
  secondary: 0xf3a283,
  hair: 0x6b7079,
  frame: 0xa3a9b1,
  frameDark: 0x5c626b,
  pad: 0x2b2e33,
  plate: 0x2f3238,
  plateRim: 0x474c54,
  chrome: 0xc3c8ce,
  cable: 0x7d828a,
  mat: 0x3a5a7a,
  wall: 0xe6e8ec,
};

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.0, ...o });

// ---------- Геометрия ----------
const SPHERE = new THREE.SphereGeometry(1, 36, 24);
function ell(material, rx, ry, rz) {
  const m = new THREE.Mesh(SPHERE, material);
  m.scale.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Конечность-«веретено» вдоль оси Y от 0 до len, радиусы r0 → r1, мягкие закругления на концах
function limbGeo(len, r0, r1, bulge = 0) {
  const pts = [];
  const N = 10;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + (i / N) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.max(1e-4, r0 * Math.cos(a)), r0 * Math.sin(a))); }
  const M = 16;
  for (let i = 1; i < M; i++) { const t = i / M; pts.push(new THREE.Vector2(r0 + (r1 - r0) * t + bulge * Math.sin(Math.PI * t), len * t)); }
  for (let i = 0; i <= N; i++) { const a = (i / N) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(a)), len + r1 * Math.sin(a))); }
  return new THREE.LatheGeometry(pts, 32);
}
function limb(material, len, r0, r1, bulge) {
  const m = new THREE.Mesh(limbGeo(len, r0, r1, bulge), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function box(material, w, h, d, r = 0.015) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(material, r, len, seg = 28, rTop = r) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, len, seg), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Цилиндр между двумя точками
export function rod(material, r, a, b, seg = 16) {
  const g = new THREE.Group();
  const m = cyl(material, r, 1, seg);
  g.add(m);
  g.userData.set = (p, q) => {
    const d = q.clone().sub(p); const len = d.length();
    g.position.copy(p).add(q).multiplyScalar(0.5);
    m.scale.set(1, Math.max(len, 1e-4), 1);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  };
  if (a && b) g.userData.set(a, b);
  return g;
}

// Ставит объект в точку a, ось Y — к точке b, ось Z — по возможности к front
function anyPerp(y) { return Math.abs(y.y) < 0.9 ? V(0, 1, 0).cross(y).normalize() : V(1, 0, 0).cross(y).normalize(); }
function orient(obj, a, b, front) {
  const y = b.clone().sub(a).normalize();
  let z = front.clone().sub(y.clone().multiplyScalar(front.dot(y)));
  if (z.lengthSq() < 1e-8) z = anyPerp(y);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  obj.position.copy(a);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// Двухзвенная IK: от корня s к цели t, длины a и b, колено/локоть смотрит в сторону pole
function ik2(s, t, a, b, pole) {
  const d0 = t.clone().sub(s);
  let d = d0.length();
  const u = d0.clone().normalize();
  d = Math.min(Math.max(d, Math.abs(a - b) + 1e-4), a + b - 1e-4);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)));
  if (v.lengthSq() < 1e-8) v = anyPerp(u);
  v.normalize();
  const mid = s.clone().add(u.clone().multiplyScalar(a * cosA)).add(v.clone().multiplyScalar(a * sinA));
  const end = s.clone().add(u.clone().multiplyScalar(d));
  return { mid, end, bend: v };
}

const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };

// ---------- Фигура ----------
export const DIM = { upper: 0.30, fore: 0.27, grip: 0.055, thigh: 0.44, shin: 0.43, ankle: 0.085 };
export const MUSCLES = ["chest", "delts", "triceps", "biceps", "forearms", "lats", "upperBack", "traps", "lowerBack", "abs", "obliques", "glutes", "quads", "hamstrings", "calves", "adductors"];

export function createFigure() {
  const skin = mat(COLORS.skin, { roughness: 0.55 });
  const mm = {};
  for (const k of MUSCLES) mm[k] = mat(COLORS.muscle, { roughness: 0.5 });
  const hair = mat(COLORS.hair, { roughness: 0.9 });
  const root = new THREE.Group();

  // Корпус: таз → живот → грудная клетка → шея → голова
  const pelvis = new THREE.Group(); root.add(pelvis);
  pelvis.add(at(ell(skin, 0.165, 0.11, 0.115), 0, 0.035, -0.005));
  for (const s of [1, -1]) {
    pelvis.add(at(ell(mm.glutes, 0.088, 0.105, 0.075), s * 0.07, -0.005, -0.068));
    pelvis.add(at(ell(mm.adductors, 0.05, 0.08, 0.06), s * 0.05, -0.07, 0.02));
  }
  const abdomen = new THREE.Group(); abdomen.position.set(0, 0.085, 0); pelvis.add(abdomen);
  abdomen.add(at(ell(skin, 0.14, 0.13, 0.1), 0, 0.09, -0.005));
  abdomen.add(at(ell(mm.abs, 0.072, 0.125, 0.04), 0, 0.085, 0.07));
  for (const s of [1, -1]) {
    abdomen.add(at(ell(mm.obliques, 0.045, 0.11, 0.07), s * 0.1, 0.08, 0.015));
    abdomen.add(at(ell(mm.lowerBack, 0.035, 0.13, 0.035), s * 0.035, 0.09, -0.08));
    const latLow = ell(mm.lats, 0.055, 0.1, 0.04); latLow.position.set(s * 0.08, 0.16, -0.058); latLow.rotation.z = s * 0.3; abdomen.add(latLow);
  }
  const chest = new THREE.Group(); chest.position.set(0, 0.19, 0); abdomen.add(chest);
  chest.add(at(ell(skin, 0.16, 0.17, 0.11), 0, 0.13, -0.005));
  for (const s of [1, -1]) {
    const pec = ell(mm.chest, 0.085, 0.068, 0.04); pec.position.set(s * 0.072, 0.17, 0.08); pec.rotation.z = s * -0.25; chest.add(pec);
    const lat = ell(mm.lats, 0.062, 0.17, 0.052); lat.position.set(s * 0.1, 0.08, -0.055); lat.rotation.z = s * 0.38; chest.add(lat);
    const ub = ell(mm.upperBack, 0.06, 0.08, 0.025); ub.position.set(s * 0.05, 0.17, -0.095); chest.add(ub);
  }
  const traps = ell(mm.traps, 0.125, 0.05, 0.065); traps.position.set(0, 0.255, -0.035); chest.add(traps);
  const neck = new THREE.Group(); neck.position.set(0, 0.285, -0.01); chest.add(neck);
  neck.add(limb(skin, 0.09, 0.052, 0.048));
  const head = new THREE.Group(); head.position.set(0, 0.085, 0.0); neck.add(head);
  head.add(at(ell(skin, 0.083, 0.105, 0.095), 0, 0.1, 0.012));
  head.add(at(ell(hair, 0.086, 0.07, 0.092), 0, 0.145, -0.006));
  for (const s of [1, -1]) head.add(at(ell(skin, 0.014, 0.026, 0.018), s * 0.082, 0.095, 0.0));
  head.add(at(ell(skin, 0.016, 0.022, 0.018), 0, 0.085, 0.105));

  // Руки и ноги: по сегменту на звено, мышцы — в локальных осях звена (Y вдоль, Z «вперёд»)
  const side = (s) => {
    const upper = new THREE.Group(); upper.add(limb(skin, DIM.upper, 0.047, 0.037, 0.004));
    const bi = ell(mm.biceps, 0.038, 0.085, 0.036); bi.position.set(0, 0.15, 0.026); upper.add(bi);
    const tri = ell(mm.triceps, 0.042, 0.1, 0.04); tri.position.set(0, 0.13, -0.022); upper.add(tri);
    const delt = ell(mm.delts, 0.064, 0.082, 0.062); delt.position.set(0, 0.025, 0); upper.add(delt);
    const fore = new THREE.Group(); fore.add(limb(skin, DIM.fore, 0.038, 0.026, 0.006));
    const fm = ell(mm.forearms, 0.042, 0.09, 0.04); fm.position.set(0, 0.07, 0); fore.add(fm);
    const hand = new THREE.Group(); hand.add(at(ell(skin, 0.033, 0.052, 0.024), 0, 0.04, 0));
    const thigh = new THREE.Group(); thigh.add(limb(skin, DIM.thigh, 0.078, 0.05, 0.008));
    const q = ell(mm.quads, 0.062, 0.17, 0.05); q.position.set(0, 0.2, 0.03); thigh.add(q);
    const h = ell(mm.hamstrings, 0.058, 0.16, 0.05); h.position.set(0, 0.2, -0.03); thigh.add(h);
    const shin = new THREE.Group(); shin.add(limb(skin, DIM.shin, 0.047, 0.032, 0.004));
    const c = ell(mm.calves, 0.046, 0.095, 0.048); c.position.set(0, 0.13, -0.03); shin.add(c);
    const foot = new THREE.Group();
    foot.add(at(ell(skin, 0.042, 0.035, 0.115), 0, -0.045, 0.065));
    for (const g of [upper, fore, hand, thigh, shin, foot]) root.add(g);
    return { upper, fore, hand, thigh, shin, foot, s };
  };
  const L = side(1), R = side(-1);
  return { root, pelvis, abdomen, chest, neck, head, L, R, mm, skin };
}

// ---------- Поза ----------
// Углы — в градусах. Пространства целей: world (мир), chest (грудная клетка), pelvis (таз).
export const STAND = {
  pelvis: [0, 0.95, 0], pelvisRot: [0, 0, 0], abs: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], scap: [0, 0],
  hands: { space: "chest", L: [0.235, -0.37, 0.03] }, elbow: { space: "chest", L: [0.25, -0.2, -1] },
  feet: { space: "world", L: [0.11, DIM.ankle, 0.0] }, knee: { space: "pelvis", L: [0.12, 0, 1] },
  toe: { space: "pelvis", L: [0.12, 0, 1] }, flex: [0, 0],
};

const mirror = (v) => [-v[0], v[1], v[2]];
function sides(spec) {
  const L = spec.L, R = spec.R || mirror(spec.L);
  return { L, R, space: spec.space || "world" };
}
export function lerpPose(a, b, t) {
  if (typeof a === "number") return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((x, i) => lerpPose(x, b[i], t));
  if (a && typeof a === "object") {
    const o = {};
    for (const k of Object.keys(a)) o[k] = k === "space" ? a[k] : (b && b[k] !== undefined ? lerpPose(a[k], b[k], t) : a[k]);
    return o;
  }
  return a;
}
export function merge(base, over) {
  const o = JSON.parse(JSON.stringify(base));
  for (const [k, v] of Object.entries(over || {})) {
    if (v && typeof v === "object" && !Array.isArray(v) && o[k] && typeof o[k] === "object" && !Array.isArray(o[k])) {
      // L/R/space: если задан только L — R отражается заново
      o[k] = { ...o[k], ...v };
      if (v.L && !v.R) delete o[k].R;
    } else o[k] = JSON.parse(JSON.stringify(v));
  }
  return o;
}
// Нормализует обе стороны, чтобы интерполяция шла по одинаковым ключам
export function normPose(p) {
  const o = JSON.parse(JSON.stringify(p));
  for (const k of ["hands", "elbow", "feet", "knee", "toe"]) { const s = sides(o[k]); o[k] = { space: s.space, L: s.L, R: s.R }; }
  return o;
}

const tmpM = new THREE.Matrix4();
function toWorld(space, v, fig, dir = false) {
  const p = V(...v);
  if (space === "world") return p;
  const node = space === "chest" ? fig.chest : fig.pelvis;
  node.updateWorldMatrix(true, false);
  if (dir) return p.transformDirection(node.matrixWorld);
  return p.applyMatrix4(node.matrixWorld);
}

export function applyPose(fig, pose) {
  const p = normPose(pose);
  fig.pelvis.position.set(...p.pelvis);
  if (p.pelvisAxes) {
    // Таз задан направлениями: up — от таза к голове, front — куда смотрит живот
    const y = V(...p.pelvisAxes.up).normalize();
    const f = V(...p.pelvisAxes.front);
    const z = f.sub(y.clone().multiplyScalar(f.dot(y))).normalize();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    fig.pelvis.quaternion.setFromRotationMatrix(tmpM.makeBasis(x, y, z));
  } else fig.pelvis.rotation.set(p.pelvisRot[0] * D, p.pelvisRot[1] * D, p.pelvisRot[2] * D, "YXZ");
  fig.abdomen.rotation.set(p.abs[0] * D, p.abs[1] * D, p.abs[2] * D, "YXZ");
  fig.chest.rotation.set(p.chest[0] * D, p.chest[1] * D, p.chest[2] * D, "YXZ");
  fig.neck.rotation.set(p.neck[0] * D, p.neck[1] * D, p.neck[2] * D, "YXZ");
  fig.head.rotation.set(p.head[0] * D, p.head[1] * D, p.head[2] * D, "YXZ");
  fig.root.updateMatrixWorld(true);

  const out = { hands: {}, feet: {}, shoulders: {}, hips: {} };
  for (const S of ["L", "R"]) {
    const s = S === "L" ? 1 : -1;
    const side = fig[S];
    // Плечо: от грудной клетки, с поднятием/сведением лопаток (scap = [вверх, вперёд])
    const sh = V(s * 0.19, 0.235 + p.scap[0], -0.015 + p.scap[1]).applyMatrix4(fig.chest.matrixWorld);
    const target = toWorld(p.hands.space, p.hands[S], fig);
    const pole = toWorld(p.elbow.space, p.elbow[S], fig, true);
    const arm = ik2(sh, target, DIM.upper, DIM.fore + DIM.grip, pole);
    const wristDir = arm.end.clone().sub(arm.mid).normalize();
    const wrist = arm.mid.clone().add(wristDir.clone().multiplyScalar(DIM.fore));
    orient(side.upper, sh, arm.mid, arm.bend.clone().negate());
    orient(side.fore, arm.mid, wrist, arm.bend.clone().negate());
    orient(side.hand, wrist, wrist.clone().add(wristDir), arm.bend.clone().negate());
    out.hands[S] = arm.end; out.shoulders[S] = sh;

    const hip = V(s * 0.095, 0, 0).applyMatrix4(fig.pelvis.matrixWorld);
    const ankle = toWorld(p.feet.space, p.feet[S], fig);
    const kpole = toWorld(p.knee.space, p.knee[S], fig, true);
    const leg = ik2(hip, ankle, DIM.thigh, DIM.shin, kpole);
    orient(side.thigh, hip, leg.mid, leg.bend);
    orient(side.shin, leg.mid, leg.end, leg.bend.clone());
    const shinDir = leg.end.clone().sub(leg.mid).normalize();
    const toe = toWorld(p.toe.space, p.toe[S], fig, true).normalize();
    // Стопа: Z — к носку, Y — «вверх» по голени
    const up = shinDir.clone().negate();
    let z = toe.clone().sub(up.clone().multiplyScalar(toe.dot(up)));
    if (z.lengthSq() < 1e-6) z = anyPerp(up);
    z.normalize();
    const x = new THREE.Vector3().crossVectors(up, z).normalize();
    side.foot.position.copy(leg.end);
    side.foot.quaternion.setFromRotationMatrix(tmpM.makeBasis(x, up, z));
    // flex — подошвенное сгибание стопы (носок тянется вдоль голени), градусы
    const fl = p.flex ? p.flex[S === "L" ? 0 : 1] : 0;
    if (fl) side.foot.rotateX(fl * D);
    out.feet[S] = leg.end; out.hips[S] = hip;
  }
  out.chestMatrix = fig.chest.matrixWorld.clone();
  out.pelvisMatrix = fig.pelvis.matrixWorld.clone();
  return out;
}

export function colorMuscles(fig, primary = [], secondary = []) {
  for (const [k, m] of Object.entries(fig.mm)) {
    m.color.set(primary.includes(k) ? COLORS.primary : secondary.includes(k) ? COLORS.secondary : COLORS.muscle);
  }
}

// ---------- Ключевые кадры ----------
const ease = (t) => t * t * (3 - 2 * t);
// keys: [[t, pose], ...] от 0 до 1, последняя поза — обычно равна первой (петля)
export function poseAt(keys, t) {
  const ks = keys.map(([kt, p]) => [kt, normPose(p)]);
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) {
    const [t0, p0] = ks[i], [t1, p1] = ks[i + 1];
    if (t >= t0 && t <= t1) return lerpPose(p0, p1, ease((t - t0) / Math.max(1e-6, t1 - t0)));
  }
  return ks[ks.length - 1][1];
}
// Типичная петля: A → B → (пауза) → A
export function loop(A, B, { down = 0.42, hold = 0.1, holdA = 0.06 } = {}) {
  return [[0, A], [holdA, A], [holdA + down, B], [holdA + down + hold, B], [1, A]];
}
