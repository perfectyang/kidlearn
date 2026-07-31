export type PinyinType = "initial" | "final" | "whole";

export type PinyinItem = {
  id: string;
  symbol: string;
  type: PinyinType;
  group: string;
  example: string;
  examplePinyin: string;
  tip: string;
  mouth: string;
};

const initials = [
  ["b", "爸爸", "bà ba"], ["p", "苹果", "píng guǒ"], ["m", "妈妈", "mā ma"],
  ["f", "风筝", "fēng zheng"], ["d", "大象", "dà xiàng"], ["t", "兔子", "tù zi"],
  ["n", "奶牛", "nǎi niú"], ["l", "蓝天", "lán tiān"], ["g", "哥哥", "gē ge"],
  ["k", "口渴", "kǒu kě"], ["h", "荷花", "hé huā"], ["j", "积木", "jī mù"],
  ["q", "气球", "qì qiú"], ["x", "西瓜", "xī guā"], ["zh", "蜘蛛", "zhī zhū"],
  ["ch", "吃饭", "chī fàn"], ["sh", "狮子", "shī zi"], ["r", "太阳", "tài yáng"],
  ["z", "写字", "xiě zì"], ["c", "刺猬", "cì wei"], ["s", "雨伞", "yǔ sǎn"],
  ["y", "衣服", "yī fu"], ["w", "乌鸦", "wū yā"],
];

const finals = [
  ["a", "单韵母", "阿姨", "ā yí"], ["o", "单韵母", "公鸡喔喔", "ō"], ["e", "单韵母", "白鹅", "bái é"],
  ["i", "单韵母", "衣服", "yī fu"], ["u", "单韵母", "乌鸦", "wū yā"], ["ü", "单韵母", "小鱼", "xiǎo yú"],
  ["ai", "复韵母", "白菜", "bái cài"], ["ei", "复韵母", "杯子", "bēi zi"], ["ui", "复韵母", "水杯", "shuǐ bēi"],
  ["ao", "复韵母", "棉袄", "mián ǎo"], ["ou", "复韵母", "海鸥", "hǎi ōu"], ["iu", "复韵母", "气球", "qì qiú"],
  ["ie", "复韵母", "树叶", "shù yè"], ["üe", "复韵母", "月亮", "yuè liang"], ["er", "特殊韵母", "耳朵", "ěr duo"],
  ["an", "前鼻韵母", "天安门", "tiān ān mén"], ["en", "前鼻韵母", "摁门铃", "èn"], ["in", "前鼻韵母", "音乐", "yīn yuè"],
  ["un", "前鼻韵母", "白云", "bái yún"], ["ün", "前鼻韵母", "军人", "jūn rén"],
  ["ang", "后鼻韵母", "昂头", "áng"], ["eng", "后鼻韵母", "台灯", "tái dēng"],
  ["ing", "后鼻韵母", "老鹰", "lǎo yīng"], ["ong", "后鼻韵母", "闹钟", "nào zhōng"],
];

const wholes = [
  ["zhi", "蜘蛛", "zhī zhū"], ["chi", "吃饭", "chī fàn"], ["shi", "狮子", "shī zi"],
  ["ri", "日历", "rì lì"], ["zi", "写字", "xiě zì"], ["ci", "一次", "yí cì"],
  ["si", "丝瓜", "sī guā"], ["yi", "衣服", "yī fu"], ["wu", "乌鸦", "wū yā"],
  ["yu", "小鱼", "xiǎo yú"], ["ye", "树叶", "shù yè"], ["yue", "月亮", "yuè liang"],
  ["yuan", "圆圈", "yuán quān"], ["yin", "音乐", "yīn yuè"], ["yun", "白云", "bái yún"],
  ["ying", "老鹰", "lǎo yīng"],
];

export const PINYIN_ITEMS: PinyinItem[] = [
  ...initials.map(([symbol, example, examplePinyin]) => ({
    id: `initial-${symbol}`, symbol, type: "initial" as const, group: "声母",
    example, examplePinyin,
    tip: symbol.length > 1 ? "两个字母连在一起，发音要短而轻。" : "声母发音短、轻，不要拖长。",
    mouth: ["b", "p", "m"].includes(symbol) ? "双唇配合发音。" : ["j", "q", "x"].includes(symbol) ? "舌面抬起，靠近硬腭。" : "观察舌位，让气流自然通过。",
  })),
  ...finals.map(([symbol, group, example, examplePinyin]) => ({
    id: `final-${symbol}`, symbol, type: "final" as const, group, example, examplePinyin,
    tip: group === "复韵母" ? "口形从第一个元音自然滑向第二个。" : group.includes("鼻") ? "结尾让气流从鼻腔通过。" : "口形保持稳定，声音响亮。",
    mouth: group === "后鼻韵母" ? "舌根抬起，鼻腔共鸣。" : "对着镜子观察口形变化。",
  })),
  ...wholes.map(([symbol, example, examplePinyin]) => ({
    id: `whole-${symbol}`, symbol, type: "whole" as const, group: "整体认读音节",
    example, examplePinyin, tip: "整体认读，不拆开拼，看到后直接读出。", mouth: "先听完整发音，再跟读。",
  })),
];

