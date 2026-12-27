// Finds a place by any spelling of its name, in Arabic, French and English letters.

/** Words that only mean "the". */
const THE = new Set(["al", "el", "l", "le", "la", "les", "the", "of", "de", "du", "ال"]);

/** Small letters without accents, vowel signs and other differences that nobody types the same way. */
export function plain(text: string): string {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f\u0610-\u061a\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ئ/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه")
    .replace(/[ڨڤگ]/g, "ق")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const wordsOf = (text: string): string[] =>
  plain(text)
    .split(" ")
    .map((word) => (/^ال.{2,}/.test(word) ? word.slice(2) : word))
    .filter((word) => word && !THE.has(word));

/** The sound of a word without its vowels: "Berboura", "Barbora" and "Berbora" have the same. */
export function bones(word: string): string {
  const arabic = /[\u0600-\u06ff]/.test(word);
  const same = arabic
    ? word.replace(/[اويه]/g, "")
    : word
        .replace(/ch/g, "sh")
        .replace(/ou|w/g, "u")
        .replace(/kh/g, "x")
        .replace(/[qc]/g, "k")
        .replace(/ph/g, "f")
        .replace(/[aeiouyh]/g, "");
  return same.replace(/(.)\1+/g, "$1");
}

export interface Entry {
  id: string;
  words: string[];
  /** Those of the first words. */
  bones: string[];
}

export function entryOf(id: string, names: readonly string[]): Entry {
  const words = [...new Set(names.flatMap(wordsOf))];
  // Some people write two words as one, like "عبدالقادر".
  const pairs = names.flatMap((name) => {
    const all = plain(name).split(" ");
    return all.slice(1).map((word, i) => all[i]! + word);
  });
  return { id, words: [...words, ...pairs], bones: words.map(bones) };
}

/** How well a word fits, from 0 for not at all to 3. */
function fits(asked: string, { words, bones: all }: Entry): number {
  if (words.some((word) => word.startsWith(asked))) return 3;
  if (asked.length > 2 && words.some((word) => word.includes(asked))) return 2;
  const sound = bones(asked);
  if (sound.length > 2) return all.some((one) => one.startsWith(sound)) ? 1 : 0;
  // Fewer consonants fit the beginning of too many names, so they must be the whole one: "Amir" and "Emir", "Lala" and "Lalla".
  const isLike = (one: string, i: number) =>
    one === sound && (one.length > 1 || words[i]!.slice(0, 2) === asked.slice(0, 2));
  return asked.length > 2 && all.some(isLike) ? 1 : 0;
}

/** The names of the entries that have every word that is asked for, the best ones first. Without a word all of them. */
export function search(entries: readonly Entry[], asked: string): string[] {
  const words = wordsOf(asked);
  if (words.length === 0) {
    // Nothing yet, or only "el": it may become a name.
    const start = plain(asked);
    const some = entries.filter((one) => start && one.words.some((word) => word.startsWith(start)));
    return (some.length ? some : entries).map(({ id }) => id);
  }
  return entries
    .map((entry, i) => {
      const each = words.map((word) => fits(word, entry));
      return { id: entry.id, i, worth: Math.min(...each), sum: each.reduce((a, b) => a + b, 0) };
    })
    .filter(({ worth }) => worth > 0)
    .sort((a, b) => b.worth - a.worth || b.sum - a.sum || a.i - b.i)
    .map(({ id }) => id);
}
