// Движения упражнений RITM (ключи совпадают с EX в src/App.jsx).
// Координаты в метрах: Y — вверх, фигура в стойке смотрит на +Z, её левая сторона — +X.
// cam.yaw: 0 — спереди, 90 — слева от фигуры, 180 — сзади.
import { STAND, merge, loop, DIM } from "./engine.js";

const A = DIM.ankle;
const W = (L, R) => (R ? { space: "world", L, R } : { space: "world", L });
const C = (L, R) => (R ? { space: "chest", L, R } : { space: "chest", L });
const P = (L, R) => (R ? { space: "pelvis", L, R } : { space: "pelvis", L });
const keys = (...k) => k; // [[t, поза], ...]

// ---------- Базовые положения ----------
const SEAT = merge(STAND, {
  pelvis: [0, 0.535, -0.02],
  feet: W([0.15, 0.105, 0.46]), knee: W([0.15, 0.6, 1]), toe: W([0.12, 0, 1]),
});
// Лёжа на спине на скамье, голова к -Z
const LIE = merge(STAND, {
  pelvis: [0, 0.585, 0.3], pelvisRot: [-90, 0, 0], chest: [-6, 0, 0], neck: [8, 0, 0],
  feet: W([0.3, A, 0.74]), knee: W([0.35, 1, 0.25]), toe: W([0.25, 0, 1]),
});
// Лёжа на спине на полу, колени согнуты, стопы на полу
const FLOOR = merge(STAND, {
  pelvis: [0, 0.135, 0], pelvisRot: [-90, 0, 0], neck: [4, 0, 0],
  feet: W([0.13, A, 0.45]), knee: W([0.25, 1, 0.2]), toe: W([0.05, 0, 1]),
  hands: W([0.27, 0.035, 0.02]), elbow: W([0.3, 1, 0]),
});
// Стоя с опущенными руками (кисти — в мировых координатах, чтобы снаряд шёл вертикально)
const HANG = merge(STAND, { hands: W([0.235, 0.84, 0.09]), elbow: W([0.2, 0, -1]) });

// Приседание: верх и низ с заданными руками
function squatPair(hands, elbow, { depth = 0.5, back = -0.27, lean = 38, stance = 0.17, toeOut = 0.35, abs = 4 } = {}) {
  const legs = { feet: W([stance, A, 0.03]), knee: W([toeOut + 0.05, 0, 1]), toe: W([toeOut, 0, 1]) };
  return [
    merge(STAND, { ...legs, hands, elbow }),
    merge(STAND, { ...legs, hands, elbow, pelvis: [0, depth, back], pelvisRot: [lean, 0, 0], abs: [abs, 0, 0], neck: [-lean * 0.6, 0, 0], head: [-6, 0, 0] }),
  ];
}

// Отжимания: стопы на месте, тело — прямая линия, плечи над кистями
function pushPair({ hands, elbowTop, elbowBottom, feetY = 0.15, top = [0, 0.45, -0.03, 69], bottom = [0, 0.21, 0.02, 85.4] }) {
  const legs = { feet: W([0.1, feetY, -0.86]), knee: W([0, -1, 0]), toe: W([0, -1, 0.15]) };
  return [
    merge(STAND, { ...legs, pelvis: top.slice(0, 3), pelvisRot: [top[3], 0, 0], neck: [-12, 0, 0], hands, elbow: elbowTop }),
    merge(STAND, { ...legs, pelvis: bottom.slice(0, 3), pelvisRot: [bottom[3], 0, 0], neck: [-14, 0, 0], hands, elbow: elbowBottom }),
  ];
}

// Наклон с прямыми руками вниз (становая, румынская тяга)
const HINGE_LEGS = { feet: W([0.13, A, 0.0]), knee: W([0.2, 0, 1]), toe: W([0.2, 0, 1]) };

