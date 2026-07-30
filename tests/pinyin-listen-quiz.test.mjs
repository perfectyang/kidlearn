import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPinyinListenChoices,
  buildPinyinListenOrder,
  resolvePinyinListenAnswer,
} from "../lib/pinyin-listen-quiz.ts";

const items = [
  { id: "initial-b", type: "initial" },
  { id: "initial-p", type: "initial" },
  { id: "initial-m", type: "initial" },
  { id: "final-a", type: "final" },
  { id: "final-o", type: "final" },
  { id: "whole-zhi", type: "whole" },
];

test("includes the target exactly once with two unique choices", () => {
  const target = items[0];
  const choices = buildPinyinListenChoices(items, target, 7);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((item) => item.id)).size, 3);
  assert.equal(choices.filter((item) => item.id === target.id).length, 1);
});

test("moves the correct answer across different option positions", () => {
  const target = items[0];
  const positions = [3, 4, 5].map((seed) =>
    buildPinyinListenChoices(items, target, seed).findIndex(
      (item) => item.id === target.id,
    ),
  );
  assert.deepEqual(positions, [0, 1, 2]);
});

test("prefers distractors from the same pinyin type", () => {
  const choices = buildPinyinListenChoices(items, items[0], 9);
  assert.ok(choices.every((item) => item.type === "initial"));
});

test("advances only after the correct answer", () => {
  assert.equal(
    resolvePinyinListenAnswer("initial-b", "initial-b").shouldAdvance,
    true,
  );
  assert.equal(
    resolvePinyinListenAnswer("initial-b", "initial-p").shouldAdvance,
    false,
  );
});

test("shuffles every pinyin into one non-repeating round", () => {
  const order = buildPinyinListenOrder(items, 12345);
  assert.equal(order.length, items.length);
  assert.equal(new Set(order.map((item) => item.id)).size, items.length);
  assert.notDeepEqual(
    order.map((item) => item.id),
    items.map((item) => item.id),
  );
});

test("produces different mixed orders for different rounds", () => {
  const first = buildPinyinListenOrder(items, 1357);
  const second = buildPinyinListenOrder(
    items,
    2468,
    first.at(-1)?.id,
  );
  assert.notDeepEqual(
    first.map((item) => item.id),
    second.map((item) => item.id),
  );
  assert.notEqual(second[0].id, first.at(-1)?.id);
});
