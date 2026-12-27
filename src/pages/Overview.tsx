import { isAdmin, ROLES, type Happened, type Me, type Numbers } from "../data/account.ts";
import { Trouble, useAccountWords, useAsked, useDate } from "./parts.tsx";

/** What somebody sees first: who they are here, and what they can do. */
export function Overview({ me }: { me: Me }) {
  const words = useAccountWords();
  return (
    <>
      <section className="card">
        <h2>{words.welcome.replace("{name}", me.name)}</h2>
        <p>
          <b>{words[`role-${me.role}`]}.</b> {words[`can-${me.role}`]}
        </p>
        <p className="small">{words.later}</p>
      </section>
      {isAdmin(me.role) && <ForAdmins />}
    </>
  );
}

function ForAdmins() {
  const words = useAccountWords();
  const { found, failed } = useAsked<Numbers>("overview");
  if (!found) return <Trouble failed={failed} />;
  const { roles, archived, links, happened } = found;
  const all = ROLES.reduce((sum, role) => sum + roles[role], 0);
  return (
    <>
      <ul className="numbers">
        <Number name={words.inUse} value={all} to="#people" />
        <Number name={words.archivedOnes} value={archived} to="#people" />
        <Number name={words.openLinks} value={links} to="#links" />
      </ul>
      <section className="card">
        <h2>{words.byRole}</h2>
        <dl className="by-role">
          {ROLES.map((role) => (
            <div key={role}>
              <dt>{words[`role-${role}`]}</dt>
              <dd>{roles[role]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card">
        <h2>{words.happened}</h2>
        {happened.length === 0 && <p className="small">{words.nothingYet}</p>}
        <ul className="rows">
          {happened.map((one) => (
            <Event key={one.id} one={one} />
          ))}
        </ul>
      </section>
    </>
  );
}

const Number = ({ name, value, to }: { name: string; value: number; to: string }) => (
  <li>
    <a className="card" href={to}>
      <b>{value}</b>
      <span>{name}</span>
    </a>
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
    <li>
      <b>
        {said}
        {person && (
          <>
            {" · "}
            <bdi>{person}</bdi>
          </>
        )}
      </b>
      <span className="kind">
        {date(at)} · <bdi>{who ?? words.onServer}</bdi>
      </span>
    </li>
  );
}
