// Твои ИИ на сервере: ключи из базы, встроенный слух, файлы. Сами вызовы живут в shared/ai.js
import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";
import { AIs, unseal } from "./db.js";
import { hear } from "./local.js";
import { withTask } from "./media.js";
import * as core from "../shared/ai.js";

Object.assign(core.host, { signal: withTask, key: (ai) => ai.key ?? unseal(ai.secret) ?? "", claude: (o) => new Anthropic(o), hear, list: () => AIs.list(), note: (id, last) => AIs.set(id, { last }) });
export { AIError, all, ask, check, first, options, parseJSON, SCHEMAS, team, test, toWords } from "../shared/ai.js";

export const transcribe = async (ai, file, stage, lang) => (ai.provider === "local" ? core.toWords(await hear(file, ai.model, stage, lang)) : core.transcribe(ai, new Blob([await fs.promises.readFile(file)], { type: "audio/mpeg" }), path.basename(file)));
export const speak = async (ai, text, out) => fs.promises.writeFile(out, Buffer.from(await core.speak(ai, text)));
