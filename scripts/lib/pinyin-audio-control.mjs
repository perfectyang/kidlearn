const toneMarks = {
  a: ["a", "ā", "á", "ǎ", "à"],
  e: ["e", "ē", "é", "ě", "è"],
  i: ["i", "ī", "í", "ǐ", "ì"],
  o: ["o", "ō", "ó", "ǒ", "ò"],
  u: ["u", "ū", "ú", "ǔ", "ù"],
  ü: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
};

const initials = [
  "zh",
  "ch",
  "sh",
  "b",
  "p",
  "m",
  "f",
  "d",
  "t",
  "n",
  "l",
  "g",
  "k",
  "h",
  "j",
  "q",
  "x",
  "r",
  "z",
  "c",
  "s",
  "y",
  "w",
];

function toneVowelIndex(final) {
  const a = final.indexOf("a");
  if (a >= 0) return a;
  const e = final.indexOf("e");
  if (e >= 0) return e;
  const ou = final.indexOf("ou");
  if (ou >= 0) return ou;

  for (let index = final.length - 1; index >= 0; index -= 1) {
    if ("iouü".includes(final[index])) return index;
  }
  return -1;
}

export function numberedPinyinToMarked(value) {
  const match = value.trim().toLowerCase().match(/^([a-züv]+)([1-5])$/);
  if (!match) throw new Error(`Invalid numbered pinyin: ${value}`);

  const base = match[1].replaceAll("v", "ü");
  const tone = Number(match[2]);
  if (tone === 5) return base;

  const vowelIndex = toneVowelIndex(base);
  if (vowelIndex < 0) return base;
  const vowel = base[vowelIndex];
  const marked = toneMarks[vowel]?.[tone];
  if (!marked) return base;
  return `${base.slice(0, vowelIndex)}${marked}${base.slice(vowelIndex + 1)}`;
}

export function pinyinAudioKeyToCosyVoiceControl(key) {
  const normalizedKey = key === "jv4" ? "ju4" : key;
  const match = normalizedKey.match(/^([a-zv]+)([1-5])$/);
  if (!match) throw new Error(`Invalid pinyin audio key: ${key}`);

  const marked = numberedPinyinToMarked(normalizedKey);
  if (/^(m|n|ng)[1-5]$/.test(normalizedKey)) {
    return `[${marked}]`;
  }

  const initial = initials.find((candidate) => marked.startsWith(candidate)) ?? "";
  const final = marked.slice(initial.length);
  if (!initial || !final) return `[${marked}]`;
  return `[${initial}][${final}]`;
}

export function readingToAudioKey(reading) {
  const syllable = reading.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const numberedTone = syllable.match(/[1-5]/)?.[0];
  const decomposed = syllable.normalize("NFD");
  const toneByMark = {
    "\u0304": 1,
    "\u0301": 2,
    "\u030c": 3,
    "\u0300": 4,
  };
  const markedTone = [...decomposed]
    .map((letter) => toneByMark[letter])
    .find(Boolean);
  const base = decomposed
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[1-5]/g, "")
    .replace(/[^a-zv]/g, "");

  if (!base) return "";
  const tone = Number(numberedTone ?? markedTone ?? 5);
  if (base === "ju" && tone === 4) return "jv4";
  return `${base}${tone}`;
}
