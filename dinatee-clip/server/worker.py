# Встроенный помощник: распознаёт речь (GigaAM для русского и английского, Whisper для остальных) и находит вебку и лица в кадре.
# Общается строками JSON: запрос из stdin, ответ в stdout. Модели грузятся при первом обращении.
import json, os, subprocess, sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT, sys.stdout = sys.stdout, sys.stderr  # библиотеки не должны портить протокол
speech = {}
giga = None
face = None
GIGA = "istupakov/gigaam-v4-onnx", "8dc5855a691fb7f77081a46bf74c33980647c137"


def reply(o):
    OUT.write(json.dumps(o, ensure_ascii=False) + "\n")
    OUT.flush()


def quiet():
    """onnxruntime по умолчанию шлёт статистику разработчикам. Нам это не нужно"""
    try:
        import onnxruntime

        onnxruntime.disable_telemetry_events()
    except Exception:  # noqa: BLE001
        pass


def sound(q):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", q["file"], "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def pieces(x, f=1600, most=290, least=200):
    """Делим запись на куски до 29 секунд по самым тихим местам, чтобы не резать слова. Тишину пропускаем"""
    n = -(-len(x) // f)
    rms = np.sqrt((np.pad(x, (0, n * f - len(x))).reshape(n, f) ** 2).mean(1)) if n else np.zeros(0)
    a = 0
    while a < n:
        b = min(n, a + most)
        if b < n:
            b = a + least + int(np.argmin(rms[a + least:b + 1]))
        if rms[a:b].max() > 0.006:
            yield a * f, min(len(x), b * f)
        a = max(b, a + 1)


def clear(q):
    """Точный слух для русской и английской речи. Возвращаем кусочки слов, в слова их собирает shared/gigaam.js"""
    global giga
    quiet()
    if giga is None:
        from huggingface_hub import snapshot_download
        import onnx_asr
        import onnxruntime

        kw = dict(repo_id=GIGA[0], revision=GIGA[1], cache_dir=q["models"], allow_patterns=["config.json", "v4_rnnt_encoder.int8.onnx", "v4_rnnt_e2e_*"])
        try:  # модель уже на диске: сеть не нужна
            path = snapshot_download(local_files_only=True, **kw)
            have = os.path.exists(os.path.join(path, "v4_rnnt_encoder.int8.onnx")) and os.path.exists(os.path.join(path, "v4_rnnt_e2e_joint.int8.onnx"))
        except Exception:  # noqa: BLE001
            have = False
        if not have:
            reply({"id": q["id"], "stage": "Скачиваю модель речи, это один раз"})
            path = snapshot_download(**kw)
        o = onnxruntime.SessionOptions()
        o.intra_op_num_threads = int(q.get("threads") or 0)
        giga = onnx_asr.load_model("gigaam-v4-e2e-rnnt", path, quantization="int8", sess_options=o, providers=["CPUExecutionProvider"]).with_timestamps()
    if not q.get("file"):
        return {"ok": True}
    x, res = sound(q), []
    for a, b in pieces(x):
        if b - a < 1600:
            continue
        r = giga.recognize(x[a:b], sample_rate=16000)
        res.append({"at": a / 16000, "end": (b - a) / 16000, "t": list(r.tokens or []), "s": [round(float(v), 2) for v in r.timestamps or []], "p": [round(float(np.exp(v)), 3) for v in r.logprobs or []]})
    return {"pieces": res}


def stt(q):
    if (q.get("lang") or "ru") in ("ru", "en"):
        return clear(q)
    quiet()
    from faster_whisper import WhisperModel

    name = q["model"]
    if name not in speech:
        speech.clear()
        kw = dict(device="cpu", compute_type="int8", cpu_threads=int(q.get("threads") or 0), download_root=q["models"])
        try:  # модель уже на диске: сеть не нужна
            speech[name] = WhisperModel(name, local_files_only=True, **kw)
        except Exception:
            reply({"id": q["id"], "stage": "Скачиваю модель речи, это один раз"})
            speech[name] = WhisperModel(name, **kw)
    if not q.get("file"):
        return {"ok": True}
    segs, _ = speech[name].transcribe(sound(q), language=q.get("lang") or None, word_timestamps=True, vad_filter=True, beam_size=int(q.get("beam") or 2), condition_on_previous_text=False)
    return {"words": [{"word": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)} for s in segs for w in (s.words or [])]}


def check(q):
    import cv2  # noqa: F401
    import faster_whisper  # noqa: F401
    import onnx_asr  # noqa: F401

    return {"ok": True}


def frames(q, n, width):
    import cv2

    cap = cv2.VideoCapture(q["file"])
    res = []
    for i in range(n):
        cap.set(cv2.CAP_PROP_POS_MSEC, 1000 * (q["start"] + q["dur"] * (i + 0.5) / n))
        ok, f = cap.read()
        if ok:
            res.append(cv2.resize(f, (width, int(round(f.shape[0] * width / f.shape[1])))))
    cap.release()
    return res


