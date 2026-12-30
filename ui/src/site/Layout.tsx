import { useEffect, useState, type ReactNode } from "react";
import { fromRoot } from "../data/root.ts";
import { ask } from "../data/server.ts";
import { signedOut, useAccount } from "../store/account.ts";
import { LANGUAGES, SHORT, type Language } from "../store/languages.ts";
import { useCalm, useSettings } from "../store/settings.ts";
import { useAllTexts, useWords } from "../store/texts.ts";
import { Icon } from "../ui/icons.tsx";
import { Bone, Button, ButtonLink, Card, classes } from "./kit/basics.tsx";
import { Dialog, isSure, Questions, useClose } from "./kit/Dialog.tsx";
import { Face } from "./kit/Face.tsx";
import { Logo } from "./kit/Logo.tsx";
import { useTask } from "./kit/tasks.tsx";
import { tell, Toasts } from "./kit/Toasts.tsx";
import { addressOf, Link, useRoute, type Page } from "./router.tsx";

const PAGES = ["contribute", "guide", "faq", "about", "contact"] as const satisfies readonly Page[];

/** As wide as the screen, with a little air at the sides. */
const WIDE = "mx-auto w-full max-w-[110rem] px-4 sm:px-6 lg:px-10";

/** What stays while the pages change: the bar at the top, notices, questions, the end of the page. */
export function Layout() {
  const { town } = useWords();
  const { site } = useAllTexts();
  const calm = useCalm();
  const change = useSettings((settings) => settings.change);
  useEffect(() => {
    document.documentElement.dataset.calm = calm ? "yes" : "no";
  }, [calm]);
  const view = useRoute((route) => route.view);
  const leaves = useRoute((route) => route.leaves);
  return (
    <div className="flex min-h-dvh flex-col">
      <Line />
      <header className="site-top sticky top-0 z-20 mb-8 bg-ink pt-2.5 text-wool shadow-lift">
        <div className={classes(WIDE, "flex items-center gap-2 sm:gap-3")}>
          <Link href={addressOf("")} className="me-auto font-names text-wool no-underline">
            <Logo name={town} />
          </Link>
          <Menu />
          <Languages short className="max-sm:hidden" />
          <Me />
          <SmallMenu />
        </div>
        <div aria-hidden className="woven mt-2.5 h-[31px]" />
      </header>
      <div className={classes(WIDE, "flex-1")}>
        <div
          aria-busy={leaves}
          className={classes(
            "fade transition-opacity duration-200",
            leaves && "pointer-events-none opacity-0",
          )}
        >
          {view ?? <Waiting />}
        </div>
      </div>
      <Weaving />
      <footer className="mt-10 bg-ink pb-6 text-center text-sm text-wool">
        <div aria-hidden className="woven mb-5 h-[31px]" />
        <p>{site.footer}</p>
        <label className="mt-3 inline-flex min-h-11 items-center gap-2.5 px-3">
          <input
            type="checkbox"
            checked={!calm}
            onChange={(event) => change({ calm: !event.target.checked })}
            className="size-5 accent-ochre"
          />
          {site.movement}
        </label>
      </footer>
      <Toasts />
      <Questions />
    </div>
  );
}

/** Going to another page: woven bands close over the old one, and open on the new one. */
function Weaving() {
  const { asking } = useAllTexts().account;
  const leaves = useRoute((route) => route.leaves);
  return (
    <div className="pointer-events-none fixed inset-0 z-40 grid grid-rows-7 overflow-hidden">
      {Array.from({ length: 7 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          style={{ transitionDelay: `${(leaves ? i : 6 - i) * 28}ms` }}
          className={classes(
            "curtain transition-transform duration-[380ms] ease-weave",
            // It comes from one side and goes on to the other.
            leaves
              ? classes("scale-x-100", i % 2 ? "origin-left" : "origin-right")
              : classes("scale-x-0", i % 2 ? "origin-right" : "origin-left"),
          )}
        />
      ))}
      <span role="status" className="sr-only">
        {leaves && asking}
      </span>
    </div>
  );
}

/** Runs along the upper edge while something loads. */
function Line() {
  const isLoading = useRoute((route) => route.loading > 0);
  return (
    <div
      aria-hidden
      className={classes(
        "fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-brick/15 transition-opacity duration-300",
        // What is quick needs no sign.
        isLoading ? "opacity-100 delay-150" : "opacity-0",
      )}
    >
      <span className="block h-full w-1/3 animate-run rounded-full bg-brick" />
    </div>
  );
}

function useNames() {
  const { site, contribute } = useAllTexts();
  return { ...site, contribute: contribute.title };
}

function Menu() {
  const names = useNames();
  const page = useRoute((route) => route.page);
  return (
    <nav aria-label={names.menu} className="flex max-lg:hidden">
      <Link href={fromRoot("town/").href} className={MENU}>
        {names.theTown}
      </Link>
      {PAGES.map((one) => (
        <Link
          key={one}
          href={addressOf(one)}
          aria-current={one === page ? "page" : undefined}
          className={MENU}
        >
          {names[one]}
        </Link>
      ))}
    </nav>
  );
}
const MENU =
  "relative rounded-field px-2.5 py-2 text-wool no-underline transition hover:bg-white/12 after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:bg-ochre after:transition-transform aria-[current=page]:font-semibold aria-[current=page]:after:scale-x-100";

