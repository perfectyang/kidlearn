"use client";

import { ArrowCounterClockwise, ArrowsOut, Eraser, Pause, Play, X } from "@phosphor-icons/react";
import { PointerEvent as ReactPointerEvent, useEffect, useId, useRef, useState } from "react";
import {
  BASIC_STROKES,
  BASIC_STROKE_STAGES,
  gradeBasicStroke,
  strokePointsToPath,
  type BasicStrokeItem,
  type StrokePoint,
  type StrokeWritingGrade,
} from "@/lib/basic-strokes";

type BasicStrokeGardenProps = {
  isMobileLayout: boolean;
};

type PracticeAttempt = {
  points: StrokePoint[];
  color: string;
  width: number;
  grade: StrokeWritingGrade | null;
};

const GRID_COUNT = 6;
const PEN_COLORS = [
  { name: "紫色", value: "#51266f" },
  { name: "黑色", value: "#20242c" },
  { name: "红色", value: "#d92c3a" },
  { name: "蓝色", value: "#1769aa" },
  { name: "绿色", value: "#287554" },
];

function StrokeGrid({
  stroke,
  className = "",
  animated = false,
  paused = false,
}: {
  stroke: BasicStrokeItem;
  className?: string;
  animated?: boolean;
  paused?: boolean;
}) {
  const maskId = `stroke-reveal-${useId().replaceAll(":", "")}`;
  const centerlinePath = strokePointsToPath(stroke.points);
  return (
    <svg className={`basic-stroke-grid ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      <rect className="basic-stroke-grid-frame" x="2" y="2" width="96" height="96" rx="3" />
      <g className="basic-stroke-grid-guides">
        <line x1="50" y1="2" x2="50" y2="98" />
        <line x1="2" y1="50" x2="98" y2="50" />
        <line x1="2" y1="2" x2="98" y2="98" />
        <line x1="98" y1="2" x2="2" y2="98" />
      </g>
      {animated ? (
        <>
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <path
                className="basic-stroke-reveal"
                style={{ animationPlayState: paused ? "paused" : "running" }}
                pathLength="1"
                d={centerlinePath}
              />
            </mask>
          </defs>
          <text className="basic-stroke-font-glyph guide" x="50" y="91" textAnchor="middle">
            {stroke.glyph}
          </text>
          <text
            className="basic-stroke-font-glyph animated-ink"
            x="50"
            y="91"
            textAnchor="middle"
            mask={`url(#${maskId})`}
          >
            {stroke.glyph}
          </text>
          <circle
            className="basic-stroke-start"
            cx={stroke.points[0].x}
            cy={stroke.points[0].y}
            r="3"
          />
          <circle
            className="basic-stroke-end"
            cx={stroke.points[stroke.points.length - 1].x}
            cy={stroke.points[stroke.points.length - 1].y}
            r="2.3"
          />
        </>
      ) : (
        <text className="basic-stroke-font-glyph" x="50" y="91" textAnchor="middle">
          {stroke.glyph}
        </text>
      )}
    </svg>
  );
}