export const EXERCISES = {
  // ===================== НОГИ И ЯГОДИЦЫ =====================
  squat: {
    name: "Приседания со штангой", seconds: 3,
    primary: ["quads", "glutes"], secondary: ["adductors", "hamstrings", "lowerBack"],
    cam: { yaw: 38, pitch: 8 },
    props: [["barbell", {}]],
    keys: loop(...squatPair(C([0.42, 0.255, -0.12]), C([0.3, -1, -0.5]), { depth: 0.49, back: -0.28, lean: 40 })),
  },
  bwsquat: {
    name: "Приседания с весом тела", seconds: 2.8,
    primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors"],
    cam: { yaw: 40, pitch: 8 },
    keys: (() => {
      const [a, b] = squatPair(W([0.2, 0.9, 0.14]), W([0.3, -0.4, -1]), { depth: 0.48, back: -0.26, lean: 36 });
      b.hands = W([0.15, 0.97, 0.66]); b.elbow = W([0.3, -1, 0]);
      return loop(a, b);
    })(),
  },
  dbSquat: {
    name: "Присед с гантелью у груди", seconds: 3,
    primary: ["quads", "glutes"], secondary: ["adductors", "abs"],
    cam: { yaw: 35, pitch: 8 },
    props: [["dumbbells", { single: true, drop: 0.1 }]],
    keys: loop(...squatPair(C([0.055, 0.12, 0.2]), C([0.4, -1, 0.15]), { depth: 0.47, back: -0.2, lean: 26, abs: 0 })),
  },
  kbGoblet: {
    name: "Присед с гирей у груди", seconds: 3,
    primary: ["quads", "glutes"], secondary: ["adductors", "abs"],
    cam: { yaw: 35, pitch: 8 },
    props: [["kettlebell", { hand: "both", dir: [0, -1, 0.15] }]],
    keys: loop(...squatPair(C([0.06, 0.16, 0.19]), C([0.4, -1, 0.15]), { depth: 0.47, back: -0.2, lean: 26, abs: 0 })),
  },
  frontSquat: {
    name: "Фронтальный присед", seconds: 3,
    primary: ["quads"], secondary: ["glutes", "abs", "upperBack"],
    cam: { yaw: 40, pitch: 8 },
    props: [["barbell", { offset: [0, 0, 0] }]],
    // хват «крест-накрест»: гриф на передних дельтах, локти вперёд
    keys: loop(...squatPair(C([-0.13, 0.25, 0.15], [0.13, 0.25, 0.12]), C([0.3, -0.25, 1]), { depth: 0.49, back: -0.19, lean: 20, abs: -2 })),
  },
  lunge: {
    name: "Выпады", seconds: 5.2,
    primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors", "calves"],
    cam: { yaw: 72, pitch: 7 },
    keys: (() => {
      const hands = P([0.19, 0.09, 0.02]), elbow = P([1, 0, -0.6]);
      const st = merge(STAND, { hands, elbow, feet: W([0.11, A, 0.0]), toe: W([0.1, 0, 1]), knee: W([0.1, 0, 1]) });
      const stepL = merge(st, { pelvis: [0, 0.82, 0.08], feet: W([0.12, 0.2, 0.24], [-0.11, A, 0.0]), knee: W([0, 0, 1], [0, 0, 1]), toe: W([0, 0, 1], [0, 0, 1]) });
      const downL = merge(st, {
        pelvis: [0, 0.5, 0.0], pelvisRot: [4, 0, 0],
        feet: W([0.12, A, 0.42], [-0.12, 0.17, -0.55]), knee: W([0, 0, 1], [0, -1, 0.3]), toe: W([0, 0, 1], [0, -1, 0.35]),
      });
      const mir = (p) => merge(p, { feet: W([-p.feet.R[0], p.feet.R[1], p.feet.R[2]], [-p.feet.L[0], p.feet.L[1], p.feet.L[2]]),
        knee: W(p.knee.R, p.knee.L), toe: W(p.toe.R, p.toe.L) });
      return keys([0, st], [0.05, st], [0.16, stepL], [0.3, downL], [0.36, downL], [0.47, stepL], [0.55, st],
        [0.6, mir(stepL)], [0.74, mir(downL)], [0.8, mir(downL)], [0.92, mir(stepL)], [1, st]);
    })(),
  },
  splitSquatBW: {
    name: "Болгарские выпады", seconds: 3,
    primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors"],
    cam: { yaw: 75, pitch: 8 },
    props: [["bench", { at: [0, 0, -0.74], len: 1.0, yaw: 90 }]],
    keys: (() => {
      const base = {
        hands: P([0.19, 0.09, 0.02]), elbow: P([1, 0, -0.6]),
        feet: W([0.12, A, 0.32], [-0.1, 0.52, -0.7]), knee: W([0, 0, 1], [0, -1, 0.15]), toe: W([0, 0, 1], [0, -0.4, -1]), flex: [0, 55],
      };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.86, -0.07], pelvisRot: [8, 0, 0] }),
        merge(STAND, { ...base, pelvis: [0, 0.5, -0.1], pelvisRot: [16, 0, 0] }));
    })(),
  },
  legPress: {
    name: "Жим ногами", seconds: 3,
    primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors"],
    cam: { yaw: 70, pitch: 12, margin: 0.8 },
    props: [["legPress", { seatAt: [0, 0.42, 0], path: [0, 0.95, 0.45] }], ["handles", { at: [[0.27, 0.42, 0.08], [-0.27, 0.42, 0.08]] }]],
    keys: (() => {
      const base = {
        pelvis: [0, 0.52, 0.02], pelvisRot: [-48, 0, 0], neck: [30, 0, 0],
        hands: W([0.27, 0.44, 0.08]), elbow: W([0.3, 0, -1]),
        knee: W([0.5, 1, 0.2]), toe: W([0.1, 0.7, -0.7]),
      };
      return loop(merge(STAND, { ...base, feet: W([0.15, 1.08, 0.6]) }),
        merge(STAND, { ...base, feet: W([0.16, 0.8, 0.32]) }), { down: 0.42, hold: 0.06 });
    })(),
  },
  legExtension: {
    name: "Разгибание ног в тренажёре", seconds: 2.8,
    primary: ["quads"], secondary: [],
    cam: { yaw: 80, pitch: 8 },
    props: [["legMachine", { seatH: 0.5, pivot: [0, 0.56, 0.32], pad: "front" }]],
    keys: (() => {
      const base = { pelvis: [0, 0.57, -0.12], pelvisRot: [-6, 0, 0], hands: W([0.27, 0.52, -0.04]), elbow: W([0.3, 0, -1]), knee: W([0.05, 0.3, 1]), toe: W([0.05, 0.2, 1]) };
      return loop(merge(STAND, { ...base, feet: W([0.12, 0.15, 0.38]) }), merge(STAND, { ...base, feet: W([0.12, 0.64, 0.73]) }), { down: 0.4, hold: 0.1 });
    })(),
  },
  legCurl: {
    name: "Сгибание ног в тренажёре", seconds: 2.8,
    primary: ["hamstrings"], secondary: ["calves", "glutes"],
    cam: { yaw: 78, pitch: 10 },
    props: [["bench", { at: [0, 0, 0.18], len: 1.3, h: 0.56 }], ["shinRoller", { side: "back", arm: 0.3 }]],
    keys: (() => {
      const base = { pelvis: [0, 0.68, -0.07], pelvisRot: [88, 0, 0], neck: [-18, 0, 0], hands: W([0.2, 0.56, 0.86]), elbow: W([0.4, -0.2, -1]), knee: W([0, -1, -0.1]), toe: W([0, -1, 0]) };
      return loop(merge(STAND, { ...base, feet: W([0.11, 0.66, -0.93]) }), merge(STAND, { ...base, feet: W([0.11, 1.02, -0.3]) }), { down: 0.4, hold: 0.1 });
    })(),
  },
  calfraise: {
    name: "Подъём на носки", seconds: 2.4,
    primary: ["calves"], secondary: [],
    cam: { yaw: 135, pitch: 4 },
    keys: (() => {
      const base = { hands: P([0.19, 0.09, 0.02]), elbow: P([1, 0, -0.6]), toe: W([0.08, 0, 1]), knee: W([0.08, 0, 1]) };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.95, 0], feet: W([0.11, A, 0.0]) }),
        merge(STAND, { ...base, pelvis: [0, 1.06, 0.03], feet: W([0.11, 0.19, 0.045]), flex: [44, 44] }), { down: 0.35, hold: 0.18 });
    })(),
  },
  glute: {
    name: "Ягодичный мост", seconds: 2.8,
    primary: ["glutes"], secondary: ["hamstrings", "lowerBack"],
    cam: { yaw: 78, pitch: 10 },
    props: [["mat", { at: [0, 0, -0.1] }]],
    keys: loop(merge(FLOOR, { feet: W([0.14, A, 0.4]) }),
      merge(FLOOR, { pelvis: [0, 0.38, -0.06], pelvisRot: [-118, 0, 0], neck: [32, 0, 0], feet: W([0.14, A, 0.4]), knee: W([0.25, 1, 0.5]) }), { down: 0.36, hold: 0.14 }),
  },
  gluteBridgeSingle: {
    name: "Ягодичный мост на одной ноге", seconds: 3,
    primary: ["glutes"], secondary: ["hamstrings", "abs"],
    cam: { yaw: 70, pitch: 10 },
    props: [["mat", { at: [0, 0, -0.1] }]],
    keys: loop(
      merge(FLOOR, { feet: W([0.13, A, 0.4], [-0.11, 0.47, 0.78]), knee: W([0.25, 1, 0.2], [0, 1, -0.3]), toe: W([0, 0, 1], [0, 1, 0.3]), flex: [0, 25] }),
      merge(FLOOR, { pelvis: [0, 0.37, -0.06], pelvisRot: [-118, 0, 0], neck: [32, 0, 0], feet: W([0.13, A, 0.4], [-0.11, 0.8, 0.68]), knee: W([0.25, 1, 0.5], [0, 1, -0.3]), toe: W([0, 0, 1], [0, 1, 0.3]), flex: [0, 25] }),
      { down: 0.36, hold: 0.14 }),
  },
  hipThrust: {
    name: "Ягодичный мост со штангой", seconds: 3,
    primary: ["glutes"], secondary: ["hamstrings", "quads"],
    cam: { yaw: 38, pitch: 16 },
    props: [["bench", { at: [0, 0, -0.58], len: 1.1, yaw: 90 }], ["barbell", { plates: 1 }]],
    keys: (() => {
      const base = { feet: W([0.17, A, 0.5]), knee: W([0.25, 1, 0.3]), toe: W([0.1, 0, 1]), hands: P([0.3, 0.03, 0.17]), elbow: P([1, 0, -0.2]) };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.26, -0.03], pelvisRot: [-62, 0, 0], neck: [20, 0, 0] }),
        merge(STAND, { ...base, pelvis: [0, 0.52, 0.04], pelvisRot: [-92, 0, 0], neck: [32, 0, 0] }), { down: 0.38, hold: 0.14 });
    })(),
  },
  wallSit: {
    name: "Стульчик у стены", seconds: 3,
    primary: ["quads"], secondary: ["glutes", "calves"],
    cam: { yaw: 68, pitch: 8 },
    props: [["wall", { z: -0.42 }]],
    keys: (() => {
      const base = { feet: W([0.13, A, 0.2]), knee: W([0.12, 0, 1]), toe: W([0.08, 0, 1]), hands: W([0.15, 0.6, 0.12]), elbow: W([0.6, 0, -1]) };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.515, -0.27], chest: [-1, 0, 0] }),
        merge(STAND, { ...base, pelvis: [0, 0.507, -0.27], chest: [1.5, 0, 0], neck: [2, 0, 0] }), { down: 0.45, hold: 0.05, holdA: 0.05 });
    })(),
  },

  // ===================== ТЯГИ И СПИНА =====================
  deadlift: {
    name: "Становая тяга", seconds: 3.2,
    primary: ["glutes", "hamstrings", "lowerBack"], secondary: ["quads", "traps", "forearms"],
    cam: { yaw: 70, pitch: 6 },
    props: [["barbell", {}]],
    keys: loop(
      merge(HANG, { ...HINGE_LEGS, pelvis: [0, 0.58, -0.3], pelvisRot: [60, 0, 0], neck: [-32, 0, 0], hands: W([0.24, 0.235, 0.07]) }),
      merge(HANG, { ...HINGE_LEGS, hands: W([0.235, 0.82, 0.09]) }),
      { down: 0.4, hold: 0.12, holdA: 0.1 }),
  },
  rdl: {
    name: "Румынская тяга", seconds: 3,
    primary: ["hamstrings", "glutes"], secondary: ["lowerBack", "forearms"],
    cam: { yaw: 72, pitch: 6 },
    props: [["barbell", {}]],
    keys: loop(
      merge(HANG, { ...HINGE_LEGS, pelvis: [0, 0.93, 0], hands: W([0.235, 0.82, 0.1]) }),
      merge(HANG, { ...HINGE_LEGS, pelvis: [0, 0.84, -0.33], pelvisRot: [66, 0, 0], neck: [-26, 0, 0], hands: W([0.235, 0.46, 0.13]) }),
      { down: 0.44, hold: 0.08 }),
  },
  dbRdl: {
    name: "Румынская тяга с гантелями", seconds: 3,
    primary: ["hamstrings", "glutes"], secondary: ["lowerBack", "forearms"],
    cam: { yaw: 66, pitch: 6 },
    props: [["dumbbells", { axis: [1, 0, 0], axisSpace: "world" }]],
    keys: loop(
      merge(HANG, { ...HINGE_LEGS, pelvis: [0, 0.93, 0], hands: W([0.15, 0.82, 0.1]) }),
      merge(HANG, { ...HINGE_LEGS, pelvis: [0, 0.84, -0.33], pelvisRot: [66, 0, 0], neck: [-26, 0, 0], hands: W([0.15, 0.47, 0.13]) }),
      { down: 0.44, hold: 0.08 }),
  },
  kbDeadlift: {
    name: "Становая тяга с гирей", seconds: 3,
    primary: ["glutes", "hamstrings"], secondary: ["lowerBack", "quads", "forearms"],
    cam: { yaw: 62, pitch: 6 },
    props: [["kettlebell", { hand: "both" }]],
    keys: (() => {
      const legs = { feet: W([0.2, A, 0.0]), knee: W([0.35, 0, 1]), toe: W([0.3, 0, 1]) };
      return loop(
        merge(HANG, { ...legs, pelvis: [0, 0.54, -0.25], pelvisRot: [55, 0, 0], neck: [-30, 0, 0], hands: W([0.035, 0.26, 0.04]), elbow: W([0.5, 0, -1]) }),
        merge(HANG, { ...legs, hands: W([0.035, 0.74, 0.13]), elbow: W([0.5, 0, -1]) }),
        { down: 0.4, hold: 0.12, holdA: 0.1 });
    })(),
  },
  kbSwing: {
    name: "Мах гирей", seconds: 2,
    primary: ["glutes", "hamstrings"], secondary: ["lowerBack", "delts", "abs"],
    cam: { yaw: 80, pitch: 6 },
    props: [["kettlebell", { hand: "both", space: "forearm" }]],
    keys: (() => {
      const legs = { feet: W([0.2, A, 0.0]), knee: W([0.35, 0, 1]), toe: W([0.3, 0, 1]), elbow: W([0.3, -1, -0.2]) };
      const low = merge(STAND, { ...legs, pelvis: [0, 0.8, -0.28], pelvisRot: [60, 0, 0], neck: [-35, 0, 0], hands: W([0.035, 0.52, -0.12]) });
      const high = merge(STAND, { ...legs, pelvis: [0, 0.94, 0.0], pelvisRot: [-3, 0, 0], hands: W([0.035, 1.38, 0.6]) });
      return keys([0, low], [0.45, high], [0.55, high], [1, low]);
    })(),
  },
  row: {
    name: "Тяга штанги в наклоне", seconds: 2.8,
    primary: ["lats", "upperBack"], secondary: ["biceps", "delts", "lowerBack"],
    cam: { yaw: 118, pitch: 12 },
    props: [["barbell", {}]],
    keys: (() => {
      const base = { pelvis: [0, 0.8, -0.24], pelvisRot: [52, 0, 0], neck: [-25, 0, 0], feet: W([0.14, A, 0.02]), knee: W([0.2, 0, 1]), toe: W([0.2, 0, 1]) };
      return loop(merge(STAND, { ...base, hands: W([0.26, 0.55, 0.16]), elbow: W([0.4, 0, -1]) }),
        merge(STAND, { ...base, scap: [0, -0.025], hands: W([0.26, 0.79, -0.01]), elbow: W([0.4, 1, -0.6]) }), { down: 0.35, hold: 0.12 });
    })(),
  },
  dbRow: {
    name: "Тяга гантели в наклоне одной рукой", seconds: 2.8,
    primary: ["lats"], secondary: ["upperBack", "biceps", "delts"],
    cam: { yaw: -120, pitch: 14 },
    props: [["bench", { at: [0.12, 0, 0.05], len: 1.2 }], ["dumbbells", { hands: ["R"], axis: [0, 0, 1], axisSpace: "world" }]],
    keys: (() => {
      const base = {
        pelvis: [0, 0.93, -0.15], pelvisRot: [80, 0, 0], neck: [-20, 0, 0],
        feet: W([0.13, 0.5, -0.55], [-0.25, A, -0.1]), knee: W([0, -1, 0.2], [-0.2, 0, 1]), toe: W([0, -1, 0], [-0.1, 0, 1]), flex: [50, 0],
      };
      return loop(merge(STAND, { ...base, hands: W([0.14, 0.48, 0.42], [-0.21, 0.43, 0.37]), elbow: W([0.3, 0, -1], [-0.3, 0, -1]) }),
        merge(STAND, { ...base, chest: [0, -6, 0], hands: W([0.14, 0.48, 0.42], [-0.23, 0.86, 0.06]), elbow: W([0.3, 0, -1], [-0.2, 1, -0.6]) }), { down: 0.35, hold: 0.12 });
    })(),
  },
  kbRow: {
    name: "Тяга гири в наклоне", seconds: 2.8,
    primary: ["lats"], secondary: ["upperBack", "biceps", "delts"],
    cam: { yaw: -110, pitch: 12 },
    props: [["kettlebell", { hand: "R", space: "forearm" }]],
    keys: (() => {
      const base = {
        pelvis: [0, 0.8, -0.2], pelvisRot: [50, 0, 0], neck: [-25, 0, 0],
        feet: W([0.14, A, 0.25], [-0.14, A, -0.35]), knee: W([0.1, 0, 1], [0, 0, 1]), toe: W([0.1, 0, 1], [0, 0, 1]),
      };
      return loop(merge(STAND, { ...base, hands: W([0.15, 0.56, 0.12], [-0.2, 0.56, 0.2]), elbow: W([1, 0, 0], [-0.3, 0, -1]) }),
        merge(STAND, { ...base, chest: [0, -5, 0], hands: W([0.15, 0.56, 0.12], [-0.22, 0.86, -0.1]), elbow: W([1, 0, 0], [-0.2, 1, -0.5]) }), { down: 0.35, hold: 0.12 });
    })(),
  },
  pulldown: {
    name: "Тяга верхнего блока", seconds: 2.8,
    primary: ["lats"], secondary: ["biceps", "upperBack", "forearms"],
    cam: { yaw: 145, pitch: 10 },
    props: [["latMachine", { kneeY: 0.67, kneeZ: 0.31 }]],
    keys: loop(
      merge(SEAT, { pelvisRot: [-8, 0, 0], scap: [0.03, 0.01], hands: W([0.41, 1.64, 0.06]), elbow: W([0.6, -0.3, -0.5]) }),
      merge(SEAT, { pelvisRot: [-17, 0, 0], chest: [-8, 0, 0], neck: [10, 0, 0], scap: [-0.015, -0.03], hands: W([0.34, 1.08, 0.07]), elbow: W([0.45, -1, -0.7]) }),
    ),
  },
  cableRow: {
    name: "Тяга блока сидя", seconds: 2.8,
    primary: ["lats", "upperBack"], secondary: ["biceps", "delts"],
    cam: { yaw: 115, pitch: 12 },
    props: [["cableStation", { column: [0, 0, 1.25], pulleyAt: [0, 0.68, 1.1], handle: "v", seat: [0, 0.42, 0], footplate: [0, 0.25, 0.68] }]],
    keys: (() => {
      const base = { pelvis: [0, 0.5, 0.0], feet: W([0.12, 0.3, 0.6]), knee: W([0.2, 1, 0.2]), toe: W([0.1, 0.4, -1]) };
      return loop(merge(STAND, { ...base, pelvisRot: [18, 0, 0], neck: [-12, 0, 0], scap: [0, 0.03], hands: W([0.035, 0.72, 0.64]), elbow: W([0.3, -1, 0]) }),
        merge(STAND, { ...base, pelvisRot: [-6, 0, 0], scap: [0, -0.03], hands: W([0.035, 0.72, 0.16]), elbow: W([0.2, 0, -1]) }), { down: 0.38, hold: 0.12 });
    })(),
  },
  facePull: {
    name: "Тяга каната к лицу", seconds: 2.8,
    primary: ["delts", "upperBack"], secondary: ["traps", "biceps"],
    cam: { yaw: 150, pitch: 10 },
    props: [["cableStation", { column: [0, 0, 0.95], pulleyAt: [0, 1.62, 0.85], handle: "rope" }]],
    keys: (() => {
      const base = { pelvisRot: [-4, 0, 0], feet: W([0.14, A, 0.0]), knee: W([0.2, 0, 1]), toe: W([0.15, 0, 1]) };
      return loop(merge(STAND, { ...base, scap: [0, 0.025], hands: W([0.07, 1.56, 0.56]), elbow: W([1, 0.2, 0]) }),
        merge(STAND, { ...base, scap: [0.01, -0.03], hands: W([0.24, 1.63, 0.1]), elbow: W([1, 0.5, -0.4]) }), { down: 0.36, hold: 0.14 });
    })(),
  },
  barbellShrug: {
    name: "Шраги со штангой", seconds: 2.4,
    primary: ["traps"], secondary: ["forearms"],
    cam: { yaw: 150, pitch: 6 },
    props: [["barbell", {}]],
    keys: loop(merge(HANG, { hands: W([0.24, 0.84, 0.09]) }),
      merge(HANG, { scap: [0.065, -0.01], neck: [3, 0, 0], hands: W([0.24, 0.905, 0.085]) }), { down: 0.3, hold: 0.2 }),
  },
  hyperextension: {
    name: "Гиперэкстензия", seconds: 3,
    primary: ["lowerBack"], secondary: ["glutes", "hamstrings"],
    cam: { yaw: 78, pitch: 8 },
    props: [["hyperBench", { hipPad: [0, 0.74, 0.07], footAt: [0, 0.2, -0.56] }]],
    keys: (() => {
      const base = { pelvis: [0, 0.87, 0.01], feet: W([0.12, 0.26, -0.6]), knee: W([0, -0.7, 0.7]), toe: W([0, -0.7, 0.7]),
        hands: C([-0.07, 0.2, 0.15]), elbow: C([0.4, -0.5, 1]) };
      return loop(merge(STAND, { ...base, pelvisRot: [122, 0, 0], abs: [12, 0, 0], chest: [6, 0, 0], neck: [6, 0, 0] }),
        merge(STAND, { ...base, pelvisRot: [46, 0, 0], neck: [-10, 0, 0] }), { down: 0.42, hold: 0.1 });
    })(),
  },
  superman: {
    name: "Супермен", seconds: 3,
    primary: ["lowerBack"], secondary: ["glutes", "upperBack", "hamstrings"],
    cam: { yaw: 70, pitch: 14 },
    props: [["mat", { at: [0, 0, 0.1], len: 2.2 }]],
    keys: (() => {
      const base = { pelvis: [0, 0.125, -0.05], pelvisRot: [90, 0, 0], knee: W([0, -1, 0]), toe: W([0, -1, 0]), flex: [65, 65], elbow: W([0.3, -1, 0]) };
      return loop(merge(STAND, { ...base, neck: [-6, 0, 0], hands: W([0.22, 0.05, 1.08]), feet: W([0.1, 0.08, -0.9]) }),
        merge(STAND, { ...base, abs: [-10, 0, 0], chest: [-12, 0, 0], neck: [-12, 0, 0], hands: W([0.22, 0.36, 0.98]), feet: W([0.1, 0.3, -0.86]) }), { down: 0.38, hold: 0.16 });
    })(),
  },
  birdDog: {
    name: "Птица-собака", seconds: 5,
    primary: ["lowerBack", "glutes"], secondary: ["abs", "delts"],
    cam: { yaw: 62, pitch: 14 },
    props: [["mat", { at: [0, 0, 0.0] }]],
    keys: (() => {
      const base = { pelvis: [0, 0.5, -0.15], pelvisRot: [82, 0, 0], neck: [-12, 0, 0],
        knee: W([0, -1, 0]), toe: W([0, -1, 0], [0, -1, 0]), flex: [60, 60], elbow: W([0, 0, -1]) };
      const quad = merge(STAND, { ...base, hands: W([0.18, 0.03, 0.4]), feet: W([0.11, 0.07, -0.6]) });
      const B = merge(quad, { hands: W([0.16, 0.62, 0.96], [-0.18, 0.03, 0.4]), feet: W([0.11, 0.07, -0.6], [-0.11, 0.53, -1.0]), knee: W([0, -1, 0], [0, -1, 0]), flex: [60, 0] });
      const Cc = merge(quad, { hands: W([0.18, 0.03, 0.4], [-0.16, 0.62, 0.96]), feet: W([0.11, 0.53, -1.0], [-0.11, 0.07, -0.6]), knee: W([0, -1, 0], [0, -1, 0]), flex: [0, 60] });
      return keys([0, quad], [0.04, quad], [0.22, B], [0.34, B], [0.5, quad], [0.54, quad], [0.72, Cc], [0.84, Cc], [1, quad]);
    })(),
  },

  // ===================== ГРУДЬ И ЖИМЫ =====================
  bench: {
    name: "Жим штанги лёжа", seconds: 2.8,
    primary: ["chest"], secondary: ["triceps", "delts"],
    cam: { yaw: 140, pitch: 30 },
    props: [["bench", { at: [0, 0, 0.05], len: 1.2, uprights: true }], ["barbell", { plates: 1 }]],
    keys: loop(
      merge(LIE, { hands: W([0.4, 1.15, -0.19]), elbow: W([0.7, -0.6, 0.3]) }),
      merge(LIE, { hands: W([0.4, 0.76, -0.12]), elbow: W([0.8, -1, 0.35]) }),
      { down: 0.4, hold: 0.06 },
    ),
  },
  closeGripBench: {
    name: "Жим штанги узким хватом", seconds: 2.8,
    primary: ["triceps"], secondary: ["chest", "delts"],
    cam: { yaw: 140, pitch: 30 },
    props: [["bench", { at: [0, 0, 0.05], len: 1.2, uprights: true }], ["barbell", { plates: 1 }]],
    keys: loop(
      merge(LIE, { hands: W([0.17, 1.15, -0.17]), elbow: W([0.4, -0.6, 0.5]) }),
      merge(LIE, { hands: W([0.17, 0.77, -0.08]), elbow: W([0.3, -1, 0.55]) }),
      { down: 0.4, hold: 0.06 },
    ),
  },
  dbPress: {
    name: "Жим гантелей лёжа", seconds: 2.8,
    primary: ["chest"], secondary: ["triceps", "delts"],
    cam: { yaw: 140, pitch: 30 },
    props: [["bench", { at: [0, 0, 0.05], len: 1.2 }], ["dumbbells", { axis: [1, 0, 0], axisSpace: "world" }]],
    keys: loop(
      merge(LIE, { hands: W([0.13, 1.16, -0.16]), elbow: W([0.7, -0.6, 0.3]) }),
      merge(LIE, { hands: W([0.33, 0.73, -0.15]), elbow: W([0.8, -1, 0.3]) }),
      { down: 0.4, hold: 0.06 },
    ),
  },
  inclineBench: {
    name: "Жим штанги на наклонной скамье", seconds: 2.8,
    primary: ["chest"], secondary: ["delts", "triceps"],
    cam: { yaw: 120, pitch: 22 },
    props: [["bench", { at: [0, 0, 0.0], incline: 35 }], ["barbell", { plates: 1 }]],
    keys: (() => {
      const base = { pelvis: [0, 0.53, 0.06], pelvisRot: [-55, 0, 0], neck: [14, 0, 0], feet: W([0.22, A, 0.58]), knee: W([0.3, 1, 0.4]), toe: W([0.2, 0, 1]) };
      return loop(merge(STAND, { ...base, hands: W([0.38, 1.4, -0.3]), elbow: W([0.7, -0.6, 0.2]) }),
        merge(STAND, { ...base, hands: W([0.38, 0.99, -0.21]), elbow: W([0.8, -1, 0.3]) }), { down: 0.4, hold: 0.06 });
    })(),
  },
  kbFloorPress: {
    name: "Жим гири лёжа с пола", seconds: 2.8,
    primary: ["chest"], secondary: ["triceps", "delts"],
    cam: { yaw: 120, pitch: 32 },
    props: [["mat", { at: [0, 0, -0.1] }], ["kettlebell", { hand: "L", space: "rack", dir: [1, -1, 0] }]],
    keys: (() => {
      const base = { hands: W([0.36, 0.36, -0.4], [-0.5, 0.035, -0.28]), elbow: W([1, -1, 0.2], [-0.3, 1, 0]) };
      return loop(merge(FLOOR, { ...base, hands: W([0.21, 0.74, -0.47], [-0.5, 0.035, -0.28]) }), merge(FLOOR, base), { down: 0.4, hold: 0.08 });
    })(),
  },
  pushup: {
    name: "Отжимания", seconds: 2.6,
    primary: ["chest"], secondary: ["triceps", "delts", "abs"],
    cam: { yaw: 62, pitch: 14 },
    keys: loop(...pushPair({ hands: W([0.26, 0.025, 0.47]), elbowTop: W([0.4, 0, -1]), elbowBottom: W([0.6, 0.6, -1]) }), { down: 0.4, hold: 0.06 }),
  },
  diamondPushup: {
    name: "Алмазные отжимания", seconds: 2.6,
    primary: ["triceps"], secondary: ["chest", "delts"],
    cam: { yaw: 55, pitch: 16 },
    keys: loop(...pushPair({ hands: W([0.055, 0.025, 0.46]), elbowTop: W([0.2, 0, -1]), elbowBottom: W([0.25, 0.7, -1]) }), { down: 0.4, hold: 0.06 }),
  },
  declinePushup: {
    name: "Отжимания ногами на возвышении", seconds: 2.6,
    primary: ["chest"], secondary: ["delts", "triceps"],
    cam: { yaw: 66, pitch: 12 },
    props: [["bench", { at: [0, 0, -0.86], len: 1.0, yaw: 90 }]],
    keys: loop(...pushPair({ hands: W([0.27, 0.025, 0.5]), elbowTop: W([0.5, 1, -0.6]), elbowBottom: W([0.6, 1, -0.6]),
      feetY: 0.58, top: [0, 0.6, 0.02, 85], bottom: [0, 0.38, 0.0, 100] }), { down: 0.4, hold: 0.06 }),
  },

  // ===================== ПЛЕЧИ И РУКИ =====================
  ohp: {
    name: "Жим штанги стоя", seconds: 2.8,
    primary: ["delts"], secondary: ["triceps", "upperBack", "abs"],
    cam: { yaw: 35, pitch: 5 },
    props: [["barbell", {}]],
    keys: (() => {
      const legs = { feet: W([0.13, A, 0.0]), knee: W([0.12, 0, 1]), toe: W([0.12, 0, 1]) };
      return loop(merge(STAND, { ...legs, neck: [-6, 0, 0], hands: C([0.25, 0.22, 0.16]), elbow: C([0.3, -1, 0.7]) }),
        merge(STAND, { ...legs, scap: [0.03, 0], neck: [4, 0, 0], hands: C([0.25, 0.85, 0.0]), elbow: C([1, 0, -0.2]) }), { down: 0.38, hold: 0.08, holdA: 0.08 });
    })(),
  },
  kbPress: {
    name: "Жим гири одной рукой стоя", seconds: 2.8,
    primary: ["delts"], secondary: ["triceps", "abs"],
    cam: { yaw: 40, pitch: 5 },
    props: [["kettlebell", { hand: "L", space: "rack", dir: [1, 0, 0] }]],
    keys: (() => {
      const legs = { feet: W([0.13, A, 0.0]), knee: W([0.12, 0, 1]), toe: W([0.12, 0, 1]) };
      return loop(merge(STAND, { ...legs, hands: C([0.15, 0.24, 0.16], [-0.18, -0.18, 0.03]), elbow: C([0.3, -1, 0.4], [-1, 0, -0.3]) }),
        merge(STAND, { ...legs, scap: [0.02, 0], abs: [0, 0, -3], hands: C([0.22, 0.86, 0.0], [-0.18, -0.18, 0.03]), elbow: C([1, 0, -0.2], [-1, 0, -0.3]) }), { down: 0.38, hold: 0.08 });
    })(),
  },
  raise: {
    name: "Разведение гантелей в стороны", seconds: 2.8,
    primary: ["delts"], secondary: ["traps", "upperBack"],
    cam: { yaw: 18, pitch: 5 },
    props: [["dumbbells", { axis: [0, 0, 1] }]],
    keys: loop(merge(STAND, { hands: C([0.24, -0.35, 0.07]), elbow: C([0.2, 0, -1]) }),
      merge(STAND, { hands: C([0.77, 0.19, 0.06]), elbow: C([0, 1, -0.6]) }), { down: 0.38, hold: 0.1 }),
  },
  barbellCurl: {
    name: "Подъём штанги на бицепс", seconds: 2.6,
    primary: ["biceps"], secondary: ["forearms"],
    cam: { yaw: 48, pitch: 5 },
    props: [["barbell", { len: 1.4, plateR: 0.12, plates: 1 }]],
    keys: loop(merge(STAND, { hands: C([0.21, -0.36, 0.13]), elbow: C([0, -1, -0.15]) }),
      merge(STAND, { hands: C([0.21, 0.19, 0.18]), elbow: C([0, -1, -0.2]) }), { down: 0.36, hold: 0.1 }),
  },
  tricepPushdown: {
    name: "Разгибание рук на блоке", seconds: 2.6,
    primary: ["triceps"], secondary: [],
    cam: { yaw: 62, pitch: 5 },
    props: [["cableStation", { column: [0, 0, 0.62], pulleyAt: [0, 2.0, 0.5], handle: "rope" }]],
    keys: (() => {
      const base = { pelvisRot: [8, 0, 0], feet: W([0.14, A, 0.0]), knee: W([0.2, 0, 1]), toe: W([0.15, 0, 1]) };
      return loop(merge(STAND, { ...base, hands: C([0.08, -0.05, 0.31]), elbow: C([0, -0.3, -1]) }),
        merge(STAND, { ...base, hands: C([0.15, -0.38, 0.14]), elbow: C([0, 0, -1]) }), { down: 0.36, hold: 0.1 });
    })(),
  },

  // ===================== ПРЕСС И КОР =====================
  plank: {
    name: "Планка", seconds: 3,
    primary: ["abs"], secondary: ["obliques", "delts", "glutes"],
    cam: { yaw: 66, pitch: 14 },
    props: [["mat", { at: [0, 0, 0.0] }]],
    keys: (() => {
      const base = { pelvisRot: [82, 0, 0], neck: [-14, 0, 0], feet: W([0.1, 0.16, -0.86]), knee: W([0, -1, 0]), toe: W([0, -1, 0.15]),
        hands: W([0.12, 0.05, 0.82]), elbow: W([0.2, -1, -0.3]) };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.27, -0.01] }), merge(STAND, { ...base, pelvis: [0, 0.282, -0.01], chest: [-1.5, 0, 0] }), { down: 0.45, hold: 0.05, holdA: 0.05 });
    })(),
  },
  sidePlank: {
    name: "Боковая планка", seconds: 3,
    primary: ["obliques"], secondary: ["abs", "delts", "glutes"],
    cam: { yaw: 90, pitch: 10 },
    props: [["mat", { at: [0, 0, -0.1] }]],
    keys: (() => {
      const base = {
        pelvisAxes: { up: [0, 0.2, 0.98], front: [1, 0, 0] }, neck: [0, 0, 0],
        feet: W([0, 0.16, -0.79], [0, 0.065, -0.8]), knee: W([1, 0, 0], [1, 0, 0]), toe: W([1, 0, 0], [1, 0, 0]),
        hands: W([0.0, 1.3, 0.47], [0.29, 0.05, 0.57]), elbow: W([0, 0, -1], [0, -1, -0.3]),
      };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.43, 0.02] }), merge(STAND, { ...base, pelvis: [0, 0.445, 0.02], chest: [0, 0, 1.5] }), { down: 0.45, hold: 0.05, holdA: 0.05 });
    })(),
  },
  crunch: {
    name: "Скручивания", seconds: 2.6,
    primary: ["abs"], secondary: ["obliques"],
    cam: { yaw: 72, pitch: 14 },
    props: [["mat", { at: [0, 0, -0.1] }]],
    keys: (() => {
      const arms = { hands: C([0.08, 0.44, -0.07]), elbow: C([1, 0.1, 0.1]) };
      return loop(merge(FLOOR, arms), merge(FLOOR, { ...arms, abs: [24, 0, 0], chest: [18, 0, 0], neck: [12, 0, 0] }), { down: 0.36, hold: 0.12 });
    })(),
  },
  cableCrunch: {
    name: "Скручивания на блоке", seconds: 2.8,
    primary: ["abs"], secondary: ["obliques"],
    cam: { yaw: 72, pitch: 8 },
    props: [["cableStation", { column: [0, 0, 0.78], pulleyAt: [0, 2.0, 0.66], handle: "rope" }], ["mat", { at: [0, 0, -0.15], len: 1.0 }]],
    keys: (() => {
      const base = { feet: W([0.12, 0.07, -0.44]), knee: W([0, -1, 0.4]), toe: W([0, -1, 0]), flex: [62, 62],
        hands: C([0.07, 0.43, 0.13]), elbow: C([0.3, -0.2, 1]) };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.5, 0.0], pelvisRot: [14, 0, 0] }),
        merge(STAND, { ...base, pelvis: [0, 0.47, -0.03], pelvisRot: [30, 0, 0], abs: [28, 0, 0], chest: [24, 0, 0], neck: [14, 0, 0] }), { down: 0.38, hold: 0.12 });
    })(),
  },
  mountainClimbers: {
    name: "Скалолаз", seconds: 1.6,
    primary: ["abs"], secondary: ["delts", "quads", "obliques"],
    cam: { yaw: 66, pitch: 12 },
    keys: (() => {
      const base = { pelvis: [0, 0.43, -0.03], pelvisRot: [73, 0, 0], neck: [-14, 0, 0], hands: W([0.24, 0.025, 0.46]), elbow: W([0.3, 1, -1]) };
      const L = merge(STAND, { ...base, feet: W([0.12, 0.3, -0.03], [-0.11, 0.15, -0.86]), knee: W([0.1, -0.15, 1], [0, -1, 0]), toe: W([0, -1, 0.3], [0, -1, 0.15]) });
      const R = merge(STAND, { ...base, feet: W([0.11, 0.15, -0.86], [-0.12, 0.3, -0.03]), knee: W([0, -1, 0], [-0.1, -0.15, 1]), toe: W([0, -1, 0.15], [0, -1, 0.3]) });
      return keys([0, L], [0.22, L], [0.5, R], [0.72, R], [1, L]);
    })(),
  },
  pike: {
    name: "Отжимания уголком", seconds: 2.8,
    primary: ["delts"], secondary: ["triceps", "upperBack"],
    cam: { yaw: 72, pitch: 8 },
    keys: (() => {
      const base = { feet: W([0.11, 0.14, -0.55]), knee: W([0, 0, 1]), toe: W([0, -1, 0.4]), hands: W([0.22, 0.025, 0.31]), elbow: W([0.3, 0.2, -1]) };
      return loop(merge(STAND, { ...base, pelvis: [0, 0.9, -0.15], pelvisRot: [135, 0, 0], neck: [10, 0, 0] }),
        merge(STAND, { ...base, pelvis: [0, 0.86, -0.12], pelvisRot: [150, 0, 0], neck: [12, 0, 0] }), { down: 0.4, hold: 0.06 });
    })(),
  },
  kbThruster: {
    name: "Присед с жимом гири", seconds: 3.6,
    primary: ["quads", "delts"], secondary: ["glutes", "triceps", "abs"],
    cam: { yaw: 40, pitch: 6 },
    props: [["kettlebell", { hand: "both", dir: [0, -1, 0.3] }]],
    keys: (() => {
      const [top, bottom] = squatPair(C([0.06, 0.16, 0.19]), C([0.4, -1, 0.15]), { depth: 0.48, back: -0.2, lean: 26, abs: 0 });
      const press = merge(top, { hands: C([0.06, 0.88, 0.1]), elbow: C([1, 0, 0]), scap: [0.025, 0] });
      return keys([0, top], [0.05, top], [0.32, bottom], [0.38, bottom], [0.62, press], [0.72, press], [1, top]);
    })(),
  },
};

// Ролик для демо на главной странице: жим на наклонной скамье в темпе 3-1-1 (вниз 3 с, пауза 1 с, вверх 1 с) —
// фазы совпадают с полоской темпа и подписью «вниз / пауза / вверх» в демо (5 с на повтор).
export const EXTRA = {
  landingDemo: {
    ...EXERCISES.inclineBench, seconds: 5,
    keys: [[0, EXERCISES.inclineBench.keys[0][1]], [0.6, EXERCISES.inclineBench.keys[2][1]], [0.8, EXERCISES.inclineBench.keys[2][1]], [1, EXERCISES.inclineBench.keys[0][1]]],
  },
};