function Languages({ className, short = false }: { className?: string; short?: boolean }) {
  const { language: label } = useWords();
  const { language, change } = useSettings();
  return (
    <div
      className={classes(
        "languages flex gap-0.5 rounded-field bg-[#453b37] p-1 text-wool",
        className,
      )}
      role="group"
      aria-label={label}
    >
      {(Object.keys(LANGUAGES) as Language[]).map((one) => (
        <button
          key={one}
          type="button"
          lang={one}
          // Whoever speaks to the computer says what they see.
          aria-label={short ? `${SHORT[one]} ${LANGUAGES[one]}` : undefined}
          title={LANGUAGES[one]}
          aria-pressed={one === language}
          onClick={() => change({ language: one })}
          className="min-h-9 rounded-[0.45rem] px-2.5 transition hover:bg-white/15 aria-pressed:bg-wool aria-pressed:text-ink"
        >
          {(short ? SHORT : LANGUAGES)[one]}
        </button>
      ))}
    </div>
  );
}

/** On a small screen the menu is a dialog. */
function SmallMenu() {
  const { menu } = useAllTexts().site;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={menu}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid size-11 place-items-center rounded-field bg-white/12 text-wool transition hover:bg-white/20 active:scale-95 lg:hidden"
      >
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
          <path
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            d="M4 7h16M4 12h16M4 17h16"
          />
        </svg>
      </button>
      {open && (
        <Dialog title={menu} size="small" onClose={() => setOpen(false)}>
          <MenuList />
        </Dialog>
      )}
    </>
  );
}

function MenuList() {
  const names = useNames();
  const page = useRoute((route) => route.page);
  const close = useClose();
  const row =
    "flex min-h-12 items-center rounded-field px-3 text-lg text-ink no-underline transition hover:bg-sand aria-[current=page]:bg-sand aria-[current=page]:font-semibold";
  return (
    <>
      <nav aria-label={names.menu} className="grid gap-1">
        <Link
          href={addressOf("")}
          aria-current={page === "" ? "page" : undefined}
          className={row}
          onClick={close}
        >
          {names.home}
        </Link>
        <Link href={fromRoot("town/").href} className={row}>
          {names.theTown}
        </Link>
        {PAGES.map((one) => (
          <Link
            key={one}
            href={addressOf(one)}
            aria-current={one === page ? "page" : undefined}
            className={row}
            onClick={close}
          >
            {names[one]}
          </Link>
        ))}
      </nav>
      <Languages className="mt-4 justify-center sm:hidden" />
    </>
  );
}

/** On a telephone the bar at the top only has room for a sign. Its words are still there for a screen reader. */
const SMALL = "max-sm:size-11 max-sm:px-0";
const Sign = ({ icon, children }: { icon: "account" | "leave"; children: string }) => (
  <>
    <span className="sm:hidden [&_svg]:size-6 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.9]">
      <Icon name={icon} />
    </span>
    <span className="max-sm:sr-only">{children}</span>
  </>
);

/** Signing in, or the way to the dashboard and out again. */
function Me() {
  const { account: words, ui } = useAllTexts();
  const { state, me } = useAccount();
  const page = useRoute((route) => route.page);
  const { busy, run } = useTask({ loud: true });
  if (!me)
    return (
      <ButtonLink look="light" href={addressOf("account")} className={SMALL}>
        <Sign icon="account">{state === "out" ? words.signIn : ui.account}</Sign>
      </ButtonLink>
    );
  if (page !== "dashboard")
    return (
      <ButtonLink look="light" href={addressOf("dashboard")} className={SMALL}>
        {me.face ? (
          <>
            <Face name={me.name} face={me.face} className="size-7 text-base" />
            <span className="max-sm:sr-only">{words.dashboard}</span>
          </>
        ) : (
          <Sign icon="account">{words.dashboard}</Sign>
        )}
      </ButtonLink>
    );
  return (
    <Button
      look="light"
      className={SMALL}
      busy={busy}
      onClick={() =>
        void (async () => {
          if (!(await isSure({ title: words.leaveNow, sure: words.signOut }))) return;
          await run(async () => {
            await ask("DELETE", "session");
            signedOut();
            tell(words.goodbye);
          });
        })()
      }
    >
      {!busy && <Sign icon="leave">{words.signOut}</Sign>}
    </Button>
  );
}

/** The shape of a page, until its program is there. */
export function Waiting() {
  const { asking } = useAllTexts().account;
  return (
    <main role="status" className="grid gap-5">
      <span className="sr-only">{asking}</span>
      <Bone className="h-10 w-3/5 max-w-sm" />
      <Card className="grid gap-3">
        <Bone className="h-5 w-4/5" />
        <Bone className="h-5 w-3/5" />
        <Bone className="h-40" />
      </Card>
    </main>
  );
}

/** The title of what is seen. It also stands on the tab of the browser. */
export function Heading({ children }: { children: string }) {
  const { town } = useWords();
  useEffect(() => {
    document.title = `${children} · ${town}`;
  }, [children, town]);
  return (
    <h1 id="title" tabIndex={-1} className="mb-4 text-3xl sm:text-4xl">
      {children}
    </h1>
  );
}

export const Main = ({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) => (
  <main className={classes("pb-12", narrow && "mx-auto w-full max-w-3xl")}>{children}</main>
);
