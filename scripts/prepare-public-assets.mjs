import { cp, mkdir } from "node:fs/promises";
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

console.log("Prepared OCR and stroke-order files as static public assets.");
