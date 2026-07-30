"use client";

import { useEffect, useRef, useState } from "react";
import HanziWriter, { type CharacterJson } from "hanzi-writer";

type WritingPracticeProps = {
  character: string;
};

type Handwriting = {
  width: number;
  height: number;
  paths: string[];
};

const PRACTICE_GRID_COUNT = 12;
const PEN_COLORS = [
  { name: "紫色", value: "#51266f" },
  { name: "黑色", value: "#20242c" },
  { name: "红色", value: "#d92c3a" },
  { name: "蓝色", value: "#1769aa" },
  { name: "绿色", value: "#287554" },
];
const characterDataCache = new Map<string, Promise<CharacterJson>>();

function loadCharacterData(character: string) {
  const cached = characterDataCache.get(character);
  if (cached) return cached;

  const request = fetch(`/hanzi-data/${encodeURIComponent(character)}.json`).then(
    async (response) => {
      if (!response.ok) throw new Error(`Practice data returned ${response.status}`);
      return (await response.json()) as CharacterJson;
    },
  );
  characterDataCache.set(character, request);
  return request;
}

export function WritingPractice({ character }: WritingPracticeProps) {
  const targetsRef = useRef<Array<HTMLDivElement | null>>([]);
  const writersRef = useRef<HanziWriter[]>([]);
  const [resetVersion, setResetVersion] = useState(0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [handwriting, setHandwriting] = useState<Record<number, Handwriting>>({});
  const [penColor, setPenColor] = useState(PEN_COLORS[0].value);
  const [penWidth, setPenWidth] = useState(3);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setCompleted(new Set());
    setHandwriting({});
    setLoadFailed(false);
    const writers: HanziWriter[] = [];
    writersRef.current = writers;

    targetsRef.current.forEach((target, index) => {
      if (!target) return;
      target.replaceChildren();
      const writer = HanziWriter.create(target, character, {
        width: 104,
        height: 104,
        padding: 7,
        showCharacter: false,
        showOutline: false,
        outlineColor: "#d3a0a1",
        strokeColor: "rgba(0, 0, 0, 0)",
        drawingColor: penColor,
        drawingWidth: penWidth * 11.5,
        drawingFadeDuration: 80,
        strokeFadeDuration: 0,
        highlightColor: "#f29b24",
        highlightCompleteColor: "#2f7a55",
        leniency: 3,
        averageDistanceThreshold: 700,
        acceptBackwardsStrokes: false,
        markStrokeCorrectAfterMisses: false,
        charDataLoader: loadCharacterData,
      });
      writers.push(writer);
      void writer
        .quiz({
          showHintAfterMisses: false,
          highlightOnComplete: false,
          onCorrectStroke: (stroke) => {
            const bounds = target.getBoundingClientRect();
            setHandwriting((current) => {
              const previous = current[index]?.paths ?? [];
              return {
                ...current,
                [index]: {
                  width: bounds.width,
                  height: bounds.height,
                  paths: [...previous, stroke.drawnPath.pathString],
                },
              };
            });
          },
          onComplete: () => {
            setCompleted((current) => new Set(current).add(index));
          },
        })
        .catch(() => setLoadFailed(true));
    });

    return () => {
      writers.forEach((writer) => writer.cancelQuiz());
      targetsRef.current.forEach((target) => target?.replaceChildren());
      writersRef.current = [];
    };
  }, [character, penColor, penWidth, resetVersion]);

  return (
    <section className="writing-practice" aria-label={`练习书写${character}`}>
      <div className="writing-practice-heading">
        <div>
          <strong>练习书写</strong>
          <span>{loadFailed ? "暂无练习数据" : "保留你的笔迹，只检查笔顺"}</span>
        </div>
        <button type="button" onClick={() => setResetVersion((version) => version + 1)}>
          ↻ 重写
        </button>
      </div>
      <div className="writing-practice-tools">
        <div className="pen-colors" aria-label="选择画笔颜色">
          {PEN_COLORS.map((color) => (
            <button
              type="button"
              className={penColor === color.value ? "selected" : ""}
              key={color.value}
              onClick={() => setPenColor(color.value)}
              aria-label={`${color.name}画笔`}
              aria-pressed={penColor === color.value}
              style={{ backgroundColor: color.value }}
            />
          ))}
        </div>
        <label className="pen-width">
          <span>粗细</span>
          <input
            type="range"
            min="3"
            max="14"
            step="1"
            value={penWidth}
            onChange={(event) => setPenWidth(Number(event.target.value))}
            aria-label="调整画笔粗细"
          />
          <strong>{penWidth}</strong>
        </label>
      </div>
      <div className="writing-practice-grid">
        {Array.from({ length: PRACTICE_GRID_COUNT }).map((_, index) => (
          <div
            className={completed.has(index) ? "practice-cell completed" : "practice-cell"}
            key={index}
          >
            <div
              className="practice-writer"
              ref={(target) => {
                targetsRef.current[index] = target;
              }}
            />
            {handwriting[index] && (
              <svg
                className="practice-handwriting"
                viewBox={`0 0 ${handwriting[index].width} ${handwriting[index].height}`}
                aria-hidden="true"
              >
                {handwriting[index].paths.map((path, pathIndex) => (
                  <path d={path} key={pathIndex} stroke={penColor} strokeWidth={penWidth} />
                ))}
              </svg>
            )}
            {completed.has(index) && <span aria-label="书写完成">✓</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
