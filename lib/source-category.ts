export const MAX_SOURCE_CATEGORY_LENGTH = 50;

export function normalizeSourceCategory(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SOURCE_CATEGORY_LENGTH);
}

export function sourceCategoryLabel(value: string) {
  return normalizeSourceCategory(value) || "未分类";
}
