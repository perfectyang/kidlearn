import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { readingToAudioKey } from "./lib/pinyin-audio-control.mjs";

const sampleKeys = [
  "pan1", "ban1", "bo1", "po1", "na3", "la3",
  "zi1", "zhi1", "ci1", "chi1", "si1", "shi1",
  "an1", "ang1", "en1", "eng1", "in1", "ing1",
  "ju1", "qu1", "xu1", "ma1", "ma2", "ma3", "ma4", "ma5",
  "de5", "xing2", "hang2", "guo2",
];

const subscriptionKey = process.env.AZURE_SPEECH_KEY?.trim();
const region = process.env.AZURE_SPEECH_REGION?.trim();
const voice =
  process.env.AZURE_SPEECH_VOICE?.trim() || "zh-CN-YunyangNeural";
const outputRoot = path.resolve(
  process.env.AZURE_SPEECH_SAMPLE_DIR?.trim() ||
    "/tmp/kidlearn-azure-speech-samples",
);

if (!subscriptionKey || !region) {
  throw new Error(
    "请先设置 AZURE_SPEECH_KEY 和 AZURE_SPEECH_REGION，再运行专业播音样本生成。",
  );
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function keyToSapiPinyin(key) {
  const match = key.match(/^([a-zv]+)([1-5])$/);
  if (!match) throw new Error(`无效拼音音频键：${key}`);
  return `${match[1].replaceAll("v", "ü")} ${match[2]}`;
}

const databasePath = path.resolve(
  process.cwd(),
  process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite",
);
const database = new Database(databasePath, { readonly: true });
const rows = database.prepare("SELECT hanzi, pinyin FROM characters").all();
database.close();

const representativeByKey = new Map();
for (const row of rows) {
  const key = readingToAudioKey(row.pinyin);
  if (key && !representativeByKey.has(key)) {
    representativeByKey.set(key, row.hanzi);
  }
}

await mkdir(outputRoot, { recursive: true });
const manifest = [];

for (const key of sampleKeys) {
  const character = representativeByKey.get(key);
  if (!character) throw new Error(`${key} 在识字库中没有对应代表汉字`);

  const ssml = [
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis"',
    ' xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="zh-CN">',
    `<voice name="${escapeXml(voice)}">`,
    '<mstts:express-as style="narration-professional">',
    '<prosody rate="-12%" pitch="0%">',
    `<phoneme alphabet="sapi" ph="${escapeXml(keyToSapiPinyin(key))}">`,
    `${escapeXml(character)}</phoneme>`,
    "</prosody></mstts:express-as></voice></speak>",
  ].join("");

  const response = await fetch(
    `https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": subscriptionKey,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "kidlearn-audio-sampler",
      },
      body: ssml,
    },
  );
  if (!response.ok) {
    throw new Error(`${key}: Azure Speech 返回 ${response.status} ${await response.text()}`);
  }

  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.length < 3_000) {
    throw new Error(`${key}: 生成文件过小（${audio.length} bytes）`);
  }
  const filename = `azure-${key}.mp3`;
  await writeFile(path.join(outputRoot, filename), audio);
  manifest.push({
    key,
    character,
    sapiPinyin: keyToSapiPinyin(key),
    filename,
    bytes: audio.length,
    sha256: createHash("sha256").update(audio).digest("hex"),
  });
  console.log(`Generated ${manifest.length}/${sampleKeys.length}: ${character} ${key}`);
}

const duplicateHashes = new Map();
for (const item of manifest) {
  const duplicate = duplicateHashes.get(item.sha256);
  if (duplicate) {
    throw new Error(`${item.key} 与 ${duplicate} 的样本内容完全相同`);
  }
  duplicateHashes.set(item.sha256, item.key);
}

await writeFile(
  path.join(outputRoot, "manifest.json"),
  `${JSON.stringify(
    {
      provider: "Azure Speech",
      voice,
      style: "narration-professional",
      generatedAt: new Date().toISOString(),
      recordings: manifest,
    },
    null,
    2,
  )}\n`,
);

console.log(`30 个专业播音对比样本已保存到 ${outputRoot}`);
