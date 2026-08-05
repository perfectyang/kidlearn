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
  score: number | null;
  message: string;
  shapeCorrect: boolean;
  orderCorrect: boolean;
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
    const missing = Math.max(0, characterData.medians.length - writtenStrokes.length);
    return {
      status: "incorrect",
      score: null,
      message: missing ? `这个字还没有写完整，还差 ${missing} 笔` : "这个字的笔画数量不对，请对照示例重写",
      shapeCorrect: false,
      orderCorrect: false,
    };
  }

  const targets = characterData.medians.map((median) =>
    median.map(([x, y]) => ({ x, y })),
  );
  const comparisons = writtenStrokes.map((stroke) =>
    targets.map((target) => {
      const forwardDistance = averagePathDistance(stroke.points, target);
      const reverseDistance = averagePathDistance(target, stroke.points);
      const geometryDistance = forwardDistance * 0.58 + reverseDistance * 0.42;
      const targetLength = pathLength(target);
      const writtenLength = pathLength(stroke.points);
      const lengthRatio =
        targetLength && writtenLength
          ? Math.min(targetLength, writtenLength) /
            Math.max(targetLength, writtenLength)
          : 0;
      return {
        geometryDistance,
        lengthRatio,
        cost: geometryDistance + (1 - lengthRatio) * 140,
      };
    }),
  );
  const assignment = minimumCostAssignment(
    comparisons.map((row) => row.map((comparison) => comparison.cost)),
  );
  const strokeScores = writtenStrokes.map((stroke, writtenIndex) => {
    const targetIndex = assignment[writtenIndex];
    const target = targets[targetIndex] ?? [];
    const comparison = comparisons[writtenIndex]?.[targetIndex] ?? {
      geometryDistance: 1024,
      lengthRatio: 0,
    };
    const geometryScore = clamp(1 - comparison.geometryDistance / 360);
    const completenessScore = clamp((comparison.lengthRatio - 0.22) / 0.78);
    const writtenStart = stroke.points[0];
    const writtenEnd = stroke.points[stroke.points.length - 1];
    const targetStart = target[0];
    const targetEnd = target[target.length - 1];
    const forwardEndpointDistance =
      writtenStart && writtenEnd && targetStart && targetEnd
        ? distance(writtenStart, targetStart) + distance(writtenEnd, targetEnd)
        : Number.POSITIVE_INFINITY;
    const reverseEndpointDistance =
      writtenStart && writtenEnd && targetStart && targetEnd
        ? distance(writtenStart, targetEnd) + distance(writtenEnd, targetStart)
        : Number.POSITIVE_INFINITY;
    const directionCorrect = !(
      reverseEndpointDistance + 90 < forwardEndpointDistance &&
      reverseEndpointDistance < forwardEndpointDistance * 0.72
    );
    return {
      writtenIndex,
      targetIndex,
      score: geometryScore * 0.82 + completenessScore * 0.18,
      geometryDistance: comparison.geometryDistance,
      lengthRatio: comparison.lengthRatio,
      directionCorrect,
    };
  });

  const averageScore =
    strokeScores.reduce((total, stroke) => total + stroke.score, 0) /
    strokeScores.length;
  const weakestStroke = strokeScores.reduce((weakest, stroke) =>
    stroke.score < weakest.score ? stroke : weakest,
  );
  const shapeQuality = averageScore * 0.78 + weakestStroke.score * 0.22;
  const shapeCorrect =
    shapeQuality >= 0.5 &&
    weakestStroke.score >= 0.2 &&
    weakestStroke.lengthRatio >= 0.27;

  if (!shapeCorrect) {
    const targetNumber = weakestStroke.targetIndex + 1;
    let message = `这个字的第 ${targetNumber} 笔位置或形状偏差较大，请对照示例调整`;
    if (weakestStroke.lengthRatio < 0.38) {
      message = `这个字的第 ${targetNumber} 笔没有写完整，请把这一笔写到位`;
    } else if (weakestStroke.geometryDistance > 230) {
      message = `这个字的第 ${targetNumber} 笔位置不对，请注意起笔、收笔和占格`;
    }
    return {
      status: "incorrect",
      score: null,
      message,
      shapeCorrect: false,
      orderCorrect: false,
    };
  }

  const firstSequenceMistake = strokeScores.find(
    (stroke) => stroke.targetIndex !== stroke.writtenIndex,
  );
  const firstDirectionMistake = strokeScores.find(
    (stroke) => !stroke.directionCorrect,
  );
  const orderCorrect = !firstSequenceMistake && !firstDirectionMistake;
  const sequenceAccuracy =
    strokeScores.filter((stroke) => stroke.targetIndex === stroke.writtenIndex)
      .length / strokeScores.length;
  const directionAccuracy =
    strokeScores.filter((stroke) => stroke.directionCorrect).length /
    strokeScores.length;
  const orderQuality = sequenceAccuracy * 0.75 + directionAccuracy * 0.25;
  const score = Math.round((shapeQuality * 0.85 + orderQuality * 0.15) * 100);

  if (firstSequenceMistake) {
    return {
      status: "almost",
      score,
      message: `字形正确，但第 ${firstSequenceMistake.writtenIndex + 1} 笔顺序不对，这里应该写第 ${firstSequenceMistake.targetIndex + 1} 笔`,
      shapeCorrect: true,
      orderCorrect: false,
    };
  }
  if (firstDirectionMistake) {
    return {
      status: "almost",
      score,
      message: `字形正确，但第 ${firstDirectionMistake.writtenIndex + 1} 笔的书写方向反了`,
      shapeCorrect: true,
      orderCorrect: false,
    };
  }
  return {
    status: "correct",
    score,
    message: "字形和笔顺都正确",
    shapeCorrect: true,
    orderCorrect: true,
  };
}

