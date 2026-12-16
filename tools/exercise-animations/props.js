// Снаряды и тренажёры для анимаций RITM. Каждый строитель возвращает { obj, update(state), fit }.
// state — результат applyPose: мировые точки кистей, стоп, плеч, таза.
import * as THREE from "three";
import { COLORS, box, cyl, rod, D } from "./engine.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0, ...o });
const mats = {
  frame: M(COLORS.frame, { metalness: 0.45, roughness: 0.42 }),
  frameDark: M(COLORS.frameDark, { metalness: 0.35, roughness: 0.5 }),
  pad: M(COLORS.pad, { roughness: 0.7 }),
  plate: M(COLORS.plate, { roughness: 0.5, metalness: 0.2 }),
  rim: M(COLORS.plateRim, { roughness: 0.45, metalness: 0.3 }),
  chrome: M(COLORS.chrome, { metalness: 0.85, roughness: 0.28 }),
  cable: M(COLORS.cable, { roughness: 0.6 }),
  mat: M(COLORS.mat, { roughness: 0.85 }),
  wall: M(COLORS.wall, { roughness: 0.95 }),
  stack: M(0x23262b, { roughness: 0.55, metalness: 0.2 }),
};
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
const alignY = (obj, dir) => obj.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
const handFrame = (fig, S) => fig[S].hand;

// ---- Свободные веса ----
function plateDisc(r, th) {
  const g = new THREE.Group();
  g.add(cyl(mats.plate, r, th, 40));
  const rim = cyl(mats.rim, r * 1.0, th * 1.08, 40); rim.scale.set(1, 1, 1); g.add(rim);
  const hub = cyl(mats.chrome, r * 0.18, th * 1.2, 20); g.add(hub);
  rim.material = mats.rim; rim.scale.set(1.0, 1, 1.0);
  // обод — тонкое кольцо по краю
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, th * 0.18, 10, 48), mats.rim);
  ring.rotation.x = Math.PI / 2; ring.castShadow = true; g.add(ring);
  g.remove(rim);
  return g;
}
export function barbell(fig, { len = 2.05, plateR = 0.225, plates = 2, offset = [0, 0, 0] } = {}) {
  const g = new THREE.Group();
  g.add(cyl(mats.chrome, 0.0145, len * 0.72, 16));
  for (const s of [1, -1]) {
    const sleeve = cyl(mats.chrome, 0.026, len * 0.17, 20); sleeve.position.y = s * len * 0.42; g.add(sleeve);
    const collar = cyl(mats.chrome, 0.034, 0.02, 20); collar.position.y = s * len * 0.335; g.add(collar);
    for (let i = 0; i < plates; i++) {
      const p = plateDisc(plateR * (1 - i * 0.18), 0.045); p.position.y = s * (len * 0.36 + i * 0.05); g.add(p);
    }
  }
  return {
    obj: g, fit: true,
    update(st) {
      const L = st.hands.L, R = st.hands.R;
      g.position.copy(mid(L, R)).add(V(...offset));
      alignY(g, L.clone().sub(R));
    },
  };
}
export function dumbbells(fig, { axis = "x", axisSpace = "chest", r = 0.062, hands = ["L", "R"], single = false, drop = 0.12 } = {}) {
  if (single) {
    // одна гантель вертикально между ладонями (присед с гантелью у груди)
    const d = new THREE.Group();
    d.add(cyl(mats.chrome, 0.018, 0.2, 14));
    for (const s of [1, -1]) { const h = cyl(mats.plate, 0.085, 0.08, 6); h.position.y = s * 0.15; d.add(h); }
    return { obj: d, fit: true, update(st) { const up = V(0, 1, 0).transformDirection(st.chestMatrix); d.position.copy(mid(st.hands.L, st.hands.R)).add(up.clone().multiplyScalar(-drop)); alignY(d, up); } };
  }
  const g = new THREE.Group();
  const bells = {};
  for (const S of hands) {
    const d = new THREE.Group();
    d.add(cyl(mats.chrome, 0.016, 0.15, 14));
    for (const s of [1, -1]) { const h = cyl(mats.plate, r, 0.07, 6); h.position.y = s * 0.11; d.add(h); }
    g.add(d); bells[S] = d;
  }
  return {
    obj: g, fit: true,
    update(st) {
      for (const S of hands) {
        const h = handFrame(fig, S); const d = bells[S];
        d.position.copy(st.hands[S]);
        let ax;
        if (Array.isArray(axis)) { ax = V(...axis); if (axisSpace === "chest") ax.transformDirection(st.chestMatrix); }
        else { ax = axis === "x" ? V(1, 0, 0) : axis === "z" ? V(0, 0, 1) : V(0, 1, 0); ax.applyQuaternion(h.quaternion); }
        alignY(d, ax);
      }
    },
  };
}
export function kettlebell(fig, { hand = "both", dir = [0, -1, 0], space = "world", lift = 0 } = {}) {
  const g = new THREE.Group();
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), mats.plate); bell.scale.set(1, 0.95, 1); bell.castShadow = true;
  bell.position.y = -0.14; g.add(bell);
  const base = cyl(mats.plate, 0.07, 0.02, 24); base.position.y = -0.235; g.add(base);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.013, 12, 32, Math.PI), mats.plate); handle.castShadow = true;
  handle.position.y = -0.055; g.add(handle);
  for (const s of [1, -1]) { const horn = cyl(mats.plate, 0.013, 0.07, 10); horn.position.set(s * 0.06, -0.085, 0); g.add(horn); }
  return {
    obj: g, fit: true,
    update(st) {
      const p = hand === "both" ? mid(st.hands.L, st.hands.R) : st.hands[hand].clone();
      g.position.copy(p).add(V(0, lift, 0));
      let d = V(...dir);
      if (space === "chest") d.transformDirection(st.chestMatrix);
      if (space === "forearm") { const S = hand === "both" ? "L" : hand; d = st.hands[S].clone().sub(fig[S].fore.position).normalize(); }
      if (space === "rack") {
        // гиря лежит на тыльной стороне предплечья: чуть к локтю и наружу от сгиба руки
        const S = hand === "both" ? "L" : hand;
        const toElbow = fig[S].fore.position.clone().sub(st.hands[S]).normalize();
        const back = V(0, 0, -1).applyQuaternion(fig[S].fore.quaternion);
        d = toElbow.add(back.multiplyScalar(0.85)).add(V(...dir).multiplyScalar(0.25));
      }
      g.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize());
      if (hand === "both") {
        const across = st.hands.L.clone().sub(st.hands.R).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0).applyQuaternion(g.quaternion), across);
        g.quaternion.premultiply(q);
      }
    },
  };
}