def finder(W, H):
    global face
    import cv2

    if face is None:
        face = cv2.FaceDetectorYN.create(os.path.join(HERE, "../assets/models/face_detection_yunet_2023mar.onnx"), "", (W, H), 0.72, 0.3, 50)
    face.setInputSize((W, H))
    return face


def faces(q):
    """Лица в каждом step-м кадре отрезка, в долях кадра: по ним камера клипа следит за человеком"""
    import cv2

    cap, res, k = cv2.VideoCapture(q["file"]), [], 0
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    first, last, step = round(q["start"] * fps), round((q["start"] + q["dur"]) * fps), max(1, round(fps / 3))
    while k < last:
        if k < first or (k - first) % step:
            if not cap.grab():
                break
            k += 1
            continue
        ok, f = cap.read()
        if not ok:
            break
        H, W = f.shape[:2]
        w = min(640, W)
        h = int(round(H * w / W))
        _, found = finder(w, h).detect(cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA))
        res.append({"t": k / fps, "faces": [[round(float(v), 4) for v in ((d[0] + d[2] / 2) / w, (d[1] + d[3] / 2) / h, d[2] / w, d[3] / h, d[14])] for d in (found if found is not None else [])[:8]]})
        k += 1
    cap.release()
    return {"seen": res}


def lines_at(line, lo, hi, keep=7):
    """Самые заметные прямые линии между lo и hi: возможные края вебки"""
    lo, hi = int(max(1, lo)), int(min(len(line) - 2, hi))
    best = sorted(range(lo, hi + 1), key=lambda i: -line[i])
    res = []
    for i in best:
        if line[i] < 0.45 or len(res) >= keep:
            break
        if all(abs(i - j) > 4 for j in res):
            res.append(i)
    return res


