import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { isAdmin, type Me } from "../data/account.ts";
import { ask } from "../data/server.ts";
import { signedOut, useAccount, whoAmI } from "../store/account.ts";
import { Links } from "./Links.tsx";
import { Mine } from "./Mine.tsx";
import { Overview } from "./Overview.tsx";
import { NotReached, Trouble, useAccountWords, useTask } from "./parts.tsx";
import { People } from "./People.tsx";
import { begin, Heading, Top } from "./Shell.tsx";

const PARTS = ["overview", "people", "links", "mine"] as const;
type Part = (typeof PARTS)[number];
/** The server refuses the others anyway. This only leaves out what they cannot use. */
const FOR_ADMINS: readonly Part[] = ["people", "links"];

const onHash = (tell: () => void) => {
  addEventListener("hashchange", tell);
  return () => removeEventListener("hashchange", tell);
};
const readHash = () => location.hash.slice(1);

/** What people do with their account. Whoever is not signed in is sent to do that first. */
function DashboardPage() {
  const words = useAccountWords();
  const { state, me } = useAccount();
  useEffect(() => void whoAmI(), []);
  useEffect(() => {
    if (state === "out") location.replace("../account/");
  }, [state]);
  if (me) return <Dashboard me={me} />;
  return (
    <>
      <Top />
      <main className="narrow card">
        <Heading>{words.dashboard}</Heading>
        {state === "off" ? <NotReached /> : <p role="status">{words.asking}</p>}
      </main>
    </>
  );
}

function Dashboard({ me }: { me: Me }) {
  const words = useAccountWords();
  const { busy, failed, run } = useTask();
  const parts = PARTS.filter((one) => isAdmin(me.role) || !FOR_ADMINS.includes(one));
  const asked = useSyncExternalStore(onHash, readHash);
  const part = parts.find((one) => one === asked) ?? "overview";
  // Whoever goes to another part begins with its title.
  const before = useRef(part);
  useEffect(() => {
    if (before.current !== part) document.getElementById("title")?.focus();
    before.current = part;
  }, [part]);
  const shown: Record<Part, () => ReactNode> = {
    overview: () => <Overview me={me} />,
    people: () => <People me={me} />,
    links: () => <Links me={me} />,
    mine: () => <Mine key={me.id} me={me} />,
  };
  return (
    <>
      <Top>
        <button
          type="button"
          className="quiet"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await ask("DELETE", "session");
              signedOut();
            })
          }
        >
          {words.signOut}
        </button>
      </Top>
      <nav className="parts" aria-label={words.dashboard}>
        {parts.map((one) => (
          <a key={one} href={`#${one}`} aria-current={one === part ? "page" : undefined}>
            {words[one]}
          </a>
        ))}
      </nav>
      <main>
        <Heading>{words[part]}</Heading>
        <Trouble failed={failed} />
        {shown[part]()}
      </main>
    </>
  );
}

begin(<DashboardPage />);
