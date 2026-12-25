/** Letters people type interchangeably in Arabic (the API searches the same way: App\Support\SearchText). */
const LETTERS: Record<string, string> = {
  أ: "ا", إ: "ا", آ: "ا", ٱ: "ا", ى: "ي", ئ: "ي", ؤ: "و", ة: "ه",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u0640]/;

/** The text as it's searched, and where each of its characters is in the original. */
function normalize(text: string): { plain: string; at: number[] } {
  let plain = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (MARKS.test(char)) continue;
    const lower = /\s/.test(char) ? " " : (LETTERS[char] ?? char.toLowerCase());
    if (lower === " " && (plain === "" || plain.endsWith(" "))) continue;
    for (const c of lower) {
      plain += c;
      at.push(i);
    }
  }
  return { plain, at };
}

/** Where a search term first appears in the text (start and end), or null. */
export function findTerm(text: string, term: string): [number, number] | null {
  const { plain, at } = normalize(text);
  const wanted = normalize(term).plain.trim();
  const index = wanted ? plain.indexOf(wanted) : -1;
  if (index === -1) return null;
  const start = at[index];
  let end = at[index + wanted.length - 1] + 1;
  // Keep vowel marks with their letter.
  while (end < text.length && MARKS.test(text[end])) end++;
  return [start, end];
}