def look(q):
    """Где вебка и куда смотреть при обрезке. Координаты в долях кадра"""
    W = 960
    fr = frames(q, int(q.get("n") or 14), W)
    if not fr:
        return {"cam": None, "focus": None}
    H = fr[0].shape[0]
    import cv2

    face = finder(W, H)
    groups = []  # одно и то же лицо в разных кадрах
    for k, f in enumerate(fr):
        _, found = face.detect(f)
        for d in found if found is not None else []:
            x, y, w, h, s = *d[:4], d[14]
            c = np.array([x + w / 2, y + h / 2])
            g = next((g for g in groups if k not in g["k"] and np.linalg.norm(c - np.median([b[:2] for b in g["b"]], 0)) < 0.9 * g["b"][-1][3]), None)
            if g is None:
                g = {"k": set(), "b": []}
                groups.append(g)
            g["k"].add(k)
            g["b"].append((c[0], c[1], w, h, s))
    need = max(2, round(len(fr) * 0.3))
    groups = [g for g in groups if len(g["b"]) >= need]
    if not groups:
        return {"cam": None, "focus": None}
    for g in groups:
        g["m"] = np.median(np.array(g["b"]), 0)
    near = lambda m: 1 + 0.45 * (min(m[0], W - m[0]) < 2.8 * m[2]) + 0.25 * (min(m[1], H - m[1]) < 2.6 * m[3])
    groups.sort(key=lambda g: -len(g["b"]) * g["m"][3] ** 0.5 * near(g["m"]))
    big = max(groups, key=lambda g: len(g["b"]) * g["m"][3])
    point = lambda m: {"x": round(float(m[0] / W), 4), "y": round(float(m[1] / H), 4), "h": round(float(m[3] / H), 4)}
    plain = {"cam": None, "focus": point(big["m"]), "faces": len(groups)}
    if big["m"][3] > 0.26 * H:  # лицо крупное: стример во весь кадр
        return plain

    # Край вебки — резкий перепад, который стоит на одном месте во всех кадрах
    g = [cv2.GaussianBlur(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (3, 3), 0).astype(np.float32) for f in fr]
    gx = np.pad(np.median([np.abs(a[:, 2:] - a[:, :-2]) for a in g], 0), ((0, 0), (1, 1))) > 6
    gy = np.pad(np.median([np.abs(a[2:, :] - a[:-2, :]) for a in g], 0), ((1, 1), (0, 0))) > 6
    # Суммы по строкам и столбцам: силу любой стороны прямоугольника считаем мгновенно
    sx, sy = np.pad(gx.cumsum(0), ((1, 0), (0, 0))).astype(float), np.pad(gy.cumsum(1), ((0, 0), (1, 0))).astype(float)
    vert = lambda x, t, b: max((sx[b, i] - sx[t, i]) / (b - t) for i in range(max(0, x - 2), min(W, x + 3)))
    hori = lambda y, l, r: max((sy[i, r] - sy[i, l]) / (r - l) for i in range(max(0, y - 2), min(H, y + 3)))
    best = None
    for c in groups[:4]:
        cx, cy, fw, fh = c["m"][:4]
        cols = gx[int(max(0, cy - 0.9 * fh)):int(min(H, cy + 1.1 * fh))].mean(0)
        rows = gy[:, int(max(0, cx - fw)):int(min(W, cx + fw))].mean(1)
        # Кандидаты на каждую сторону: линии, край экрана и запасной отступ от лица (фон у вебки вырезан)
        Ls = [(x, "line") for x in lines_at(cols, cx - 5.5 * fw, cx - 0.7 * fw)] + ([(0, "edge")] if cx < 5 * fw else []) + [(int(max(0, cx - 1.9 * fw)), "none")]
        Rs = [(x, "line") for x in lines_at(cols, cx + 0.7 * fw, cx + 5.5 * fw)] + ([(W, "edge")] if W - cx < 5 * fw else []) + [(int(min(W, cx + 1.9 * fw)), "none")]
        Ts = [(y, "line") for y in lines_at(rows, cy - 2.8 * fh, cy - 0.6 * fh)] + ([(0, "edge")] if cy < 2.6 * fh else []) + [(int(max(0, cy - 1.1 * fh)), "none")]
        Bs = [(y, "line") for y in lines_at(rows, cy + 0.7 * fh, cy + 3.4 * fh)] + ([(H, "edge")] if H - cy < 3.2 * fh else []) + [(int(min(H, cy + 1.5 * fh)), "none")]
        for l, kl in Ls:
            for r, kr in Rs:
                for t, kt in Ts:
                    for b, kb in Bs:
                        w, h = r - l, b - t
                        if w < 1.3 * fw or h < 1.3 * fh or w * h > 0.5 * W * H or not 0.8 < w / h < 2.4:
                            continue
                        v = [vert(l, t, b) if kl == "line" else 0, vert(r, t, b) if kr == "line" else 0, hori(t, l, r) if kt == "line" else 0, hori(b, l, r) if kb == "line" else 0]
                        kinds = (kl, kr, kt, kb)
                        if any(k == "line" and x < 0.55 for k, x in zip(kinds, v)):
                            continue
                        lines, edges = kinds.count("line"), kinds.count("edge")
                        corner = (kl == "edge" or kr == "edge") and (kt == "edge" or kb == "edge")
                        if not (lines + edges == 4 and lines >= 2 or lines + edges == 3 and edges or corner):
                            continue
                        # Обычная вебка 16:9 или 4:3; край экрана чуть слабее настоящей линии
                        shape = min(abs(w / h - 16 / 9), abs(w / h - 4 / 3) + 0.08)
                        rate = sum(v) + 0.72 * edges - 0.5 * shape + 0.9 * len(c["b"]) / len(fr)
                        # Несколько таких же лиц вокруг — общая съёмка, а не вебка
                        crowd = sum(1 for o in groups if o is not c and 0.5 < o["m"][3] / fh < 2 and not (l < o["m"][0] < r and t < o["m"][1] < b))
                        rate -= 0.6 * crowd
                        # В кадре вебки лицо обычно занимает от четверти до половины высоты
                        rate -= 1.3 * max(0, h / fh - 3.3) + 1.7 * max(0, 2 - h / fh)
                        if best is None or rate > best[0]:
                            best = (rate, l + 2 * (l > 0), t + 2 * (t > 0), r - 2 * (r < W), b - 2 * (b < H), c["m"], kinds)
    if best is not None and best[0] < 2.6 - 0.9 * (best[6].count("none") > 0):
        best = None
    if best is None:
        # Рамки не видно, но маленькое лицо всё время у края экрана: это вебка на тёмном или вырезанном фоне
        c = groups[0]
        cx, cy, fw, fh = c["m"][:4]
        alike = sum(1 for o in groups if o is not c and 0.5 < o["m"][3] / fh < 2)
        if fh < 0.24 * H and min(cx, W - cx) < 2.4 * fw and len(c["b"]) >= 0.5 * len(fr) and alike < 2:
            l, r, t, b = int(max(0, cx - 1.7 * fw)), int(min(W, cx + 1.7 * fw)), int(max(0, cy - 1.0 * fh)), int(min(H, cy + 1.5 * fh))
            best = (1.0, l, t, r, b, c["m"], ("none",) * 4)
    if best is None:
        return plain
    rate, l, t, r, b, m, kinds = best
    f4 = lambda v: round(float(v), 4)
    return {"cam": {"x": f4(l / W), "y": f4(t / H), "w": f4((r - l) / W), "h": f4((b - t) / H)}, "focus": point(m), "faces": len(groups), "rate": round(float(rate), 2), "sides": kinds}


if __name__ == "__main__":
    for line in sys.stdin:
        try:
            q = json.loads(line)
        except ValueError:
            continue
        try:
            reply({"id": q["id"], "r": {"stt": stt, "look": look, "faces": faces, "check": check}[q["op"]](q)})
        except Exception as e:  # noqa: BLE001
            reply({"id": q["id"], "error": f"{type(e).__name__}: {e}"[:300]})
