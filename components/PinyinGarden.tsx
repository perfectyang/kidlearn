"use client";

import {
  ArrowClockwise,
  ArrowsOut,
  Check,
  Ear,
  Microphone,
  Pause,
  Play,
  SpeakerHigh,
  X,
} from "@phosphor-icons/react";
import { PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SchoolbookPinyin } from "@/components/SchoolbookPinyin";
import { scorePinyinLetterOrder } from "@/lib/pinyin-handwriting-order";
import { checkPinyinLetterShapes } from "@/lib/pinyin-handwriting-shape";
import { checkPinyinStrokeGeometry } from "@/lib/pinyin-stroke-geometry";
import { checkPinyinVerticalZones } from "@/lib/pinyin-handwriting-zones";
import {
  buildPinyinListenChoices,
  buildPinyinListenOrder,
  resolvePinyinListenAnswer,
} from "@/lib/pinyin-listen-quiz";
import {
  BLEND_EXERCISES,
  PICTURE_EXERCISES,
  PINYIN_BY_ID,
  PINYIN_ITEMS,
  SOUND_PAIRS,
  pinyinAudioUrl,
  pinyinTeachingAudioUrl,
  type PinyinItem,
  withTone,
} from "@/lib/pinyin";

type Progress = {
  itemKey: string;
  mastery: "new" | "learning" | "mastered" | "review";
  practiceCount: number;
  correctCount: number;
};
type Mistake = { itemKey: string; errorCount: number; lastActivity: string };
type Props = { speak: (text: string, rate?: number) => void };
type Section = "learn" | "practice" | "review";
type ListenMode = "idle" | "running" | "paused";

const ONG_TONE_EXAMPLES = [
  { tone: 1, final: "ōng", reading: "dōng", word: "冬", audioKey: "dong1" },
  { tone: 2, final: "óng", reading: "hóng", word: "红", audioKey: "hong2" },
  { tone: 3, final: "ǒng", reading: "kǒng", word: "孔", audioKey: "kong3" },
  { tone: 4, final: "òng", reading: "dòng", word: "动", audioKey: "dong4" },
] as const;

type InkPoint = { x: number; y: number };
type InkStroke = { points: InkPoint[]; width: number };
type PinyinGrade = {
  status: "correct" | "almost" | "incorrect";
  score: number | null;
  message: string;
  shapeCorrect: boolean;
  orderCorrect: boolean;
};

const PINYIN_STROKE_COUNTS: Record<string, number> = {
  a: 2,
  b: 2,
  c: 1,
  d: 2,
  e: 1,
  f: 2,
  g: 2,
  h: 2,
  i: 2,
  j: 2,
  k: 2,
  l: 1,
  m: 3,
  n: 2,
  o: 1,
  p: 2,
  q: 2,
  r: 2,
  s: 1,
  t: 2,
  u: 2,
  ü: 4,
  w: 2,
  x: 2,
  y: 2,
  z: 1,
};

type StrokeKind =
  | "dot"
  | "curve"
  | "right"
  | "left"
  | "down"
  | "down-left"
  | "down-right"
  | "up"
  | "up-left"
  | "up-right";

const PINYIN_STROKE_PATTERNS: Record<string, StrokeKind[]> = {
  a: ["curve", "down"],
  b: ["down", "curve"],
  c: ["curve"],
  d: ["curve", "down"],
  e: ["curve"],
  f: ["curve", "right"],
  g: ["curve", "down-left"],
  h: ["down", "curve"],
  i: ["down", "dot"],
  j: ["down-left", "dot"],
  k: ["down", "curve"],
  l: ["down"],
  m: ["down", "curve", "curve"],
  n: ["down", "curve"],
  o: ["curve"],
  p: ["down", "curve"],
  q: ["curve", "down"],
  r: ["down", "curve"],
  s: ["curve"],
  t: ["down", "right"],
  u: ["curve", "down"],
  ü: ["curve", "down", "dot", "dot"],
  w: ["curve", "curve"],
  x: ["down-right", "down-left"],
  y: ["down-right", "down-left"],
  z: ["curve"],
};

const PINYIN_STROKE_TIPS: Record<string, string> = {
  a: "先写左半圆，再写竖右弯",
  b: "先写竖，再写右半圆",
  c: "从右上起笔，一笔写成",
  d: "先写左半圆，再写竖",
  e: "从中间起笔，一笔写成",
  f: "先写右弯竖，再写短横",
  g: "先写左半圆，再写竖左弯",
  h: "先写竖，再写右弯竖",
  i: "先写竖，再写点",
  j: "先写竖左弯，再写点",
  k: "先写竖，再写左斜右斜",
  l: "从上向下，一笔写成",
  m: "先写竖，再连续写两个右弯竖",
  n: "先写竖，再写右弯竖",
  o: "从左上起笔，一笔写成",
  p: "先写竖，再写右半圆",
  q: "先写左半圆，再写竖",
  r: "先写竖，再写右弯",
  s: "从右上起笔，一笔写成",
  t: "先写竖右弯，再写短横",
  u: "先写竖右弯，再写竖",
  ü: "先写 u，再从左到右写两点",
  w: "从左到右分两笔写",
  x: "先写右斜，再写左斜",
  y: "先写右斜，再写左斜",
  z: "从左到右，一笔写成",
};

const UPPER_GRID_LETTERS = new Set(["b", "d", "f", "h", "i", "j", "k", "l", "t"]);
const LOWER_GRID_LETTERS = new Set(["g", "j", "p", "q", "y"]);

function clamp(value: number, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value));
}

function pathLength(points: InkPoint[]) {
  return points.slice(1).reduce((total, point, index) => {
    const previous = points[index];
    return total + Math.hypot(point.x - previous.x, point.y - previous.y);
  }, 0);
}

function strokeKind(stroke: InkStroke): StrokeKind {
  const points = stroke.points;
  if (points.length < 2 || pathLength(points) < Math.max(4, stroke.width * 1.4)) {
    return "dot";
  }
  const start = points[0];
  const end = points[points.length - 1];
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const directDistance = Math.max(1, Math.hypot(deltaX, deltaY));
  if (pathLength(points) / directDistance > 1.28) return "curve";
  if (Math.abs(deltaX) > Math.abs(deltaY) * 1.45) {
    return deltaX >= 0 ? "right" : "left";
  }
  if (deltaY >= 0) {
    if (Math.abs(deltaX) < Math.abs(deltaY) * 0.36) return "down";
    return deltaX < 0 ? "down-left" : "down-right";
  }
  if (Math.abs(deltaX) < Math.abs(deltaY) * 0.36) return "up";
  return deltaX < 0 ? "up-left" : "up-right";
}

