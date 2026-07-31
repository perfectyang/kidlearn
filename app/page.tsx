"use client";

import {
  ArrowClockwise,
  ArrowsOut,
  BookOpenText,
  Camera,
  CaretDown,
  Check,
  ImageSquare,
  Leaf,
  MagnifyingGlass,
  Plus,
  PuzzlePiece,
  SpeakerHigh,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import {
  ChangeEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
} from "react";
import { flushSync } from "react-dom";
import type { CharacterRecord } from "@/lib/characters";
import { extractUniqueCharacters, matchesCharacterSearch } from "@/lib/characters";
import { StrokeOrder } from "@/components/StrokeOrder";
import { WritingPractice } from "@/components/WritingPractice";
import { PinyinGarden } from "@/components/PinyinGarden";
import { RadicalGarden } from "@/components/RadicalGarden";
import { SchoolbookPinyin } from "@/components/SchoolbookPinyin";
import {
  pinyinAudioUrl,
  pinyinReadingAudioKey,
} from "@/lib/pinyin";
import {
  MAX_SOURCE_CATEGORY_LENGTH,
  normalizeSourceCategory,
  sourceCategoryLabel,
} from "@/lib/source-category";
import { radicalForCharacter } from "@/lib/radicals";

type View = "today" | "scan" | "library" | "radicals" | "pinyin";
type Stats = { total: number; mastered: number; due: number };
type LoadState = "idle" | "loading" | "ready" | "error";
type SourceCategory = { name: string; count: number };
type CategoryMode = "existing" | "new";
type PronunciationChoice = {
  character: string;
  recommended: string;
  options: string[];
};

const EMPTY_STATS: Stats = { total: 0, mastered: 0, due: 0 };

function scheduleIdleTask(
  callback: () => void,
  fallbackDelay: number,
  timeout: number,
) {
  if (typeof window.requestIdleCallback === "function") {
    const idleId = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback(idleId);
  }
  const timeoutId = window.setTimeout(callback, fallbackDelay);
  return () => window.clearTimeout(timeoutId);
}

type SourceCategoryPickerProps = {
  id: string;
  categories: SourceCategory[];
  mode: CategoryMode;
  onModeChange: (mode: CategoryMode) => void;
  existingValue: string;
  onExistingValueChange: (value: string) => void;
  newValue: string;
  onNewValueChange: (value: string) => void;
};

function SourceCategoryPicker({
  id,
  categories,
  mode,
  onModeChange,
  existingValue,
  onExistingValueChange,
  newValue,
  onNewValueChange,
}: SourceCategoryPickerProps) {
  return (
    <fieldset className="source-category-picker">
      <legend>归属类目</legend>
      <label className={mode === "existing" ? "selected" : ""}>
        <input
          type="radio"
          name={`${id}-mode`}
          checked={mode === "existing"}
          onChange={() => onModeChange("existing")}
        />
        <span>选择已有类目</span>
      </label>
      <div className="source-category-control">
        <input
          type="text"
          list={`${id}-category-list`}
          value={existingValue}
          disabled={mode !== "existing"}
          onChange={(event) => onExistingValueChange(event.target.value)}
          placeholder="搜索或选择已有类目，留空为未分类"
          autoComplete="off"
        />
        <datalist id={`${id}-category-list`}>
          {categories.map((category) => (
            <option
              key={category.name}
              value={category.name}
              label={`${category.count} 个字`}
            />
          ))}
        </datalist>
      </div>
      <label className={mode === "new" ? "selected" : ""}>
        <input
          type="radio"
          name={`${id}-mode`}
          checked={mode === "new"}
          onChange={() => onModeChange("new")}
        />
        <span>新建类目</span>
      </label>
      <div className="source-category-control">
        <input
          type="text"
          maxLength={MAX_SOURCE_CATEGORY_LENGTH}
          value={newValue}
          disabled={mode !== "new"}
          onChange={(event) => onNewValueChange(event.target.value)}
          placeholder="例如：绘本阅读"
        />
      </div>
    </fieldset>
  );
}

let preferredMandarinVoice: SpeechSynthesisVoice | null = null;

function chooseMandarinVoice(voices: SpeechSynthesisVoice[]) {
  const naturalVoiceNames = [
    "natural",
    "xiaoxiao",
    "xiaoyi",
    "yunxi",
    "yunyang",
    "tingting",
    "ting-ting",
    "yaoyao",
    "普通话",
  ];

  const scored = voices
    .filter((voice) => /^(zh|cmn)(-|_)/i.test(voice.lang))
    .map((voice) => {
      const language = voice.lang.toLowerCase().replace("_", "-");
      const name = voice.name.toLowerCase();
      let score = 0;

      if (language === "zh-cn" || language === "zh-hans-cn") score += 100;
      else if (language.includes("hans")) score += 70;
      else if (language.startsWith("zh")) score += 40;
      if (naturalVoiceNames.some((keyword) => name.includes(keyword))) score += 30;
      if (voice.default) score += 8;
      if (voice.localService) score += 3;

      return { voice, score };
    })
    .sort((left, right) => right.score - left.score);

  return scored[0]?.voice ?? null;
}

function refreshMandarinVoice() {
  if (!("speechSynthesis" in window)) return;
  preferredMandarinVoice = chooseMandarinVoice(window.speechSynthesis.getVoices());
}

function speak(text: string, rate = 0.9) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  const voice =
    preferredMandarinVoice ??
    chooseMandarinVoice(window.speechSynthesis.getVoices());
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  utterance.rate = rate;
  utterance.pitch = 1.02;
  utterance.volume = 1;
  window.speechSynthesis.speak(utterance);
}

