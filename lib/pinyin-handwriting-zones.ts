export type PinyinInkBounds = {
  top: number;
  bottom: number;
};

export type PinyinZoneResult = {
  valid: boolean;
  expectedUpper: boolean;
  expectedLower: boolean;
  actualUpper: boolean;
  actualLower: boolean;
  issue:
    | "missing-upper"
    | "unexpected-upper"
    | "missing-lower"
    | "unexpected-lower"
    | null;
};

export function checkPinyinVerticalZones(
  target: PinyinInkBounds,
  written: PinyinInkBounds,
  height: number,
): PinyinZoneResult {
  const upperLine = height / 3;
  const lowerLine = (height * 2) / 3;
  const margin = Math.max(4, height * 0.055);
  const expectedUpper = target.top < upperLine - margin;
  const expectedLower = target.bottom > lowerLine + margin;
  const actualUpper = written.top < upperLine - margin;
  const actualLower = written.bottom > lowerLine + margin;

  let issue: PinyinZoneResult["issue"] = null;
  if (expectedUpper && !actualUpper) issue = "missing-upper";
  else if (!expectedUpper && actualUpper) issue = "unexpected-upper";
  else if (expectedLower && !actualLower) issue = "missing-lower";
  else if (!expectedLower && actualLower) issue = "unexpected-lower";

  return {
    valid: issue === null,
    expectedUpper,
    expectedLower,
    actualUpper,
    actualLower,
    issue,
  };
}
