import { expect, test } from "vitest";
import { partOfTexts, textFile } from "../../ui/src/data/schemas.ts";
import { readJson } from "../../scripts/lib/files.ts";

const some = partOfTexts.parse(readJson("data/texts/ber.json"));
const french = textFile.parse(readJson("data/texts/fr.json"));

test("Tamazight only has words that the pages use, with the same places for numbers and names", () => {
  for (const [part, words] of Object.entries(some))
    for (const [key, word] of Object.entries(words)) {
      const other = french[part as keyof typeof some][key];
      expect(other, `${part}.${key}`).toBeDefined();
      const places = (one: string) => (one.match(/\{\w+\}/g) ?? []).sort();
      expect(places(word), `${part}.${key}`).toEqual(places(other!));
    }
});
