import { useEffect, useRef, useState, type ComponentType } from "react";
import type { PublicNumbers, ServerState } from "../../data/public.ts";
import { fromRoot } from "../../data/root.ts";
import { ask } from "../../data/server.ts";
import { isCalm } from "../../store/settings.ts";
import { useAllTexts, useWords } from "../../store/texts.ts";
import { Building, Choosing, Giving } from "../home/Drawings.tsx";
import { Flight } from "../home/Flight.tsx";
import { Lit, Rolled, useScrolled, useSeen, Words } from "../home/motion.tsx";
import { Actions, Bone, ButtonLink, Card, classes, Small, TextLink } from "../kit/basics.tsx";
import { ServerNow } from "../kit/ServerNow.tsx";
import { addressOf } from "../router.tsx";

const NUMBERS = [
  "visits",
  "contributors",
  "auditors",
  "developers",
  "received",
  "built",
] as const satisfies readonly (keyof PublicNumbers)[];

/** Over the whole width of the window. */
const FULL = "mx-[calc(50%-50vw)] w-screen";

/** What the project is, what it has reached, and where to go on. */
export function Home() {
  const { town } = useWords();
  const { site } = useAllTexts();
  /** `null` when the server does not answer. The page tells everything else then. */
  const [numbers, setNumbers] = useState<PublicNumbers | null>();
  useEffect(() => {
    document.title = `${town} · ${site.theTown}`;
  }, [town, site]);
  useEffect(() => {
    ask<PublicNumbers>("GET", "public").then(setNumbers, (error: unknown) => {
      console.warn(error);
      setNumbers(null);
    });
  }, []);
  return (
    <main>
      <Flight />
      <section className={classes(FULL, "bg-ink px-5 py-32 text-center text-wool sm:py-44")}>
        <Lit text={site.statement} />
      </section>
      <div aria-hidden className={classes(FULL, "woven ribbon h-[31px]")} />
      <Steps />
      {numbers !== null && <Numbers numbers={numbers} />}
      {numbers && numbers.people.length > 0 && <Helpers people={numbers.people} />}
      <Alive server={numbers?.server} />
      <Call />
    </main>
  );
}

const STEPS: { name: "how1" | "how2" | "how3"; Drawing: ComponentType<{ runs: boolean }> }[] = [
  { name: "how1", Drawing: Choosing },
  { name: "how2", Drawing: Giving },
  { name: "how3", Drawing: Building },
];
const GROUNDS = ["bg-paper", "bg-sand", "bg-[#e9d5ae]"];

/** Three large cards that lie down on each other while the page is scrolled. */
function Steps() {
  const { site } = useAllTexts();
  const [title, seen] = useSeen<HTMLHeadingElement>();
  return (
    <section className="py-24 sm:py-32">
      <h2
        ref={title}
        className="mb-12 text-center text-5xl leading-tight sm:mb-16 sm:text-7xl lg:text-8xl"
      >
        <Words text={site.how} seen={seen} />
      </h2>
      <div className="grid gap-6">
        {STEPS.map((step, i) => (
          <Step key={step.name} {...step} index={i} />
        ))}
      </div>
    </section>
  );
}

function Step({ name, Drawing, index }: (typeof STEPS)[number] & { index: number }) {
  const { site } = useAllTexts();
  const [page, seen] = useSeen<HTMLDivElement>(false, 0.35);
  const card = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useScrolled(frame, (at) => {
    // The one below goes back a little while the next one comes over it.
    const back = isCalm() ? 0 : Math.max(0, at - 0.5) * 2;
    card.current!.style.transform = `perspective(70rem) scale(${1 - back * 0.07}) rotateX(${back * -7}deg)`;
    card.current!.style.filter = `brightness(${1 - back * 0.12})`;
  });
  return (
    <div ref={frame} className="lg:sticky" style={{ top: `${120 + index * 22}px` }}>
      <div
        ref={card}
        className={classes(
          "grid origin-top items-center gap-6 overflow-hidden rounded-[2rem] p-7 shadow-lift sm:p-12 lg:min-h-[30rem] lg:grid-cols-2 lg:gap-14 lg:p-16",
          GROUNDS[index],
        )}
      >
        <div>
          <h3 className="text-4xl leading-tight sm:text-6xl">
            <Words text={site[name]} seen={seen} />
          </h3>
          <p className="mt-5 max-w-lg text-xl leading-relaxed sm:text-2xl">
            <Words text={site[`${name}Text`]} seen={seen} wait={150} />
          </p>
        </div>
        <div ref={page} className="mx-auto aspect-[21/16] w-full max-w-xl">
          <Drawing runs={seen} />
        </div>
      </div>
    </div>
  );
}

