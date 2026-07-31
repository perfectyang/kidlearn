import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";
import potrace from "potrace";
import sharp from "sharp";
import { BASIC_STROKES } from "../lib/basic-strokes.ts";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(projectRoot, "scripts/assets/basic-strokes-source.png");
const pieSourcePath = path.join(projectRoot, "scripts/assets/pie-source.png");
const naSourcePath = path.join(projectRoot, "scripts/assets/na-source.png");
const hengZheSourcePath = path.join(
  projectRoot,
  "scripts/assets/heng-zhe-source.png",
);
const shuZheSourcePath = path.join(
  projectRoot,
  "scripts/assets/shu-zhe-source.png",
);
const hengZheGouSourcePath = path.join(
  projectRoot,
  "scripts/assets/heng-zhe-gou-source.png",
);
const shuWanGouSourcePath = path.join(
  projectRoot,
  "scripts/assets/shu-wan-gou-source.png",
);
const pieZheSourcePath = path.join(
  projectRoot,
  "scripts/assets/pie-zhe-source.png",
);
const hengPieWanGouSourcePath = path.join(
  projectRoot,
  "scripts/assets/heng-pie-wan-gou-source.png",
);
const fontPath = path.join(projectRoot, "public/fonts/kidlearn-strokes.otf");
const previewPath = "/tmp/kidlearn-stroke-font-preview.png";

const columns = [
  { left: 53, width: 90 },
  { left: 172, width: 92 },
  { left: 289, width: 91 },
  { left: 407, width: 91 },
  { left: 526, width: 91 },
  { left: 650, width: 91 },
];

const rows = [
  { top: 51, height: 88 },
  { top: 199, height: 89 },
  { top: 336, height: 89 },
  { top: 481, height: 89 },
  { top: 622, height: 90 },
  { top: 752, height: 90 },
];

const positions = new Map([
  ["heng", [0, 0]], ["shu", [0, 1]], ["dian", [0, 2]], ["pie", [0, 3]], ["na", [0, 4]], ["ti", [0, 5]],
  ["heng-gou", [1, 0]], ["heng-zhe", [1, 1]], ["heng-zhe-gou", [1, 2]], ["shu-zhe", [1, 3]], ["shu-wan", [1, 4]], ["shu-wan-gou", [1, 5]],
  ["shu-gou", [2, 0]], ["shu-ti", [2, 1]], ["pie-zhe", [2, 3]], ["pie-dian", [2, 4]],
  ["wo-gou", [3, 0]], ["xie-gou", [3, 1]], ["heng-xie-gou", [3, 2]], ["heng-pie", [3, 3]], ["wan-gou", [3, 4]], ["heng-pie-wan-gou", [3, 5]],
  ["heng-zhe-ti", [4, 0]], ["heng-zhe-wan", [4, 1]], ["heng-zhe-wan-gou", [4, 2]], ["heng-zhe-zhe", [4, 3]],
  ["shu-zhe-pie", [5, 0]], ["heng-zhe-zhe-pie", [5, 1]], ["shu-zhe-zhe-gou", [5, 2]], ["heng-zhe-zhe-zhe-gou", [5, 3]],
]);

function traceBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const tracer = new potrace.Potrace({
      threshold: 128,
      turdSize: 7,
      alphaMax: 0.82,
      optCurve: true,
      optTolerance: 0.16,
    });
    tracer.loadImage(buffer, function onLoad(error) {
      if (error) return reject(error);
      const match = this.getPathTag().match(/d="([^"]+)"/);
      if (!match) return reject(new Error("Potrace did not return a path"));
      resolve(match[1]);
    });
  });
}

function imageFontPath(svgPath, width, height, outerWidth, outerHeight, inset) {
  const scale = 1000 / outerWidth;
  const x = inset * scale;
  const y = 910 - (outerHeight - inset) * scale;
  return opentype.Path.fromSVG(svgPath, {
    flipY: true,
    flipYBase: height,
    scale,
    x,
    y,
  });
}

function standardFontPath(svgPath) {
  return opentype.Path.fromSVG(svgPath, {
    flipY: true,
    flipYBase: 100,
    scale: 10,
    x: 0,
    y: -90,
  });
}

async function extractedGlyph(stroke) {
  const [rowIndex, columnIndex] = positions.get(stroke.id);
  const row = rows[rowIndex];
  const column = columns[columnIndex];
  const inset = 12;
  const width = column.width - inset * 2;
  const height = row.height - inset * 2;
  const mask = await sharp(sourcePath)
    .extract({
      left: column.left + inset,
      top: row.top + inset,
      width,
      height,
    })
    .grayscale()
    .blur(0.6)
    .threshold(136)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return {
    fontPath: imageFontPath(
      svgPath,
      width,
      height,
      column.width,
      row.height,
      inset,
    ),
  };
}

