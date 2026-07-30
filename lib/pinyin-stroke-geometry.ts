export type PinyinStrokePoint = { x: number; y: number };
export type PinyinGeometryStroke = { points: PinyinStrokePoint[] };

export type PinyinStrokeGeometryResult = {
  valid: boolean;
  wrongLetterIndex: number;
};

type StrokeGeometry = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
  directDistance: number;
  length: number;
};

function strokeGeometry(stroke: PinyinGeometryStroke): StrokeGeometry {
  const first = stroke.points[0];
  const last = stroke.points[stroke.points.length - 1];
  let left = first.x;
  let right = first.x;
  let top = first.y;
  let bottom = first.y;
  let length = 0;
  stroke.points.slice(1).forEach((point, index) => {
    const previous = stroke.points[index];
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  });
  return {
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
    startX: first.x,
    startY: first.y,
    deltaX: last.x - first.x,
    deltaY: last.y - first.y,
    directDistance: Math.hypot(last.x - first.x, last.y - first.y),
    length,
  };
}

function isVertical(stroke: StrokeGeometry) {
  return (
    stroke.deltaY > 6 &&
    stroke.height > Math.max(9, stroke.width * 1.25) &&
    Math.abs(stroke.deltaX) < Math.max(10, stroke.height * 0.58)
  );
}

function isHorizontal(stroke: StrokeGeometry) {
  return (
    stroke.width > 6 &&
    stroke.width > stroke.height * 1.35 &&
    Math.abs(stroke.deltaY) < Math.max(8, stroke.width * 0.45)
  );
}

function isCurved(stroke: StrokeGeometry) {
  return (
    stroke.width > 5 &&
    stroke.height > 5 &&
    stroke.length / Math.max(1, stroke.directDistance) > 1.12
  );
}

function isDot(stroke: StrokeGeometry, main: StrokeGeometry) {
  return (
    stroke.length < Math.max(14, main.length * 0.42) &&
    stroke.width < Math.max(12, main.width * 0.7) &&
    stroke.height < Math.max(12, main.height * 0.45)
  );
}

function leftBeforeRight(first: StrokeGeometry, second: StrokeGeometry) {
  return first.centerX < second.centerX - 1;
}

function stemThenRightCurve(strokes: StrokeGeometry[]) {
  const [stem, curve] = strokes;
  return (
    isVertical(stem) &&
    isCurved(curve) &&
    leftBeforeRight(stem, curve) &&
    stem.left <= curve.left + Math.max(7, curve.width * 0.3)
  );
}

function curveThenRightStem(strokes: StrokeGeometry[], descends: boolean) {
  const [curve, stem] = strokes;
  return (
    isCurved(curve) &&
    isVertical(stem) &&
    leftBeforeRight(curve, stem) &&
    (!descends || stem.bottom > curve.bottom + Math.max(4, curve.height * 0.14))
  );
}

function curveThenLeftHookDescender(strokes: StrokeGeometry[]) {
  const [curve, descender] = strokes;
  return (
    isCurved(curve) &&
    descender.deltaY > 8 &&
    descender.height > Math.max(12, descender.width * 0.82) &&
    descender.startX >= curve.centerX - Math.max(5, curve.width * 0.18) &&
    descender.bottom >
      curve.bottom + Math.max(4, curve.height * 0.14)
  );
}

function mainThenDot(strokes: StrokeGeometry[]) {
  const [main, dot] = strokes;
  return (
    !isDot(main, dot) &&
    isDot(dot, main) &&
    dot.centerY < main.top + Math.max(5, main.height * 0.18)
  );
}

function mainThenCrossbar(strokes: StrokeGeometry[]) {
  const [main, crossbar] = strokes;
  return !isHorizontal(main) && isHorizontal(crossbar);
}

function diagonalOrder(strokes: StrokeGeometry[], secondDescends = false) {
  const [rightDiagonal, leftDiagonal] = strokes;
  const firstIsRightDiagonal =
    rightDiagonal.deltaX > 4 && rightDiagonal.deltaY > 5;
  const secondIsLeftDiagonal =
    leftDiagonal.deltaX < -4 && leftDiagonal.deltaY > 5;
  return (
    firstIsRightDiagonal &&
    secondIsLeftDiagonal &&
    (!secondDescends ||
      leftDiagonal.bottom >
        rightDiagonal.bottom + Math.max(3, rightDiagonal.height * 0.12))
  );
}

function validLetterStrokeOrder(
  letter: string,
  strokes: StrokeGeometry[],
): boolean {
  if (strokes.some((stroke) => stroke.length === 0)) return false;
  switch (letter) {
    case "a":
    case "d":
      return curveThenRightStem(strokes, false);
    case "g":
      return curveThenLeftHookDescender(strokes);
    case "q":
      return curveThenRightStem(strokes, true);
    case "b":
    case "p":
    case "h":
    case "n":
    case "r":
      return stemThenRightCurve(strokes);
    case "f":
    case "t":
      return mainThenCrossbar(strokes);
    case "i":
    case "j":
      return mainThenDot(strokes);
    case "k": {
      const [stem, diagonals] = strokes;
      return (
        isVertical(stem) &&
        diagonals.width > 5 &&
        diagonals.centerX > stem.centerX
      );
    }
    case "m": {
      const [stem, firstArch, secondArch] = strokes;
      return (
        isVertical(stem) &&
        isCurved(firstArch) &&
        isCurved(secondArch) &&
        leftBeforeRight(stem, firstArch) &&
        leftBeforeRight(firstArch, secondArch)
      );
    }
    case "u": {
      const [curve, stem] = strokes;
      return (
        isCurved(curve) &&
        isVertical(stem) &&
        leftBeforeRight(curve, stem)
      );
    }
    case "ü": {
      const [curve, stem, leftDot, rightDot] = strokes;
      return (
        validLetterStrokeOrder("u", [curve, stem]) &&
        isDot(leftDot, curve) &&
        isDot(rightDot, curve) &&
        leftDot.centerY < curve.top &&
        rightDot.centerY < curve.top &&
        leftBeforeRight(leftDot, rightDot)
      );
    }
    case "w":
      return (
        isCurved(strokes[0]) &&
        isCurved(strokes[1]) &&
        leftBeforeRight(strokes[0], strokes[1])
      );
    case "x":
      return diagonalOrder(strokes);
    case "y":
      return diagonalOrder(strokes, true);
    default:
      return true;
  }
}

/**
 * Validates the role and position of every ordered stroke in all multi-stroke
 * pinyin letters. This prevents a correct-looking final outline from passing
 * when its component strokes were written in the wrong order.
 */
export function checkPinyinStrokeGeometry(
  letters: string[],
  expectedStrokeCounts: number[],
  strokes: PinyinGeometryStroke[],
): PinyinStrokeGeometryResult {
  let offset = 0;
  for (let index = 0; index < letters.length; index += 1) {
    const count = expectedStrokeCounts[index] ?? 1;
    const letterStrokes = strokes
      .slice(offset, offset + count)
      .map(strokeGeometry);
    offset += count;
    if (
      letterStrokes.length !== count ||
      !validLetterStrokeOrder(letters[index], letterStrokes)
    ) {
      return { valid: false, wrongLetterIndex: index };
    }
  }
  return { valid: true, wrongLetterIndex: -1 };
}