function Numbers({ numbers }: { numbers: PublicNumbers | undefined }) {
  const { site } = useAllTexts();
  const [title, seen] = useSeen<HTMLHeadingElement>();
  return (
    <section className={classes(FULL, "bg-ink text-wool")}>
      <div aria-hidden className="woven ribbon h-[31px]" />
      <div className="mx-auto max-w-[110rem] px-5 py-24 sm:px-12 sm:py-32">
        <h2 ref={title} className="mb-14 text-5xl leading-tight sm:text-7xl">
          <Words text={site.numbers} seen={seen} />
        </h2>
        <dl className="public-numbers grid grid-cols-2 gap-x-6 gap-y-14 lg:grid-cols-3">
          {NUMBERS.map((one, i) => (
            <div key={one} className="flex flex-col-reverse justify-end">
              <dt className="mt-3 text-xl sm:text-2xl">{site[one]}</dt>
              <dd className="font-names text-5xl font-semibold text-ochre sm:text-9xl">
                {numbers ? (
                  <Rolled value={numbers[one]} />
                ) : (
                  <Bone className="h-20 w-28 bg-wool/15" />
                )}
              </dd>
              <span
                aria-hidden
                style={{ transitionDelay: `${i * 120}ms` }}
                className={classes(
                  "mb-6 block h-px origin-[0_0] bg-wool/40 transition-transform duration-1000 ease-weave rtl:origin-[100%_0]",
                  !seen && "scale-x-0",
                )}
              />
            </div>
          ))}
        </dl>
        <Small className="mt-14 max-w-3xl text-wool/85">{site.numbersNote}</Small>
      </div>
      <div aria-hidden className="woven ribbon h-[31px] [animation-direction:reverse]" />
    </section>
  );
}

/** Those who want to be named. */
function Helpers({ people }: { people: PublicNumbers["people"] }) {
  const { site, account } = useAllTexts();
  const [title, seen] = useSeen<HTMLHeadingElement>();
  return (
    <section className="py-24 sm:py-32">
      <h2 ref={title} className="mb-4 text-5xl leading-tight sm:text-7xl">
        <Words text={site.people} seen={seen} />
      </h2>
      <p className="mb-10 max-w-2xl text-lg">{site.peopleNote}</p>
      <ul className="helpers grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {people.map(({ name, role, accepted }, i) => (
          <li
            key={i}
            style={{ transitionDelay: seen ? `${(i % 12) * 60}ms` : "0ms" }}
            className={classes(
              "group flex items-center gap-4 rounded-3xl bg-paper p-5 shadow-card transition duration-700 ease-spring hover:-translate-y-1.5 hover:shadow-lift",
              !seen && "translate-y-12 scale-90 opacity-30",
            )}
          >
            <Face name={name} />
            <div className="min-w-0">
              <b className="block truncate text-lg">
                <bdi>{name}</bdi>
              </b>
              <span className="block text-soft">{account[`role-${role}`]}</span>
              {accepted > 0 && (
                <span className="block text-soft">
                  {site.gave.replace("{n}", String(accepted))}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where the code of this page can be read. */
const CODE = "https://github.com/AbdoPrDZ/Berriane";

/** How the server is, who could help to keep it, and where the code is. Without the server only the last two are told. */
function Alive({ server }: { server: ServerState | undefined }) {
  const { site } = useAllTexts();
  const [title, seen] = useSeen<HTMLHeadingElement>();
  return (
    <section className="alive pt-24 sm:pt-32">
      <h2 ref={title} className="mb-12 text-center text-5xl leading-tight sm:mb-16 sm:text-7xl">
        <Words text={site.alive} seen={seen} />
      </h2>
      <div className={classes("grid gap-6", server && "lg:grid-cols-2")}>
        {server && (
          <Card className="sm:p-10">
            <h3 className="mb-5 text-3xl">{site.serverNow}</h3>
            <ServerNow server={server} />
          </Card>
        )}
        <Card className="sm:p-10">
          <h3 className="mb-3 text-3xl">{site.invest}</h3>
          <p className="text-lg">{site.investText}</p>
          <Actions>
            <ButtonLink href={addressOf("contact")}>{site.investButton}</ButtonLink>
          </Actions>
          <h3 className="mt-10 mb-3 text-3xl">{site.openSource}</h3>
          <p className="text-lg">
            {site.openSourceText}{" "}
            <TextLink href={CODE} className="wrap-anywhere">
              <bdi>{CODE.replace("https://", "")}</bdi>
            </TextLink>
          </p>
        </Card>
      </div>
    </section>
  );
}

/** The last word: a question to those who know the town. */
function Call() {
  const { site, contribute } = useAllTexts();
  const [title, seen] = useSeen<HTMLHeadingElement>();
  return (
    <section className="py-28 text-center sm:py-40">
      <h2
        ref={title}
        className="mx-auto max-w-6xl text-5xl leading-tight text-balance sm:text-8xl lg:text-9xl"
      >
        <Words text={site.call} seen={seen} />
      </h2>
      <p className="mx-auto mt-6 max-w-2xl text-xl sm:text-2xl">
        <Words text={site.callText} seen={seen} wait={200} />
      </p>
      <div
        className={classes(
          "mt-9 flex flex-wrap justify-center gap-3 transition delay-500 duration-1000 ease-spring",
          !seen && "translate-y-10 opacity-0",
        )}
      >
        <ButtonLink href={fromRoot("town/").href} className="min-h-14 rounded-full px-8 text-xl">
          {site.enter}
        </ButtonLink>
        <ButtonLink
          look="quiet"
          href={addressOf("contribute")}
          className="min-h-14 rounded-full px-8 text-xl"
        >
          {contribute.title}
        </ButtonLink>
      </div>
    </section>
  );
}

/** The first letter of a name. We have no pictures of people. */
export const Face = ({ name }: { name: string }) => (
  <span
    aria-hidden
    className="grid size-12 flex-none place-items-center rounded-full bg-brick/12 font-names text-xl font-semibold text-brick transition duration-500 ease-spring group-hover:scale-110 group-hover:bg-brick group-hover:text-white"
  >
    {[...name][0]?.toUpperCase()}
  </span>
);