function strokeKindScore(expected: StrokeKind, actual: StrokeKind) {
  if (expected === actual) return 1;
  if (expected === "curve" && ["down", "down-left", "down-right"].includes(actual)) {
    return 0.58;
  }
  if (expected === "down" && ["down-left", "down-right", "curve"].includes(actual)) {
    return 0.68;
  }
  if (["down-left", "down-right"].includes(expected) && ["down", "curve"].includes(actual)) {
    return 0.58;
  }
  return 0;
}

function alphaMask(image: ImageData) {
  const mask = new Uint8Array(image.width * image.height);
  for (let index = 0; index < mask.length; index += 1) {
    mask[index] = image.data[index * 4 + 3] > 24 ? 1 : 0;
  }
  return mask;
}

function maskBounds(mask: Uint8Array, width: number, height: number) {
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  let pixels = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y * width + x]) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      pixels += 1;
    }
  }
  return pixels ? { left, right, top, bottom, pixels } : null;
}

function nearbyFraction(
  source: Uint8Array,
  target: Uint8Array,
  width: number,
  height: number,
  radiusX: number,
  radiusY: number,
) {
  let samples = 0;
  let matches = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (!source[y * width + x]) continue;
      samples += 1;
      let found = false;
      for (let offsetY = -radiusY; offsetY <= radiusY && !found; offsetY += 1) {
        const targetY = y + offsetY;
        if (targetY < 0 || targetY >= height) continue;
        for (let offsetX = -radiusX; offsetX <= radiusX; offsetX += 1) {
          const targetX = x + offsetX;
          if (targetX >= 0 && targetX < width && target[targetY * width + targetX]) {
            found = true;
            break;
          }
        }
      }
      if (found) matches += 1;
    }
  }
  return samples ? matches / samples : 0;
}

function nearbyFractionInRange(
  source: Uint8Array,
  target: Uint8Array,
  width: number,
  height: number,
  left: number,
  right: number,
  radiusX: number,
  radiusY: number,
) {
  let samples = 0;
  let matches = 0;
  const startX = Math.max(0, Math.floor(left));
  const endX = Math.min(width - 1, Math.ceil(right));
  for (let y = 0; y < height; y += 2) {
    for (let x = startX; x <= endX; x += 2) {
      if (!source[y * width + x]) continue;
      samples += 1;
      let found = false;
      for (let offsetY = -radiusY; offsetY <= radiusY && !found; offsetY += 1) {
        const targetY = y + offsetY;
        if (targetY < 0 || targetY >= height) continue;
        for (let offsetX = -radiusX; offsetX <= radiusX; offsetX += 1) {
          const targetX = x + offsetX;
          if (targetX >= startX && targetX <= endX && target[targetY * width + targetX]) {
            found = true;
            break;
          }
        }
      }
      if (found) matches += 1;
    }
  }
  return samples ? matches / samples : 0;
}

