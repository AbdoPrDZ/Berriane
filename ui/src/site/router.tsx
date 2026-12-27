// Goes from page to page without loading anew. There is one HTML file for all of them, and each page is a program of its own that comes
// when it is needed. The web server gives that file for every address it does not know.

import {
  createElement,
  type ComponentProps,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { create } from "zustand";
import { fromRoot } from "../data/root.ts";
import { isCalm } from "../store/settings.ts";

type Shown = ComponentType;
const LOAD = {
  "": () => import("./pages/Home.tsx").then((all) => all.Home),
  contribute: () => import("./pages/Contribute.tsx").then((all) => all.Contribute),
  guide: () => import("./pages/Reading.tsx").then((all) => all.Guide),
  faq: () => import("./pages/Reading.tsx").then((all) => all.Faq),
  about: () => import("./pages/Reading.tsx").then((all) => all.About),
  contact: () => import("./pages/Contact.tsx").then((all) => all.Contact),
  account: () => import("./pages/Account.tsx").then((all) => all.Account),
  dashboard: () => import("./pages/Dashboard.tsx").then((all) => all.Dashboard),
} satisfies Record<string, () => Promise<Shown>>;
export type Page = keyof typeof LOAD;

export const addressOf = (page: Page, hash = "") =>
  fromRoot((page && `${page}/`) + (hash && `#${hash}`)).href;

/** Which page an address means. Nothing when it is not one of ours, like the town. */
function pageOf(address: string): Page | undefined {
  const root = fromRoot("").pathname;
  const { origin, pathname } = new URL(address, location.href);
  if (origin !== location.origin || !pathname.startsWith(root)) return undefined;
  const page = pathname.slice(root.length).replace(/\/?(index\.html)?$/, "");
  return page in LOAD ? (page as Page) : undefined;
}

interface Route {
  page: Page;
  hash: string;
  /** The page itself, as soon as its program is there. */
  view: ReactNode;
  /** Somebody is on the way to another page. */
  leaves: boolean;
  /** How many things are being loaded. The line at the top shows it. */
  loading: number;
}
const readHash = () => decodeURIComponent(location.hash.slice(1));
export const useRoute = create<Route>(() => ({
  page: pageOf(location.href) ?? "",
  hash: readHash(),
  view: undefined,
  leaves: false,
  loading: 0,
}));

/** Lets the line at the top run while something loads. */
export async function whileLoading<Found>(work: Promise<Found>): Promise<Found> {
  useRoute.setState(({ loading }) => ({ loading: loading + 1 }));
  try {
    return await work;
  } finally {
    useRoute.setState(({ loading }) => ({ loading: loading - 1 }));
  }
}

/** Changes what is seen, with a short movement where the browser knows how. */
function change(what: () => void) {
  if (!("startViewTransition" in document) || isCalm() || document.hidden) return what();
  document.startViewTransition(() => flushSync(what));
}

/** Milliseconds that the loading sign stays at least. Shorter, it would only flicker. */
const SIGN = 560;
/** For a computer that asks for little movement: only a soft change from one to the other. */
const FADE = 220;
const wait = (time: number) => new Promise((done) => setTimeout(done, time));

let last = 0;
async function show(page: Page, hash: string, isFirst = false) {
  const own = ++last;
  if (!isFirst) useRoute.setState({ leaves: true });
  const [Shown] = await whileLoading(
    Promise.all([LOAD[page](), isFirst ? undefined : wait(isCalm() ? FADE : SIGN)]),
  );
  // Somebody went on in the meantime.
  if (own !== last) return;
  const view = createElement(Shown);
  const set = () => useRoute.setState({ page, hash, view, leaves: false });
  if (isFirst) return set();
  // The woven bands lie over it at this moment.
  flushSync(set);
  scrollTo({ top: 0, behavior: "instant" });
  // Whoever listens to the page or uses the keyboard begins at the new title.
  requestAnimationFrame(() => document.getElementById("title")?.focus({ preventScroll: true }));
}

/** Leaves for the town, which is a program of its own. The woven bands close before, so nothing flashes. */
export function enterTown(address: string) {
  if (isCalm()) return location.assign(address);
  useRoute.setState({ leaves: true });
  setTimeout(() => location.assign(address), SIGN);
}
// Whoever comes back with the button of the browser finds the page as it was, with closed bands.
addEventListener("pageshow", ({ persisted }) => persisted && useRoute.setState({ leaves: false }));

/** Goes to one of our pages. Everything else is loaded as usual. */
export function go(address: string, { replace = false } = {}) {
  const page = pageOf(address);
  const to = new URL(address, location.href);
  if (page === undefined) return location.assign(to);
  const before = useRoute.getState();
  history[replace ? "replaceState" : "pushState"](null, "", to);
  if (page === before.page && before.view) {
    change(() => useRoute.setState({ hash: readHash() }));
    return;
  }
  // A new version of the site can have other files. Then the page is loaded anew.
  show(page, readHash()).catch(() => location.reload());
}

export function begin(): Promise<void> {
  // An address that is none of ours leads home.
  if (pageOf(location.href) === undefined) history.replaceState(null, "", addressOf(""));
  addEventListener("popstate", () => {
    const page = pageOf(location.href) ?? "";
    if (page === useRoute.getState().page) change(() => useRoute.setState({ hash: readHash() }));
    else show(page, readHash()).catch(() => location.reload());
  });
  addEventListener("hashchange", () => useRoute.setState({ hash: readHash() }));
  return show(useRoute.getState().page, readHash(), true);
}

/** A link to one of our pages. With Ctrl, or the middle button, it opens as any other link. */
export function Link({ href, onClick, ...link }: { href: string } & ComponentProps<"a">) {
  const early = () => {
    const page = pageOf(href);
    // Begun a little before the click.
    if (page !== undefined) LOAD[page]().catch(() => {});
  };
  return (
    <a
      {...link}
      href={href}
      onPointerEnter={early}
      onFocus={early}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
        if (event.defaultPrevented || button || metaKey || ctrlKey || shiftKey || altKey) return;
        if (link.target) return;
        const isTown = href.startsWith(fromRoot("town/").href);
        if (!isTown && pageOf(href) === undefined) return;
        event.preventDefault();
        if (isTown) enterTown(href);
        else go(href);
      }}
    />
  );
}
