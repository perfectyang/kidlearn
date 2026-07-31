export type HandwritingPoint = {
  x: number;
  y: number;
};

export type WrittenCharacterStroke = {
  path: string;
  points: HandwritingPoint[];
  strokeNum: number;
  color?: string;
  width?: number;
};

export type CharacterWritingGrade = {
  status: "correct" | "almost" | "incorrect";
  score: number;
  message: string;
};

type CharacterStrokeData = {
  medians: number[][][];
};

export type CharacterStrokeValidation = {
  accepted: boolean;
  geometryDistance: number;
  lengthRatio: number;
};

function clamp(value: number, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value));
}

function distance(first: HandwritingPoint, second: HandwritingPoint) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function pathLength(points: HandwritingPoint[]) {
  return points.slice(1).reduce(
    (total, point, index) => total + distance(points[index], point),
    0,
  );
}

function pointToSegmentDistance(
  point: HandwritingPoint,
  start: HandwritingPoint,
  end: HandwritingPoint,
) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (!lengthSquared) return distance(point, start);
  const progress = clamp(
    ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) /
      lengthSquared,
  );
  return distance(point, {
    x: start.x + deltaX * progress,
    y: start.y + deltaY * progress,
  });
}

function pointToPathDistance(
  point: HandwritingPoint,
  path: HandwritingPoint[],
) {
  if (path.length < 2) return path[0] ? distance(point, path[0]) : 1024;
  let closest = Number.POSITIVE_INFINITY;
  for (let index = 1; index < path.length; index += 1) {
    closest = Math.min(
      closest,
      pointToSegmentDistance(point, path[index - 1], path[index]),
    );
  }
  return closest;
}

function averagePathDistance(
  points: HandwritingPoint[],
  target: HandwritingPoint[],
) {
  if (!points.length || !target.length) return 1024;
  const step = Math.max(1, Math.floor(points.length / 80));
  let total = 0;
  let samples = 0;
  for (let index = 0; index < points.length; index += step) {
    total += pointToPathDistance(points[index], target);
    samples += 1;
  }
  return samples ? total / samples : 1024;
}

export function validateCharacterStroke(
  characterData: CharacterStrokeData,
  writtenStroke: WrittenCharacterStroke,
  expectedStrokeNum: number,
): CharacterStrokeValidation {
  if (writtenStroke.strokeNum !== expectedStrokeNum) {
    return {
      accepted: false,
      geometryDistance: Number.POSITIVE_INFINITY,
      lengthRatio: 0,
    };
  }

  const target = characterData.medians[expectedStrokeNum]?.map(([x, y]) => ({
    x,
    y,
  })) ?? [];
  if (writtenStroke.points.length < 2 || target.length < 2) {
    return {
      accepted: false,
      geometryDistance: Number.POSITIVE_INFINITY,
      lengthRatio: 0,
    };
  }

  const forwardDistance = averagePathDistance(writtenStroke.points, target);
  const reverseDistance = averagePathDistance(target, writtenStroke.points);
  const geometryDistance = forwardDistance * 0.58 + reverseDistance * 0.42;
  const targetLength = pathLength(target);
  const writtenLength = pathLength(writtenStroke.points);
  const lengthRatio =
    targetLength && writtenLength
      ? Math.min(targetLength, writtenLength) /
        Math.max(targetLength, writtenLength)
      : 0;
  const startDistance = distance(writtenStroke.points[0], target[0]);
  const endDistance = distance(
    writtenStroke.points[writtenStroke.points.length - 1],
    target[target.length - 1],
  );

  return {
    accepted:
      geometryDistance <= 185 &&
      lengthRatio >= 0.42 &&
      startDistance <= 230 &&
      endDistance <= 260,
    geometryDistance,
    lengthRatio,
  };
}

export function gradeCharacterWriting(
  characterData: CharacterStrokeData,
  writtenStrokes: WrittenCharacterStroke[],
): CharacterWritingGrade {
  if (writtenStrokes.length !== characterData.medians.length) {
    return { status: "incorrect", score: 0, message: "笔画还没有写完整" };
  }

  const strokeScores = writtenStrokes.map((stroke) => {
    const target = characterData.medians[stroke.strokeNum]?.map(([x, y]) => ({
      x,
      y,
    })) ?? [];
    const forwardDistance = averagePathDistance(stroke.points, target);
    const reverseDistance = averagePathDistance(target, stroke.points);
    const geometryDistance = forwardDistance * 0.58 + reverseDistance * 0.42;
    const geometryScore = clamp(1 - geometryDistance / 270);
    const targetLength = pathLength(target);
    const writtenLength = pathLength(stroke.points);
    const lengthRatio =
      targetLength && writtenLength
        ? Math.min(targetLength, writtenLength) /
          Math.max(targetLength, writtenLength)
        : 0;
    const completenessScore = clamp((lengthRatio - 0.28) / 0.72);
    return {
      strokeNum: stroke.strokeNum,
      score: geometryScore * 0.78 + completenessScore * 0.22,
      geometryDistance,
      lengthRatio,
    };
  });

  const averageScore =
    strokeScores.reduce((total, stroke) => total + stroke.score, 0) /
    strokeScores.length;
  const weakestStroke = strokeScores.reduce((weakest, stroke) =>
    stroke.score < weakest.score ? stroke : weakest,
  );
  const totalScore = averageScore * 0.74 + weakestStroke.score * 0.26;
  const score = Math.round(totalScore * 100);
  let message = `第 ${weakestStroke.strokeNum + 1} 笔的位置或形状需要调整`;
  if (weakestStroke.lengthRatio < 0.48) {
    message = `第 ${weakestStroke.strokeNum + 1} 笔没有写完整`;
  } else if (weakestStroke.geometryDistance > 190) {
    message = `第 ${weakestStroke.strokeNum + 1} 笔偏离正确位置较多`;
  }

  if (weakestStroke.lengthRatio < 0.36) {
    return { status: "incorrect", score, message };
  }
  if (totalScore >= 0.62 && weakestStroke.score >= 0.38) {
    return { status: "correct", score, message: "笔顺和字形都正确" };
  }
  if (totalScore >= 0.45 && weakestStroke.score >= 0.24) {
    return { status: "almost", score, message };
  }
  return { status: "incorrect", score, message };
}
