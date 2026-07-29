export const HAN_CHARACTER_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff]/gu;

export function extractUniqueCharacters(text: string) {
  return Array.from(new Set(text.match(HAN_CHARACTER_PATTERN) ?? []));
}

export function normalizePinyinForSearch(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[1-5]/g, "")
    .replace(/[^a-zv]/g, "");
}

export function matchesCharacterSearch(
  item: Pick<CharacterRecord, "character" | "pinyin" | "sourceText">,
  query: string,
) {
  const textQuery = query.trim().toLowerCase();
  if (!textQuery) return true;

  const queriedCharacters = extractUniqueCharacters(textQuery);
  if (queriedCharacters.length) {
    return queriedCharacters.includes(item.character);
  }
  if (item.sourceText.toLowerCase().includes(textQuery)) return true;

  const itemPinyin = normalizePinyinForSearch(item.pinyin);
  if (!itemPinyin) return false;
  const itemPinyinWithoutUmlaut = itemPinyin.replaceAll("v", "u");
  const pinyinQueries = textQuery
    .split(/[\s,，、'’/\\-]+/)
    .map(normalizePinyinForSearch)
    .filter(Boolean);

  return pinyinQueries.some((pinyinQuery) => {
    const queryWithoutUmlaut = pinyinQuery.replaceAll("v", "u");
    return (
      itemPinyin.includes(pinyinQuery) ||
      pinyinQuery.includes(itemPinyin) ||
      itemPinyinWithoutUmlaut.includes(queryWithoutUmlaut) ||
      queryWithoutUmlaut.includes(itemPinyinWithoutUmlaut)
    );
  });
}

export type Mastery = "new" | "learning" | "mastered" | "review";

export type CharacterRecord = {
  id: number;
  character: string;
  pinyin: string;
  sourceText: string;
  mastery: Mastery;
  reviewCount: number;
  nextReviewAt: string;
  createdAt: string;
};
