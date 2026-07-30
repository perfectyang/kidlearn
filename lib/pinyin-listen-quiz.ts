export type ListenQuizItem = {
  id: string;
  type: string;
};

function normalizedSeed(seed: number) {
  return Math.abs(Math.trunc(seed)) || 1;
}

function seededRandom(seed: number) {
  let state = normalizedSeed(seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function rotateFromSeed<T>(items: T[], seed: number) {
  if (!items.length) return items;
  const offset = normalizedSeed(seed) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

/**
 * Builds stable choices for one listening question. Distractors of the same
 * pinyin type are preferred, while the correct answer's slot is controlled by
 * the per-question random seed so it does not stay in a fixed position.
 */
export function buildPinyinListenChoices<T extends ListenQuizItem>(
  items: T[],
  target: T,
  seed: number,
  choiceCount = 3,
) {
  const requiredDistractors = Math.max(0, choiceCount - 1);
  const sameType = items.filter(
    (item) => item.id !== target.id && item.type === target.type,
  );
  const otherTypes = items.filter(
    (item) => item.id !== target.id && item.type !== target.type,
  );
  const distractors = [
    ...rotateFromSeed(sameType, seed),
    ...rotateFromSeed(otherTypes, seed * 17 + 11),
  ].slice(0, requiredDistractors);
  const choices = distractors.slice();
  const targetSlot = normalizedSeed(seed) % Math.max(1, choices.length + 1);
  choices.splice(targetSlot, 0, target);
  return choices;
}

export function buildPinyinListenOrder<T extends ListenQuizItem>(
  items: T[],
  seed: number,
  previousLastId = "",
) {
  const order = [...items];
  const random = seededRandom(seed);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
  }
  if (
    order.length > 1 &&
    previousLastId &&
    order[0]?.id === previousLastId
  ) {
    [order[0], order[1]] = [order[1], order[0]];
  }
  return order;
}

export function resolvePinyinListenAnswer(
  targetId: string,
  selectedId: string,
) {
  const correct = targetId === selectedId;
  return {
    correct,
    shouldAdvance: correct,
    feedback: correct
      ? "答对了，正在播放下一题。"
      : "不对，再听一遍后重新选择。",
  };
}
