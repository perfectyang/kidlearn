export type StrokePoint = { x: number; y: number };

export type BasicStrokeStage =
  | "基本笔画"
  | "转折笔画"
  | "钩类笔画"
  | "复合笔画";

export type BasicStrokeItem = {
  id: string;
  name: string;
  glyph: string;
  stage: BasicStrokeStage;
  points: StrokePoint[];
  examples: string[];
  instruction: string;
  feature: string;
};

export const BASIC_STROKE_GLYPHS: Record<string, string> = {
  "ti": "㇀",
  "wan-gou": "㇁",
  "xie-gou": "㇂",
  "wo-gou": "㇃",
  "shu-wan": "㇄",
  "heng-zhe-zhe": "㇅",
  "heng-zhe-gou": "㇆",
  "heng-pie": "㇇",
  "heng-zhe-wan-gou": "㇈",
  "shu-zhe-zhe-gou": "㇉",
  "heng-zhe-ti": "㇊",
  "heng-zhe-zhe-pie": "㇋",
  "heng-pie-wan-gou": "㇌",
  "heng-zhe-wan": "㇍",
  "na": "㇏",
  "heng": "㇐",
  "shu": "㇑",
  "pie": "㇒",
  "dian": "㇔",
  "heng-zhe": "㇕",
  "heng-gou": "㇖",
  "shu-zhe": "㇗",
  "shu-ti": "㇙",
  "shu-gou": "㇚",
  "pie-dian": "㇛",
  "pie-zhe": "㇜",
  "shu-wan-gou": "㇟",
  "heng-zhe-zhe-zhe-gou": "㇡",
  "heng-xie-gou": "㇤",
  "shu-zhe-pie": "㇥",
};

export type StrokeWritingGrade = {
  accepted: boolean;
  score: number | null;
  message: string;
  geometryDistance: number;
  lengthRatio: number;
};

const item = (
  id: string,
  name: string,
  stage: BasicStrokeStage,
  points: number[][],
  examples: string[],
  instruction: string,
  feature: string,
): BasicStrokeItem => ({
  id,
  name,
  glyph: BASIC_STROKE_GLYPHS[id],
  stage,
  points: points.map(([x, y]) => ({ x, y })),
  examples,
  instruction,
  feature,
});

export const BASIC_STROKE_STAGES: BasicStrokeStage[] = [
  "基本笔画",
  "转折笔画",
  "钩类笔画",
  "复合笔画",
];

