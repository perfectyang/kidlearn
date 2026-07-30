import { pinyin } from "pinyin-pro";
import primaryOverrides from "@/data/primary-character-pronunciation-overrides.json";

const pronunciationOverrides = primaryOverrides as Record<string, string>;

function normalizePinyin(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zv]/g, "");
}

export function characterPronunciation(
  character: string,
  storedPronunciation?: string,
) {
  return pronunciationOverrides[character]
    ?? storedPronunciation
    ?? pinyin(character, { toneType: "symbol" });
}

export function charactersMatchingCorrectedPronunciation(query: string) {
  const normalizedQuery = normalizePinyin(query);
  if (!normalizedQuery) return [];
  return Object.entries(pronunciationOverrides)
    .filter(([, pronunciation]) =>
      normalizePinyin(pronunciation).includes(normalizedQuery),
    )
    .map(([character]) => character);
}
