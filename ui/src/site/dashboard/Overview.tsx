import { isAdmin, ROLES, type Happened, type Me, type Numbers } from "../../data/account.ts";
import { useAllTexts } from "../../store/texts.ts";
import { Actions, Bones, ButtonLink, Card, Small, Title } from "../kit/basics.tsx";
import { Face } from "../kit/Face.tsx";
import { Trouble, useAccountWords, useAsked, useDate } from "../kit/tasks.tsx";
import { addressOf, Link } from "../router.tsx";

/** What somebody sees first: who they are here, and what they can do. */
export function Overview({ me }: { me: Me }) {
  const words = useAccountWords();
  const { contribute } = useAllTexts();
  return (
    <div className="grid gap-4">
      <Card>
        <div className="mb-3 flex items-center gap-4">
          <Face name={me.name} face={me.face} className="size-16 text-2xl" />
          <div className="min-w-0">
            <Title>{words.welcome.replace("{name}", me.name)}</Title>
          </div>
        </div>
        <p>
          <b>{words[`role-${me.role}`]}.</b> {words[`can-${me.role}`]}
        </p>
        <p className="mt-2">{words.later}</p>
        <Actions>
          <ButtonLink href={addressOf("contribute")}>{contribute.title}</ButtonLink>
        </Actions>
      </Card>
      {isAdmin(me.role) && <ForAdmins />}
    </div>
  );
}

function ForAdmins() {
  const words = useAccountWords();
  const { found, failed } = useAsked<Numbers>("overview");
  if (!found) return failed ? <Trouble failed={failed} /> : <Bones label={words.asking} />;
  const { roles, archived, links, happened } = found;
  const all = ROLES.reduce((sum, role) => sum + roles[role], 0);
  const most = Math.max(1, ...ROLES.map((role) => roles[role]));
  return (
    <>
      <ul className="numbers grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile name={words.inUse} value={all} to="people" />
        <Tile name={words.archivedOnes} value={archived} to="people" />
        <Tile name={words.openLinks} value={links} to="links" />
      </ul>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <Title>{words.byRole}</Title>
          <dl className="grid gap-3">
            {ROLES.map((role) => (
              <div key={role} className="grid grid-cols-[1fr_auto]">
                <dt>{words[`role-${role}`]}</dt>
                <dd className="contents">
                  <span className="font-semibold">{roles[role]}</span>
                  <span
                    aria-hidden
                    className="col-span-2 mt-1 h-2 overflow-hidden rounded-full bg-ink/8"
                  >
                    <span
                      className="block h-full rounded-full bg-brick transition-[width] duration-700 ease-soft starting:w-0"
                      style={{ width: `${(100 * roles[role]) / most}%` }}
                    />
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <Title>{words.happened}</Title>
          {happened.length === 0 && <Small>{words.nothingYet}</Small>}
          <ul className="rows divide-y divide-line">
            {happened.map((one) => (
              <Event key={one.id} one={one} />
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

const Tile = ({ name, value, to }: { name: string; value: number; to: string }) => (
  <li className="widget">
    <Link
      href={addressOf("dashboard", to)}
      className="block rounded-card bg-paper p-5 text-ink no-underline shadow-card transition duration-300 ease-soft hover:-translate-y-1 hover:shadow-lift"
    >
      <b className="block font-names text-4xl leading-tight text-brick">{value}</b>
      {name}
    </Link>
  </li>
);

function Event({ one: { at, what, who, person } }: { one: Happened }) {
  const words = useAccountWords();
  const date = useDate();
  const role = ROLES.find((one) => what === `role-${one}`);
  const said = role
    ? words["event-role"].replace("{role}", words[`role-${role}`])
    : words[`event-${what as "joined"}`];
  return (
    <li className="py-2.5">
      <b className="block">
        {said}
        {person && (
          <>
            {" · "}
            <bdi>{person}</bdi>
          </>
        )}
      </b>
      <Small>
        {date(at)} · <bdi>{who ?? words.onServer}</bdi>
      </Small>
    </li>
  );
}