// ---- Скамьи, коврик, стена, тумба ----
export function bench(fig, { at = [0, 0, 0], len = 1.2, h = 0.44, w = 0.3, yaw = 0, incline = 0, back = 0.62, uprights = false } = {}) {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.y = yaw * D;
  if (!incline) {
    const pad = box(mats.pad, w, 0.075, len, 0.03); pad.position.set(0, h - 0.0375, 0); g.add(pad);
    const rail = box(mats.frameDark, 0.06, 0.05, len * 0.9, 0.01); rail.position.set(0, h - 0.1, 0); g.add(rail);
    for (const z of [-len * 0.4, len * 0.4]) {
      const leg = box(mats.frameDark, 0.06, h - 0.1, 0.06, 0.01); leg.position.set(0, (h - 0.1) / 2, z); g.add(leg);
      const foot = box(mats.frameDark, w * 1.25, 0.04, 0.07, 0.01); foot.position.set(0, 0.02, z); g.add(foot);
    }
  } else {
    // сиденье + наклонная спинка (спинка уходит к -Z)
    const seat = box(mats.pad, w, 0.075, 0.36, 0.03); seat.position.set(0, h - 0.0375, 0.12); g.add(seat);
    const bk = box(mats.pad, w, 0.075, back + 0.4, 0.03);
    const a = incline * D;
    bk.position.set(0, h + Math.sin(a) * (back + 0.4) / 2 - 0.02, -0.06 - Math.cos(a) * (back + 0.4) / 2);
    bk.rotation.x = a; g.add(bk);
    const post = box(mats.frameDark, 0.06, h - 0.1, 0.06, 0.01); post.position.set(0, (h - 0.1) / 2, 0.1); g.add(post);
    const strut = box(mats.frameDark, 0.05, 0.05, 0.9, 0.01); strut.position.set(0, 0.05, -0.2); g.add(strut);
    const brace = box(mats.frameDark, 0.05, Math.sin(a) * 0.7, 0.05, 0.01); brace.position.set(0, Math.sin(a) * 0.35 + 0.05, -0.55); brace.rotation.x = -0.3; g.add(brace);
    for (const z of [0.25, -0.6]) { const foot = box(mats.frameDark, w * 1.25, 0.04, 0.07, 0.01); foot.position.set(0, 0.02, z); g.add(foot); }
  }
  if (uprights) {
    for (const s of [1, -1]) {
      const up = box(mats.frame, 0.05, 1.15, 0.05, 0.01); up.position.set(s * 0.52, 0.575, -len / 2 + 0.05); g.add(up);
      const hook = box(mats.frame, 0.05, 0.04, 0.12, 0.01); hook.position.set(s * 0.52, 1.0, -len / 2 + 0.1); g.add(hook);
      const ft = box(mats.frame, 0.08, 0.04, 0.5, 0.01); ft.position.set(s * 0.52, 0.02, -len / 2 + 0.05); g.add(ft);
    }
  }
  return { obj: g, fit: false, update() {} };
}
export function mat(fig, { at = [0, 0, 0], len = 1.9, w = 0.7, yaw = 0 } = {}) {
  const m = box(mats.mat, w, 0.018, len, 0.009); m.position.set(at[0], 0.009, at[2]); m.rotation.y = yaw * D; m.castShadow = false;
  return { obj: m, fit: false, update() {} };
}
export function wall(fig, { z = -0.4, w = 2.4, h = 2.0 } = {}) {
  const m = box(mats.wall, w, h, 0.08, 0.01); m.position.set(0, h / 2, z - 0.04);
  return { obj: m, fit: false, update() {} };
}
export function block(fig, { at = [0, 0, 0], size = [0.4, 0.45, 0.4], color = "pad" } = {}) {
  const m = box(mats[color] || mats.pad, ...size, 0.03); m.position.set(at[0], size[1] / 2, at[2]);
  return { obj: m, fit: false, update() {} };
}

