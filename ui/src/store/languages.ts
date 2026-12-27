/** Each language by its own name. */
export const LANGUAGES = {
  ar: "العربية",
  ber: "Tamaziɣt",
  fr: "Français",
  en: "English",
} as const;
export type Language = keyof typeof LANGUAGES;
/** The languages that every text exists in. Tamazight only has the words of the pages so far, and French stands in for the rest. */
export type Full = Exclude<Language, "ber">;
/** For narrow places. */
export const SHORT: Record<Language, string> = { ar: "ع", ber: "ⵣ", fr: "FR", en: "EN" };

/** The name of the town in Tifinagh. */
export const TIFINAGH = "ⴰⵜ ⵉⴱⴻⵔⴳⴰⵏ";

const isLanguage = (one: unknown): one is Language => typeof one === "string" && one in LANGUAGES;

/** What the address asks for (?lang=ar), what was chosen before, or what the browser speaks. */
export function chosenLanguage(saved: unknown): Language {
  const asked = new URLSearchParams(location.search).get("lang");
  const spoken = navigator.languages.map((one) =>
    // Kabyle, Mozabite, Chaoui and the others share one file.
    /^(ber|kab|mzb|shy|tzm|zgh|rif)\b/i.test(one) ? "ber" : one.slice(0, 2).toLowerCase(),
  );
  return [asked, saved, ...spoken].find(isLanguage) ?? "en";
}
