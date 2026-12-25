/** Each language by its own name. */
export const LANGUAGES = { ar: "العربية", fr: "Français", en: "English" } as const;
export type Language = keyof typeof LANGUAGES;

const isLanguage = (one: unknown): one is Language => typeof one === "string" && one in LANGUAGES;

/** What the address asks for (?lang=ar), what was chosen before, or what the browser speaks. */
export function chosenLanguage(saved: unknown): Language {
  const asked = new URLSearchParams(location.search).get("lang");
  const spoken = navigator.languages.map((one) => one.slice(0, 2).toLowerCase());
  return [asked, saved, ...spoken].find(isLanguage) ?? "en";
}
