import { pinyin } from "pinyin-pro";

export type CharacterPronunciationChoice = {
  character: string;
  recommended: string;
  options: string[];
};

export function characterPronunciationOptions(character: string) {
  const readings = pinyin(character, {
    toneType: "symbol",
    multiple: true,
    type: "array",
  });

  return Array.from(
    new Set(
      readings
        .map((reading) => reading.trim())
        .filter(Boolean),
    ),
  );
}

export function pronunciationChoicesForText(
  text: string,
): CharacterPronunciationChoice[] {
  const contextualReadings = pinyin(text, {
    toneType: "symbol",
    type: "all",
  });
  const seen = new Set<string>();
  const choices: CharacterPronunciationChoice[] = [];

  for (const reading of contextualReadings) {
    const character = reading.origin;
    if (!reading.isZh || seen.has(character)) continue;
    seen.add(character);

    const options = Array.from(
      new Set([reading.pinyin, ...reading.polyphonic].filter(Boolean)),
    );
    choices.push({
      character,
      recommended: reading.pinyin,
      options,
    });
  }

  return choices;
}