function minimumCostAssignment(costs: number[][]) {
  const size = costs.length;
  if (!size) return [];
  const rowPotential = Array(size + 1).fill(0);
  const columnPotential = Array(size + 1).fill(0);
  const matchedRow = Array(size + 1).fill(0);
  const previousColumn = Array(size + 1).fill(0);

  for (let row = 1; row <= size; row += 1) {
    matchedRow[0] = row;
    let currentColumn = 0;
    const minimum = Array(size + 1).fill(Number.POSITIVE_INFINITY);
    const used = Array(size + 1).fill(false);
    do {
      used[currentColumn] = true;
      const currentRow = matchedRow[currentColumn];
      let delta = Number.POSITIVE_INFINITY;
      let nextColumn = 0;
      for (let column = 1; column <= size; column += 1) {
        if (used[column]) continue;
        const candidate =
          (costs[currentRow - 1]?.[column - 1] ?? 1_000_000) -
          rowPotential[currentRow] -
          columnPotential[column];
        if (candidate < minimum[column]) {
          minimum[column] = candidate;
          previousColumn[column] = currentColumn;
        }
        if (minimum[column] < delta) {
          delta = minimum[column];
          nextColumn = column;
        }
      }
      for (let column = 0; column <= size; column += 1) {
        if (used[column]) {
          rowPotential[matchedRow[column]] += delta;
          columnPotential[column] -= delta;
        } else {
          minimum[column] -= delta;
        }
      }
      currentColumn = nextColumn;
    } while (matchedRow[currentColumn] !== 0);

    do {
      const nextColumn = previousColumn[currentColumn];
      matchedRow[currentColumn] = matchedRow[nextColumn];
      currentColumn = nextColumn;
    } while (currentColumn !== 0);
  }

  const assignment = Array(size).fill(-1);
  for (let column = 1; column <= size; column += 1) {
    if (matchedRow[column]) assignment[matchedRow[column] - 1] = column - 1;
  }
  return assignment;
}