async function gradePinyin(
  canvas: HTMLCanvasElement,
  symbol: string,
  strokes: InkStroke[],
): Promise<PinyinGrade> {
  await document.fonts.ready;
  const normalizedSymbol = symbol.normalize("NFC");
  const letters = [...normalizedSymbol];
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const bounds = canvas.getBoundingClientRect();
  const guideText = canvas.parentElement?.querySelector<SVGTextElement>(".pinyin-copy-guide text");
  if (!context || !bounds.width || !bounds.height || !guideText) {
    return {
      status: "incorrect",
      score: null,
      message: "请重新写一次",
      shapeCorrect: false,
      orderCorrect: false,
    };
  }

  const targetCanvas = document.createElement("canvas");
  targetCanvas.width = canvas.width;
  targetCanvas.height = canvas.height;
  const target = targetCanvas.getContext("2d", { willReadFrequently: true });
  if (!target) {
    return {
      status: "incorrect",
      score: null,
      message: "请重新写一次",
      shapeCorrect: false,
      orderCorrect: false,
    };
  }

  const guideStyle = getComputedStyle(guideText);
  const scaleX = canvas.width / bounds.width;
  const scaleY = canvas.height / bounds.height;
  target.save();
  target.scale(scaleX, scaleY);
  target.fillStyle = "#000";
  target.font = `${guideStyle.fontWeight} ${guideStyle.fontSize} ${guideStyle.fontFamily}`;
  target.textAlign = "center";
  target.textBaseline = "alphabetic";
  const letterWidths = letters.map((letter) => target.measureText(letter).width);
  const measuredWidth = letterWidths.reduce((total, width) => total + width, 0);
  let letterCursor = bounds.width / 2 - measuredWidth / 2;
  const letterLayouts = letterWidths.map((width) => {
    const layout = {
      center: (letterCursor + width / 2) * scaleX,
      width: width * scaleX,
    };
    letterCursor += width;
    return layout;
  });
  target.fillText(normalizedSymbol, bounds.width / 2, bounds.height * 0.65866);
  target.restore();

  const inkMask = alphaMask(context.getImageData(0, 0, canvas.width, canvas.height));
  const targetMask = alphaMask(target.getImageData(0, 0, targetCanvas.width, targetCanvas.height));
  const inkBounds = maskBounds(inkMask, canvas.width, canvas.height);
  const targetBounds = maskBounds(targetMask, canvas.width, canvas.height);
  if (!inkBounds || !targetBounds || inkBounds.pixels < 24) {
    return {
      status: "incorrect",
      score: null,
      message: "还没有写完整",
      shapeCorrect: false,
      orderCorrect: false,
    };
  }

  const precision = nearbyFraction(
    inkMask,
    targetMask,
    canvas.width,
    canvas.height,
    Math.max(5, Math.round(10 * scaleX)),
    Math.max(5, Math.round(10 * scaleY)),
  );
  const coverage = nearbyFraction(
    targetMask,
    inkMask,
    canvas.width,
    canvas.height,
    Math.max(7, Math.round(14 * scaleX)),
    Math.max(7, Math.round(14 * scaleY)),
  );
  const shapeScore = precision * 0.52 + coverage * 0.48;
  const letterShapeMetrics = letterLayouts.map((layout, index) => {
    const previousLayout = letterLayouts[index - 1];
    const nextLayout = letterLayouts[index + 1];
    const left = previousLayout
      ? (previousLayout.center + layout.center) / 2
      : layout.center - layout.width * 0.72;
    const right = nextLayout
      ? (layout.center + nextLayout.center) / 2
      : layout.center + layout.width * 0.72;
    return {
      precision: nearbyFractionInRange(
        inkMask,
        targetMask,
        canvas.width,
        canvas.height,
        left,
        right,
        Math.max(5, Math.round(10 * scaleX)),
        Math.max(5, Math.round(10 * scaleY)),
      ),
      coverage: nearbyFractionInRange(
        targetMask,
        inkMask,
        canvas.width,
        canvas.height,
        left,
        right,
        Math.max(7, Math.round(14 * scaleX)),
        Math.max(7, Math.round(14 * scaleY)),
      ),
    };
  });
  const letterShapes = checkPinyinLetterShapes(letterShapeMetrics);

  const centerDifference =
    Math.abs((inkBounds.top + inkBounds.bottom - targetBounds.top - targetBounds.bottom) / 2) /
    canvas.height;
  const heightDifference =
    Math.abs(inkBounds.bottom - inkBounds.top - (targetBounds.bottom - targetBounds.top)) /
    canvas.height;
  const gridScore = clamp(
    1 - Math.max(0, centerDifference - 0.025) * 3.2 - Math.max(0, heightDifference - 0.07) * 1.8,
  );
  const verticalZones = checkPinyinVerticalZones(targetBounds, inkBounds, canvas.height);

  const expectedStrokeCounts = letters.map((letter) => PINYIN_STROKE_COUNTS[letter] ?? 1);
  const expectedStrokes = letters.reduce(
    (total, letter) => total + (PINYIN_STROKE_COUNTS[letter] ?? 1),
    0,
  );
  const expectedPattern = letters.flatMap((letter) => PINYIN_STROKE_PATTERNS[letter] ?? ["curve"]);
  const meaningfulStrokes = strokes.filter(
    (stroke) => stroke.points.length === 1 || pathLength(stroke.points) >= 3,
  );
  const countScore = clamp(
    1 -
      (Math.abs(meaningfulStrokes.length - expectedStrokes) / Math.max(2, expectedStrokes)) * 0.65,
  );
  const centers = meaningfulStrokes.map(
    (stroke) => stroke.points.reduce((total, point) => total + point.x, 0) / stroke.points.length,
  );
  const backwardsLimit = canvas.width / Math.max(3, letters.length * 2);
  const backtracks = centers
    .slice(1)
    .filter((center, index) => center < centers[index] - backwardsLimit).length;
  const progressionScore = centers.length < 2 ? 1 : clamp(1 - backtracks / (centers.length - 1));
  const actualPattern = meaningfulStrokes.map(strokeKind);
  const directionScore =
    actualPattern.length === expectedPattern.length
      ? expectedPattern.reduce(
          (total, expected, index) => total + strokeKindScore(expected, actualPattern[index]),
          0,
        ) / Math.max(1, expectedPattern.length)
      : 0.55;
  const firstWrongStrokeIndex =
    actualPattern.length === expectedPattern.length
      ? expectedPattern.findIndex(
          (expected, index) => strokeKindScore(expected, actualPattern[index]) < 0.55,
        )
      : -1;
  let wrongStrokeLetter = "";
  if (firstWrongStrokeIndex >= 0) {
    let patternOffset = 0;
    for (const letter of letters) {
      patternOffset += PINYIN_STROKE_PATTERNS[letter]?.length ?? 1;
      if (firstWrongStrokeIndex < patternOffset) {
        wrongStrokeLetter = letter;
        break;
      }
    }
  }
  const letterOrderScore = scorePinyinLetterOrder(expectedStrokeCounts, centers, letterLayouts);
  const strokeGeometry = checkPinyinStrokeGeometry(
    letters,
    expectedStrokeCounts,
    meaningfulStrokes,
  );
  const orderScore =
    countScore * 0.3 + progressionScore * 0.15 + directionScore * 0.25 + letterOrderScore * 0.3;

  const needsUpperGrid = letters.some((letter) => UPPER_GRID_LETTERS.has(letter));
  const needsLowerGrid = letters.some((letter) => LOWER_GRID_LETTERS.has(letter));
  const weakestLetterMetric = letterShapeMetrics[letterShapes.weakestLetterIndex] ?? {
    precision: 0,
    coverage: 0,
  };
  const weakestLetterScore =
    weakestLetterMetric.precision * 0.46 + weakestLetterMetric.coverage * 0.54;
  const recognizableLetters =
    weakestLetterMetric.precision >= 0.3 &&
    weakestLetterMetric.coverage >= 0.34 &&
    weakestLetterScore >= 0.37;
  const shapeCorrect =
    shapeScore >= 0.38 &&
    gridScore >= 0.32 &&
    recognizableLetters &&
    verticalZones.valid;

  let shapeMessage = `字形和 ${symbol} 还不太像，请对照示例调整`;
  if (verticalZones.issue === "missing-upper") {
    shapeMessage = `${symbol} 的上伸部分要进入上格`;
  } else if (verticalZones.issue === "unexpected-upper") {
    shapeMessage = `${symbol} 不应该伸入上格`;
  } else if (verticalZones.issue === "missing-lower") {
    shapeMessage = `${symbol} 的尾部要进入下格`;
  } else if (verticalZones.issue === "unexpected-lower") {
    shapeMessage = `${symbol} 不应该伸入下格`;
  } else if (
    needsUpperGrid &&
    targetBounds.top < canvas.height / 3 &&
    inkBounds.top > canvas.height / 3 + 4
  ) {
    shapeMessage = `${symbol} 要写到上格`;
  } else if (
    needsLowerGrid &&
    targetBounds.bottom > (canvas.height * 2) / 3 + 5 &&
    inkBounds.bottom < (canvas.height * 2) / 3 + 4
  ) {
    shapeMessage = `${symbol} 的尾部要进入下格`;
  } else if (!recognizableLetters) {
    const wrongLetter = letters[letterShapes.weakestLetterIndex] ?? symbol;
    shapeMessage =
      weakestLetterMetric.coverage < 0.34
        ? `${wrongLetter} 还没有写完整，请把缺少的部分补全`
        : `写出的字母和 ${wrongLetter} 不太像，请注意字母形状`;
  } else if (centerDifference > 0.1) {
    shapeMessage = inkBounds.top > targetBounds.top ? "写得有点低了" : "写得有点高了";
  } else if (meaningfulStrokes.length < Math.max(1, expectedStrokes * 0.55)) {
    shapeMessage = `${symbol} 还有笔画没有写完整`;
  } else if (coverage < 0.46) {
    shapeMessage = `${symbol} 还有部分没有写完整`;
  } else if (precision < 0.42) {
    shapeMessage = `字形和 ${symbol} 还不太像，请注意各字母的位置`;
  }

  // The completed pinyin shape is always judged first. A wrong shape receives
  // a correction only, without a misleading score or an order diagnosis.
  if (!shapeCorrect) {
    return {
      status: "incorrect",
      score: null,
      message: shapeMessage,
      shapeCorrect: false,
      orderCorrect: false,
    };
  }

  const countCorrect = meaningfulStrokes.length === expectedStrokes;
  const letterSequenceCorrect = letters.length <= 1 || letterOrderScore >= 0.55;
  const directionCorrect = directionScore >= 0.52;
  const progressionCorrect = progressionScore >= 0.55;
  const orderCorrect =
    countCorrect &&
    letterSequenceCorrect &&
    directionCorrect &&
    progressionCorrect &&
    strokeGeometry.valid;
  const finalScore = Math.round(
    (shapeScore * 0.62 + gridScore * 0.16 + orderScore * 0.22) * 100,
  );

  if (!orderCorrect) {
    let orderMessage = `注意 ${symbol} 的笔顺和书写方向`;
    if (!countCorrect) {
      orderMessage = `${symbol} 的笔画数量不对，请按示例分笔书写`;
    } else if (!letterSequenceCorrect || !progressionCorrect) {
      orderMessage = `${symbol} 要按 ${letters.join(" → ")} 的顺序书写`;
    } else if (!strokeGeometry.valid) {
      const wrongLetter = letters[strokeGeometry.wrongLetterIndex] ?? symbol;
      orderMessage = `${wrongLetter} 的笔顺：${PINYIN_STROKE_TIPS[wrongLetter] ?? "请按示例顺序书写"}`;
    } else if (!directionCorrect) {
      const tipLetter = wrongStrokeLetter || letters[0];
      orderMessage = `${tipLetter} 的笔顺：${PINYIN_STROKE_TIPS[tipLetter] ?? "请按示例顺序书写"}`;
    }
    return {
      status: "almost",
      score: finalScore,
      message: `字形正确，但${orderMessage}`,
      shapeCorrect: true,
      orderCorrect: false,
    };
  }
  return {
    status: "correct",
    score: finalScore,
    message: "字形和笔顺都正确",
    shapeCorrect: true,
    orderCorrect: true,
  };
}

