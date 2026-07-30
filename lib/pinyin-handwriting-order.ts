export type PinyinLetterLayout = {
  center: number;
  width: number;
};

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function scorePinyinLetterOrder(
  expectedStrokeCounts: number[],
  strokeCenters: number[],
  letterLayouts: PinyinLetterLayout[],
) {
  if (expectedStrokeCounts.length <= 1) return 1;
  const expectedTotal = expectedStrokeCounts.reduce(
    (total, count) => total + count,
    0,
  );
  if (
    strokeCenters.length !== expectedTotal ||
    letterLayouts.length !== expectedStrokeCounts.length
  ) {
    return 0.45;
  }

  let strokeOffset = 0;
  let totalScore = 0;
  expectedStrokeCounts.forEach((strokeCount, index) => {
    const centers = strokeCenters.slice(strokeOffset, strokeOffset + strokeCount);
    strokeOffset += strokeCount;
    const writtenCenter =
      centers.reduce((total, center) => total + center, 0) / centers.length;
    const layout = letterLayouts[index];
    const freeDistance = Math.max(8, layout.width * 0.34);
    const scoringDistance = Math.max(12, layout.width * 0.82);
    const difference = Math.abs(writtenCenter - layout.center);
    totalScore += clamp(
      1 - Math.max(0, difference - freeDistance) / scoringDistance,
    );
  });
  return totalScore / expectedStrokeCounts.length;
}
