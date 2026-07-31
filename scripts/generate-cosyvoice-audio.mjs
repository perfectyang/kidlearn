import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readFile,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { pinyin } from "pinyin-pro";
import {
  readingToAudioKey,
} from "./lib/pinyin-audio-control.mjs";

const projectRoot = process.cwd();
const publicAudioRoot = path.join(projectRoot, "public", "pinyin-audio-hq");
const stagingRoot = path.resolve(
  process.env.COSYVOICE_STAGING_DIR?.trim() ||
    "/tmp/kidlearn-cosyvoice-formal-v2",
);
const baseUrl = (
  process.env.COSYVOICE_BASE_URL?.trim() || "http://127.0.0.1:8080/v1"
).replace(/\/$/, "");
const model = process.env.COSYVOICE_MODEL?.trim() || "cosyvoice-3";
const voice = process.env.COSYVOICE_VOICE?.trim() || "alloy";
const apiKey = process.env.COSYVOICE_API_KEY?.trim() || "sk-local-demo";
const instructions =
  process.env.COSYVOICE_INSTRUCTIONS?.trim() ||
  "请使用标准、正式、中性、清晰、匀速的普通话教材领读语气。每个字完整发音，只读目标汉字，不带感情，不表演，不拖腔，不加强语气。";
const speed = Number(process.env.COSYVOICE_SPEED || "0.5");
const temperature = Number(process.env.COSYVOICE_TEMPERATURE || "0.42");
const topK = Number(process.env.COSYVOICE_TOP_K || "24");
const topP = Number(process.env.COSYVOICE_TOP_P || "0.78");
const generationConcurrency = Number(
  process.env.COSYVOICE_CONCURRENCY || "1",
);
// A clean, neutral single-character reading can be only 0.4–0.6 seconds.
// The model's known empty MP3 output is 6,189 bytes, so this still rejects
// silence without discarding concise textbook-style readings.
const minimumAudioBytes = 6_400;
const commit = process.argv.includes("--commit");
const force = process.argv.includes("--force");
const onlyArgument = process.argv.find((argument) => argument.startsWith("--only="));
const onlyKeys = onlyArgument
  ? new Set(onlyArgument.slice("--only=".length).split(",").filter(Boolean))
  : null;

if (!Number.isFinite(speed) || speed <= 0) {
  throw new Error("COSYVOICE_SPEED must be a positive number.");
}
if (!Number.isFinite(temperature) || temperature <= 0) {
  throw new Error("COSYVOICE_TEMPERATURE must be a positive number.");
}
if (
  !Number.isInteger(generationConcurrency)
  || generationConcurrency < 1
  || generationConcurrency > 8
) {
  throw new Error("COSYVOICE_CONCURRENCY must be an integer from 1 to 8.");
}

await mkdir(stagingRoot, { recursive: true });

const databasePath = path.resolve(
  projectRoot,
  process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite",
);
const database = new Database(databasePath, { readonly: true });
const rows = database.prepare("SELECT hanzi, pinyin FROM characters").all();
database.close();

const representatives = new Map();
for (const row of rows) {
  const key = readingToAudioKey(row.pinyin);
  if (!key) continue;
  const optionKeys = pinyin(row.hanzi, {
    toneType: "symbol",
    multiple: true,
    type: "array",
  }).map(readingToAudioKey);
  const score = optionKeys.includes(key)
    ? optionKeys.length === 1 ? 3 : 2
    : 1;
  const candidates = representatives.get(key) ?? [];
  if (!candidates.some((candidate) => candidate.character === row.hanzi)) {
    candidates.push({ character: row.hanzi, score });
    candidates.sort((left, right) => right.score - left.score);
    representatives.set(key, candidates);
  }
}
const selectedKeys = [...representatives.keys()]
  .filter((key) => !onlyKeys || onlyKeys.has(key))
  .sort();

async function validExistingFile(filePath) {
  try {
    return (await stat(filePath)).size >= minimumAudioBytes;
  } catch {
    return false;
  }
}