export const BASIC_STROKES: BasicStrokeItem[] = [
  item("heng", "横", "基本笔画", [[16, 51], [35, 50], [57, 50], [84, 48]], ["一", "二", "三"], "从左向右，略向右上行笔。", "起笔稍顿，行笔平稳，收笔稍顿"),
  item("shu", "竖", "基本笔画", [[50, 15], [50, 36], [50, 61], [49, 86]], ["十", "中", "丰"], "从上向下，保持竖直。", "起笔稍顿，垂直向下"),
  item("dian", "点", "基本笔画", [[43, 27], [48, 35], [54, 43], [58, 51]], ["六", "主", "文"], "从左上向右下轻按。", "轻落笔，逐渐加重，迅速收笔"),
  item("pie", "撇", "基本笔画", [[67, 17], [65, 29], [59, 44], [50, 59], [38, 70], [23, 81]], ["人", "大", "木"], "从右上向左下撇出。", "由重到轻，末端出锋"),
  item("na", "捺", "基本笔画", [[10, 25], [20, 38], [31, 51], [43, 63], [55, 71], [68, 73]], ["人", "大", "天"], "从左上向右下舒展行笔。", "由轻到重，末端平出"),
  item("ti", "提", "基本笔画", [[24, 73], [41, 64], [59, 52], [77, 39]], ["地", "打", "虫"], "从左下向右上快速提出。", "起笔稍顿，由重到轻"),

  item("heng-zhe", "横折", "转折笔画", [[13, 43], [35, 40], [56, 35], [67, 37], [65, 51], [59, 67], [52, 82]], ["口", "日", "田"], "先横后折向下，一笔写成。", "转折处稍顿，不要断笔"),
  item("shu-zhe", "竖折", "转折笔画", [[22, 39], [21, 52], [18, 67], [34, 60], [52, 58], [74, 58]], ["山", "凶", "画"], "先竖后折向右，一笔写成。", "折角清楚，横段平稳"),
  item("shu-wan", "竖弯", "转折笔画", [[39, 17], [39, 42], [39, 66], [45, 76], [62, 79], [78, 78]], ["四", "西", "酒"], "先竖，再圆转向右。", "弯处圆润，不写成直角"),
  item("pie-zhe", "撇折", "转折笔画", [[56, 15], [49, 29], [40, 43], [29, 57], [18, 70], [36, 64], [55, 59], [75, 56]], ["云", "东", "车"], "先撇，折后向右上行笔。", "折处连贯，末端略上扬"),
  item("pie-dian", "撇点", "转折笔画", [[55, 18], [48, 36], [40, 54], [50, 59], [62, 69], [74, 81]], ["女", "好", "如"], "先撇，折后写成长点。", "撇短点长，折处不断"),
  item("heng-pie", "横撇", "转折笔画", [[20, 30], [45, 29], [71, 29], [64, 39], [51, 52], [35, 65]], ["又", "水", "友"], "先横，顿笔后向左下撇。", "横短撇舒展，转折清楚"),
  item("heng-zhe-ti", "横折提", "转折笔画", [[22, 22], [58, 23], [58, 45], [57, 69], [69, 61], [80, 53]], ["说", "语", "计"], "横折向下，再向右上提出。", "折后竖直，提要有力"),
  item("heng-zhe-wan", "横折弯", "转折笔画", [[19, 24], [46, 24], [69, 25], [69, 45], [65, 62], [54, 73], [35, 77]], ["朵", "没", "沿"], "横折向下，再向左圆转。", "折处方，弯处圆"),
  item("heng-zhe-zhe", "横折折", "转折笔画", [[19, 24], [50, 24], [70, 25], [62, 40], [50, 52], [50, 72], [68, 78]], ["凹", "凸", "鼎"], "横折后再折，一笔连续完成。", "两次转折方向分明"),

  item("heng-gou", "横钩", "钩类笔画", [[19, 31], [43, 30], [68, 30], [79, 31], [73, 39], [65, 46]], ["写", "买", "军"], "先横，顿笔后向左下钩出。", "横略平，钩短而有力"),
  item("heng-zhe-gou", "横折钩", "钩类笔画", [[24, 27], [42, 25], [57, 23], [66, 27], [65, 46], [63, 65], [57, 80], [48, 88], [43, 79]], ["月", "同", "用"], "横折向下，末端向左上钩。", "折处稍顿，钩要短促"),
  item("shu-wan-gou", "竖弯钩", "钩类笔画", [[31, 21], [29, 40], [26, 62], [28, 76], [36, 82], [49, 84], [61, 81], [65, 70]], ["儿", "元", "先"], "竖下圆转向右，末端向上钩。", "弯圆钩向上"),
  item("shu-gou", "竖钩", "钩类笔画", [[55, 16], [55, 39], [55, 64], [54, 80], [47, 73], [40, 65]], ["小", "水", "可"], "竖直向下，末端向左上钩。", "竖要直，钩短而快"),
  item("shu-ti", "竖提", "钩类笔画", [[39, 16], [39, 40], [39, 68], [40, 79], [54, 69], [69, 57]], ["长", "民", "以"], "竖下稍顿，再向右上提出。", "竖直提轻，一笔完成"),
  item("wo-gou", "卧钩", "钩类笔画", [[23, 47], [29, 63], [42, 73], [58, 76], [72, 70], [80, 59], [74, 51]], ["心", "必", "志"], "由左上向右下卧行，末端向左上钩。", "形如弯月，钩向字心"),
  item("xie-gou", "斜钩", "钩类笔画", [[34, 16], [40, 34], [49, 54], [60, 72], [73, 80], [79, 72]], ["我", "成", "武"], "从左上向右下斜行，末端向上钩。", "斜中带弯，舒展有力"),
  item("wan-gou", "弯钩", "钩类笔画", [[42, 17], [49, 29], [52, 46], [51, 64], [46, 79], [39, 72], [34, 64]], ["了", "手", "子"], "略弯向下，末端向左上钩。", "弯势自然，钩短"),
  item("heng-xie-gou", "横斜钩", "钩类笔画", [[18, 25], [43, 24], [67, 25], [62, 42], [66, 60], [76, 76], [83, 69]], ["风", "飞", "气"], "横折后斜向右下，末端上钩。", "横短斜长，钩向上"),

  item("heng-pie-wan-gou", "横撇弯钩", "复合笔画", [[34, 25], [48, 24], [64, 22], [60, 31], [51, 42], [58, 48], [65, 56], [63, 67], [55, 77], [47, 72]], ["队", "阳", "那"], "横撇后弯向右下，末端上钩。", "各段连贯，弯钩圆润"),
  item("heng-zhe-wan-gou", "横折弯钩", "复合笔画", [[19, 24], [45, 24], [69, 25], [69, 46], [64, 64], [51, 75], [35, 79], [26, 73], [33, 66]], ["九", "几", "吃"], "横折向下后圆弯，末端向上钩。", "折处方、弯处圆、钩向上"),
  item("heng-zhe-zhe-pie", "横折折撇", "复合笔画", [[18, 22], [47, 22], [67, 23], [58, 36], [48, 47], [66, 49], [58, 61], [45, 73], [29, 82]], ["及", "建", "延"], "两次折转后向左下撇出。", "转折清楚，末撇舒展"),
  item("shu-zhe-pie", "竖折撇", "复合笔画", [[31, 18], [31, 43], [31, 66], [50, 67], [70, 66], [60, 73], [47, 80]], ["专", "传", "转"], "先竖折向右，再向左下撇。", "折处平稳，撇出锋"),
  item("shu-zhe-zhe-gou", "竖折折钩", "复合笔画", [[28, 17], [28, 42], [28, 61], [48, 62], [70, 61], [70, 76], [63, 70], [56, 63]], ["马", "鸟", "与"], "竖折、再折向下，末端向左上钩。", "两折一钩必须一笔完成"),
  item("heng-zhe-zhe-zhe-gou", "横折折折钩", "复合笔画", [[17, 22], [43, 22], [65, 23], [58, 35], [47, 47], [64, 49], [68, 62], [67, 78], [59, 71], [53, 64]], ["乃", "奶", "扔"], "连续三次折转，最后向左上钩。", "转折紧凑，末钩短促"),
];

