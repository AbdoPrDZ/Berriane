import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkSources, listReferenceOnly, readIndex } from "../../scripts/lib/sources.ts";

const INDEX = `# Downloads

| File | Shows | Use |
|---|---|---|
| \`images/free.jpg\` | The market | May ship, with credit |
| \`images/secret.jpg\` | The mosque | **Reference only** |
| \`images/laghouat.jpg\` | Another town | Comparison only |
| \`maps/ring.json\` | Traced by eye | Replace with a checked outline |
| \`documents/one.html\`, \`two.html\` | Two pages | **Reference only** |
| \`images/album/\` | Many pictures | **Reference only** |
| \`satellite/ONLY_*\` | From above | **Reference only.** It may ship nowhere |
`;
const DOWNLOADS = [
  "images/free.jpg",
  "images/secret.jpg",
  "images/laghouat.jpg",
  "maps/ring.json",
  "documents/one.html",
  "documents/two.html",
  "images/album/بريان/1.jpg",
  "satellite/ONLY_town.png",
];

let root: string;
const folders = () => ({
  downloads: join(root, "download"),
  site: join(root, "ui/public"),
  build: join(root, "dist"),
  data: join(root, "data"),
});
const put = (path: string, content: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};
const record = (file: string, from: string[] = []) => ({
  file,
  title: "A file",
  credits: [{ author: "Somebody", source: "https://example.org", licence: "CC BY 4.0" }],
  from,
});
const records = (...files: object[]) =>
  put("data/assets.json", JSON.stringify({ about: "Test", files }));
const update = async () => {
  const { list, problems } = await listReferenceOnly(folders().downloads);
  put("data/reference-only.json", JSON.stringify(list));
  return problems;
};
const problems = async () => (await checkSources(folders())).problems;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "sources-"));
  put("download/INDEX.md", INDEX);
  for (const path of DOWNLOADS) put(`download/${path}`, `content of ${path}`);
  put("ui/public/icon.svg", "<svg/>");
  put("dist/index.html", "<html>");
  records();
  await update();
});
afterEach(() => rmSync(root, { recursive: true }));

describe("the index", () => {
  it("lets only a download ship whose line says so", async () => {
    const { list } = await listReferenceOnly(folders().downloads);
    expect(list.files.map(({ path }) => path).sort()).toEqual(
      DOWNLOADS.filter((path) => path !== "images/free.jpg").sort(),
    );
  });

  it("reads the last cell, also when a title has a line in it", () => {
    expect(readIndex("| `videos/a.mp4` | May ship | to Ghardaia | Reference only |")).toMatchObject(
      [{ path: "videos/a.mp4", mayShip: false }],
    );
  });

  it("does not accept a download without a line", async () => {
    put("download/images/new.jpg", "new");
    expect(await update()).toEqual(["assets/download/images/new.jpg has no line in INDEX.md"]);
    expect(await problems()).toContain("assets/download/images/new.jpg has no line in INDEX.md");
  });
});

for (const collected of [true, false])
  describe(collected ? "with the downloads" : "without the downloads", () => {
    beforeEach(() => {
      if (!collected) rmSync(folders().downloads, { recursive: true });
    });

    it("accepts a project that is in order", async () => {
      put("ui/public/assets/market.webp", "small market");
      records(record("market.webp", ["images/free.jpg"]));
      expect(await problems()).toEqual([]);
    });

    it("finds a reference picture in public/, under another name", async () => {
      put("ui/public/textures/wall.jpg", "content of images/secret.jpg");
      expect(await problems()).toEqual([
        "ui/public/textures/wall.jpg is assets/download/images/secret.jpg, which may not be published",
      ]);
    });

    it("finds a picture of another town in the build", async () => {
      put("dist/app/wall-x1.jpg", "content of images/laghouat.jpg");
      expect(await problems()).toEqual([
        "dist/app/wall-x1.jpg is assets/download/images/laghouat.jpg, which may not be published",
      ]);
    });

    it("finds a file without a record, and a record without a file", async () => {
      put("ui/public/assets/unknown.bin", "?");
      records(record("gone.bin"));
      expect(await problems()).toEqual([
        "data/assets.json names gone.bin, which does not exist",
        "ui/public/assets/unknown.bin has no record in data/assets.json",
      ]);
    });

    it("finds a changed copy of a reference picture by its record", async () => {
      put("ui/public/assets/wall.webp", "small secret");
      records(record("wall.webp", ["images/secret.jpg"]));
      expect(await problems()).toEqual([
        "ui/public/assets/wall.webp is made from images/secret.jpg, which may not be published",
      ]);
    });
  });

it("finds a list that does not fit the downloads any more", async () => {
  put("download/images/album/2.jpg", "one more");
  expect(await problems()).toEqual([expect.stringContaining("does not fit the downloads")]);
});

it("finds a record that names a download which does not exist", async () => {
  put("ui/public/assets/a.bin", "a");
  records(record("a.bin", ["images/fre.jpg"]));
  expect(await problems()).toEqual([
    "ui/public/assets/a.bin is made from images/fre.jpg, which is not a download",
  ]);
});

it("says so when there is no build", async () => {
  rmSync(folders().build, { recursive: true });
  const { problems, notes } = await checkSources(folders());
  expect(problems).toEqual([]);
  expect(notes).toEqual(["dist/ does not exist, so it was not checked"]);
});
