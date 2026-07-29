import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ asset: string[] }> };

const OCR_ASSETS: Record<string, { file: string; contentType: string }> = {
  "worker.min.js": {
    file: "node_modules/tesseract.js/dist/worker.min.js",
    contentType: "text/javascript; charset=utf-8",
  },
  "core/tesseract-core-lstm.wasm.js": {
    file: "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
    contentType: "text/javascript; charset=utf-8",
  },
  "core/tesseract-core-simd-lstm.wasm.js": {
    file: "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
    contentType: "text/javascript; charset=utf-8",
  },
  "core/tesseract-core-relaxedsimd-lstm.wasm.js": {
    file: "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
    contentType: "text/javascript; charset=utf-8",
  },
  "lang/chi_sim.traineddata.gz": {
    file: "node_modules/@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz",
    contentType: "application/gzip",
  },
};

export async function GET(_request: Request, { params }: Params) {
  const { asset } = await params;
  const requestedAsset = OCR_ASSETS[asset.join("/")];

  if (!requestedAsset) {
    return NextResponse.json({ message: "OCR 资源不存在。" }, { status: 404 });
  }

  try {
    const contents = await readFile(path.join(process.cwd(), requestedAsset.file));
    return new Response(new Uint8Array(contents), {
      headers: {
        "Content-Type": requestedAsset.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Failed to load local OCR asset", error);
    return NextResponse.json({ message: "OCR 资源加载失败。" }, { status: 500 });
  }
}
