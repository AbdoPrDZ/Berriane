import { create } from "zustand";
import type { TextFile } from "../data/schemas.ts";
import type { Full, Language } from "./languages.ts";

type English = typeof import("../../../data/texts/en.json");
type Words<Part extends "ui" | "account" | "contribute" | "site"> = Record<
  keyof English[Part],
  string
>;
export type Texts = Omit<TextFile, "ui" | "account" | "contribute" | "site"> & {
  ui: Words<"ui">;
  account: Words<"account">;
  contribute: Words<"contribute">;
  site: Words<"site">;
};

/** Each language is a file of its own, so nobody loads them all. */
const FILES: Record<Full, () => Promise<{ default: unknown }>> = {
  ar: () => import("../../../data/texts/ar.json"),
  fr: () => import("../../../data/texts/fr.json"),
  en: () => import("../../../data/texts/en.json"),
};

/** Tamazight lies over French: what is not translated yet can still be read. */
async function load(language: Language): Promise<{ language: Full; texts: Texts }> {
  if (language !== "ber") return { language, texts: (await FILES[language]()).default as Texts };
  const [{ default: french }, { default: some }] = await Promise.all([
    FILES.fr(),
    import("../../../data/texts/ber.json"),
  ]);
  const texts = { ...(french as Texts) };
  for (const [part, words] of Object.entries(some))
    Object.assign(texts, { [part]: { ...texts[part as "ui"], ...words } });
  return { language: "fr", texts };
}

interface Spoken {
  /** The one of the longer texts and of the names in the data. */
  language: Full | undefined;
  texts: Texts | undefined;
}

/** What is written on the page at the moment. The old language stays until the new one is there. */
export const useTexts = create<Spoken>(() => ({ language: undefined, texts: undefined }));

let asked: Language | undefined;
export async function speak(language: Language) {
  asked = language;
  const found = await load(language);
  // Somebody may have changed their mind in the meantime.
  if (asked !== language) return;
  const page = document.documentElement;
  page.lang = language;
  page.dir = language === "ar" ? "rtl" : "ltr";
  useTexts.setState(found);
}

/** The texts. Only for what is shown after the first ones were loaded. */
export const useAllTexts = () => useTexts(({ texts }) => texts!);
export const useWords = () => useTexts(({ texts }) => texts!.ui);
