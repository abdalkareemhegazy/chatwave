/** Which way a text reads, by its first letter. Null when it has none (emoji, numbers). */
export function textDirection(text: string): "rtl" | "ltr" | null {
  const letter = /\p{L}/u.exec(text)?.[0];
  if (!letter) return null;
  return /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u.test(letter) ? "rtl" : "ltr";
}

const FEW_EMOJI =
  /^(?:(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)\s*){1,3}$/u;

/** Up to three emoji and nothing else: shown large. */
export const isFewEmoji = (text: string) => FEW_EMOJI.test(text.trim());