function FourLinePad({ symbol, onComplete }: { symbol: string; onComplete: () => void }) {
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const drawing = useRef<{
    index: number;
    strokeIndex: number;
    x: number;
    y: number;
  } | null>(null);
  const strokesRef = useRef<InkStroke[][]>(Array.from({ length: 6 }, () => []));
  const validationTimers = useRef<Array<ReturnType<typeof setTimeout> | null>>(
    Array.from({ length: 6 }, () => null),
  );
  const revisionsRef = useRef<number[]>(Array.from({ length: 6 }, () => 0));
  const completionReported = useRef(false);
  const [color, setColor] = useState("#51266f");
  const [width, setWidth] = useState(5);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [grades, setGrades] = useState<Record<number, PinyinGrade>>({});
  const expectedStrokeTotal = [...symbol.normalize("NFC")].reduce(
    (total, letter) => total + (PINYIN_STROKE_COUNTS[letter] ?? 1),
    0,
  );

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) / bounds.width) * event.currentTarget.width,
      y: ((event.clientY - bounds.top) / bounds.height) * event.currentTarget.height,
    };
  };

  const start = (event: PointerEvent<HTMLCanvasElement>, index: number) => {
    if (grades[index]) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const next = point(event);
    const timer = validationTimers.current[index];
    if (timer) clearTimeout(timer);
    revisionsRef.current[index] += 1;
    const strokeIndex = strokesRef.current[index].length;
    strokesRef.current[index].push({ points: [next], width });
    drawing.current = { index, strokeIndex, ...next };
    const context = event.currentTarget.getContext("2d");
    if (context) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(next.x, next.y, width / 2, 0, Math.PI * 2);
      context.fill();
    }
    setGrades((current) => {
      const nextGrades = { ...current };
      delete nextGrades[index];
      return nextGrades;
    });
    setCompleted((current) => {
      if (!current.has(index)) return current;
      const nextCompleted = new Set(current);
      nextCompleted.delete(index);
      completionReported.current = false;
      return nextCompleted;
    });
  };

  const move = (event: PointerEvent<HTMLCanvasElement>, index: number) => {
    if (!drawing.current || drawing.current.index !== index) return;
    const next = point(event);
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(drawing.current.x, drawing.current.y);
    context.lineTo(next.x, next.y);
    context.stroke();
    strokesRef.current[index][drawing.current.strokeIndex].points.push(next);
    drawing.current = { ...drawing.current, ...next };
  };

  const validate = async (index: number, revision: number) => {
    const canvas = canvasRefs.current[index];
    if (!canvas) return;
    const grade = await gradePinyin(canvas, symbol, strokesRef.current[index]);
    if (revisionsRef.current[index] !== revision) return;
    setGrades((current) => ({ ...current, [index]: grade }));
    if (grade.status !== "correct") return;
    setCompleted((current) => {
      const next = new Set(current).add(index);
      if (next.size === 6 && !completionReported.current) {
        completionReported.current = true;
        onComplete();
      }
      return next;
    });
  };

  const end = (_event: PointerEvent<HTMLCanvasElement>, index: number) => {
    if (drawing.current?.index !== index) return;
    drawing.current = null;
    const meaningfulStrokeCount = strokesRef.current[index].filter(
      (stroke) => stroke.points.length === 1 || pathLength(stroke.points) >= 3,
    ).length;
    if (meaningfulStrokeCount < expectedStrokeTotal) return;
    const revision = revisionsRef.current[index];
    validationTimers.current[index] = setTimeout(() => {
      void validate(index, revision);
    }, 360);
  };

  const resetCell = (index: number) => {
    const timer = validationTimers.current[index];
    if (timer) {
      clearTimeout(timer);
      validationTimers.current[index] = null;
    }
    revisionsRef.current[index] += 1;
    strokesRef.current[index] = [];
    if (drawing.current?.index === index) drawing.current = null;
    const canvas = canvasRefs.current[index];
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    setGrades((current) => {
      if (!(index in current)) return current;
      const next = { ...current };
      delete next[index];
      return next;
    });
    setCompleted((current) => {
      if (!current.has(index)) return current;
      const next = new Set(current);
      next.delete(index);
      completionReported.current = false;
      return next;
    });
  };

  const reset = useCallback(() => {
    validationTimers.current.forEach((timer) => {
      if (timer) clearTimeout(timer);
    });
    canvasRefs.current.forEach((canvas) => {
      const context = canvas?.getContext("2d");
      if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    });
    strokesRef.current = Array.from({ length: 6 }, () => []);
    revisionsRef.current = revisionsRef.current.map((revision) => revision + 1);
    completionReported.current = false;
    setCompleted(new Set());
    setGrades({});
  }, []);

  useEffect(() => {
    reset();
    return () => {
      validationTimers.current.forEach((timer) => {
        if (timer) clearTimeout(timer);
      });
    };
  }, [reset, symbol]);

  return (
    <section className="pinyin-writing">
      <header>
        <div>
          <strong>四线三格练习</strong>
          <span>完整写完后，依次检查字形、笔顺并评分</span>
        </div>
        <button type="button" onClick={reset}>
          <ArrowClockwise /> 重写
        </button>
      </header>
      <div className="pinyin-pen-tools">
        {["#51266f", "#20242c", "#d92c3a", "#1769aa", "#287554"].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`选择${value}画笔`}
            className={color === value ? "selected" : ""}
            style={{ backgroundColor: value }}
            onClick={() => setColor(value)}
          />
        ))}
        <label>
          <span>粗细</span>
          <input
            type="range"
            min="3"
            max="12"
            value={width}
            onChange={(event) => setWidth(Number(event.target.value))}
          />
        </label>
      </div>
      <div className="pinyin-copy-grid">
        {Array.from({ length: 6 }).map((_, index) => {
          const grade = grades[index];
          return (
            <div className={`pinyin-copy-cell ${grade?.status ?? ""}`.trim()} key={index}>
              <svg className="pinyin-copy-guide" aria-hidden="true" focusable="false">
                <text x="50%" y="65.866%">
                  {symbol.normalize("NFC")}
                </text>
              </svg>
              <canvas
                width="220"
                height="150"
                ref={(canvas) => {
                  canvasRefs.current[index] = canvas;
                }}
                onPointerDown={(event) => start(event, index)}
                onPointerMove={(event) => move(event, index)}
                onPointerUp={(event) => end(event, index)}
                onPointerCancel={(event) => end(event, index)}
              />
              <button
                className="pinyin-cell-reset"
                type="button"
                aria-label={`擦除第${index + 1}格重新书写`}
                title="擦除这一格"
                onClick={() => resetCell(index)}
              >
                <ArrowClockwise weight="bold" />
              </button>
              {completed.has(index) && <Check weight="bold" />}
              {grade && (
                <span className="pinyin-validation-message" aria-live="polite">
                  {grade.score === null
                    ? grade.message
                    : `${grade.message} · ${grade.score}分`}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Recorder({ symbol, onComplete }: { symbol: string; onComplete: () => void }) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    },
    [audioUrl],
  );

  const toggle = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(new Blob(chunksRef.current, { type: recorder.mimeType })));
        setRecording(false);
        onComplete();
      };
      recorder.start();
      setRecording(true);
      setError("");
    } catch {
      setError("请允许麦克风权限后再试。");
    }
  };

  return (
    <div className="pinyin-recorder">
      <button type="button" className={recording ? "recording" : ""} onClick={() => void toggle()}>
        {recording ? <Pause weight="fill" /> : <Microphone weight="fill" />}
        {recording ? (
          "停止录音"
        ) : (
          <>
            跟读 <SchoolbookPinyin value={symbol} />
          </>
        )}
      </button>
      {audioUrl && <audio controls src={audioUrl} aria-label={`${symbol}的跟读录音`} />}
      <small>{error || "录音只保留在当前设备，不会上传。"}</small>
    </div>
  );
}

