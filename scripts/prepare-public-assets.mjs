import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = path.join(projectRoot, "public");
const modulesRoot = path.join(projectRoot, "node_modules");

const staticAssets = [
  {
    source: path.join(modulesRoot, "hanzi-writer-data"),
    destination: path.join(publicRoot, "hanzi-data"),
  },
  {
    source: path.join(modulesRoot, "tesseract.js", "dist", "worker.min.js"),
    destination: path.join(publicRoot, "ocr-assets", "worker.min.js"),
  },
  ...[
    "tesseract-core-lstm.wasm.js",
    "tesseract-core-simd-lstm.wasm.js",
    "tesseract-core-relaxedsimd-lstm.wasm.js",
  ].map((filename) => ({
    source: path.join(modulesRoot, "tesseract.js-core", filename),
    destination: path.join(publicRoot, "ocr-assets", "core", filename),
  })),
  {
    source: path.join(
      modulesRoot,
      "@tesseract.js-data",
      "chi_sim",
      "4.0.0_best_int",
      "chi_sim.traineddata.gz",
    ),
    destination: path.join(
      publicRoot,
      "ocr-assets",
      "lang",
      "chi_sim.traineddata.gz",
    ),
  },
];

await mkdir(publicRoot, { recursive: true });

for (const { source, destination } of staticAssets) {
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination, { recursive: true, force: true });
}

// Hanzi Writer has no separate glyph for 提土旁. Derive its three standard
// strokes from the left component of “地”, then center and enlarge them as a
// standalone radical. This keeps the final stroke as 提 instead of 横.
const earthSource = JSON.parse(
  await readFile(path.join(modulesRoot, "hanzi-writer-data", "地.json"), "utf8"),
);
const transformEarthCoordinate = (value, coordinateIndex) =>
  coordinateIndex % 2 === 0 ? value * 1.55 + 147 : value * 1.08 + 41;
const transformEarthPath = (strokePath) => {
  let coordinateIndex = 0;
  return strokePath.replace(/-?\d+(?:\.\d+)?/g, (rawValue) => {
    const transformed = transformEarthCoordinate(Number(rawValue), coordinateIndex);
    coordinateIndex += 1;
    return String(Math.round(transformed * 100) / 100);
  });
};
const earthRadicalData = {
  strokes: earthSource.strokes.slice(0, 3).map(transformEarthPath),
  medians: earthSource.medians.slice(0, 3).map((median) =>
    median.map(([x, y]) => [
      Math.round(transformEarthCoordinate(x, 0) * 100) / 100,
      Math.round(transformEarthCoordinate(y, 1) * 100) / 100,
    ]),
  ),
  radStrokes: [0, 1, 2],
};
await writeFile(
  path.join(publicRoot, "hanzi-data", "⼟.json"),
  JSON.stringify(earthRadicalData),
);

console.log("Prepared OCR and stroke-order files as static public assets.");
