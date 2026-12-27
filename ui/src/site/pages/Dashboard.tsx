import { useEffect, useRef, type ReactNode } from "react";
import { isAdmin, type Me } from "../../data/account.ts";
import { isTeam } from "../../data/contribution.ts";
import { useAccount } from "../../store/account.ts";
import { Sent } from "../dashboard/Given.tsx";
import { Links } from "../dashboard/Links.tsx";
import { Messages } from "../dashboard/Messages.tsx";
import { Mine } from "../dashboard/Mine.tsx";
import { Overview } from "../dashboard/Overview.tsx";
import { People } from "../dashboard/People.tsx";
import { Review } from "../dashboard/Review.tsx";
import { Server } from "../dashboard/Server.tsx";
import { Card } from "../kit/basics.tsx";
import { useAccountWords } from "../kit/tasks.tsx";
import { Heading, Main, Waiting } from "../Layout.tsx";
import { addressOf, go, Link, useRoute } from "../router.tsx";
import { NotReached } from "./Account.tsx";

const PARTS = [
  "overview",
  "review",
  "sent",
  "people",
  "links",
  "messages",
  "server",
  "mine",
] as const;
type Part = (typeof PARTS)[number];
/** The server refuses the others anyway. This only leaves out what they cannot use. */
const FOR_ADMINS: readonly Part[] = ["people", "links", "messages", "server"];

const SIGNS: Record<Part, string> = {
  overview: "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
  review: "M5 4h14v16H5zM8.500 12l2.500 2.500 4.500-5",
  sent: "M4 12l16-8-6 16-3-6zM11 14l9-10",
  people:
    "M9 5a3 3 0 1 0 .01 0M3 19c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M16 6a2.500 2.500 0 1 1 0 5M17 14c2.500.4 4 2.200 4 5",
  links:
    "M10 14l4-4M8.500 11l-3 3a3.500 3.500 0 0 0 5 5l3-3M15.500 13l3-3a3.500 3.500 0 0 0-5-5l-3 3",
  messages: "M4 6h16v12H4zM4 7l8 6 8-6",
  server: "M4 4h16v7H4zM4 13h16v7H4zM7.500 7.500h.01M7.500 16.500h.01M12 7.500h5M12 16.500h5",
  mine: "M12 4.500a3.700 3.700 0 1 0 .01 0M4.500 20c.6-4 3.400-6 7.500-6s6.900 2 7.500 6",
};

/** What people do with their account. Whoever is not signed in is sent to do that first. */
export function Dashboard() {
  const words = useAccountWords();
  const { state, me } = useAccount();
  useEffect(() => {
    if (state === "out") go(addressOf("account"), { replace: true });
  }, [state]);
  if (me) return <Parts me={me} />;
  if (state !== "off") return <Waiting />;
  return (
    <Main narrow>
      <Heading>{words.dashboard}</Heading>
      <Card>
        <NotReached />
      </Card>
    </Main>
  );
}

function Parts({ me }: { me: Me }) {
  const words = useAccountWords();
  const asked = useRoute((route) => route.hash);
  const parts = PARTS.filter((one) =>
    one === "review" ? isTeam(me.role) : isAdmin(me.role) || !FOR_ADMINS.includes(one),
  );
  const part = parts.find((one) => one === asked) ?? "overview";
  const menu = useRef<HTMLElement>(null);
  // Whoever goes to another part begins with its title, and sees where they are in the menu.
  const before = useRef(part);
  useEffect(() => {
    menu.current
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
    if (before.current !== part) document.getElementById("title")?.focus({ preventScroll: true });
    before.current = part;
  }, [part]);
  const shown: Record<Part, () => ReactNode> = {
    overview: () => <Overview me={me} />,
    review: () => <Review me={me} />,
    sent: () => <Sent />,
    people: () => <People me={me} />,
    links: () => <Links me={me} />,
    messages: () => <Messages />,
    server: () => <Server me={me} />,
    mine: () => <Mine key={me.id} me={me} />,
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 pb-12 md:grid-cols-[13.5rem_minmax(0,1fr)]">
      <nav
        ref={menu}
        aria-label={words.dashboard}
        className="parts mb-5 flex gap-1 self-start overflow-x-auto rounded-card bg-paper p-2 shadow-card md:sticky md:top-20 md:grid"
      >
        {parts.map((one) => (
          <Link
            key={one}
            href={addressOf("dashboard", one)}
            aria-current={one === part ? "page" : undefined}
            className="flex min-h-11 flex-none items-center gap-2.5 rounded-field px-3 font-semibold text-ink no-underline transition duration-200 hover:bg-sand focus-visible:-outline-offset-2 aria-[current=page]:bg-brick aria-[current=page]:text-white"
          >
            <svg viewBox="0 0 24 24" className="size-5 flex-none" aria-hidden>
              <path
                d={SIGNS[one]}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {words[one]}
          </Link>
        ))}
      </nav>
      <main key={part}>
        <Heading>{words[part]}</Heading>
        {shown[part]()}
      </main>
    </div>
  );
}