// ---- Блочные тренажёры ----
function stackColumn(g, x, z, h = 2.2) {
  for (const s of [1, -1]) { const p = box(mats.frame, 0.07, h, 0.07, 0.012); p.position.set(x + s * 0.16, h / 2, z); g.add(p); }
  const top = box(mats.frame, 0.42, 0.07, 0.09, 0.012); top.position.set(x, h, z); g.add(top);
  const base = box(mats.frame, 0.5, 0.05, 0.5, 0.012); base.position.set(x, 0.025, z); g.add(base);
  for (let i = 0; i < 10; i++) { const pl = box(mats.stack, 0.24, 0.045, 0.16, 0.008); pl.position.set(x, 0.12 + i * 0.05, z); g.add(pl); }
  const guide = cyl(mats.chrome, 0.012, h - 0.6, 10); guide.position.set(x, 0.3 + (h - 0.6) / 2, z); g.add(guide);
}
function pulley(g, p, axis = "x") {
  const w = cyl(mats.frameDark, 0.055, 0.035, 24); w.position.copy(p);
  if (axis === "x") w.rotation.z = Math.PI / 2; else w.rotation.x = Math.PI / 2;
  g.add(w);
}
// Верхний блок: сидя лицом к стойке (+Z), блок над головой, валики над бёдрами
export function latMachine(fig, { pulleyAt = [0, 2.2, 0.12], seatH = 0.46, kneeZ = 0.3, kneeY = 0.7 } = {}) {
  const g = new THREE.Group();
  stackColumn(g, 0, 0.78, 2.3);
  const beam = box(mats.frame, 0.08, 0.08, 0.75, 0.012); beam.position.set(0, 2.26, 0.43); g.add(beam);
  pulley(g, V(...pulleyAt), "z");
  const seat = box(mats.pad, 0.38, 0.07, 0.4, 0.03); seat.position.set(0, seatH - 0.035, -0.02); g.add(seat);
  const post = box(mats.frame, 0.07, seatH - 0.07, 0.07, 0.01); post.position.set(0, (seatH - 0.07) / 2, 0.05); g.add(post);
  const rail = box(mats.frame, 0.07, 0.05, 0.9, 0.01); rail.position.set(0, 0.025, 0.38); g.add(rail);
  const kp = box(mats.frame, 0.05, kneeY - seatH + 0.12, 0.05, 0.01); kp.position.set(0, (kneeY + seatH) / 2 - 0.04, kneeZ + 0.06); g.add(kp);
  for (const s of [1, -1]) { const r = cyl(mats.pad, 0.05, 0.2, 20); r.rotation.z = Math.PI / 2; r.position.set(s * 0.13, kneeY, kneeZ); g.add(r); }
  const cable = rod(mats.cable, 0.006); g.add(cable);
  // Широкий гриф с загнутыми концами
  const bar = new THREE.Group();
  bar.add(cyl(mats.chrome, 0.016, 1.0, 14));
  for (const s of [1, -1]) { const tip = cyl(mats.chrome, 0.016, 0.22, 14); tip.position.set(0.04, s * 0.58, 0); tip.rotation.z = s * -0.35; bar.add(tip); }
  g.add(bar);
  return {
    obj: g, fit: false,
    update(st) {
      const c = mid(st.hands.L, st.hands.R);
      bar.position.copy(c); alignY(bar, st.hands.L.clone().sub(st.hands.R));
      cable.userData.set(V(...pulleyAt).add(V(0, -0.05, 0)), c);
    },
  };
}
// Стойка с блоком на заданной высоте; рукоять — канат, V-гриф или прямая
export function cableStation(fig, { column = [0, 0, 0.9], pulleyAt = [0, 1.9, 0.82], handle = "rope", seat = null, footplate = null } = {}) {
  const g = new THREE.Group();
  stackColumn(g, column[0], column[2], 2.2);
  pulley(g, V(...pulleyAt), "x");
  const arm = box(mats.frame, 0.06, 0.06, Math.abs(pulleyAt[2] - column[2]) + 0.06, 0.01);
  arm.position.set(pulleyAt[0], pulleyAt[1], (pulleyAt[2] + column[2]) / 2); if (Math.abs(pulleyAt[2] - column[2]) > 0.05) g.add(arm);
  if (seat) {
    const s = box(mats.pad, 0.36, 0.07, 0.42, 0.03); s.position.set(seat[0], seat[1] - 0.035, seat[2]); g.add(s);
    const p = box(mats.frame, 0.07, seat[1] - 0.07, 0.07, 0.01); p.position.set(seat[0], (seat[1] - 0.07) / 2, seat[2]); g.add(p);
    const rail = box(mats.frame, 0.07, 0.05, Math.abs(column[2] - seat[2]) + 0.2, 0.01); rail.position.set(seat[0], 0.025, (column[2] + seat[2]) / 2); g.add(rail);
  }
  if (footplate) {
    const f = box(mats.frameDark, 0.5, 0.3, 0.05, 0.01); f.position.set(footplate[0], footplate[1], footplate[2]); f.rotation.x = -0.35; g.add(f);
  }
  const cable = rod(mats.cable, 0.006); g.add(cable);
  const h = new THREE.Group(); g.add(h);
  const ropes = [];
  if (handle === "rope") {
    for (let i = 0; i < 2; i++) { const r = rod(mats.pad, 0.016); ropes.push(r); h.add(r); }
  } else if (handle === "v") {
    for (let i = 0; i < 2; i++) { const r = rod(mats.chrome, 0.014); ropes.push(r); h.add(r); }
  } else {
    const b = cyl(mats.chrome, 0.016, 0.55, 14); h.add(b); h.userData.bar = b;
  }
  return {
    obj: g, fit: false,
    update(st) {
      const L = st.hands.L, R = st.hands.R; const c = mid(L, R);
      const pa = V(...pulleyAt);
      const dirToPulley = pa.clone().sub(c).normalize();
      const knot = c.clone().add(dirToPulley.clone().multiplyScalar(handle === "bar" ? 0 : 0.14));
      cable.userData.set(pa, knot);
      if (ropes.length) { ropes[0].userData.set(knot, L); ropes[1].userData.set(knot, R); }
      else { h.userData.bar.position.copy(c); alignY(h.userData.bar, L.clone().sub(R)); }
    },
  };
}
// Жим ногами под 45°: платформа ходит по направляющим вместе со стопами
export function legPress(fig, { seatAt = [0, 0.42, 0], angle = 45, path = [0, 0.95, 0.45] } = {}) {
  const g = new THREE.Group();
  const a = angle * D; const dir = V(0, Math.sin(a), Math.cos(a));
  const n = V(0, -Math.cos(a), Math.sin(a)); // перпендикуляр к ходу платформы, «под» неё
  const seat = box(mats.pad, 0.42, 0.07, 0.45, 0.03); seat.position.set(seatAt[0], seatAt[1], seatAt[2]); seat.rotation.x = -0.12; g.add(seat);
  const back = box(mats.pad, 0.42, 0.07, 0.72, 0.03); back.position.set(0, seatAt[1] + 0.29, seatAt[2] - 0.4); back.rotation.x = 0.95; g.add(back);
  const sp = box(mats.frame, 0.07, seatAt[1] - 0.05, 0.07, 0.01); sp.position.set(0, (seatAt[1] - 0.05) / 2, seatAt[2]); g.add(sp);
  const bp = box(mats.frame, 0.07, 0.6, 0.07, 0.01); bp.position.set(0, 0.3, seatAt[2] - 0.55); g.add(bp);
  const base = box(mats.frame, 0.5, 0.06, 2.1, 0.012); base.position.set(0, 0.03, 0.55); g.add(base);
  const P = V(...path);
  for (const s of [1, -1]) {
    const railLen = 1.25;
    const c = P.clone().add(dir.clone().multiplyScalar(0.35)).add(n.clone().multiplyScalar(0.14)); c.x = s * 0.34;
    const r = box(mats.frame, 0.06, 0.06, railLen, 0.01); r.position.copy(c); r.quaternion.setFromUnitVectors(V(0, 0, 1), dir); g.add(r);
    const end = c.clone().add(dir.clone().multiplyScalar(railLen / 2 - 0.05));
    const leg = box(mats.frame, 0.06, end.y, 0.06, 0.01); leg.position.set(s * 0.34, end.y / 2, end.z); g.add(leg);
    const low = c.clone().add(dir.clone().multiplyScalar(-railLen / 2 + 0.05));
    const leg2 = box(mats.frame, 0.06, low.y, 0.06, 0.01); leg2.position.set(s * 0.34, low.y / 2, low.z); g.add(leg2);
  }
  const sled = new THREE.Group(); g.add(sled);
  const plate = box(mats.frameDark, 0.62, 0.05, 0.55, 0.01); sled.add(plate);
  for (const s of [1, -1]) {
    const horn = cyl(mats.chrome, 0.025, 0.22, 16); horn.position.set(s * 0.22, -0.16, 0.16); sled.add(horn);
    const w = plateDisc(0.13, 0.04); w.position.set(s * 0.22, -0.2, 0.16); sled.add(w);
  }
  return {
    obj: g, fit: false,
    update(st) {
      const c = mid(st.feet.L, st.feet.R);
      // плоскость платформы проходит под подошвами (подошва ≈ 0.09 от голеностопа вдоль хода)
      sled.position.copy(c).add(dir.clone().multiplyScalar(0.1));
      sled.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().negate());
    },
  };
}
// Разгибание / сгибание ног сидя: сиденье, спинка, валик у голени на рычаге
export function legMachine(fig, { seatH = 0.5, pivot = [0, 0.5, 0.3], pad = "front", backAngle = -12 } = {}) {
  const g = new THREE.Group();
  const seat = box(mats.pad, 0.42, 0.07, 0.48, 0.03); seat.position.set(0, seatH - 0.035, 0.02); g.add(seat);
  const back = box(mats.pad, 0.42, 0.62, 0.07, 0.03); back.position.set(0, seatH + 0.32, -0.25); back.rotation.x = backAngle * D; g.add(back);
  const post = box(mats.frame, 0.08, seatH, 0.08, 0.01); post.position.set(0, seatH / 2, -0.05); g.add(post);
  const base = box(mats.frame, 0.5, 0.05, 1.1, 0.012); base.position.set(0, 0.025, 0.15); g.add(base);
  for (const s of [1, -1]) { const h = box(mats.frame, 0.04, 0.04, 0.3, 0.01); h.position.set(s * 0.26, seatH - 0.02, 0.05); g.add(h); }
  const pv = V(...pivot);
  const hub = cyl(mats.frameDark, 0.05, 0.12, 20); hub.rotation.z = Math.PI / 2; hub.position.set(0.28, pv.y, pv.z); g.add(hub);
  const lever = rod(mats.frame, 0.022); g.add(lever);
  const roller = cyl(mats.pad, 0.055, 0.36, 22); roller.rotation.z = Math.PI / 2; g.add(roller);
  const thighPad = cyl(mats.pad, 0.05, 0.36, 22); thighPad.rotation.z = Math.PI / 2; if (pad === "back") { thighPad.position.set(0, seatH + 0.2, 0.22); g.add(thighPad); }
  return {
    obj: g, fit: false,
    update(st) {
      const c = mid(st.feet.L, st.feet.R);
      const sh = st.feet.L.clone().sub(fig.L.shin.position).normalize(); // направление голени
      const front = new THREE.Vector3().crossVectors(V(1, 0, 0), sh).normalize();
      const off = pad === "front" ? front.clone().multiplyScalar(-0.085) : front.clone().multiplyScalar(0.085);
      const rp = c.clone().add(off).add(sh.clone().multiplyScalar(-0.06));
      roller.position.copy(rp);
      lever.userData.set(V(0.28, pv.y, pv.z), V(0.28, rp.y, rp.z));
      const arm2 = lever.children[0];
      arm2.visible = true;
    },
  };
}
// Тренажёр для гиперэкстензии 45°
export function hyperBench(fig, { hipPad = [0, 0.98, 0.15], footAt = [0, 0.2, -0.55] } = {}) {
  const g = new THREE.Group();
  const a = 45 * D;
  const pad = box(mats.pad, 0.4, 0.07, 0.34, 0.03); pad.position.set(...hipPad); pad.rotation.x = -a; g.add(pad);
  const fp = box(mats.frameDark, 0.42, 0.03, 0.28, 0.01); fp.position.set(...footAt); fp.rotation.x = -a; g.add(fp);
  const roll = cyl(mats.pad, 0.045, 0.34, 20); roll.rotation.z = Math.PI / 2; roll.position.set(footAt[0], footAt[1] + 0.2, footAt[2] - 0.02); g.add(roll);
  const frame = rod(mats.frame, 0.03, V(0, 0.06, -0.75), V(0, 0.06, 0.55)); g.add(frame);
  g.add(rod(mats.frame, 0.03, V(0, 0.06, -0.55), V(0, footAt[1] + 0.2, footAt[2])));
  g.add(rod(mats.frame, 0.03, V(0, footAt[1] + 0.05, footAt[2] + 0.05), V(0, hipPad[1] - 0.08, hipPad[2] - 0.05)));
  g.add(rod(mats.frame, 0.03, V(0, 0.06, 0.45), V(0, hipPad[1] - 0.1, hipPad[2])));
  return { obj: g, fit: false, update() {} };
}

