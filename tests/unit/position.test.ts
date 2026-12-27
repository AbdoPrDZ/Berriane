import { expect, test } from "vitest";
import { positionIn, shortLink } from "../../ui/src/data/position.ts";
import { followLink } from "../../server/position.ts";

const MINARET = { lat: 32.83122, lon: 3.76574 };

test("numbers and links of maps give a position", () => {
  for (const text of [
    "32.83122, 3.76574",
    " 32.83122 3.76574 ",
    "(32.83122; 3.76574)",
    "٣٢٫٨٣١٢٢، ٣٫٧٦٥٧٤",
    "https://www.google.com/maps?q=32.83122,3.76574",
    "https://www.google.com/maps/search/?api=1&query=32.83122%2C3.76574",
    "https://www.google.com/maps/@32.83122,3.76574,17z",
    "https://maps.google.com/?ll=32.83122,3.76574&z=16",
    "https://www.google.com/maps/search/32.83122,+3.76574?entry=tts",
    // The place itself counts, and not the middle of the picture.
    "https://www.google.com/maps/place/Mosqu%C3%A9e/@32.9,3.9,17z/data=!3m1!4b1!4m6!3m5!8m2!3d32.83122!4d3.76574!16s",
    "https://www.openstreetmap.org/?mlat=32.83122&mlon=3.76574#map=18/32.9/3.9",
    "https://www.openstreetmap.org/#map=18/32.83122/3.76574",
    "geo:32.83122,3.76574?z=18",
  ])
    expect(positionIn(text), text).toEqual(MINARET);
  const { lat, lon } = positionIn("32°49'52.4\"N 3°45'56.7\"E")!;
  expect(lat).toBeCloseTo(32.83122, 4);
  expect(lon).toBeCloseTo(3.76575, 4);
});

test("everything else gives none", () => {
  for (const text of [
    "",
    "Berriane",
    "32.8",
    "https://maps.app.goo.gl/AbCdEf123",
    "95, 200",
    "1 2 3",
  ])
    expect(positionIn(text), text).toBeUndefined();
});

test("a short link is followed, but only to Google", async () => {
  expect(shortLink("Look: https://maps.app.goo.gl/AbC-1_2?g_st=ic")?.href).toBe(
    "https://maps.app.goo.gl/AbC-1_2",
  );
  expect(shortLink("https://evil.example/maps.app.goo.gl/x")).toBeUndefined();
  const asked: string[] = [];
  const leads = (to: Record<string, string>) =>
    ((address: URL) => {
      asked.push(address.href);
      const location = to[address.href];
      return Promise.resolve(new Response(null, { headers: location ? { location } : {} }));
    }) as unknown as typeof fetch;
  const link = "https://maps.app.goo.gl/abc";
  const long = "https://www.google.com/maps/place/x/data=!3d32.83122!4d3.76574";
  expect(await followLink(link, leads({ [link]: long }))).toEqual(MINARET);
  // Google first asks about its cookies in some countries.
  const consent = `https://consent.google.com/m?continue=${encodeURIComponent(long)}`;
  expect(await followLink(link, leads({ [link]: consent }))).toEqual(MINARET);
  asked.length = 0;
  for (const inside of [
    "http://postgres:5432/",
    "https://127.0.0.1/",
    "https://google.com.evil.example/",
  ])
    await expect(followLink(link, leads({ [link]: inside }))).rejects.toThrow("position");
  expect(asked).toEqual([link, link, link]);
  await expect(followLink("https://evil.example/", leads({}))).rejects.toThrow("position");
});
