import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const output = path.join(process.cwd(), "public", "pinyin-audio-hq");

await mkdir(output, { recursive: true });

const clearerRecordings = new Map([
  [
    "cmn-pan1.mp3",
    "https://raw.githubusercontent.com/hugolpz/audio-cmn/master/96k/hsk/cmn-%E6%94%80.mp3",
  ],
]);

const treeResponse = await fetch(
  "https://api.github.com/repos/hugolpz/audio-cmn/git/trees/master?recursive=1",
  { headers: { Accept: "application/vnd.github+json", "User-Agent": "kidlearn-audio-downloader" } },
);
if (!treeResponse.ok) {
  throw new Error(`Unable to read Mandarin audio manifest (${treeResponse.status}).`);
}

const tree = await treeResponse.json();
const audioPaths = tree.tree
  .map((entry) => entry.path)
  .filter((entryPath) => /^64k\/syllabs\/cmn-[a-zv]+[1-4]\.mp3$/.test(entryPath));

if (audioPaths.length < 1600) {
  throw new Error(`Mandarin audio manifest is incomplete (${audioPaths.length} files).`);
}

let downloaded = 0;
let cursor = 0;
const missing = [];

async function downloadNext() {
  while (cursor < audioPaths.length) {
    const sourcePath = audioPaths[cursor];
    cursor += 1;
    const filename = path.basename(sourcePath);
    const destination = path.join(output, filename);
    try {
      const file = await stat(destination);
      if (file.size > 5000) continue;
    } catch {
      // The file is not present yet.
    }

    const url =
      clearerRecordings.get(filename) ??
      `https://raw.githubusercontent.com/hugolpz/audio-cmn/master/${sourcePath}`;
    const response = await fetch(url);
    if (!response.ok) {
      missing.push(`${filename} (${response.status})`);
      continue;
    }
    await writeFile(destination, Buffer.from(await response.arrayBuffer()));
    downloaded += 1;
  }
}

await Promise.all(Array.from({ length: 16 }, () => downloadNext()));

const specialRecordings = [
  {
    filename: "cmn-yo1.mp3",
    url: "https://raw.githubusercontent.com/hugolpz/audio-cmn/master/96k/hsk/cmn-%E5%93%9F.mp3",
  },
];

for (const recording of specialRecordings) {
  const destination = path.join(output, recording.filename);
  try {
    const file = await stat(destination);
    if (file.size > 5000) continue;
  } catch {
    // The special recording is not present yet.
  }
  const response = await fetch(recording.url);
  if (!response.ok) {
    missing.push(`${recording.filename} (${response.status})`);
    continue;
  }
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
  downloaded += 1;
}

if (missing.length) {
  throw new Error(`Missing pinyin audio: ${missing.join(", ")}`);
}
if (audioPaths.length) {
  console.log(
    `Mandarin audio ready: ${audioPaths.length} files (${downloaded} downloaded, ${audioPaths.length - downloaded} cached).`,
  );
}
