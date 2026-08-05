"use client";

import { ArrowsOut, MagnifyingGlass, PuzzlePiece, X } from "@phosphor-icons/react";
import { PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { SchoolbookPinyin } from "@/components/SchoolbookPinyin";
import { StrokeOrder } from "@/components/StrokeOrder";
import { WritingPractice } from "@/components/WritingPractice";
import { BasicStrokeGarden } from "@/components/BasicStrokeGarden";
import { RADICALS, RADICAL_STAGES, type RadicalItem } from "@/lib/radicals";

type RadicalGardenProps = {
  isMobileLayout: boolean;
  requestedRadicalId: string | null;
  onRequestConsumed: () => void;
};

function RadicalSymbol({ item }: { item: RadicalItem }) {
  if (item.id !== "earth") return <>{item.symbol}</>;
  return (
    <svg
      className="earth-radical-symbol"
      viewBox="0 0 100 100"
      role="img"
      aria-label="提土旁"
    >
      <path d="M 25 42 Q 49 39 75 43" />
      <path d="M 50 18 Q 49 47 50 76" />
      <path d="M 22 81 Q 48 78 79 68" />
    </svg>
  );
}

export function RadicalGarden({
  isMobileLayout,
  requestedRadicalId,
  onRequestConsumed,
}: RadicalGardenProps) {
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState<"radicals" | "strokes">("strokes");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [motion, setMotion] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<number | null>(null);
  const dragDistanceRef = useRef(0);
  const motionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!requestedRadicalId) return;
    setActiveSection("radicals");
    const index = RADICALS.findIndex((item) => item.id === requestedRadicalId);
    if (index >= 0) setSelectedIndex(index);
    onRequestConsumed();
  }, [onRequestConsumed, requestedRadicalId]);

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

  const filteredByStage = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return RADICAL_STAGES.map((stage) => ({
      stage,
      items: RADICALS.filter((item) => {
        if (item.stage !== stage) return false;
        if (!normalized) return true;
        return [
          item.symbol,
          item.baseCharacter,
          item.name,
          item.pinyin,
          item.meaning,
          item.examples.join(""),
        ].some((value) => value.toLowerCase().includes(normalized));
      }),
    })).filter((group) => group.items.length);
  }, [query]);

  const selected = selectedIndex === null ? null : (RADICALS[selectedIndex] ?? null);

  function clearMotionTimer() {
    if (!motionTimerRef.current) return;
    clearTimeout(motionTimerRef.current);
    motionTimerRef.current = null;
  }

  function resetCard() {
    const card = cardRef.current;
    dragDistanceRef.current = 0;
    if (!card) return;
    card.style.transform = "";
    card.style.opacity = "";
  }

  function switchCard(direction: -1 | 1) {
    if (selectedIndex === null || motion) return;
    clearMotionTimer();
    setMotion(direction > 0 ? "radical-swipe-left" : "radical-swipe-right");
    motionTimerRef.current = setTimeout(() => {
      setSelectedIndex((current) => {
        if (current === null) return current;
        return (current + direction + RADICALS.length) % RADICALS.length;
      });
      resetCard();
      setMotion(direction > 0 ? "radical-enter-right" : "radical-enter-left");
      motionTimerRef.current = setTimeout(() => {
        setMotion("");
        motionTimerRef.current = null;
      }, 150);
    }, 135);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (
      motion ||
      target.closest("button") ||
      target.closest(".stroke-step-grid") ||
      target.closest(".writing-practice")
    ) {
      return;
    }
    dragStartRef.current = event.clientX;
    dragDistanceRef.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragStartRef.current === null || motion) return;
    const distance = Math.max(-180, Math.min(180, event.clientX - dragStartRef.current));
    dragDistanceRef.current = distance;
    event.currentTarget.style.transform = `translate3d(${distance}px, 0, 0) rotate(${distance / 55}deg)`;
    event.currentTarget.style.opacity = String(Math.max(0.72, 1 - Math.abs(distance) / 600));
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragStartRef.current === null || motion) return;
    dragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const distance = dragDistanceRef.current;
    if (Math.abs(distance) < 62) {
      event.currentTarget.style.transition = "transform 160ms ease, opacity 160ms ease";
      resetCard();
      window.setTimeout(() => {
        if (cardRef.current) cardRef.current.style.transition = "";
      }, 170);
      return;
    }
    switchCard(distance < 0 ? 1 : -1);
  }

  function closeCard() {
    clearMotionTimer();
    dragStartRef.current = null;
    setMotion("");
    resetCard();
    setSelectedIndex(null);
  }

  function openCard(item: RadicalItem) {
    const index = RADICALS.findIndex((candidate) => candidate.id === item.id);
    if (index >= 0) setSelectedIndex(index);
  }

  return (
    <section className="screen radical-screen">
      <div className="radical-learning-tabs" role="tablist" aria-label="偏旁和笔画学习">
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "strokes"}
          className={activeSection === "strokes" ? "active" : ""}
          onClick={() => setActiveSection("strokes")}
        >
          基本笔画
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "radicals"}
          className={activeSection === "radicals" ? "active" : ""}
          onClick={() => setActiveSection("radicals")}
        >
          偏旁部首
        </button>
      </div>

      {activeSection === "strokes" ? (
        <BasicStrokeGarden isMobileLayout={isMobileLayout} />
      ) : (
        <>
          <label className="search-field radical-search">
            <MagnifyingGlass />
            <span className="visually-hidden">搜索偏旁、名称或例字</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索偏旁、名称或例字"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="清空搜索">
                <X />
              </button>
            )}
          </label>

          <div className="radical-groups">
            {filteredByStage.map(({ stage, items }, groupIndex) => (
              <details className="radical-group" key={stage} open={!query || groupIndex === 0}>
                <summary>
                  <div>
                    <h2>{stage}</h2>
                    <p>
                      {stage === "一年级常用"
                        ? "先认识最常见的字形部件"
                        : stage === "二至三年级"
                          ? "扩展含义和位置变化"
                          : "认识更多组合方式"}
                    </p>
                  </div>
                  <span>{items.length} 个</span>
                </summary>
                <div className="radical-grid">
                  {items.map((item) => (
                    <article className="radical-card" key={item.id}>
                      <span className="radical-card-position">{item.position}</span>
                      <strong><RadicalSymbol item={item} /></strong>
                      <h3>{item.name}</h3>
                      <p>
                        <SchoolbookPinyin value={item.pinyin} />
                      </p>
                      <small>{item.meaning}</small>
                      <div className="radical-card-examples">
                        {item.examples.map((example) => (
                          <span key={example}>{example}</span>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="card-open-affordance radical-card-open"
                        onClick={() => openCard(item)}
                      >
                        <ArrowsOut weight="bold" /> 打开偏旁卡
                      </button>
                    </article>
                  ))}
                </div>
              </details>
            ))}
          </div>

          {selected && selectedIndex !== null && (
            <div className="radical-overlay" role="presentation">
              <section
                className="radical-dialog"
                role="dialog"
                aria-modal="true"
                aria-label={`${selected.name}偏旁卡，左划下一个，右划上一个`}
              >
                <button
                  className="radical-dialog-close"
                  type="button"
                  onClick={closeCard}
                  aria-label="关闭偏旁卡"
                  autoFocus
                >
                  <X weight="bold" />
                </button>
                <div
                  ref={cardRef}
                  className={`floating-radical-card ${motion}`}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                >
                  <span className="floating-card-count">
                    {selectedIndex + 1} / {RADICALS.length}
                  </span>
                  {/* <div className="floating-card-swipe-hint" role="note"> */}
                  {/*   <span>← 左划下一个</span> */}
                  {/*   <i aria-hidden="true">·</i> */}
                  {/*   <span>右划上一个 →</span> */}
                  {/* </div> */}
                  <div className="floating-radical-learning">
                    <div className="floating-radical-identity">
                      <strong><RadicalSymbol item={selected} /></strong>
                      <h2>{selected.name}</h2>
                      <p>
                        <SchoolbookPinyin value={selected.pinyin} />
                      </p>
                      <dl>
                        <div>
                          <dt>本字</dt>
                          <dd>{selected.baseCharacter}</dd>
                        </div>
                        <div>
                          <dt>位置</dt>
                          <dd>{selected.position}</dd>
                        </div>
                        <div>
                          <dt>含义</dt>
                          <dd>{selected.meaning}</dd>
                        </div>
                      </dl>
                      {selected.note && <small>{selected.note}</small>}
                    </div>
                    <StrokeOrder
                      character={selected.symbol}
                      examples={selected.examples}
                      examplesLabel="例字"
                    />
                    {!isMobileLayout && <WritingPractice character={selected.symbol} />}
                  </div>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </section>
  );
}