function stableSeed(key, attempt) {
  let hash = 0;
  for (const character of key) {
    hash = (hash * 31 + character.codePointAt(0)) >>> 0;
  }
  return 20260731 + (hash % 10_000) * 10 + attempt;
}

async function generate(key, candidates) {
  const destination = path.join(stagingRoot, `cmn-${key}.mp3`);
  if (!force && (await validExistingFile(destination))) {
    return { filePath: destination, character: candidates[0].character };
  }

  let lastSize = 0;
  for (const [candidateIndex, candidate] of candidates.entries()) {
    const inputVariants = [
      `${candidate.character}。`,
      `“${candidate.character}”。`,
    ];
    for (const [variantIndex, input] of inputVariants.entries()) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const response = await fetch(`${baseUrl}/audio/speech`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            Connection: "close",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            voice,
            input,
            instructions,
            speed,
            response_format: "mp3",
            seed: stableSeed(
              key,
              candidateIndex * 6 + variantIndex * 3 + attempt,
            ),
            temperature,
            top_k: topK,
            top_p: topP,
          }),
        });
        if (!response.ok) {
          throw new Error(
            `${key}: CosyVoice returned ${response.status} ${await response.text()}`,
          );
        }
        const audio = Buffer.from(await response.arrayBuffer());
        lastSize = audio.length;
        if (audio.length < minimumAudioBytes) continue;
        await writeFile(destination, audio);
        return {
          filePath: destination,
          character: candidate.character,
        };
      }
    }
  }
  throw new Error(
    `${key}: generated silent/short audio for ${candidates.length} candidates (${lastSize} bytes)`,
  );
}

const manifest = new Array(selectedKeys.length);
let nextIndex = 0;
let completed = 0;

async function worker() {
  while (true) {
    const index = nextIndex;
    nextIndex += 1;
    if (index >= selectedKeys.length) return;

    const key = selectedKeys[index];
    const generated = await generate(key, representatives.get(key));
    const { filePath, character } = generated;
    const audio = await readFile(filePath);
    manifest[index] = {
      key,
      character,
      bytes: audio.length,
      sha256: createHash("sha256").update(audio).digest("hex"),
    };
    completed += 1;
    if (completed % 25 === 0 || completed === selectedKeys.length) {
      console.log(`Generated ${completed}/${selectedKeys.length}`);
    }
  }
}

await Promise.all(
  Array.from(
    { length: Math.min(generationConcurrency, selectedKeys.length) },
    () => worker(),
  ),
);

const hashes = new Map();
const duplicates = [];
for (const item of manifest) {
  const previous = hashes.get(item.sha256);
  if (previous) duplicates.push(`${item.key}=${previous}`);
  else hashes.set(item.sha256, item.key);
}
if (duplicates.length) {
  throw new Error(`Generated duplicate recordings: ${duplicates.slice(0, 20).join(", ")}`);
}

await writeFile(
  path.join(stagingRoot, "manifest.json"),
  `${JSON.stringify(
    {
      generator: "CosyVoice3",
      model,
      voice,
      instructions,
      speed,
      temperature,
      topK,
      topP,
      generatedAt: new Date().toISOString(),
      recordings: manifest,
    },
    null,
    2,
  )}\n`,
);

if (commit) {
  for (const item of manifest) {
    await copyFile(
      path.join(stagingRoot, `cmn-${item.key}.mp3`),
      path.join(publicAudioRoot, `cmn-${item.key}.mp3`),
    );
  }
  await copyFile(
    path.join(stagingRoot, "manifest.json"),
    path.join(publicAudioRoot, "cosyvoice-manifest.json"),
  );
  console.log(`Committed ${manifest.length} validated recordings to ${publicAudioRoot}`);
} else {
  console.log(`Validated recordings are staged in ${stagingRoot}`);
  console.log("Run again with --commit after listening to several representative samples.");
}