async function prepareImage(file: File) {
  const bitmap = await createImageBitmap(file);
  const maxSide = 1800;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas is unavailable");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Image conversion failed"))),
      "image/jpeg",
      0.86,
    );
  });
}

export default function Home() {
  const [view, setView] = useState<View>("today");
  const [characters, setCharacters] = useState<CharacterRecord[]>([]);
  const [sourceCategories, setSourceCategories] = useState<SourceCategory[]>([]);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [message, setMessage] = useState("");
  const [showCardCoachmark, setShowCardCoachmark] = useState(false);
  const [query, setQuery] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrState, setOcrState] = useState<LoadState>("idle");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState("");
  const [manualPronunciationChoices, setManualPronunciationChoices] = useState<
    PronunciationChoice[]
  >([]);
  const [manualPronunciations, setManualPronunciations] = useState<
    Record<string, string>
  >({});
  const [manualPronunciationsLoading, setManualPronunciationsLoading] =
    useState(false);
  const [manualCategoryMode, setManualCategoryMode] =
    useState<CategoryMode>("existing");
  const [manualExistingCategory, setManualExistingCategory] = useState("");
  const [manualNewCategory, setManualNewCategory] = useState("");
  const [manualSaving, setManualSaving] = useState(false);
  const [scanCategoryMode, setScanCategoryMode] =
    useState<CategoryMode>("existing");
  const [scanExistingCategory, setScanExistingCategory] = useState("");
  const [scanNewCategory, setScanNewCategory] = useState("");
  const [detailIndex, setDetailIndex] = useState<number | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [strokeReadyCharacter, setStrokeReadyCharacter] = useState<
    string | null
  >(null);
  const [practiceReadyCharacter, setPracticeReadyCharacter] = useState<
    string | null
  >(null);
  const [requestedRadicalId, setRequestedRadicalId] = useState<string | null>(
    null,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const characterCardRef = useRef<HTMLDivElement>(null);
  const cardDragStartRef = useRef<number | null>(null);
  const cardDragRef = useRef(0);
  const cardDragFrameRef = useRef<number | null>(null);
  const cardMotionRef = useRef(false);
  const cardAnimationRef = useRef<Animation | null>(null);
  const characterAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeDetailCharacter =
    detailIndex === null ? null : characters[detailIndex]?.character ?? null;
  const activeDetailRadical = activeDetailCharacter
    ? radicalForCharacter(activeDetailCharacter)
    : null;
  const consumeRadicalRequest = useCallback(
    () => setRequestedRadicalId(null),
    [],
  );

  const playCharacterPronunciation = useCallback((item: CharacterRecord) => {
    const audioKey = pinyinReadingAudioKey(item.pinyin);
    if (!audioKey) return;
    characterAudioRef.current?.pause();
    const audio = new Audio(pinyinAudioUrl(audioKey));
    audio.preload = "auto";
    audio.preservesPitch = true;
    audio.playbackRate = 0.86;
    audio.addEventListener(
      "loadedmetadata",
      () => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const targetDuration = 1.15;
        audio.playbackRate = Math.min(
          0.92,
          Math.max(0.78, audio.duration / targetDuration),
        );
      },
      { once: true },
    );
    characterAudioRef.current = audio;
    void audio.play().catch(() => {
      setMessage(`“${item.character}”的真人读音暂时加载失败，请稍后重试。`);
    });
  }, []);

  const loadCharacters = useCallback(async () => {
    setLoadState("loading");
    try {
      const response = await fetch("/api/characters", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message);
      setCharacters(payload.characters);
      setSourceCategories(payload.categories ?? []);
      setStats(payload.stats);
      setLoadState("ready");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "读取识字库失败。");
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void loadCharacters();
  }, [loadCharacters]);

  useEffect(() => {
    const storageKey = "kidlearn-card-open-hint-seen";
    try {
      if (window.localStorage.getItem(storageKey)) return;
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // The hint can still be shown when storage is unavailable.
    }
    setShowCardCoachmark(true);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 700px)");
    const update = () => setIsMobileLayout(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    refreshMandarinVoice();
    window.speechSynthesis.addEventListener("voiceschanged", refreshMandarinVoice);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", refreshMandarinVoice);
    };
  }, []);

  useEffect(() => {
    if (detailIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [detailIndex]);

  useEffect(() => {
    if (detailIndex === null) return;
    const item = characters[detailIndex];
    if (item) playCharacterPronunciation(item);
  }, [characters, detailIndex, playCharacterPronunciation]);

  useEffect(() => {
    if (detailIndex === null || characters.length < 2) return;
    const adjacentIndexes = [
      (detailIndex - 1 + characters.length) % characters.length,
      (detailIndex + 1) % characters.length,
    ];
    adjacentIndexes.forEach((index) => {
      const character = characters[index]?.character;
      if (character) {
        void fetch(`/hanzi-data/${encodeURIComponent(character)}.json`).catch(
          () => undefined,
        );
      }
    });
  }, [characters, detailIndex]);

  useEffect(() => {
    if (!activeDetailCharacter) return;
    let cancelled = false;
    const cancelStrokeTask = scheduleIdleTask(
      () => {
        if (cancelled) return;
        startTransition(() => {
          setStrokeReadyCharacter(activeDetailCharacter);
        });
      },
      24,
      80,
    );
    let cancelPracticeTask: () => void = () => undefined;
    const practiceTimer = window.setTimeout(() => {
      cancelPracticeTask = scheduleIdleTask(
        () => {
          if (cancelled) return;
          startTransition(() => {
            setPracticeReadyCharacter(activeDetailCharacter);
          });
        },
        32,
        220,
      );
    }, 140);

    return () => {
      cancelled = true;
      cancelStrokeTask();
      window.clearTimeout(practiceTimer);
      cancelPracticeTask();
    };
  }, [activeDetailCharacter]);

  useEffect(() => {
    return () => {
      characterAudioRef.current?.pause();
      if (cardDragFrameRef.current !== null) {
        cancelAnimationFrame(cardDragFrameRef.current);
      }
      cardAnimationRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const dueCharacters = useMemo(
    () =>
      characters.filter(
        (item) => new Date(item.nextReviewAt).getTime() <= Date.now(),
      ),
    [characters],
  );

  const filteredCharacters = useMemo(() => {
    if (!query.trim()) return characters;
    return characters.filter((item) => matchesCharacterSearch(item, query));
  }, [characters, query]);

  const groupedCharacters = useMemo(() => {
    const groups = new Map<string, CharacterRecord[]>();

    for (const item of filteredCharacters) {
      const category = item.sourceText.trim() || "未分类";
      const categoryCharacters = groups.get(category);
      if (categoryCharacters) {
        categoryCharacters.push(item);
      } else {
        groups.set(category, [item]);
      }
    }

    return Array.from(groups, ([category, items]) => ({ category, items }));
  }, [filteredCharacters]);

  useEffect(() => {
    if (!groupedCharacters.length) return;

    setExpandedCategories((current) => {
      const next = new Set(current);
      if (!next.size) next.add(groupedCharacters[0].category);
      if (query.trim()) {
        groupedCharacters.forEach(({ category }) => next.add(category));
      }
      return next;
    });
  }, [groupedCharacters, query]);

  const recognizedCharacters = useMemo(
    () => extractUniqueCharacters(ocrText),
    [ocrText],
  );

  const manualCharacters = useMemo(
    () => extractUniqueCharacters(manualText).slice(0, 80),
    [manualText],
  );

  useEffect(() => {
    const text = manualText.trim();
    if (!text) {
      setManualPronunciationChoices([]);
      setManualPronunciations({});
      setManualPronunciationsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setManualPronunciationsLoading(true);
      try {
        const response = await fetch(
          `/api/pronunciations?text=${encodeURIComponent(text)}`,
          { signal: controller.signal },
        );
        const payload = await response.json() as {
          choices?: PronunciationChoice[];
        };
        if (!response.ok) throw new Error("读音加载失败");
        const choices = payload.choices ?? [];
        setManualPronunciationChoices(choices);
        setManualPronunciations((current) =>
          Object.fromEntries(
            choices.map((choice) => [
              choice.character,
              choice.options.includes(current[choice.character])
                ? current[choice.character]
                : choice.recommended,
            ]),
          ),
        );
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setManualPronunciationChoices([]);
          setManualPronunciations({});
        }
      } finally {
        if (!controller.signal.aborted) setManualPronunciationsLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [manualText]);
  const manualCategory = normalizeSourceCategory(
    manualCategoryMode === "existing"
      ? manualExistingCategory
      : manualNewCategory,
  );
  const scanCategory = normalizeSourceCategory(
    scanCategoryMode === "existing"
      ? scanExistingCategory
      : scanNewCategory,
  );

  function categorySelectionError(
    mode: CategoryMode,
    existingValue: string,
    newValue: string,
  ) {
    if (mode === "new" && !normalizeSourceCategory(newValue)) {
      return "请输入新类目的名称。";
    }
    const existingCategory = normalizeSourceCategory(existingValue);
    if (
      mode === "existing" &&
      existingCategory &&
      !sourceCategories.some((category) => category.name === existingCategory)
    ) {
      return "请选择已有类目；如需使用新名称，请选择“新建类目”。";
    }
    return "";
  }

  function savedCharactersMessage(
    added: number,
    skipped: number,
    category: string,
  ) {
    const categoryName = sourceCategoryLabel(category);
    if (!added) {
      return skipped
        ? `这些字已经在识字库里了，已保留原来的归类。`
        : "没有添加新的汉字。";
    }
    return skipped
      ? `新增 ${added} 个字到“${categoryName}”，另有 ${skipped} 个字已存在并保留原归类。`
      : `已添加 ${added} 个字到“${categoryName}”。`;
  }

  async function handleImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage("请选择照片文件。");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setMessage("照片太大，请选择 15MB 以内的图片。");
      return;
    }

    setMessage("");
    setOcrState("loading");
    setOcrProgress(0.03);
    setOcrText("");
    setSelected(new Set());

    try {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      const prepared = await prepareImage(file);
      const nextUrl = URL.createObjectURL(prepared);
      setImageUrl(nextUrl);
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("chi_sim", 1, {
        workerPath: "/ocr-assets/worker.min.js",
        corePath: "/ocr-assets/core",
        langPath: "/ocr-assets/lang",
        logger: (event) => {
          if (typeof event.progress === "number") {
            setOcrProgress(event.progress);
          }
        },
      });
      let result;
      try {
        result = await worker.recognize(prepared);
      } finally {
        await worker.terminate();
      }
      const text = result.data.text.trim();
      const found = extractUniqueCharacters(text);
      setOcrText(text);
      setSelected(new Set(found));
      setOcrState("ready");
      if (!found.length) {
        setMessage("没有识别到汉字。可以换一张更清晰、文字更大的照片。");
      }
    } catch (error) {
      console.error(error);
      setOcrState("error");
      const detail = error instanceof Error ? error.message : String(error);
      const assetLoadFailed = /fetch|network|importScripts|load.*script|ocr-assets/i.test(detail);
      setMessage(
        assetLoadFailed
          ? "识别组件加载失败，请刷新页面后重试。"
          : "这张图片识别失败，请换一张清晰、文字更大的图片。",
      );
    }
  }

  function toggleCharacter(character: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(character)) next.delete(character);
      else next.add(character);
      return next;
    });
  }

  function resetScan(clearMessage = true) {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl("");
    setOcrText("");
    setSelected(new Set());
    setOcrState("idle");
    setOcrProgress(0);
    setScanCategoryMode("existing");
    setScanExistingCategory("");
    setScanNewCategory("");
    if (clearMessage) setMessage("");
  }

  async function saveSelected() {
    if (!selected.size) {
      setMessage("请先选择要加入识字库的字。");
      return;
    }
    const categoryError = categorySelectionError(
      scanCategoryMode,
      scanExistingCategory,
      scanNewCategory,
    );
    if (categoryError) {
      setMessage(categoryError);
      return;
    }
    setLoadState("loading");
    try {
      const response = await fetch("/api/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characters: Array.from(selected),
          sourceText: scanCategory,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message);
      await loadCharacters();
      resetScan(false);
      setMessage(
        savedCharactersMessage(payload.added, payload.skipped, scanCategory),
      );
      setView("library");
    } catch (error) {
      setLoadState("error");
      setMessage(error instanceof Error ? error.message : "保存失败。");
    }
  }

  async function saveManualCharacters() {
    if (!manualCharacters.length) {
      setMessage("请输入至少一个汉字。");
      return;
    }
    const categoryError = categorySelectionError(
      manualCategoryMode,
      manualExistingCategory,
      manualNewCategory,
    );
    if (categoryError) {
      setMessage(categoryError);
      return;
    }

    setManualSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characters: manualCharacters,
          sourceText: manualCategory,
          pronunciations: manualPronunciations,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message);

      await loadCharacters();
      setManualText("");
      setManualPronunciationChoices([]);
      setManualPronunciations({});
      setManualCategoryMode("existing");
      setManualExistingCategory("");
      setManualNewCategory("");
      setManualOpen(false);
      setMessage(
        savedCharactersMessage(payload.added, payload.skipped, manualCategory),
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "手动添加失败。");
    } finally {
      setManualSaving(false);
    }
  }

  async function review(item: CharacterRecord, result: "again" | "know") {
    try {
      const response = await fetch(`/api/characters/${item.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message);
      await loadCharacters();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "复习结果保存失败。");
    }
  }

  function openCharacterCard(item: CharacterRecord) {
    const index = characters.findIndex((character) => character.id === item.id);
    if (index < 0) return;
    cardAnimationRef.current?.cancel();
    cardAnimationRef.current = null;
    cardMotionRef.current = false;
    cardDragRef.current = 0;
    setDetailIndex(index);
  }

  function paintCardDrag() {
    cardDragFrameRef.current = null;
    const card = characterCardRef.current;
    if (!card || cardMotionRef.current) return;
    const distance = cardDragRef.current;
    card.style.transform = `translate3d(${distance}px, 0, 0) rotate(${distance / 45}deg)`;
  }

  function scheduleCardDragPaint() {
    if (cardDragFrameRef.current !== null) return;
    cardDragFrameRef.current = requestAnimationFrame(paintCardDrag);
  }

  function startCharacterCardSwipe(distance: number) {
    const card = characterCardRef.current;
    if (!card || cardMotionRef.current || characters.length < 2) return;
    cardMotionRef.current = true;
    if (cardDragFrameRef.current !== null) {
      cancelAnimationFrame(cardDragFrameRef.current);
      cardDragFrameRef.current = null;
    }
    const direction = distance < 0 ? -1 : 1;
    const startTransform = `translate3d(${distance}px, 0, 0) rotate(${distance / 45}deg)`;
    card.style.transition = "none";
    const outgoingAnimation = card.animate(
      [
        { opacity: 1, transform: startTransform },
        {
          opacity: 0,
          transform: `translate3d(${direction * Math.max(window.innerWidth * 0.72, 360)}px, 0, 0) rotate(${direction * 8}deg)`,
        },
      ],
      {
        duration: 110,
        easing: "cubic-bezier(0.4, 0, 1, 1)",
        fill: "forwards",
      },
    );
    cardAnimationRef.current = outgoingAnimation;

    outgoingAnimation.onfinish = () => {
      if (cardAnimationRef.current !== outgoingAnimation) return;
      outgoingAnimation.oncancel = null;
      outgoingAnimation.cancel();
      cardDragRef.current = 0;
      card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
      card.style.opacity = "1";

      flushSync(() => {
        setDetailIndex((current) => {
          if (current === null) return current;
          return direction < 0
            ? (current + 1) % characters.length
            : (current - 1 + characters.length) % characters.length;
        });
      });

      const incomingAnimation = card.animate(
        [
          {
            opacity: 0.9,
            transform: `translate3d(${-direction * 12}px, 0, 0) rotate(${-direction * 0.5}deg)`,
          },
          {
            opacity: 1,
            transform: "translate3d(0, 0, 0) rotate(0deg)",
          },
        ],
        {
          duration: 20,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards",
        },
      );
      cardAnimationRef.current = incomingAnimation;
      const finishMotion = () => {
        if (cardAnimationRef.current !== incomingAnimation) return;
        incomingAnimation.oncancel = null;
        incomingAnimation.cancel();
        cardAnimationRef.current = null;
        cardMotionRef.current = false;
        resetCardPosition(false);
      };
      incomingAnimation.onfinish = finishMotion;
      incomingAnimation.oncancel = finishMotion;
    };
    outgoingAnimation.oncancel = () => {
      if (cardAnimationRef.current !== outgoingAnimation) return;
      cardAnimationRef.current = null;
      cardMotionRef.current = false;
    };
  }

  function resetCardPosition(animate: boolean) {
    const card = characterCardRef.current;
    cardDragRef.current = 0;
    if (!card) return;
    card.style.transition = animate
      ? "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease"
      : "none";
    card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    card.style.opacity = "1";
  }

  function handleCardPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (
      cardMotionRef.current ||
      target.closest("button") ||
      target.closest(".stroke-step-grid") ||
      target.closest(".writing-practice")
    ) {
      return;
    }
    cardDragStartRef.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (cardDragFrameRef.current !== null) {
      cancelAnimationFrame(cardDragFrameRef.current);
      cardDragFrameRef.current = null;
    }
    resetCardPosition(false);
  }

  function handleCardPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (cardDragStartRef.current === null || cardMotionRef.current) return;
    const distance = event.clientX - cardDragStartRef.current;
    cardDragRef.current = Math.max(-190, Math.min(190, distance));
    scheduleCardDragPaint();
  }

  function handleCardPointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (cardDragStartRef.current === null || cardMotionRef.current) return;
    cardDragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const distance = cardDragRef.current;
    if (Math.abs(distance) < 64 || characters.length < 2) {
      resetCardPosition(true);
      return;
    }
    startCharacterCardSwipe(distance);
  }

  function handleCardPointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (cardDragStartRef.current === null) return;
    cardDragStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resetCardPosition(true);
  }

  function closeCharacterCard() {
    cardDragStartRef.current = null;
    cardAnimationRef.current?.cancel();
    cardAnimationRef.current = null;
    cardMotionRef.current = false;
    resetCardPosition(false);
    setDetailIndex((current) => {
      if (current === null) return current;
      return null;
    });
  }

  function openCharacterRadical() {
    if (!activeDetailRadical) return;
    const radicalId = activeDetailRadical.id;
    closeCharacterCard();
    setRequestedRadicalId(radicalId);
    setView("radicals");
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setView("today")} type="button">
          <span className="brand-mark" aria-hidden="true">
            <Leaf weight="fill" />
          </span>
          <span>
            <strong>字芽</strong>
            <small>从生活里认识汉字</small>
          </span>
        </button>
        <div className="top-stat" aria-label={`识字库共有 ${stats.total} 个字`}>
          <strong>{stats.total}</strong>
          <span>个字</span>
        </div>
      </header>

      {message && (
        <div className="notice" role="status">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage("")} aria-label="关闭提示">
            <X />
          </button>
        </div>
      )}

      {view === "today" && (
        <section className="screen today-screen">
          <div className="welcome">
            <div>
              <p className="eyebrow">今天的识字时间</p>
              <h1>{dueCharacters.length ? "有几个老朋友等你" : "今天已经完成啦"}</h1>
              <p>
                {dueCharacters.length
                  ? `花三分钟，复习 ${Math.min(dueCharacters.length, 8)} 个字。`
                  : "去生活里发现一个新字吧。"}
              </p>
            </div>
            <button className="round-cta" type="button" onClick={() => setView("scan")}>
              <Camera weight="bold" />
              拍照识字
            </button>
          </div>

          <div className="stat-grid">
            <article>
              <span>识字库</span>
              <strong>{stats.total}</strong>
              <small>正在积累</small>
            </article>
            <article className="accent-stat">
              <span>已掌握</span>
              <strong>{stats.mastered}</strong>
              <small>继续加油</small>
            </article>
          </div>

          <div className="section-heading">
            <div>
              <h2>今天复习</h2>
              <p>先读一读，再告诉我们是否认识。</p>
            </div>
            {dueCharacters.length > 0 && (
              <span>{Math.min(dueCharacters.length, 8)} 个</span>
            )}
          </div>

          {loadState === "loading" && !characters.length ? (
            <div className="review-skeleton" aria-label="正在读取识字库">
              <span />
              <span />
              <span />
            </div>
          ) : loadState === "error" ? (
            <div className="empty-state">
              <BookOpenText />
              <h3>识字库还没有连接好</h3>
              <p>检查 SQLite 数据库文件后再试一次。</p>
              <button type="button" onClick={() => void loadCharacters()}>
                <ArrowClockwise /> 重新读取
              </button>
            </div>
          ) : dueCharacters.length ? (
            <div className="review-row">
              {dueCharacters.slice(0, 8).map((item) => (
                <article
                  className="review-card"
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`打开${item.character}的学习字卡`}
                  onClick={() => openCharacterCard(item)}
                  onKeyDown={(event) => {
                    if (
                      event.target === event.currentTarget &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      openCharacterCard(item);
                    }
                  }}
                >
                  <button
                    className="sound-button"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      playCharacterPronunciation(item);
                    }}
                    aria-label={`朗读${item.character}`}
                  >
                    <SpeakerHigh weight="fill" />
                  </button>
                  <div className="big-character">{item.character}</div>
                  <p><SchoolbookPinyin value={item.pinyin} /></p>
                  <span className="card-open-affordance review-card-open">
                    <ArrowsOut weight="bold" />
                    打开字卡
                  </span>
                  <div className="review-actions">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void review(item, "again");
                      }}
                    >
                      再看看
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void review(item, "know");
                      }}
                    >
                      <Check weight="bold" /> 认识
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state success">
              <Sparkle weight="fill" />
              <h3>复习完成</h3>
              <p>休息一下，或者拍张照片发现新字。</p>
              <button type="button" onClick={() => setView("scan")}>
                <Camera /> 去发现
              </button>
            </div>
          )}
        </section>
      )}

      {view === "scan" && (
        <section className="screen scan-screen">
          <div className="scan-title">
            <div>
              <p className="eyebrow">照片只在本机识别</p>
              <h1>拍下你想认识的字</h1>
              <p>对准书本、路牌或包装上的印刷体，尽量保持光线充足。</p>
            </div>
            <span className="privacy-badge">
              <Check weight="bold" /> 不上传照片
            </span>
          </div>

          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImage}
          />

          {ocrState === "idle" ? (
            <button
              className="camera-stage"
              type="button"
              onClick={() => inputRef.current?.click()}
            >
              <span className="camera-icon"><Camera weight="duotone" /></span>
              <strong>拍照或选择图片</strong>
              <small>支持 JPG、PNG，最大 15MB</small>
            </button>
          ) : (
            <div className="scan-workspace">
              <div className="photo-panel">
                {/* Blob URL lives only for this browser session and is revoked after use. */}
                {imageUrl && <img src={imageUrl} alt="等待识别的本地照片预览" />}
                {ocrState === "loading" && (
                  <div className="recognizing">
                    <span className="progress-ring">
                      {Math.max(1, Math.round(ocrProgress * 100))}%
                    </span>
                    <strong>正在本机识别</strong>
                    <small>首次使用会加载站内中文模型，请稍候。</small>
                  </div>
                )}
                {(ocrState === "error" ||
                  (ocrState === "ready" && recognizedCharacters.length === 0)) && (
                  <div className="recognizing">
                    <strong>没有识别成功</strong>
                    <small>可以重新选择一张光线更好、文字更清晰的图片。</small>
                    <button
                      className="recognizing-retry"
                      type="button"
                      onClick={() => inputRef.current?.click()}
                    >
                      重新选择
                    </button>
                  </div>
                )}
              </div>

              {ocrState === "ready" && recognizedCharacters.length > 0 && (
                <div className="result-panel">
                  <div className="result-heading">
                    <div>
                      <h2>选择要学习的字</h2>
                      <p>识别可能出错，请先检查再加入。</p>
                    </div>
                    <span>{selected.size} 个已选</span>
                  </div>
                  <div className="character-picker">
                    {recognizedCharacters.map((character) => (
                      <button
                        type="button"
                        key={character}
                        className={selected.has(character) ? "selected" : ""}
                        onClick={() => toggleCharacter(character)}
                        aria-pressed={selected.has(character)}
                      >
                        {character}
                        {selected.has(character) && <Check weight="bold" />}
                      </button>
                    ))}
                  </div>
                  <SourceCategoryPicker
                    id="scan"
                    categories={sourceCategories}
                    mode={scanCategoryMode}
                    onModeChange={setScanCategoryMode}
                    existingValue={scanExistingCategory}
                    onExistingValueChange={setScanExistingCategory}
                    newValue={scanNewCategory}
                    onNewValueChange={setScanNewCategory}
                  />
                  <p className="category-destination" aria-live="polite">
                    选中的字将归入：
                    <strong>{sourceCategoryLabel(scanCategory)}</strong>
                  </p>
                  <div className="scan-actions">
                    <button className="secondary-button" type="button" onClick={() => resetScan()}>
                      重新拍
                    </button>
                    <button
                      className="primary-button"
                      type="button"
                      disabled={
                        !selected.size ||
                        (scanCategoryMode === "new" && !scanCategory)
                      }
                      onClick={() => void saveSelected()}
                    >
                      加入识字库
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <aside className="privacy-note">
            <ImageSquare />
            <div>
              <strong>照片不会保存</strong>
              <p>请不要拍摄孩子的人脸、姓名、住址、证件或其他个人信息。</p>
            </div>
          </aside>
        </section>
      )}

      {view === "library" && (
        <section className="screen library-screen">
          <div className="library-heading">
            <div>
              <p className="eyebrow">我的识字库</p>
              <h1>每个字都有来处</h1>
            </div>
            <div className="library-heading-actions">
              <button
                className="secondary-button compact"
                type="button"
                aria-expanded={manualOpen}
                onClick={() => setManualOpen((current) => !current)}
              >
                <Plus weight="bold" /> 手动添加
              </button>
              <button className="round-cta compact" type="button" onClick={() => setView("scan")}>
                <Camera weight="bold" /> 拍照添加
              </button>
            </div>
          </div>

          {manualOpen && (
            <form
              className="manual-add-panel"
              onSubmit={(event) => {
                event.preventDefault();
                void saveManualCharacters();
              }}
            >
              <div className="manual-add-copy">
                <h2>手动输入生字</h2>
                <p>可以输入一个字、一组词语或一整句话，系统会自动提取并去重。</p>
              </div>
              <label className="manual-add-field">
                <span>要添加的汉字</span>
                <textarea
                  autoFocus
                  maxLength={500}
                  rows={3}
                  value={manualText}
                  onChange={(event) => setManualText(event.target.value)}
                  placeholder="例如：春天来了"
                />
              </label>
              <div className="manual-add-preview" aria-live="polite">
                {manualCharacters.length ? (
                  <>
                    <span>
                      将添加 {manualCharacters.length} 个字到
                      “{sourceCategoryLabel(manualCategory)}”
                    </span>
                    <strong>{manualCharacters.join("　")}</strong>
                  </>
                ) : (
                  <span>输入内容后，这里会显示提取出的汉字。</span>
                )}
              </div>
              {manualPronunciationsLoading ? (
                <p className="pronunciation-loading">正在分析每个字的读音…</p>
              ) : (
                manualPronunciationChoices.some(
                  (choice) => choice.options.length > 1,
                ) && (
                  <fieldset className="pronunciation-picker">
                    <legend>确认多音字读音</legend>
                    <p>已按词语语境推荐；如果不符合要学习的读法，可以手动切换。</p>
                    <div className="pronunciation-choice-list">
                      {manualPronunciationChoices
                        .filter((choice) => choice.options.length > 1)
                        .map((choice) => (
                          <label key={choice.character}>
                            <strong>{choice.character}</strong>
                            <select
                              value={
                                manualPronunciations[choice.character]
                                ?? choice.recommended
                              }
                              onChange={(event) =>
                                setManualPronunciations((current) => ({
                                  ...current,
                                  [choice.character]: event.target.value,
                                }))
                              }
                            >
                              {choice.options.map((reading) => (
                                <option key={reading} value={reading}>
                                  {reading}
                                  {reading === choice.recommended
                                    ? "（语境推荐）"
                                    : ""}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                    </div>
                  </fieldset>
                )
              )}
              <SourceCategoryPicker
                id="manual"
                categories={sourceCategories}
                mode={manualCategoryMode}
                onModeChange={setManualCategoryMode}
                existingValue={manualExistingCategory}
                onExistingValueChange={setManualExistingCategory}
                newValue={manualNewCategory}
                onNewValueChange={setManualNewCategory}
              />
              <div className="manual-add-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    setManualOpen(false);
                    setManualText("");
                    setManualPronunciationChoices([]);
                    setManualPronunciations({});
                    setManualCategoryMode("existing");
                    setManualExistingCategory("");
                    setManualNewCategory("");
                  }}
                >
                  取消
                </button>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={
                    manualSaving ||
                    manualPronunciationsLoading ||
                    !manualCharacters.length ||
                    manualPronunciationChoices.length
                      !== manualCharacters.length ||
                    (manualCategoryMode === "new" && !manualCategory)
                  }
                >
                  {manualSaving ? "正在添加…" : "加入识字库"}
                </button>
              </div>
            </form>
          )}

          <label className="search-field">
            <MagnifyingGlass />
            <span className="visually-hidden">搜索汉字、拼音或来源</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索汉字或拼音（可不带声调）"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="清空搜索">
                <X />
              </button>
            )}
          </label>

          {loadState === "loading" && !characters.length ? (
            <div className="library-grid skeleton-grid">
              {Array.from({ length: 8 }).map((_, index) => <span key={index} />)}
            </div>
          ) : filteredCharacters.length ? (
            <div className="library-categories">
              {groupedCharacters.map(({ category, items }) => (
                <details
                  className="library-category"
                  key={category}
                  open={expandedCategories.has(category)}
                  onToggle={(event) => {
                    const isOpen = event.currentTarget.open;
                    setExpandedCategories((current) => {
                      const next = new Set(current);
                      if (isOpen) next.add(category);
                      else next.delete(category);
                      return next;
                    });
                  }}
                >
                  <summary className="library-category-heading">
                    <h2>{category}</h2>
                    <span className="library-category-meta">
                      <span className="category-count">{items.length} 个字</span>
                      <CaretDown className="category-caret" weight="bold" />
                    </span>
                  </summary>
                  <div className="library-grid">
                    {items.map((item) => (
                      <article
                        className="library-card"
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => playCharacterPronunciation(item)}
                        onKeyDown={(event) => {
                          if (
                            event.target === event.currentTarget &&
                            (event.key === "Enter" || event.key === " ")
                          ) {
                            event.preventDefault();
                            playCharacterPronunciation(item);
                          }
                        }}
                        aria-label={`朗读${item.character}，拼音${item.pinyin}`}
                      >
                        <button
                          className="library-sound"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            playCharacterPronunciation(item);
                          }}
                          aria-label={`朗读${item.character}`}
                        >
                          <SpeakerHigh weight="fill" />
                        </button>
                        <strong>{item.character}</strong>
                        <p><SchoolbookPinyin value={item.pinyin} /></p>
                        <span className="mastery-label">
                          {item.mastery === "mastered" ? "已掌握" : "学习中"}
                        </span>
                        <button
                          className="card-open-affordance library-card-open-button"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openCharacterCard(item);
                          }}
                          aria-label={`打开${item.character}的学习字卡`}
                        >
                          <ArrowsOut weight="bold" />
                          打开字卡
                        </button>
                      </article>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <BookOpenText />
              <h3>{query ? "没有找到这个字" : "识字库还是空的"}</h3>
              <p>{query ? "换个汉字或拼音试试看。" : "拍下第一张照片，开始积累。"}</p>
              {!query && (
                <button type="button" onClick={() => setView("scan")}>
                  <Camera /> 拍照识字
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {view === "pinyin" && <PinyinGarden speak={speak} />}

      {detailIndex !== null && characters[detailIndex] && (
        <div
          className="character-overlay"
          role="presentation"
        >
          <section
            className="character-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`${characters[detailIndex].character}的字卡`}
          >
            <button
              className="character-dialog-close"
              type="button"
              autoFocus
              onClick={closeCharacterCard}
              aria-label="关闭字卡"
            >
              <X weight="bold" />
            </button>

            <div className="character-card-stage">
              <div
                ref={characterCardRef}
                className="floating-character-card"
                onPointerDown={handleCardPointerDown}
                onPointerMove={handleCardPointerMove}
                onPointerUp={handleCardPointerEnd}
                onPointerCancel={handleCardPointerCancel}
              >
                <span className="floating-card-count">
                  {detailIndex + 1} / {characters.length}
                </span>
                <div className="floating-card-swipe-hint" role="note">
                  <span>← 左划下一个</span>
                  <i aria-hidden="true">·</i>
                  <span>右划上一个 →</span>
                </div>
                <div className="floating-card-learning">
                  <div className="floating-card-identity">
                    <strong>{characters[detailIndex].character}</strong>
                    <p>
                      <SchoolbookPinyin
                        value={characters[detailIndex].pinyin}
                      />
                    </p>
                    <button
                      className="floating-card-speak"
                      type="button"
                      onClick={() =>
                        playCharacterPronunciation(characters[detailIndex])
                      }
                    >
                      <SpeakerHigh weight="fill" />
                      点击朗读
                    </button>
                    {activeDetailRadical && (
                      <button
                        className="floating-card-radical-link"
                        type="button"
                        onClick={openCharacterRadical}
                      >
                        <PuzzlePiece weight="fill" />
                        部首 {activeDetailRadical.symbol} · {activeDetailRadical.name}
                      </button>
                    )}
                  </div>
                  {strokeReadyCharacter ===
                  characters[detailIndex].character ? (
                    <StrokeOrder
                      character={characters[detailIndex].character}
                    />
                  ) : (
                    <div
                      className="stroke-order stroke-order-placeholder"
                      aria-busy="true"
                      aria-label="正在准备笔顺演示"
                    >
                      <div className="stroke-order-heading">
                        <span>笔顺演示</span>
                        <small>准备中</small>
                      </div>
                      <div className="stroke-order-content">
                        <div className="stroke-order-live">
                          <div className="stroke-order-canvas">
                            <strong>
                              {characters[detailIndex].character}
                            </strong>
                          </div>
                          <small>田字格预览</small>
                        </div>
                        <div className="stroke-order-placeholder-copy">
                          正在准备动态笔顺…
                        </div>
                      </div>
                    </div>
                  )}
                  {!isMobileLayout && (
                    practiceReadyCharacter ===
                    characters[detailIndex].character ? (
                      <WritingPractice
                        character={characters[detailIndex].character}
                      />
                    ) : (
                      <div
                        className="writing-practice writing-practice-placeholder"
                        aria-busy="true"
                      >
                        <strong>书写练习</strong>
                        <span>正在准备练习格…</span>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {view === "radicals" && (
        <RadicalGarden
          isMobileLayout={isMobileLayout}
          requestedRadicalId={requestedRadicalId}
          onRequestConsumed={consumeRadicalRequest}
        />
      )}

      {showCardCoachmark && (
        <aside className="card-open-coachmark" role="status">
          <ArrowsOut weight="bold" />
          <span>点击“打开字卡/拼音卡”可以放大查看</span>
          <button
            type="button"
            onClick={() => setShowCardCoachmark(false)}
            aria-label="关闭卡片操作提示"
          >
            <X weight="bold" />
          </button>
        </aside>
      )}

      <nav className="bottom-nav" aria-label="主要导航">
        <button
          type="button"
          className={view === "today" ? "active" : ""}
          onClick={() => setView("today")}
        >
          <Sparkle weight={view === "today" ? "fill" : "regular"} />
          <span>今天</span>
        </button>
        <button
          type="button"
          className={view === "scan" ? "active scan-nav" : "scan-nav"}
          onClick={() => setView("scan")}
        >
          <span><Camera weight="bold" /></span>
          <em>拍照</em>
        </button>
        <button
          type="button"
          className={view === "library" ? "active" : ""}
          onClick={() => setView("library")}
        >
          <BookOpenText weight={view === "library" ? "fill" : "regular"} />
          <span>字库</span>
        </button>
        <button
          type="button"
          className={view === "radicals" ? "active" : ""}
          onClick={() => setView("radicals")}
        >
          <PuzzlePiece weight={view === "radicals" ? "fill" : "regular"} />
          <span>偏旁</span>
        </button>
        <button
          type="button"
          className={view === "pinyin" ? "active" : ""}
          onClick={() => setView("pinyin")}
        >
          <SpeakerHigh weight={view === "pinyin" ? "fill" : "regular"} />
          <span>拼音</span>
        </button>
      </nav>
    </main>
  );
}