async function pieZheGlyph() {
  // Crop away the unused part of the close-up reference, then fit the writing
  // grid into the standard 100 × 100 glyph square. The low threshold removes
  // the grey guide lines while retaining the black textbook brush stroke.
  const mask = await sharp(pieZheSourcePath)
    .extract({ left: 12, top: 0, width: 120, height: 106 })
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.35)
    .threshold(90)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function pieGlyph() {
  // Use the clean close-up reference for the curved, heavy-to-light textbook
  // 撇. The grey 米字格 disappears at this threshold while the brush edge and
  // pointed finish remain intact.
  const mask = await sharp(pieSourcePath)
    .extract({ left: 10, top: 0, width: 90, height: 86 })
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.35)
    .threshold(90)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function naGlyph() {
  // Trace the supplied textbook 捺 so its light start, widening body and flat
  // right-facing finish are retained. The threshold removes the grey grid.
  const mask = await sharp(naSourcePath)
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.3)
    .threshold(90)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function hengZheGlyph() {
  // Keep the compact textbook proportion and the slightly inward-slanting
  // folded section. Grey guide lines are removed before vector tracing.
  const mask = await sharp(hengZheSourcePath)
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.3)
    .threshold(90)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function shuZheGlyph() {
  // Preserve the compact vertical-to-horizontal textbook turn and its slight
  // upward finish while removing the pale writing-grid guides.
  const mask = await sharp(shuZheSourcePath)
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.3)
    .threshold(90)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function hengZheGouGlyph() {
  // The close-up contains only the clean textbook stroke. Fitting the whole
  // reference preserves its short horizontal, slightly curved vertical and
  // compact left-facing hook without stretching the proportions.
  const mask = await sharp(hengZheGouSourcePath)
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.3)
    .threshold(100)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function shuWanGouGlyph() {
  // Preserve the narrow upright proportion and rounded lower turn from the
  // supplied textbook sample. The pale background is discarded before tracing.
  const mask = await sharp(shuWanGouSourcePath)
    .flatten({ background: "white" })
    .resize(100, 100, { fit: "contain", background: "white" })
    .grayscale()
    .blur(0.3)
    .threshold(100)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return { fontPath: standardFontPath(svgPath) };
}

async function hengPieWanGouGlyph() {
  // The replacement reference has a 108 × 108 writing grid beginning at
  // roughly (16, 62). Keep a 12px logical inset so this glyph has the same
  // scale and baseline as the other textbook strokes.
  const inset = 12;
  const outerWidth = 108;
  const outerHeight = 108;
  const width = outerWidth - inset * 2;
  const height = outerHeight - inset * 2;
  const mask = await sharp(hengPieWanGouSourcePath)
    .extract({ left: 16 + inset, top: 62 + inset, width, height })
    .flatten({ background: "white" })
    .grayscale()
    .blur(0.45)
    .threshold(108)
    .png()
    .toBuffer();
  const svgPath = await traceBuffer(mask);
  return {
    fontPath: imageFontPath(
      svgPath,
      width,
      height,
      outerWidth,
      outerHeight,
      inset,
    ),
  };
}

const glyphs = [
  new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: 1000, path: new opentype.Path() }),
];
const previews = [];

for (const [index, stroke] of BASIC_STROKES.entries()) {
  const result = stroke.id === "heng-pie-wan-gou"
    ? await hengPieWanGouGlyph()
    : stroke.id === "pie"
      ? await pieGlyph()
      : stroke.id === "na"
        ? await naGlyph()
        : stroke.id === "heng-zhe"
          ? await hengZheGlyph()
          : stroke.id === "shu-zhe"
            ? await shuZheGlyph()
            : stroke.id === "heng-zhe-gou"
              ? await hengZheGouGlyph()
              : stroke.id === "shu-wan-gou"
                ? await shuWanGouGlyph()
                : stroke.id === "pie-zhe"
                  ? await pieZheGlyph()
                  : await extractedGlyph(stroke);
  const unicode = stroke.glyph.codePointAt(0);
  glyphs.push(
    new opentype.Glyph({
      name: `stroke-${stroke.id}`,
      unicode,
      advanceWidth: 1000,
      path: result.fontPath,
    }),
  );
  const fontPreview = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="white"/><path d="${result.fontPath.toPathData({ flipY: true, flipYBase: 910 })}" fill="black"/></svg>`,
    ),
  ).resize(104, 104).png().toBuffer();
  const x = (index % 6) * 126 + 11;
  const y = Math.floor(index / 6) * 126 + 11;
  previews.push({ input: fontPreview, left: x, top: y });
}

const font = new opentype.Font({
  familyName: "KidLearn Textbook Strokes",
  styleName: "Regular",
  unitsPerEm: 1000,
  ascender: 900,
  descender: -100,
  glyphs,
});
await fs.mkdir(path.dirname(fontPath), { recursive: true });
await fs.writeFile(fontPath, Buffer.from(font.toArrayBuffer()));
await sharp({
  create: { width: 768, height: 642, channels: 3, background: "#f3f1e9" },
})
  .composite(previews)
  .png()
  .toFile(previewPath);

console.log(JSON.stringify({ fontPath, previewPath, glyphs: glyphs.length - 1 }));
