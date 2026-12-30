// The models that people gave, as the page of the town asks the server for them. The town never needs an answer: without one it has
// its ordinary houses.

import { create } from "zustand";
import type { NoPlace } from "../world/given/places.ts";
import type { Status } from "./contribution.ts";
import { awaitWith } from "./background.ts";
import type { Model, PublishedList, PublishedModel } from "./published.ts";
import { fromRoot } from "./root.ts";
import { ask, asFailed, type Problem } from "./server.ts";

/** A building whose shape somebody gave, near the visitor. */
export interface NearGiven {
  id: string;
  top: [number, number, number];
  credit: string;
}
interface GivenState {
  /** What gets a mark. */
  near: NearGiven[];
  /** A model that only its auditor sees. */
  preview:
    | { id: string; status: Status | undefined; ready: boolean; problem?: Problem | NoPlace }
    | undefined;
}
/** `/town/?preview=<contribution>`, from the dashboard. */
const asked = new URLSearchParams(location.search).get("preview") ?? undefined;
export const useGiven = create<GivenState>(() => ({
  near: [],
  preview: asked ? { id: asked, status: undefined, ready: false } : undefined,
}));
export const tellPreview = (more: Partial<NonNullable<GivenState["preview"]>>) =>
  useGiven.setState(({ preview }) => ({ preview: preview && { ...preview, ...more } }));

/** Longer than this the town does not wait before it works out its light. */
const PATIENCE = 5_000;

const addressed = (path: string, model: PublishedModel): Model => ({
  ...model,
  from: fromRoot(`api/${path}`).href,
});

async function askForModels(): Promise<Model[]> {
  const everybody = ask<PublishedList>("GET", "models", undefined, PATIENCE).then(
    ({ models }) => models.map((one) => addressed(`models/${one.id}`, one)),
    (): Model[] => [],
  );
  if (!asked) return everybody;
  const path = `contributions/${encodeURIComponent(asked)}/preview`;
  const own = await ask<{ model: PublishedModel; status: Status }>("GET", path).then(
    ({ model, status }) => {
      tellPreview({ status });
      return [addressed(path, model)];
    },
    (error: unknown): Model[] => {
      tellPreview({ problem: asFailed(error).problem });
      return [];
    },
  );
  // The first one stays where two meet: whoever looks at a model sees it, also where another one is published.
  return [...own, ...(await everybody)];
}

/** Asked for once, when the picture of the town begins. It never fails. */
export const givenModels: Promise<Model[]> = awaitWith(askForModels());
