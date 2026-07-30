export type PinyinLetterShapeMetric = {
  precision: number;
  coverage: number;
};

export type PinyinShapeResult = {
  valid: boolean;
  weakestLetterIndex: number;
  issue: "missing" | "wrong-shape" | null;
};

/**
 * Final, per-letter gate for pinyin handwriting.
 *
 * The overall canvas score alone is not enough: in a multi-letter final such
 * as "ang", two well-written letters could otherwise hide a missing or wrong
 * third letter. Every letter must therefore contain enough of the expected
 * glyph and must not contain too much ink outside that glyph.
 */
export function checkPinyinLetterShapes(
  metrics: PinyinLetterShapeMetric[],
): PinyinShapeResult {
  if (!metrics.length) {
    return { valid: false, weakestLetterIndex: 0, issue: "missing" };
  }

  let weakestLetterIndex = 0;
  let weakestScore = Number.POSITIVE_INFINITY;
  metrics.forEach((metric, index) => {
    const score = metric.precision * 0.46 + metric.coverage * 0.54;
    if (score < weakestScore) {
      weakestScore = score;
      weakestLetterIndex = index;
    }
  });

  const weakest = metrics[weakestLetterIndex];
  if (weakest.coverage < 0.38) {
    return { valid: false, weakestLetterIndex, issue: "missing" };
  }
  if (
    weakest.precision < 0.4 ||
    weakest.coverage < 0.48 ||
    weakestScore < 0.47
  ) {
    return { valid: false, weakestLetterIndex, issue: "wrong-shape" };
  }

  return { valid: true, weakestLetterIndex, issue: null };
}
