import { useEffect, useRef, useState, type ReactNode } from "react";
import { fileAddress, loadFacts } from "../../data/load.ts";
import { fromRoot } from "../../data/root.ts";
import type { Landmark } from "../../data/schemas.ts";
import { TIFINAGH } from "../../store/languages.ts";
import { useCalm, useSettings } from "../../store/settings.ts";
import { useAllTexts, useTexts, useWords } from "../../store/texts.ts";
import { hasWebGL2 } from "../../ui/webgl.ts";
import { Button, ButtonLink, classes } from "../kit/basics.tsx";
import { addressOf } from "../router.tsx";
import { useSeen, Words } from "./motion.tsx";
import type { Pin, Shown } from "./scene.ts";

/** Height of the bar at the top, with its border. */
const BAR = "95px";
/** Landmarks that are named in the air, and between which parts of the flight. */
const NAMED: Record<string, [number, number]> = {
  "old-minaret": [0.6, 2.4],
  "barbora-mosque": [1.5, 2.5],
  "old-souk": [0.6, 1.5],
  "sidi-smahi-mosque": [0.7, 2.4],
  "wedding-hall": [1.6, 2.5],
};

/**
 * The beginning of the home page: the real town in 3D, from the morning into the night. The scroll bar leads the camera and the day. Until
 * it is there, and where it cannot be drawn, a picture of the town stands in its place.
 */
export function Flight() {
  const { town } = useWords();
  const { site, contribute } = useAllTexts();
  const language = useTexts((texts) => texts.language!);
  const frame = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const calm = useCalm();
  const change = useSettings((settings) => settings.change);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [there, setThere] = useState(false);
  const [begun, setBegun] = useState(false);

  useEffect(() => {
    // The first words come up as soon as the page stands.
    const start = requestAnimationFrame(() => setBegun(true));
    return () => cancelAnimationFrame(start);
  }, []);
  useEffect(() => {
    // Whoever wants no movement gets the picture.
    if (calm || !hasWebGL2()) return;
    loadFacts().then(
      (facts) => setLandmarks(facts.landmarks.filter(({ id, at }) => at && id in NAMED)),
      (error: unknown) => console.warn(error),
    );
  }, [calm]);
  useEffect(() => {
    if (calm || landmarks.length === 0) return;
    const away = new AbortController();
    const { signal } = away;
    let shown: Shown | undefined;
    let seen = true;
    const page = frame.current!;
    const follow = () => {
      const { top, height } = page.getBoundingClientRect();
      const share = Math.min(1, Math.max(0, -top / (height - innerHeight)));
      shown?.scroll(share * 3);
      line.current!.style.transform = `scaleY(${share})`;
    };
    const run = () => shown?.run(seen && !document.hidden);
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry!.isIntersecting;
      run();
    });
    watch.observe(page);
    // First everything that can be read. Three.js comes behind it.
    const start = setTimeout(() => {
      import("./scene.ts")
        .then(({ showTown }) => {
          if (signal.aborted) return undefined;
          const all = [...pins.current!.children].map((one, i): Pin => {
            const { id, at } = landmarks[i]!;
            const [from, until] = NAMED[id]!;
            return { page: one as HTMLElement, at: at!, from, until };
          });
          return showTown(canvas.current!, all, () => signal.aborted || setThere(true));
        })
        .then((one) => {
          if (!one) return;
          if (signal.aborted) return one.close();
          shown = one;
          follow();
          run();
        })
        // The picture stays.
        .catch((error: unknown) => console.warn(error));
    }, 60);
    addEventListener("scroll", follow, { signal, passive: true });
    addEventListener("resize", follow, { signal });
    document.addEventListener("visibilitychange", run, { signal });
    addEventListener(
      "pointermove",
      ({ clientX, clientY, pointerType }) => {
        if (pointerType === "mouse")
          shown?.lean((clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1);
      },
      { signal, passive: true },
    );
    return () => {
      clearTimeout(start);
      away.abort();
      watch.disconnect();
      shown?.close();
      setThere(false);
    };
  }, [landmarks, calm]);

  return (
    // Over the whole width of the window, and right under the bar.
    <section
      ref={frame}
      className="relative mx-[calc(50%-50vw)] -mt-8 w-screen overflow-x-clip text-wool"
    >
      <div
        className="sticky overflow-hidden bg-ink"
        style={{ top: BAR, height: `calc(100dvh - ${BAR})` }}
      >
        <img
          src={fileAddress("hero.webp")}
          width={1600}
          height={900}
          alt={site.picture}
          fetchPriority="high"
          className={classes(
            "absolute inset-0 size-full object-cover transition-opacity duration-1000",
            there && "opacity-0",
          )}
        />
        <canvas
          ref={canvas}
          aria-hidden
          className={classes(
            "pointer-events-none absolute inset-0 size-full transition-opacity duration-1000",
            !there && "opacity-0",
          )}
        />
        <div ref={pins} aria-hidden className="pointer-events-none absolute inset-0">
          {landmarks.map(({ id, name }) => (
            <div key={id} className="absolute top-0 left-0 opacity-0">
              <div className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center">
                <span className="rounded-full bg-ink/75 px-3 py-1 text-sm font-semibold whitespace-nowrap backdrop-blur-sm sm:text-base">
                  {name[language]}
                </span>
                <span className="h-9 w-px bg-wool/80" />
                <span className="size-2 rounded-full bg-ochre ring-4 ring-ochre/30" />
              </div>
            </div>
          ))}
        </div>
        {/* Dark enough below for white letters, at any time of the day. */}
        <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 via-30% to-transparent to-70%" />
        <span
          aria-hidden
          className="absolute inset-y-10 end-5 w-0.5 overflow-hidden rounded-full bg-wool/25 max-md:hidden"
        >
          <span ref={line} className="block size-full origin-top scale-y-0 bg-ochre" />
        </span>
      </div>
      <div className="relative" style={{ marginTop: `calc(-100dvh + ${BAR})` }}>
        <Stop>
          {() => (
            <>
              <h1
                id="title"
                tabIndex={-1}
                className="font-names text-[clamp(3.6rem,min(14vw,31dvh),13rem)] leading-[0.95] font-semibold tracking-tight"
              >
                <Words text={town} seen={begun} />
              </h1>
              {/* The name in Tifinagh, and the official one, which stands on maps. */}
              <p
                aria-hidden
                dir="ltr"
                className="mt-3 flex w-fit flex-wrap rtl:mt-7 lg:rtl:mt-11 items-center gap-x-4 text-xl font-semibold text-[#f0b453] sm:text-3xl"
              >
                <span lang="ber" className="font-tifinagh">
                  {TIFINAGH}
                </span>
                <span className="text-base text-wool sm:text-xl">Berriane · بريان</span>
              </p>
              <div className="mt-4 grid items-end gap-6 lg:grid-cols-[1fr_auto]">
                <p className="max-w-3xl text-2xl font-semibold sm:text-4xl sm:leading-snug">
                  <Words text={site.headline} seen={begun} wait={220} />
                </p>
                <div
                  className={classes(
                    "flex flex-wrap gap-3 transition delay-700 duration-1000 ease-soft",
                    !begun && "translate-y-8 opacity-0",
                  )}
                >
                  <ButtonLink
                    href={fromRoot("town/").href}
                    className="min-h-14 rounded-full px-8 text-xl"
                  >
                    {site.enter}
                  </ButtonLink>
                  <ButtonLink
                    look="light"
                    href={addressOf("contribute")}
                    className="min-h-14 rounded-full px-8 text-xl"
                  >
                    {contribute.title}
                  </ButtonLink>
                </div>
              </div>
              {calm ? (
                // The computer asks for little movement. Whoever wants the flight all the same can have it.
                <Button
                  look="light"
                  className="mt-6 rounded-full border-2 border-ochre"
                  onClick={() => change({ calm: false })}
                >
                  <span aria-hidden>▶</span> {site.play}
                </Button>
              ) : (
                <p aria-hidden className="mt-5 flex items-center gap-3">
                  <span className="grid h-9 w-5.5 justify-items-center rounded-full border-2 border-current pt-1.5">
                    <span className="h-2 w-1 animate-bounce rounded-full bg-ochre" />
                  </span>
                  {site.scroll}
                </p>
              )}
            </>
          )}
        </Stop>
        <Text title={site.see} text={site.seeText} />
        <Text title={site.learn} text={site.learnText} />
        <Text title={site.help} text={site.helpText}>
          <ButtonLink
            href={addressOf("contribute")}
            className="mt-7 min-h-14 rounded-full px-8 text-xl"
          >
            {contribute.title}
          </ButtonLink>
        </Text>
      </div>
    </section>
  );
}

