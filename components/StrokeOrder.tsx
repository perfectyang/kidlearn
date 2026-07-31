"use client";

import { useEffect, useRef, useState } from "react";
import HanziWriter, { type CharacterJson } from "hanzi-writer";

type StrokeOrderProps = {
  character: string;
  examples?: string[];
  examplesLabel?: string;
};

type CharacterWords = Record<string, string[]>;
let characterWordsPromise: Promise<CharacterWords> | null = null;

function loadCharacterWords() {
  characterWordsPromise ??= fetch("/character-words.json").then((response) => {
    if (!response.ok) throw new Error("Word examples could not be loaded");
    return response.json() as Promise<CharacterWords>;
  });
  return characterWordsPromise;
}

export function StrokeOrder({
  character,
  examples,
  examplesLabel = "组词",
}: StrokeOrderProps) {
  const targetRef = useRef<HTMLDivElement>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const [strokeData, setStrokeData] = useState<CharacterJson | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [words, setWords] = useState<string[] | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (examples) {
      setWords(examples.slice(0, 5));
      return;
    }
    let active = true;
    setWords(null);
    void loadCharacterWords()
      .then((wordMap) => {
        if (active) setWords((wordMap[character] ?? []).slice(0, 3));
      })
      .catch(() => {
        if (active) setWords([]);
      });
    return () => {
      active = false;
    };
  }, [character, examples]);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    let active = true;
    setLoadFailed(false);
    setStrokeData(null);
    setIsPlaying(true);
    target.replaceChildren();
    const writer = HanziWriter.create(target, character, {
      width: 148,
      height: 148,
      padding: 8,
      showOutline: true,
      showCharacter: false,
      strokeColor: "#4b236b",
      radicalColor: "#d13f5a",
      outlineColor: "#d99a55",
      strokeAnimationSpeed: 1.2,
      strokeFadeDuration: 220,
      delayBetweenStrokes: 180,
      charDataLoader: async (char) => {
        try {
          const response = await fetch(`/hanzi-data/${encodeURIComponent(char)}.json`);
          if (!response.ok) throw new Error(`Stroke data returned ${response.status}`);
          const data = (await response.json()) as CharacterJson;
          if (active) setStrokeData(data);
          return data;
        } catch (error) {
          if (active) setLoadFailed(true);
          throw error;
        }
      },
    });
    writerRef.current = writer;
    void writer.loopCharacterAnimation();

    return () => {
      active = false;
      void writer.pauseAnimation();
      writerRef.current = null;
      target.replaceChildren();
    };
  }, [character]);

  function togglePlayback() {
    if (!writerRef.current || loadFailed) return;
    if (isPlaying) {
      setIsPlaying(false);
      void writerRef.current.pauseAnimation();
      return;
    }
    setIsPlaying(true);
    void writerRef.current.resumeAnimation();
  }

  return (
    <div className="stroke-order">
      <div className="stroke-order-heading">
        <span>笔顺演示</span>
        <button
          type="button"
          onClick={togglePlayback}
          disabled={loadFailed}
          aria-pressed={!isPlaying}
        >
          {isPlaying ? "Ⅱ 暂停" : "▶ 继续"}
        </button>
      </div>
      <div className="stroke-order-content">
        <div className="stroke-order-live">
          <div className="stroke-order-canvas" ref={targetRef}>
            {loadFailed && <span>暂无笔顺</span>}
          </div>
          <small>动态书写</small>
        </div>

        {strokeData && (
          <div
            className="stroke-step-grid"
            aria-label={`${character}共${strokeData.strokes.length}笔`}
          >
            {strokeData.strokes.map((_, strokeIndex) => (
              <figure className="stroke-step" key={strokeIndex}>
                <svg viewBox="0 0 1024 1024" aria-hidden="true">
                  <rect x="18" y="18" width="988" height="988" rx="16" />
                  <g className="stroke-step-guides">
                    <line x1="512" y1="18" x2="512" y2="1006" />
                    <line x1="18" y1="512" x2="1006" y2="512" />
                    <line x1="18" y1="18" x2="1006" y2="1006" />
                    <line x1="1006" y1="18" x2="18" y2="1006" />
                  </g>
                  <g transform="scale(1, -1) translate(0, -900)">
                    {strokeData.strokes.map((path, pathIndex) => (
                      <path
                        d={path}
                        key={pathIndex}
                        className={
                          pathIndex === strokeIndex
                            ? "current-stroke"
                            : pathIndex < strokeIndex
                              ? "completed-stroke"
                              : "future-stroke"
                        }
                      />
                    ))}
                  </g>
                </svg>
                <figcaption>第 {strokeIndex + 1} 笔</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
      <div className="stroke-order-words" aria-label={`${character}的${examplesLabel}`}>
        <strong>{examplesLabel}</strong>
        {words?.length ? (
          <div>
            {words.map((word) => <span key={word}>{word}</span>)}
          </div>
        ) : (
          <small>{words === null ? "正在加载…" : "暂无组词"}</small>
        )}
      </div>
    </div>
  );
}
