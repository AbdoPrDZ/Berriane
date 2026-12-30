// Models of ordinary buildings in the town: looking at one before, putting it in, taking it out, and what everybody gets.

import { heightOf, packGiven, type Shape } from "../ui/src/core/given.ts";
import type { Me } from "../ui/src/data/account.ts";
import {
  mayPublish,
  type Building,
  type ForTeam,
  type Status,
} from "../ui/src/data/contribution.ts";
import {
  FORMS,
  MOST_TRIANGLES,
  type FormOf,
  type PublishedModel,
} from "../ui/src/data/published.ts";
import { readShape } from "../ui/src/data/shape.ts";
import { simpler } from "../ui/src/data/simpler.ts";
import { oneForTeam } from "./contributions.ts";
import { LOCKS, type Database, type Transaction } from "./database.ts";
import { modelFile, type Store } from "./files.ts";
import { zip } from "./pack.ts";
import { Refused } from "./refusal.ts";

interface Row {
  id: string;
  kind: string;
  status: Status;
  landmark: string | null;
  x: number | null;
  z: number | null;
  buildings: Building[];
  credit: string;
  file: string | null;
  packed: boolean;
  triangles: number;
}
type Point = [number, number];
type About = Pick<PublishedModel, "triangles" | "high">;
interface Made {
  forms: Record<FormOf, Buffer>;
  about: About;
}

const find = async (sql: Database | Transaction, id: string) => {
  const [row] = await sql<Row[]>`select contributions.*, files.id as file, files.packed,
      (files.about -> 'model' ->> 'triangles')::int as triangles
    from contributions left join files on files.contribution = contributions.id
    where contributions.id = ${id} limit 1`;
  if (!row) throw new Refused("missing");
  return row;
};
const placesOf = ({ buildings, x, z }: Pick<Row, "buildings" | "x" | "z">): Point[] =>
  buildings.length ? buildings.map(({ at }) => at) : [[x!, z!]];

/** What can never be published. A landmark needs sources and marks for what is uncertain, so a developer builds it in. */
function check(row: Row): asserts row is Row & { file: string; x: number; z: number } {
  if (row.kind !== "model" || row.file === null || row.x === null) throw new Refused("missing");
  if (row.landmark !== null || row.buildings.some(({ landmark }) => landmark !== null))
    throw new Refused("landmark");
  // Known from the check when it was sent, so a heavy file is not even opened.
  if (row.triangles > MOST_TRIANGLES.fine) throw new Refused("heavy");
}

/** The last one that was looked at. The town asks for its forms one after the other. */
let last: { file: string; made: Promise<Made> } | undefined;
function make(store: Store, row: Row & { file: string; x: number; z: number }): Promise<Made> {
  if (last?.file === row.file) return last.made;
  const made = modelFile(store, { id: row.file, packed: row.packed }).then(async (bytes) => {
    let whole: Shape;
    try {
      whole = readShape(bytes);
    } catch {
      // It promises more than it holds.
      throw new Refused("file");
    }
    const shapes = {
      fine: whole,
      middle: simpler(whole, MOST_TRIANGLES.middle),
      far: simpler(whole, MOST_TRIANGLES.far),
    };
    const at: Point = [row.x, row.z];
    const pack = (form: FormOf) => zip(packGiven([{ id: form, at, ...shapes[form] }]));
    const [fine, middle, far] = await Promise.all(FORMS.map(pack));
    const count = (form: FormOf) => shapes[form].index.length / 3;
    return {
      forms: { fine: fine!, middle: middle!, far: far! },
      about: {
        triangles: { fine: count("fine"), middle: count("middle"), far: count("far") },
        high: Math.round(heightOf(whole) * 100) / 100,
      },
    };
  });
  last = { file: row.file, made };
  made.catch(() => {
    if (last?.made === made) last = undefined;
  });
  return made;
}

const mustPublish = (me: Me) => {
  if (!mayPublish(me.role)) throw new Refused("forbidden");
};

/** The model as the town would show it. */
export async function preview(
  sql: Database,
  store: Store,
  me: Me,
  id: string,
): Promise<{ model: PublishedModel; status: Status; forms: Made["forms"] }> {
  mustPublish(me);
  const row = await find(sql, id);
  check(row);
  const { forms, about } = await make(store, row);
  const model = {
    id,
    at: [row.x, row.z] as Point,
    buildings: placesOf(row),
    credit: row.credit,
    ...about,
  };
  return { model, status: row.status, forms };
}

export async function publish(
  sql: Database,
  store: Store,
  me: Me,
  id: string,
  from: Status,
): Promise<ForTeam> {
  mustPublish(me);
  const found = await find(sql, id);
  check(found);
  const { forms, about } = await make(store, found);
  return sql.begin(async (tx) => {
    // Two people could publish two models for one building in the same moment.
    await tx`select pg_advisory_xact_lock(${LOCKS.published})`;
    await tx`select 1 from contributions where id = ${id} for update`;
    const row = await find(tx, id);
    check(row);
    if (row.status !== from || row.status === "built") throw new Refused("changed");
    const others = await tx<Row[]>`select contributions.buildings, contributions.x, contributions.z
      from published join contributions on contributions.id = published.contribution`;
    const taken = new Set(others.flatMap(placesOf).map(String));
    if (placesOf(row).some((at) => taken.has(String(at)))) throw new Refused("occupied");
    await tx`insert into published (contribution, file, fine, middle, far, about, who)
      values (${id}, ${row.file}, ${forms.fine}, ${forms.middle}, ${forms.far},
        ${tx.json(about)}, ${me.id})`;
    await tx`update contributions set status = 'built', sort = 'town' where id = ${id}`;
    await tx`insert into events (who, what, contribution)
      values (${me.id}, 'contribution-published', ${id})`;
    return oneForTeam(tx, id);
  });
}

export async function unpublish(sql: Database, me: Me, id: string): Promise<ForTeam> {
  mustPublish(me);
  return sql.begin(async (tx) => {
    await tx`select 1 from contributions where id = ${id} for update`;
    if (!(await takeOut(tx, me.id, id))) throw new Refused("changed");
    return oneForTeam(tx, id);
  });
}
/** Says whether it stood in the town. */
export async function takeOut(tx: Transaction, by: string, id: string): Promise<boolean> {
  const [gone] = await tx`delete from published where contribution = ${id} returning id`;
  if (!gone) return false;
  await tx`update contributions set status = 'accepted' where id = ${id}`;
  await tx`insert into events (who, what, contribution)
    values (${by}, 'contribution-unpublished', ${id})`;
  return true;
}

export async function listPublished(sql: Database): Promise<PublishedModel[]> {
  const rows = await sql<(Row & { about: About })[]>`
    select published.id, published.about, contributions.buildings, contributions.x,
      contributions.z, contributions.credit
    from published join contributions on contributions.id = published.contribution
    order by published.created_at, published.id`;
  return rows.map((row) => ({
    id: row.id,
    at: [row.x!, row.z!],
    buildings: placesOf(row),
    credit: row.credit,
    ...row.about,
  }));
}
export async function publishedForm(sql: Database, id: string, form: FormOf): Promise<Buffer> {
  const [row] = await sql<{ shape: Buffer }[]>`select ${sql(form)} as shape from published
    where id = ${id}`;
  if (!row) throw new Refused("missing");
  return row.shape;
}