export const BASIC_STROKE_BY_ID = new Map(
  BASIC_STROKES.map((stroke) => [stroke.id, stroke]),
);

function distance(first: StrokePoint, second: StrokePoint) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function pathLength(points: StrokePoint[]) {
  return points.slice(1).reduce(
    (total, point, index) => total + distance(points[index], point),
    0,
  );
}

function resample(points: StrokePoint[], count = 40) {
  if (points.length < 2) return points;
  const lengths = [0];
  for (let index = 1; index < points.length; index += 1) {
    lengths.push(lengths[index - 1] + distance(points[index - 1], points[index]));
  }
  const total = lengths[lengths.length - 1];
  if (!total) return Array.from({ length: count }, () => points[0]);
  return Array.from({ length: count }, (_, sampleIndex) => {
    const target = (total * sampleIndex) / (count - 1);
    let segment = 1;
    while (segment < lengths.length - 1 && lengths[segment] < target) segment += 1;
    const startLength = lengths[segment - 1];
    const segmentLength = lengths[segment] - startLength || 1;
    const progress = (target - startLength) / segmentLength;
    return {
      x: points[segment - 1].x + (points[segment].x - points[segment - 1].x) * progress,
      y: points[segment - 1].y + (points[segment].y - points[segment - 1].y) * progress,
    };
  });
}

export function strokePointsToPath(points: StrokePoint[]) {
  return points.map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`).join(" ");
}

export function gradeBasicStroke(
  expected: BasicStrokeItem,
  writtenPoints: StrokePoint[],
): StrokeWritingGrade {
  const written = writtenPoints.filter(
    (point, index) => index === 0 || distance(point, writtenPoints[index - 1]) >= 0.35,
  );
  if (written.length < 3) {
    return { accepted: false, score: null, message: "这一笔还没有写完整", geometryDistance: 100, lengthRatio: 0 };
  }

  const expectedLength = pathLength(expected.points);
  const writtenLength = pathLength(written);
  const lengthRatio = Math.min(expectedLength, writtenLength) / Math.max(expectedLength, writtenLength);
  const expectedSamples = resample(expected.points);
  const writtenSamples = resample(written);
  const geometryDistance = expectedSamples.reduce(
    (total, point, index) => total + distance(point, writtenSamples[index]),
    0,
  ) / expectedSamples.length;
  const startDistance = distance(expected.points[0], written[0]);
  const endDistance = distance(expected.points[expected.points.length - 1], written[written.length - 1]);
  const expectedTailStart = expected.points[expected.points.length - 2];
  const writtenTailStart = writtenSamples[Math.floor(writtenSamples.length * 0.9)];
  const expectedTail = {
    x: expected.points[expected.points.length - 1].x - expectedTailStart.x,
    y: expected.points[expected.points.length - 1].y - expectedTailStart.y,
  };
  const writtenTail = {
    x: writtenSamples[writtenSamples.length - 1].x - writtenTailStart.x,
    y: writtenSamples[writtenSamples.length - 1].y - writtenTailStart.y,
  };
  const tailSimilarity =
    (expectedTail.x * writtenTail.x + expectedTail.y * writtenTail.y) /
    ((Math.hypot(expectedTail.x, expectedTail.y) || 1) *
      (Math.hypot(writtenTail.x, writtenTail.y) || 1));

  if (startDistance > 20) {
    return { accepted: false, score: null, message: "起笔位置不对，请看准绿色起点", geometryDistance, lengthRatio };
  }
  if (endDistance > 23) {
    return { accepted: false, score: null, message: "收笔方向或位置不对", geometryDistance, lengthRatio };
  }
  if (tailSimilarity < 0.15) {
    return { accepted: false, score: null, message: "收笔方向不对，请把最后的提、撇或钩写完整", geometryDistance, lengthRatio };
  }
  if (lengthRatio < 0.55) {
    return { accepted: false, score: null, message: "笔画没有写完整，不能中途停笔", geometryDistance, lengthRatio };
  }
  if (geometryDistance > 13.5) {
    return { accepted: false, score: null, message: expected.points.length >= 6 ? "转折、弯曲或钩的形状不对" : "运笔方向或形状不对", geometryDistance, lengthRatio };
  }

  const score = Math.max(
    60,
    Math.min(100, Math.round(100 - geometryDistance * 2.15 - (1 - lengthRatio) * 22)),
  );
  return { accepted: true, score, message: "方向、形状和连贯性都正确", geometryDistance, lengthRatio };
}
