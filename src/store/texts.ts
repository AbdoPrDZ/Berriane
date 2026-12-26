import { create } from "zustand";
import type { TextFile } from "../data/schemas.ts";
import type { Language } from "./languages.ts";

type English = typeof import("../../data/texts/en.json");
type Words<Part extends "ui" | "account"> = Record<keyof English[Part], string>;
export type Texts = Omit<TextFile, "ui" | "account"> & {
  ui: Words<"ui">;
  account: Words<"account">;
};

/** Each language is a file of its own, so nobody loads all three. */
const FILES: Record<Language, () => Promise<{ default: unknown }>> = {
  ar: () => import("../../data/texts/ar.json"),
  fr: () => import("../../data/texts/fr.json"),
  en: () => import("../../data/texts/en.json"),
};

interface Spoken {
  language: Language | undefined;
  texts: Texts | undefined;
}

/** What is written on the page at the moment. The old language stays until the new one is there. */
export const useTexts = create<Spoken>(() => ({ language: undefined, texts: undefined }));

let asked: Language | undefined;
export async function speak(language: Language) {
  asked = language;
  const { default: texts } = await FILES[language]();
  // Somebody may have changed their mind in the meantime.
  if (asked !== language) return;
  const page = document.documentElement;
  page.lang = language;
  page.dir = language === "ar" ? "rtl" : "ltr";
  useTexts.setState({ language, texts: texts as Texts });
}

/** The texts. Only for what is shown after the first ones were loaded. */
export const useAllTexts = () => useTexts(({ texts }) => texts!);
export const useWords = () => useTexts(({ texts }) => texts!.ui);