export function PinyinGarden({ speak }: Props) {
  const [section, setSection] = useState<Section>("learn");
  const [selected, setSelected] = useState<PinyinItem | null>(null);
  const [tone, setTone] = useState(1);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [blendIndex, setBlendIndex] = useState(0);
  const [blendPlaying, setBlendPlaying] = useState(false);
  const [pictureIndex, setPictureIndex] = useState(0);
  const [pictureResult, setPictureResult] = useState("");
  const [listenIndex, setListenIndex] = useState(0);
  const [listenOrder, setListenOrder] = useState<PinyinItem[]>(PINYIN_ITEMS);
  const [listenResult, setListenResult] = useState("");
  const [listenSeed, setListenSeed] = useState(1);
  const [listenMode, setListenMode] = useState<ListenMode>("idle");
  const [pairIndex, setPairIndex] = useState(0);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [cardDrag, setCardDrag] = useState(0);
  const [cardMotion, setCardMotion] = useState<"" | "swipe-left" | "swipe-right">("");
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const listenModeRef = useRef<ListenMode>("idle");
  const listenAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardDragStartRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);

  const loadProgress = useCallback(async () => {
    const response = await fetch("/api/pinyin/progress", { cache: "no-store" });
    if (!response.ok) return;
    const payload = await response.json();
    setProgress(payload.progress);
    setMistakes(payload.mistakes);
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);
  useEffect(
    () => () => {
      activeAudioRef.current?.pause();
      if (listenAdvanceTimerRef.current) {
        clearTimeout(listenAdvanceTimerRef.current);
      }
    },
    [],
  );
  useEffect(() => {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    const seed = values[0] || 1;
    setListenSeed(seed);
    setListenOrder(buildPinyinListenOrder(PINYIN_ITEMS, seed));
    setListenIndex(0);
  }, []);
  useEffect(() => {
    if (section === "practice" || listenModeRef.current !== "running") return;
    activeAudioRef.current?.pause();
    listenModeRef.current = "paused";
    setListenMode("paused");
  }, [section]);

  const playAudioUrl = useCallback(
    (url: string, fallbackText: string, waitForEnd = false) => {
      activeAudioRef.current?.pause();
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      return new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        audio.onended = finish;
        audio.onerror = () => {
          speak(fallbackText, 0.78);
          finish();
        };
        void audio
          .play()
          .then(() => {
            if (!waitForEnd) finish();
          })
          .catch(() => {
            speak(fallbackText, 0.78);
            finish();
          });
      });
    },
    [speak],
  );

  const playAudio = useCallback(
    (key: string, fallbackText: string, waitForEnd = false) => {
      return playAudioUrl(pinyinAudioUrl(key), fallbackText, waitForEnd);
    },
    [playAudioUrl],
  );

  const playItem = useCallback(
    (item: PinyinItem, selectedTone = 1) => {
      return playAudioUrl(pinyinTeachingAudioUrl(item, selectedTone), item.example);
    },
    [playAudioUrl],
  );

  const openPinyinCard = (item: PinyinItem) => {
    setTone(1);
    setCardDrag(0);
    setCardMotion("");
    setSelected(item);
    void playItem(item);
  };

  const handleCardPointerDown = (event: PointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (
      cardMotion ||
      target.closest("button, input, canvas, audio") ||
      target.closest(".pinyin-writing, .pinyin-recorder")
    ) {
      return;
    }
    cardDragStartRef.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
    setCardDrag(0);
  };

  const handleCardPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (cardDragStartRef.current === null || cardMotion) return;
    const distance = event.clientX - cardDragStartRef.current;
    setCardDrag(Math.max(-210, Math.min(210, distance)));
  };

  const handleCardPointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (cardDragStartRef.current === null || cardMotion) return;
    cardDragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (Math.abs(cardDrag) < 64 || PINYIN_ITEMS.length < 2) {
      setCardDrag(0);
      return;
    }
    setCardMotion(cardDrag < 0 ? "swipe-left" : "swipe-right");
  };

  const handleCardPointerCancel = (event: PointerEvent<HTMLElement>) => {
    if (cardDragStartRef.current === null) return;
    cardDragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setCardDrag(0);
  };

  const finishCardSwipe = () => {
    if (!cardMotion || !selected) return;
    const currentIndex = PINYIN_ITEMS.findIndex((item) => item.id === selected.id);
    const nextIndex =
      cardMotion === "swipe-left"
        ? (currentIndex + 1) % PINYIN_ITEMS.length
        : (currentIndex - 1 + PINYIN_ITEMS.length) % PINYIN_ITEMS.length;
    const nextItem = PINYIN_ITEMS[nextIndex];
    setTone(1);
    setSelected(nextItem);
    setCardDrag(0);
    setCardMotion("");
    dialogRef.current?.scrollTo({ top: 0 });
    void playItem(nextItem);
  };

  const selectedSupportsTones = selected?.type !== "initial" && selected?.symbol !== "ong";

  const save = async (
    itemKey: string,
    result: "correct" | "wrong" | "complete",
    activity: string,
  ) => {
    await fetch("/api/pinyin/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemKey, result, activity }),
    });
    await loadProgress();
  };

  const progressMap = useMemo(
    () => new Map(progress.map((item) => [item.itemKey, item])),
    [progress],
  );
  const learned = progress.filter((item) => item.mastery !== "new").length;
  const mastered = progress.filter((item) => item.mastery === "mastered").length;
  const groups = useMemo(() => {
    const result = new Map<string, PinyinItem[]>();
    PINYIN_ITEMS.forEach((item) =>
      result.set(item.group, [...(result.get(item.group) ?? []), item]),
    );
    return [...result.entries()];
  }, []);

  const blend = BLEND_EXERCISES[blendIndex % BLEND_EXERCISES.length];
  const blendReading = withTone(blend.result, blend.tone);
  const picture = PICTURE_EXERCISES[pictureIndex % PICTURE_EXERCISES.length];
  const listenItems = PINYIN_ITEMS;
  const listenTarget = listenOrder[listenIndex % listenOrder.length];
  const listenChoices = useMemo(
    () => buildPinyinListenChoices(listenItems, listenTarget, listenSeed),
    [listenItems, listenSeed, listenTarget],
  );
  const pair = SOUND_PAIRS[pairIndex % SOUND_PAIRS.length];
  const mistakeItems = mistakes
    .map((mistake) => PINYIN_BY_ID.get(mistake.itemKey))
    .filter(Boolean) as PinyinItem[];
  const reviewItem = mistakeItems[reviewIndex % Math.max(1, mistakeItems.length)];

  const setListeningMode = (mode: ListenMode) => {
    listenModeRef.current = mode;
    setListenMode(mode);
  };

  const startListening = () => {
    setListeningMode("running");
    if (listenResult === listenTarget.id) return;
    void playItem(listenTarget);
  };

  const pauseListening = () => {
    activeAudioRef.current?.pause();
    setListeningMode("paused");
  };

  const chooseListenAnswer = (choice: PinyinItem) => {
    if (listenMode !== "running" || listenResult === listenTarget.id) return;
    const outcome = resolvePinyinListenAnswer(listenTarget.id, choice.id);
    setListenResult(choice.id);
    void save(listenTarget.id, outcome.correct ? "correct" : "wrong", "听音选择");
    if (!outcome.shouldAdvance) return;

    let nextIndex = listenIndex + 1;
    let nextOrder = listenOrder;
    if (nextIndex >= listenOrder.length) {
      const values = new Uint32Array(1);
      crypto.getRandomValues(values);
      nextOrder = buildPinyinListenOrder(listenItems, values[0] || Date.now(), listenTarget.id);
      nextIndex = 0;
    }
    const nextItem = nextOrder[nextIndex];
    if (listenAdvanceTimerRef.current) {
      clearTimeout(listenAdvanceTimerRef.current);
    }
    listenAdvanceTimerRef.current = setTimeout(() => {
      const values = new Uint32Array(1);
      crypto.getRandomValues(values);
      setListenSeed(values[0] || Date.now());
      setListenOrder(nextOrder);
      setListenIndex(nextIndex);
      setListenResult("");
      listenAdvanceTimerRef.current = null;
      if (listenModeRef.current === "running") {
        void playItem(nextItem);
      }
    }, 650);
  };

  const playBlend = async () => {
    if (blendPlaying) return;
    setBlendPlaying(true);
    const initialItem = PINYIN_ITEMS.find(
      (item) => item.type === "initial" && item.symbol === blend.initial,
    );
    const finalItem = PINYIN_ITEMS.find(
      (item) => item.type === "final" && item.symbol === blend.final,
    );
    const extraFinals: Record<string, { syllable: string; fallback: string }> = {
      ua: { syllable: "wa", fallback: "蛙" },
      iao: { syllable: "yao", fallback: "腰" },
      iong: { syllable: "yong", fallback: "拥" },
    };
    if (initialItem) {
      await playAudioUrl(pinyinTeachingAudioUrl(initialItem), initialItem.example, true);
    }
    if (finalItem) {
      await playAudioUrl(pinyinTeachingAudioUrl(finalItem, blend.tone), finalItem.example, true);
    } else if (extraFinals[blend.final]) {
      const extraFinal = extraFinals[blend.final];
      await playAudio(`${extraFinal.syllable}${blend.tone}`, extraFinal.fallback, true);
    }
    await playAudio(`${blend.result}${blend.tone}`, blend.word, true);
    setBlendPlaying(false);
  };

  return (
    <section className="screen pinyin-screen">
      <div className="pinyin-hero">
        <div>
          <p className="eyebrow">拼音乐园</p>
          <h1>听清楚，拼出来，再写一遍</h1>
          <p>从口形和发音开始，练到能听、能拼、能读、能写。</p>
        </div>
        <div className="pinyin-progress-orbit">
          <strong>
            {mastered}
            <small> / {PINYIN_ITEMS.length}</small>
          </strong>
          <span>已掌握</span>
        </div>
      </div>

      <div className="pinyin-section-tabs" role="tablist">
        {(
          [
            ["learn", "认识拼音"],
            ["practice", "闯关练习"],
            ["review", `错题复习 ${mistakes.length || ""}`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={section === value ? "active" : ""}
            onClick={() => setSection(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {section === "learn" && (
        <>
          <div className="pinyin-summary">
            <article>
              <span>已经开始</span>
              <strong>{learned}</strong>
              <small>个拼音</small>
            </article>
            <article>
              <span>需要复习</span>
              <strong>{mistakes.length}</strong>
              <small>个项目</small>
            </article>
            <article>
              <span>今日目标</span>
              <strong>6</strong>
              <small>分钟</small>
            </article>
          </div>
          <div className="pinyin-groups">
            {groups.map(([group, items]) => (
              <section className="pinyin-group" key={group}>
                <header>
                  <div>
                    <h2>{group}</h2>
                    <p>
                      {group === "整体认读音节"
                        ? "不拆开，直接读。"
                        : "点击卡片听发音、看口形、练书写。"}
                    </p>
                  </div>
                  <span>{items.length} 个</span>
                </header>
                <div className="pinyin-card-grid">
                  {items.map((item) => {
                    const itemProgress = progressMap.get(item.id);
                    return (
                      <article
                        className={`pinyin-card ${itemProgress?.mastery ?? ""}`}
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => void playItem(item)}
                        onKeyDown={(event) => {
                          if (
                            event.target === event.currentTarget &&
                            (event.key === "Enter" || event.key === " ")
                          ) {
                            event.preventDefault();
                            void playItem(item);
                          }
                        }}
                        aria-label={`播放${item.symbol}的标准发音`}
                      >
                        <button
                          className="pinyin-card-sound"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void playItem(item);
                          }}
                          aria-label={`播放${item.symbol}的标准发音`}
                        >
                          <SpeakerHigh weight="fill" />
                        </button>
                        <strong>
                          <SchoolbookPinyin value={item.symbol} />
                        </strong>
                        <span>{item.example}</span>
                        <small>
                          {itemProgress?.mastery === "mastered"
                            ? "已掌握"
                            : itemProgress
                              ? "学习中"
                              : "未学习"}
                        </small>
                        <button
                          className="card-open-affordance pinyin-card-open-button"
                          type="button"
                          style={{ position: "absolute" }}
                          onClick={(event) => {
                            event.stopPropagation();
                            openPinyinCard(item);
                          }}
                          aria-label={`打开${item.symbol}的拼音卡`}
                        >
                          <ArrowsOut weight="bold" />
                          打开拼音卡
                        </button>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {section === "practice" && (
        <div className="pinyin-challenges">
          <article className="blend-lab">
            <header>
              <span>01</span>
              <div>
                <h2>拼一拼</h2>
                <p>听声母、韵母，再合成完整音节。</p>
              </div>
            </header>
            <div className={`blend-equation ${blendPlaying ? "playing" : ""}`}>
              <strong>
                <SchoolbookPinyin value={blend.initial} />
              </strong>
              <i>+</i>
              <strong>
                <SchoolbookPinyin value={blend.final} />
              </strong>
              <i>=</i>
              <b>
                <SchoolbookPinyin value={blendReading} />
              </b>
              <em>{blend.word}</em>
            </div>
            <div className="challenge-actions">
              <button type="button" onClick={() => void playBlend()}>
                <Play weight="fill" /> 分步播放
              </button>
              <button type="button" onClick={() => setBlendIndex((value) => value + 1)}>
                换一题
              </button>
            </div>
          </article>

          <article className="listen-lab">
            <header>
              <span>02</span>
              <div>
                <h2>听音选拼音</h2>
                <p>先听，不看答案。</p>
              </div>
            </header>
            <div className="listen-controls">
              <button
                type="button"
                className="listen-start"
                disabled={listenMode === "running"}
                onClick={startListening}
              >
                <Play weight="fill" />
                {listenMode === "paused" ? "继续" : "开始"}
              </button>
              <button
                type="button"
                className="listen-pause"
                disabled={listenMode !== "running"}
                onClick={pauseListening}
              >
                <Pause weight="fill" /> 暂停
              </button>
            </div>
            <button
              className="listen-orb"
              type="button"
              disabled={listenMode !== "running" || listenResult === listenTarget.id}
              onClick={() => void playItem(listenTarget)}
            >
              <Ear weight="duotone" />
              <span>{listenMode === "running" ? "再听一次" : "等待开始"}</span>
            </button>
            <p
              className={`listen-feedback ${
                listenResult && listenResult !== listenTarget.id ? "wrong" : ""
              }`}
              aria-live="polite"
            >
              {listenMode === "idle"
                ? "点击开始，系统会自动播放第一题。"
                : listenMode === "paused"
                  ? "练习已暂停，点击继续播放当前题。"
                  : listenResult === listenTarget.id
                    ? "答对了，正在播放下一题。"
                    : listenResult
                      ? "不对，再听一遍后重新选择。"
                      : "请选择你听到的拼音。"}
            </p>
            <div className="choice-row">
              {listenChoices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  disabled={listenMode !== "running" || listenResult === listenTarget.id}
                  className={
                    listenResult === choice.id
                      ? choice.id === listenTarget.id
                        ? "correct"
                        : "wrong"
                      : ""
                  }
                  onClick={() => chooseListenAnswer(choice)}
                >
                  <SchoolbookPinyin value={choice.symbol} />
                </button>
              ))}
            </div>
          </article>

          <article className="picture-lab">
            <header>
              <span>03</span>
              <div>
                <h2>看图选音节</h2>
                <p>看图，再找正确声调。</p>
              </div>
            </header>
            <div className="picture-prompt">
              <b>{picture.picture}</b>
              <span>{picture.label}</span>
            </div>
            <div className="choice-row">
              {picture.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className={
                    pictureResult === choice
                      ? choice === picture.answer
                        ? "correct"
                        : "wrong"
                      : ""
                  }
                  onClick={() => {
                    const correct = choice === picture.answer;
                    setPictureResult(choice);
                    void save(picture.itemKey, correct ? "correct" : "wrong", "看图选音节");
                    setTimeout(() => {
                      setPictureIndex((value) => value + 1);
                      setPictureResult("");
                    }, 900);
                  }}
                >
                  <SchoolbookPinyin value={choice} />
                </button>
              ))}
            </div>
          </article>

          <article className="sound-lab">
            <header>
              <span>04</span>
              <div>
                <h2>相似音辨析</h2>
                <p>轮流听，找出口形和鼻音差别。</p>
              </div>
            </header>
            <div className="sound-pair">
              {pair.map((symbol) => {
                const item = PINYIN_ITEMS.find((candidate) => candidate.symbol === symbol);
                return (
                  <button type="button" key={symbol} onClick={() => item && void playItem(item)}>
                    <SpeakerHigh />
                    <SchoolbookPinyin value={symbol} />
                  </button>
                );
              })}
            </div>
            <div className="challenge-actions">
              <button type="button" onClick={() => setPairIndex((value) => value + 1)}>
                下一组
              </button>
            </div>
          </article>
        </div>
      )}

      {section === "review" && (
        <div className="pinyin-review-panel">
          {reviewItem ? (
            <>
              <p className="eyebrow">根据错题自动整理</p>
              <h2>再听一次，再读一次</h2>
              <button
                className="review-symbol"
                type="button"
                onClick={() => void playItem(reviewItem)}
              >
                <SpeakerHigh weight="fill" />
                <strong>
                  <SchoolbookPinyin value={reviewItem.symbol} />
                </strong>
                <span>{reviewItem.example}</span>
              </button>
              <div className="review-decisions">
                <button
                  type="button"
                  onClick={() => {
                    void save(reviewItem.id, "wrong", "错题复习");
                    setReviewIndex((value) => value + 1);
                  }}
                >
                  还要练
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void save(reviewItem.id, "correct", "错题复习");
                    setReviewIndex((value) => value + 1);
                  }}
                >
                  <Check /> 已经会了
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state success">
              <Check weight="bold" />
              <h3>暂时没有错题</h3>
              <p>完成听音和看图练习后，答错的内容会自动来到这里。</p>
              <button type="button" onClick={() => setSection("practice")}>
                去闯关
              </button>
            </div>
          )}
        </div>
      )}

      {selected && (
        <div className="pinyin-overlay" role="presentation">
          <section
            ref={dialogRef}
            className={`pinyin-dialog ${cardMotion}`}
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.symbol}拼音卡，左划下一个，右划上一个`}
            onPointerDown={handleCardPointerDown}
            onPointerMove={handleCardPointerMove}
            onPointerUp={handleCardPointerEnd}
            onPointerCancel={handleCardPointerCancel}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) finishCardSwipe();
            }}
            style={
              cardMotion
                ? undefined
                : {
                    transform: `translateX(${cardDrag}px) rotate(${cardDrag / 55}deg)`,
                    transition: cardDragStartRef.current === null ? "transform 180ms ease" : "none",
                  }
            }
          >
            <button
              className="pinyin-dialog-close"
              type="button"
              onClick={() => setSelected(null)}
              aria-label="关闭拼音卡"
            >
              <X />
            </button>
            <div className="pinyin-detail-identity">
              <span>{selected.group}</span>
              <strong>
                <SchoolbookPinyin
                  value={selectedSupportsTones ? withTone(selected.symbol, tone) : selected.symbol}
                />
              </strong>
              <button type="button" onClick={() => void playItem(selected, tone)}>
                <SpeakerHigh weight="fill" />{" "}
                {selected.symbol === "ong" ? "听基础发音" : "听标准发音"}
              </button>
            </div>
            {selected.symbol === "ong" ? (
              <div className="tone-switcher ong-tone-examples" aria-label="ong四声示例">
                {ONG_TONE_EXAMPLES.map((example) => (
                  <button
                    className={tone === example.tone ? "active" : ""}
                    key={example.tone}
                    type="button"
                    onClick={() => {
                      setTone(example.tone);
                      void playAudio(example.audioKey, example.word);
                    }}
                  >
                    <strong>
                      <SchoolbookPinyin value={example.final} />
                    </strong>
                    <span>
                      <SchoolbookPinyin value={example.reading} /> · {example.word}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              selectedSupportsTones && (
                <div className="tone-switcher" aria-label="选择声调">
                  {[1, 2, 3, 4].map((value) => (
                    <button
                      className={tone === value ? "active" : ""}
                      key={value}
                      type="button"
                      onClick={() => {
                        setTone(value);
                        void playItem(selected, value);
                      }}
                    >
                      <SchoolbookPinyin value={withTone(selected.symbol, value)} />
                    </button>
                  ))}
                </div>
              )
            )}
            <div className="pinyin-tip-grid">
              <article>
                <small>发音方法</small>
                <strong>{selected.tip}</strong>
              </article>
              <article>
                <small>口形提示</small>
                <strong>{selected.mouth}</strong>
              </article>
              <article>
                <small>联想词</small>
                <strong>{selected.example}</strong>
                <span>
                  <SchoolbookPinyin value={selected.examplePinyin} />
                </span>
              </article>
            </div>
            <Recorder
              symbol={selected.symbol}
              onComplete={() => void save(selected.id, "complete", "跟读录音")}
            />
            <FourLinePad
              symbol={selected.symbol}
              onComplete={() => void save(selected.id, "complete", "四线三格书写")}
            />
          </section>
        </div>
      )}
    </section>
  );
}