export function shinRoller(fig, { side = "back", pivot = [0, 0.6, 0.4], arm = 0.3 } = {}) {
  const g = new THREE.Group();
  const roller = cyl(mats.pad, 0.055, 0.36, 22); roller.rotation.z = Math.PI / 2; g.add(roller);
  const lever = rod(mats.frame, 0.022); g.add(lever);
  const hub = cyl(mats.frameDark, 0.05, 0.12, 20); hub.rotation.z = Math.PI / 2; hub.position.set(arm, pivot[1], pivot[2]); g.add(hub);
  return {
    obj: g, fit: false,
    update(st) {
      const c = mid(st.feet.L, st.feet.R);
      const knee = mid(fig.L.shin.position, fig.R.shin.position);
      const sh = c.clone().sub(knee).normalize();
      // «перед» голени — в сторону, куда смотрит колено (ось Z звена голени)
      const front = V(0, 0, 1).applyQuaternion(fig.L.shin.quaternion);
      const rp = c.clone().add(front.multiplyScalar(side === "front" ? 0.09 : -0.09)).add(sh.multiplyScalar(-0.07));
      roller.position.copy(rp);
      hub.position.set(arm, knee.y, knee.z);
      lever.userData.set(V(arm, knee.y, knee.z), V(arm, rp.y, rp.z));
    },
  };
}
export function handles(fig, { at = [[0.28, 0.5, 0.0], [-0.28, 0.5, 0.0]] } = {}) {
  const g = new THREE.Group();
  for (const p of at) { const h = cyl(mats.pad, 0.025, 0.14, 14); h.position.set(...p); h.rotation.x = Math.PI / 2; g.add(h); const r = rod(mats.frame, 0.018, V(p[0], 0.0, p[2] - 0.05), V(p[0], p[1], p[2] - 0.05)); g.add(r); }
  return { obj: g, fit: false, update() {} };
}

export const PROPS = { shinRoller, handles,  barbell, dumbbells, kettlebell, bench, mat, wall, block, latMachine, cableStation, legPress, legMachine, hyperBench };