/** One place of the flight. Its words stand at the lower edge, over the town. */
function Stop({ children }: { children: (seen: boolean) => ReactNode }) {
  const [page, seen] = useSeen<HTMLDivElement>(false, 0.3);
  return (
    <div className="flex min-h-[calc(100dvh-95px)] items-end px-5 pb-10 sm:px-12 sm:pb-14 lg:px-20">
      <div
        ref={page}
        className="relative isolate w-full text-shadow-[0_2px_18px_rgb(36_28_26/0.9)] before:absolute before:-inset-x-24 before:-inset-y-16 before:-z-10 before:rounded-full before:bg-ink/70 before:blur-3xl sm:before:end-[30%] lg:before:end-[48%]"
      >
        {children(seen)}
      </div>
    </div>
  );
}

const Text = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <Stop>
    {(seen) => (
      <>
        <h2 className="text-6xl leading-none sm:text-8xl lg:text-9xl">
          <Words text={title} seen={seen} />
        </h2>
        <p className="mt-5 max-w-2xl text-xl leading-relaxed sm:text-2xl">
          <Words text={text} seen={seen} wait={140} />
        </p>
        {children && (
          <div
            className={classes(
              "transition delay-500 duration-1000 ease-soft",
              !seen && "translate-y-8 opacity-0",
            )}
          >
            {children}
          </div>
        )}
      </>
    )}
  </Stop>
);