export const PINYIN_BY_ID = new Map(PINYIN_ITEMS.map((item) => [item.id, item]));

const AUDIO_LIBRARY_VERSION = "audio-cmn-human-20260731";

export function pinyinAudioUrl(key: string) {
  return `/pinyin-audio-hq/cmn-${key}.mp3?v=${AUDIO_LIBRARY_VERSION}`;
}

const clearInitialAudioKeys: Partial<Record<string, string>> = {
  z: "zi1",
  c: "ci1",
  s: "si1",
  j: "ji1",
};

export function pinyinTeachingAudioUrl(item: PinyinItem, tone = 1) {
  const symbol = item.symbol.replaceAll("ü", "v");
  const clearInitialAudioKey = clearInitialAudioKeys[item.symbol];
  if (item.type === "initial" && clearInitialAudioKey) {
    // These teaching recordings had a long trailing reading vowel whose
    // contour could sound like a third or fourth tone. Use a level first-tone
    // reference recording so the initial stays clear and consistent.
    return pinyinAudioUrl(clearInitialAudioKey);
  }
  if (item.type === "final" && item.symbol === "ong") {
    return "/pinyin-teaching-audio/ong.mp3";
  }
  if (item.type === "final" && item.symbol === "o") {
    return pinyinAudioUrl(`${symbol}${tone}`);
  }
  const suffix = item.type !== "initial" && tone > 1 ? String(tone) : "";
  return `/pinyin-teaching-audio/${symbol}${suffix}.mp3`;
}

const toneNumberByMark: Record<string, number> = {
  "\u0304": 1,
  "\u0301": 2,
  "\u030c": 3,
  "\u0300": 4,
};

export function pinyinReadingAudioKey(reading: string) {
  const syllable = reading.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const numberedTone = syllable.match(/[1-5]/)?.[0];
  const decomposed = syllable.normalize("NFD");
  const markedTone = [...decomposed]
    .map((letter) => toneNumberByMark[letter])
    .find(Boolean);
  const base = decomposed
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[1-5]/g, "")
    .replace(/[^a-zv]/g, "");

  if (!base) return "";
  const tone = Number(numberedTone ?? markedTone ?? 5);

  // The source library names this one historical recording with "jv".
  if (base === "ju" && tone === 4) return "jv4";
  return `${base}${tone}`;
}

export function toSchoolbookPinyin(value: string) {
  return value.normalize("NFC");
}

const toneMarks: Record<string, string[]> = {
  a: ["a", "ā", "á", "ǎ", "à"], o: ["o", "ō", "ó", "ǒ", "ò"],
  e: ["e", "ē", "é", "ě", "è"], i: ["i", "ī", "í", "ǐ", "ì"],
  u: ["u", "ū", "ú", "ǔ", "ù"], ü: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
};

export function withTone(symbol: string, tone: number) {
  if (!tone) return symbol;
  const vowels = [...symbol].map((char, index) => ({ char, index }));
  let target = vowels.find(({ char }) => char === "a")
    ?? vowels.find(({ char }) => char === "o")
    ?? vowels.find(({ char }) => char === "e");
  if (!target) {
    const candidates = vowels.filter(({ char }) => "iuü".includes(char));
    target = candidates.at(-1);
  }
  if (!target) return symbol;
  return `${symbol.slice(0, target.index)}${toneMarks[target.char][tone]}${symbol.slice(target.index + 1)}`;
}

export const BLEND_EXERCISES = [
  { initial: "m", final: "a", result: "ma", tone: 1, word: "妈" },
  { initial: "b", final: "ao", result: "bao", tone: 1, word: "包" },
  { initial: "h", final: "ua", result: "hua", tone: 1, word: "花" },
  { initial: "n", final: "iao", result: "niao", tone: 3, word: "鸟" },
  { initial: "x", final: "iong", result: "xiong", tone: 2, word: "熊" },
  { initial: "q", final: "iu", result: "qiu", tone: 2, word: "球" },
];

export const PICTURE_EXERCISES = [
  { picture: "🐱", label: "猫", answer: "māo", itemKey: "final-ao", choices: ["māo", "máo", "mǎo"] },
  { picture: "🐴", label: "马", answer: "mǎ", itemKey: "final-a", choices: ["mā", "má", "mǎ"] },
  { picture: "🌙", label: "月", answer: "yuè", itemKey: "whole-yue", choices: ["yuē", "yué", "yuè"] },
  { picture: "🐟", label: "鱼", answer: "yú", itemKey: "whole-yu", choices: ["yū", "yú", "yǔ"] },
  { picture: "🌸", label: "花", answer: "huā", itemKey: "final-a", choices: ["huā", "huá", "huǎ"] },
  { picture: "🐦", label: "鸟", answer: "niǎo", itemKey: "final-ao", choices: ["niāo", "niáo", "niǎo"] },
];

export const SOUND_PAIRS = [
  ["zhi", "zi"], ["chi", "ci"], ["shi", "si"], ["an", "ang"], ["en", "eng"], ["in", "ing"],
];
