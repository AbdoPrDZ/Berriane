import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkData } from "../../scripts/lib/data.ts";
import { root } from "../support/town.ts";

let copy: string;
beforeEach(() => {
  copy = mkdtempSync(join(tmpdir(), "data-"));
  cpSync(join(root, "data"), join(copy, "data"), { recursive: true });
  mkdirSync(join(copy, "ui/public/assets"), { recursive: true });
  for (const file of readdirSync(join(root, "ui/public/assets")))
    if (file.endsWith(".json"))
      cpSync(join(root, "ui/public/assets", file), join(copy, "ui/public/assets", file));
});
afterEach(() => rmSync(copy, { recursive: true }));

interface Database {
  landmarks: {
    id: string;
    position: { lat: number; lon: number };
    history: { source: string }[];
  }[];
}
const change = (edit: (data: Database) => void) => {
  const file = join(copy, "data/landmarks.json");
  const data = JSON.parse(readFileSync(file, "utf8")) as Database;
  edit(data);
  writeFileSync(file, JSON.stringify(data));
};

describe("the data check", () => {
  it("accepts the data as it is", () => {
    expect(checkData(root).problems).toEqual([]);
    expect(checkData(copy).problems).toEqual([]);
  });

  it("finds two landmarks with one id", () => {
    change(({ landmarks }) => (landmarks[1]!.id = landmarks[0]!.id));
    expect(checkData(copy).problems).toContain("Two landmarks have the id ksar");
  });

  it("finds a source that nobody lists", () => {
    change(({ landmarks }) => (landmarks[1]!.history[0]!.source = "hearsay"));
    expect(checkData(copy).problems).toEqual([
      "old-minaret names the source hearsay, which is not listed",
    ]);
  });

  it("finds a landmark outside the town", () => {
    change(({ landmarks }) => (landmarks[1]!.position.lat = 32.49));
    expect(checkData(copy).problems).toEqual(["old-minaret lies outside the town"]);
  });

  it("finds an outline of a building that nobody tells about", () => {
    const file = join(copy, "data/outlines.json");
    const data = JSON.parse(readFileSync(file, "utf8")) as { total: number };
    data.total++;
    writeFileSync(file, JSON.stringify(data));
    expect(checkData(copy).problems).toEqual([
      "data/outlines.json does not tell what became of each outline once",
    ]);
  });
});

// Needs the collected maps, which a clean copy does not have.
it.runIf(existsSync(join(root, "assets/download/terrain")))(
  "makes the same files every time",
  { timeout: 120_000 },
  () => {
    const run = spawnSync(process.execPath, ["scripts/geo.ts"], {
      cwd: root,
      env: { ...process.env, BERRIANE_OUT: copy },
      encoding: "utf8",
    });
    expect(run.stderr).toBe("");
    const made = readdirSync(join(copy, "ui/public/assets")).filter((file) =>
      /\.(bin|json)$/.test(file),
    );
    expect(made.length).toBeGreaterThan(1);
    for (const file of ["data/outlines.json", ...made.map((one) => `ui/public/assets/${one}`)])
      expect(readFileSync(join(copy, file)).equals(readFileSync(join(root, file))), file).toBe(
        true,
      );
  },
);
