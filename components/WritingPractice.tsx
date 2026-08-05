"use client";

import { useEffect, useId, useRef, useState } from "react";
import HanziWriter, { type CharacterJson, type StrokeData } from "hanzi-writer";
import {
  gradeCharacterWriting,
  type CharacterWritingGrade,
  type WrittenCharacterStroke,
} from "@/lib/character-handwriting";

type WritingPracticeProps = {
  character: string;
};

type Handwriting = {
  width: number;
  height: number;
  strokes: WrittenCharacterStroke[];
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
  const issuePanelId = useId();
  const targetsRef = useRef<Array<HTMLDivElement | null>>([]);
  const writersRef = useRef<HanziWriter[]>([]);
  const handwritingRef = useRef<WrittenCharacterStroke[][]>(
    Array.from({ length: PRACTICE_GRID_COUNT }, () => []),
  );
  const revisionsRef = useRef<number[]>(
    Array.from({ length: PRACTICE_GRID_COUNT }, () => 0),
  );
  const restartCellRef = useRef<(index: number) => void>(() => undefined);
  const refreshEmptyCellsRef = useRef<() => void>(() => undefined);
  const penSettingsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const penColorRef = useRef(PEN_COLORS[0].value);
  const penWidthRef = useRef(3);
  const [resetVersion, setResetVersion] = useState(0);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [handwriting, setHandwriting] = useState<Record<number, Handwriting>>({});
  const [grades, setGrades] = useState<Record<number, CharacterWritingGrade>>({});
  const [feedback, setFeedback] = useState<{
    index: number;
    grade: CharacterWritingGrade;
  } | null>(null);
  const [penColor, setPenColor] = useState(PEN_COLORS[0].value);
  const [penWidth, setPenWidth] = useState(3);
  const [loadFailed, setLoadFailed] = useState(false);
  const [issuesOpen, setIssuesOpen] = useState(false);

  useEffect(() => {
    setCompleted(new Set());
    setHandwriting({});
    setGrades({});
    setFeedback(null);
    setLoadFailed(false);
    setIssuesOpen(false);
    handwritingRef.current = Array.from(
      { length: PRACTICE_GRID_COUNT },
      () => [],
    );
    const writers: HanziWriter[] = [];
    writersRef.current = writers;

    const setupWriter = (target: HTMLDivElement, index: number) => {
      writers[index]?.cancelQuiz();
      target.replaceChildren();
      const revision = revisionsRef.current[index] + 1;
      revisionsRef.current[index] = revision;
      const drawingColor = penColorRef.current;
      const drawingWidth = penWidthRef.current;
      const writer = HanziWriter.create(target, character, {
        width: 104,
        height: 104,
        padding: 7,
        showCharacter: false,
        showOutline: false,
        outlineColor: "#d3a0a1",
        strokeColor: "rgba(0, 0, 0, 0)",
        drawingColor,
        drawingWidth: drawingWidth * 11.5,
        drawingFadeDuration: 80,
        strokeFadeDuration: 0,
        highlightColor: "#f29b24",
        highlightCompleteColor: "#2f7a55",
        leniency: 1,
        averageDistanceThreshold: 350,
        acceptBackwardsStrokes: false,
        markStrokeCorrectAfterMisses: false,
        charDataLoader: loadCharacterData,
      });
      writers[index] = writer;
      let practiceCharacterData: CharacterJson | null = null;

      const recordStroke = (stroke: StrokeData) => {
        if (revisionsRef.current[index] !== revision || !practiceCharacterData) return;
        const writtenIndex = handwritingRef.current[index].length;
        if (writtenIndex >= practiceCharacterData.medians.length) return;
        const bounds = target.getBoundingClientRect();
        const nextStroke: WrittenCharacterStroke = {
          path: stroke.drawnPath.pathString,
          points: stroke.drawnPath.points,
          // This is the user's actual writing sequence. It is intentionally not
          // HanziWriter's expected stroke number; final grading matches every
          // written path to the character before checking the sequence.
          strokeNum: writtenIndex,
          color: drawingColor,
          width: drawingWidth,
        };
        const nextStrokes = [
          ...handwritingRef.current[index],
          nextStroke,
        ];
        handwritingRef.current[index] = nextStrokes;
        setHandwriting((current) => ({
          ...current,
          [index]: {
            width: bounds.width,
            height: bounds.height,
            strokes: nextStrokes,
          },
        }));
        setGrades((current) => {
          if (!(index in current)) return current;
          const next = { ...current };
          delete next[index];
          return next;
        });
        setFeedback((current) => (current?.index === index ? null : current));

        if (nextStrokes.length === practiceCharacterData.medians.length) {
          writer.cancelQuiz();
          const grade = gradeCharacterWriting(practiceCharacterData, nextStrokes);
          setGrades((current) => ({ ...current, [index]: grade }));
          setFeedback({ index, grade });
          if (grade.status === "correct") {
            setCompleted((current) => new Set(current).add(index));
          }
          return;
        }

        // Move on after every user-drawn stroke, even when it did not match the
        // currently expected stroke. This keeps writing uninterrupted and lets
        // the final grader reconstruct the real stroke order afterwards.
        setTimeout(() => {
          if (revisionsRef.current[index] !== revision) return;
          void startQuiz(nextStrokes.length).catch(() => setLoadFailed(true));
        }, 0);
      };

      const startQuiz = (quizStartStrokeNum = 0) =>
        writer.quiz({
          leniency: 1,
          averageDistanceThreshold: 350,
          acceptBackwardsStrokes: false,
          markStrokeCorrectAfterMisses: false,
          quizStartStrokeNum,
          showHintAfterMisses: false,
          highlightOnComplete: false,
          onMistake: recordStroke,
          onCorrectStroke: recordStroke,
        })
        .catch(() => setLoadFailed(true));

      void loadCharacterData(character)
        .then((characterData) => {
          if (revisionsRef.current[index] !== revision) return;
          practiceCharacterData = characterData;
          return startQuiz();
        })
        .catch(() => setLoadFailed(true));
    };

    restartCellRef.current = (index) => {
      const target = targetsRef.current[index];
      if (target) setupWriter(target, index);
    };
    refreshEmptyCellsRef.current = () => {
      const refreshed = new Set<number>();
      targetsRef.current.forEach((target, index) => {
        if (target && handwritingRef.current[index].length === 0) {
          setupWriter(target, index);
          refreshed.add(index);
        }
      });
      setGrades((current) => {
        const next = { ...current };
        refreshed.forEach((index) => delete next[index]);
        return next;
      });
      setFeedback((current) =>
        current && refreshed.has(current.index) ? null : current,
      );
    };
    targetsRef.current.forEach((target, index) => {
      if (target) setupWriter(target, index);
    });

    return () => {
      writers.forEach((writer) => writer.cancelQuiz());
      targetsRef.current.forEach((target) => target?.replaceChildren());
      writersRef.current = [];
      restartCellRef.current = () => undefined;
      refreshEmptyCellsRef.current = () => undefined;
      if (penSettingsTimerRef.current) {
        clearTimeout(penSettingsTimerRef.current);
        penSettingsTimerRef.current = null;
      }
      revisionsRef.current = revisionsRef.current.map(
        (revision) => revision + 1,
      );
    };
  }, [character, resetVersion]);

  const scheduleEmptyCellRefresh = () => {
    if (penSettingsTimerRef.current) clearTimeout(penSettingsTimerRef.current);
    penSettingsTimerRef.current = setTimeout(() => {
      refreshEmptyCellsRef.current();
      penSettingsTimerRef.current = null;
    }, 80);
  };

  const selectPenColor = (value: string) => {
    penColorRef.current = value;
    setPenColor(value);
    scheduleEmptyCellRefresh();
  };

  const selectPenWidth = (value: number) => {
    penWidthRef.current = value;
    setPenWidth(value);
    scheduleEmptyCellRefresh();
  };

  const resetCell = (index: number) => {
    handwritingRef.current[index] = [];
    setHandwriting((current) => {
      if (!(index in current)) return current;
      const next = { ...current };
      delete next[index];
      return next;
    });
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
      return next;
    });
    setFeedback((current) => (current?.index === index ? null : current));
    restartCellRef.current(index);
  };

  const issueEntries = Object.entries(grades)
    .map(([index, grade]) => ({ index: Number(index), grade }))
    .filter(({ grade }) => grade.status !== "correct")
    .sort((left, right) => left.index - right.index);

  return (
    <section className="writing-practice" aria-label={`练习书写${character}`}>
      <div className="writing-practice-heading">
        <div>
          <strong>练习书写</strong>
          <span aria-live="polite">
            {loadFailed
              ? "暂无练习数据"
              : feedback
                ? `第 ${feedback.index + 1} 格：${feedback.grade.message}${feedback.grade.score === null ? "" : ` · ${feedback.grade.score}分`}`
                : "完整写完后，依次检查字形、笔顺并评分"}
          </span>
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
              onClick={() => selectPenColor(color.value)}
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
            onChange={(event) => selectPenWidth(Number(event.target.value))}
            aria-label="调整画笔粗细"
          />
          <strong>{penWidth}</strong>
        </label>
      </div>
      {issueEntries.length > 0 && (
        <section className="writing-issues" aria-label={`${character}的书写问题汇总`}>
          <button
            className="writing-issues-toggle"
            type="button"
            aria-expanded={issuesOpen}
            aria-controls={issuePanelId}
            onClick={() => setIssuesOpen((open) => !open)}
          >
            <span>
              <strong>书写问题汇总</strong>
              <small>{issueEntries.length} 条待改进</small>
            </span>
            <span aria-hidden="true">{issuesOpen ? "收起 ︿" : "展开 ﹀"}</span>
          </button>
          {issuesOpen && (
            <ol className="writing-issues-list" id={issuePanelId}>
              {issueEntries.map(({ index, grade }) => (
                <li key={index}>
                  <span className={grade.shapeCorrect ? "order" : "shape"}>
                    {grade.shapeCorrect ? "笔顺" : "字形"}
                  </span>
                  <div>
                    <strong>第 {index + 1} 格</strong>
                    <p>{grade.message}</p>
                  </div>
                  {grade.score !== null && <b>{grade.score}分</b>}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      <div className="writing-practice-grid">
        {Array.from({ length: PRACTICE_GRID_COUNT }).map((_, index) => {
          const grade = grades[index];
          return (
            <div
              className={`practice-cell ${grade?.status ?? ""}`.trim()}
              key={index}
            >
              <svg
                className="practice-grid-guide"
                viewBox="0 0 1024 1024"
                aria-hidden="true"
              >
                <rect x="18" y="18" width="988" height="988" rx="16" />
                <g className="practice-grid-guides">
                  <line x1="512" y1="18" x2="512" y2="1006" />
                  <line x1="18" y1="512" x2="1006" y2="512" />
                  <line x1="18" y1="18" x2="1006" y2="1006" />
                  <line x1="1006" y1="18" x2="18" y2="1006" />
                </g>
              </svg>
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
                  {handwriting[index].strokes.map((stroke, pathIndex) => (
                    <path
                      d={stroke.path}
                      key={pathIndex}
                      stroke={stroke.color ?? PEN_COLORS[0].value}
                      strokeWidth={stroke.width ?? 3}
                    />
                  ))}
                </svg>
              )}
              <button
                className="practice-cell-reset"
                type="button"
                aria-label={`擦除第${index + 1}格重新书写`}
                title="擦除这一格"
                onClick={() => resetCell(index)}
              >
                ↻
              </button>
              {grade?.score !== null && grade?.score !== undefined && (
                <span
                  className="practice-score"
                  aria-label={`${grade.message}，${grade.score}分`}
                  title={grade.message}
                >
                  {grade.score}分
                </span>
              )}
              {completed.has(index) && (
                <span className="practice-complete" aria-label="书写完成">
                  ✓
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