function BasicStrokePractice({ stroke }: { stroke: BasicStrokeItem }) {
  const activeCellRef = useRef<number | null>(null);
  const [attempts, setAttempts] = useState<Record<number, PracticeAttempt>>({});
  const [penColor, setPenColor] = useState(PEN_COLORS[0].value);
  const [penWidth, setPenWidth] = useState(4);
  const [feedback, setFeedback] = useState<{ index: number; grade: StrokeWritingGrade } | null>(
    null,
  );

  useEffect(() => {
    activeCellRef.current = null;
    setAttempts({});
    setFeedback(null);
  }, [stroke.id]);

  function pointFromEvent(event: ReactPointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100)),
    };
  }

  function startWriting(index: number, event: ReactPointerEvent<SVGSVGElement>) {
    if (attempts[index]?.grade?.accepted) return;
    // React clears currentTarget after the pointer callback returns. Read the
    // SVG bounds now instead of dereferencing the synthetic event later inside
    // the state updater.
    const startPoint = pointFromEvent(event);
    activeCellRef.current = index;
    event.currentTarget.setPointerCapture(event.pointerId);
    setFeedback((current) => (current?.index === index ? null : current));
    setAttempts((current) => ({
      ...current,
      [index]: { points: [startPoint], color: penColor, width: penWidth, grade: null },
    }));
  }

  function continueWriting(index: number, event: ReactPointerEvent<SVGSVGElement>) {
    if (activeCellRef.current !== index) return;
    const point = pointFromEvent(event);
    setAttempts((current) => {
      const active = current[index];
      if (!active || active.grade) return current;
      const previous = active.points[active.points.length - 1];
      if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 0.65) return current;
      return { ...current, [index]: { ...active, points: [...active.points, point] } };
    });
  }

  function finishWriting(index: number, event: ReactPointerEvent<SVGSVGElement>) {
    if (activeCellRef.current !== index) return;
    activeCellRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setAttempts((current) => {
      const active = current[index];
      if (!active) return current;
      const grade = gradeBasicStroke(stroke, active.points);
      window.setTimeout(() => setFeedback({ index, grade }), 0);
      return { ...current, [index]: { ...active, grade } };
    });
  }

  function resetCell(index: number) {
    setAttempts((current) => {
      if (!(index in current)) return current;
      const next = { ...current };
      delete next[index];
      return next;
    });
    setFeedback((current) => (current?.index === index ? null : current));
  }

  return (
    <section className="basic-stroke-practice" aria-label={`${stroke.name}书写练习`}>
      <header>
        <div>
          <span>书写练习</span>
          <small>按照绿色起点和运笔方向，一笔连续完成</small>
        </div>
        <button
          type="button"
          onClick={() => {
            setAttempts({});
            setFeedback(null);
          }}
        >
          <ArrowCounterClockwise weight="bold" /> 全部重写
        </button>
      </header>

      <div className="basic-stroke-pen-tools">
        <span>颜色</span>
        {PEN_COLORS.map((color) => (
          <button
            type="button"
            key={color.value}
            className={penColor === color.value ? "active" : ""}
            style={{ "--pen-color": color.value } as React.CSSProperties}
            onClick={() => setPenColor(color.value)}
            aria-label={color.name}
          />
        ))}
        <label>
          <span>粗细</span>
          <input
            type="range"
            min="2"
            max="9"
            step="1"
            value={penWidth}
            onChange={(event) => setPenWidth(Number(event.target.value))}
          />
        </label>
      </div>

      <div className="basic-stroke-practice-grid">
        {Array.from({ length: GRID_COUNT }, (_, index) => {
          const attempt = attempts[index];
          const grade = attempt?.grade;
          return (
            <div
              className={`basic-stroke-practice-cell ${grade?.accepted ? "correct" : grade ? "incorrect" : ""}`}
              key={index}
            >
              <svg
                viewBox="0 0 100 100"
                aria-label={`第${index + 1}格，练习${stroke.name}`}
                onPointerDown={(event) => startWriting(index, event)}
                onPointerMove={(event) => continueWriting(index, event)}
                onPointerUp={(event) => finishWriting(index, event)}
                onPointerCancel={(event) => finishWriting(index, event)}
              >
                <rect
                  className="basic-stroke-grid-frame"
                  x="2"
                  y="2"
                  width="96"
                  height="96"
                  rx="3"
                />
                <g className="basic-stroke-grid-guides">
                  <line x1="50" y1="2" x2="50" y2="98" />
                  <line x1="2" y1="50" x2="98" y2="50" />
                  <line x1="2" y1="2" x2="98" y2="98" />
                  <line x1="98" y1="2" x2="2" y2="98" />
                </g>
                <circle
                  className="basic-stroke-start faint"
                  cx={stroke.points[0].x}
                  cy={stroke.points[0].y}
                  r="2.5"
                />
                {attempt?.points.length ? (
                  <path
                    className="basic-stroke-written"
                    d={strokePointsToPath(attempt.points)}
                    style={{
                      stroke: grade && !grade.accepted ? "#d12d3f" : attempt.color,
                      strokeWidth: attempt.width,
                    }}
                  />
                ) : null}
              </svg>
              {grade?.accepted && <strong>{grade.score} 分</strong>}
              {attempt && (
                <button
                  type="button"
                  onClick={() => resetCell(index)}
                  aria-label={`擦除第${index + 1}格`}
                >
                  <Eraser weight="bold" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div
        className={`basic-stroke-feedback ${feedback?.grade.accepted ? "correct" : feedback ? "incorrect" : ""}`}
      >
        {feedback
          ? feedback.grade.accepted
            ? `第 ${feedback.index + 1} 格：${feedback.grade.message}`
            : `第 ${feedback.index + 1} 格：${feedback.grade.message}，请擦除或直接重写`
          : `练习“${stroke.name}”：${stroke.instruction}`}
      </div>
    </section>
  );
}

export function BasicStrokeGarden({ isMobileLayout }: BasicStrokeGardenProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [motion, setMotion] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<number | null>(null);
  const dragDistanceRef = useRef(0);
  const motionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selected = selectedIndex === null ? null : (BASIC_STROKES[selectedIndex] ?? null);

  useEffect(() => {
    if (selectedIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedIndex]);

  useEffect(
    () => () => {
      if (motionTimerRef.current) clearTimeout(motionTimerRef.current);
    },
    [],
  );

  function resetCardStyle() {
    dragDistanceRef.current = 0;
    if (!cardRef.current) return;
    cardRef.current.style.transform = "";
    cardRef.current.style.opacity = "";
  }

  function switchCard(direction: -1 | 1) {
    if (selectedIndex === null || motion) return;
    setMotion(direction > 0 ? "stroke-swipe-left" : "stroke-swipe-right");
    motionTimerRef.current = setTimeout(() => {
      setSelectedIndex((current) =>
        current === null
          ? current
          : (current + direction + BASIC_STROKES.length) % BASIC_STROKES.length,
      );
      setIsPlaying(true);
      resetCardStyle();
      setMotion(direction > 0 ? "stroke-enter-right" : "stroke-enter-left");
      motionTimerRef.current = setTimeout(() => {
        setMotion("");
        motionTimerRef.current = null;
      }, 145);
    }, 125);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (motion || target.closest("button") || target.closest(".basic-stroke-practice")) return;
    dragStartRef.current = event.clientX;
    dragDistanceRef.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragStartRef.current === null || motion) return;
    const distance = Math.max(-180, Math.min(180, event.clientX - dragStartRef.current));
    dragDistanceRef.current = distance;
    event.currentTarget.style.transform = `translate3d(${distance}px, 0, 0) rotate(${distance / 60}deg)`;
    event.currentTarget.style.opacity = String(Math.max(0.72, 1 - Math.abs(distance) / 600));
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragStartRef.current === null || motion) return;
    dragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (Math.abs(dragDistanceRef.current) >= 62) {
      switchCard(dragDistanceRef.current < 0 ? 1 : -1);
      return;
    }
    event.currentTarget.style.transition = "transform 150ms ease, opacity 150ms ease";
    resetCardStyle();
    window.setTimeout(() => {
      if (cardRef.current) cardRef.current.style.transition = "";
    }, 160);
  }

  function closeCard() {
    if (motionTimerRef.current) clearTimeout(motionTimerRef.current);
    motionTimerRef.current = null;
    dragStartRef.current = null;
    setMotion("");
    resetCardStyle();
    setSelectedIndex(null);
  }

  return (
    <div className="basic-stroke-section">
      <div className="basic-stroke-groups">
        {BASIC_STROKE_STAGES.map((stage) => {
          const strokes = BASIC_STROKES.filter((stroke) => stroke.stage === stage);
          return (
            <section className="basic-stroke-group" key={stage}>
              <header>
                <div>
                  <h2>{stage}</h2>
                  <p>
                    {stage === "基本笔画"
                      ? "先掌握最基础的运笔方向"
                      : stage === "转折笔画"
                        ? "转折处稍顿，一笔连贯"
                        : stage === "钩类笔画"
                          ? "认准钩的方向和力度"
                          : "多个动作连续完成，不能断笔"}
                  </p>
                </div>
                <span>{strokes.length} 个</span>
              </header>
              <div className="basic-stroke-card-grid">
                {strokes.map((stroke) => {
                  const index = BASIC_STROKES.findIndex((candidate) => candidate.id === stroke.id);
                  return (
                    <article className="basic-stroke-card" key={stroke.id}>
                      <h3>{stroke.name}</h3>
                      <StrokeGrid stroke={stroke} />
                      <div>
                        {stroke.examples.map((example) => (
                          <span key={example}>{example}</span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIndex(index);
                          setIsPlaying(true);
                        }}
                      >
                        <ArrowsOut weight="bold" /> 打开笔画卡
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {selected && selectedIndex !== null && (
        <div className="basic-stroke-overlay" role="presentation">
          <section
            className="basic-stroke-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.name}笔画卡，左划下一个，右划上一个`}
          >
            <button
              className="basic-stroke-dialog-close"
              type="button"
              onClick={closeCard}
              aria-label="关闭笔画卡"
              autoFocus
            >
              <X weight="bold" />
            </button>
            <div
              ref={cardRef}
              className={`floating-basic-stroke-card ${motion}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
            >
              <span className="floating-card-count">
                {selectedIndex + 1} / {BASIC_STROKES.length}
              </span>
              {/* <div className="floating-card-swipe-hint" role="note"> */}
              {/*   <span>← 左划下一个</span> */}
              {/*   <i aria-hidden="true">·</i> */}
              {/*   <span>右划上一个 →</span> */}
              {/* </div> */}
              <div className="floating-basic-stroke-learning">
                <div className="floating-basic-stroke-identity">
                  <p>笔画名称</p>
                  <h2>{selected.name}</h2>
                  <div>
                    {selected.examples.map((example) => (
                      <span key={example}>{example}</span>
                    ))}
                  </div>
                  <strong>{selected.instruction}</strong>
                  <small>{selected.feature}</small>
                </div>
                <section className="basic-stroke-demo">
                  <header>
                    <span>运笔演示</span>
                    <button type="button" onClick={() => setIsPlaying((current) => !current)}>
                      {isPlaying ? <Pause weight="fill" /> : <Play weight="fill" />}
                      {isPlaying ? "暂停" : "继续"}
                    </button>
                  </header>
                  <StrokeGrid stroke={selected} className="large" animated paused={!isPlaying} />
                  <div>
                    <span>
                      <i className="start" />
                      绿色是起笔
                    </span>
                    <span>
                      <i className="end" />
                      橙色是收笔
                    </span>
                  </div>
                </section>
                {!isMobileLayout && <BasicStrokePractice stroke={selected} />}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
