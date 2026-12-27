import { useEffect, useState } from "react";
import { mayManage, type Me, type NewLink, type Person } from "../data/account.ts";
import { ask, asFailed, type Failed } from "../data/server.ts";
import {
  Form,
  FreshLink,
  read,
  RoleField,
  Trouble,
  Twice,
  useAccountWords,
  useDate,
  useTask,
  type Fresh,
} from "./parts.tsx";

interface List {
  people: Person[];
  total: number;
}

/** All accounts, and what an administrator can change about them. */
export function People({ me }: { me: Me }) {
  const words = useAccountWords();
  const [{ text, page }, setAsked] = useState({ text: "", page: 0 });
  const [list, setList] = useState<List>();
  const [failed, setFailed] = useState<Failed>();
  useEffect(() => {
    let gone = false;
    const look = () =>
      ask<List>(
        "GET",
        `people?${new URLSearchParams({ text, page: String(page) }).toString()}`,
      ).then(
        ({ people, total }) => {
          if (gone) return;
          setFailed(undefined);
          // Somebody can have joined in the meantime, which moves the others down.
          setList((old) => {
            const before = page && old ? old.people : [];
            const known = new Set(before.map(({ id }) => id));
            return { people: [...before, ...people.filter(({ id }) => !known.has(id))], total };
          });
        },
        (error: unknown) => gone || setFailed(asFailed(error)),
      );
    // Not at every letter.
    const soon = setTimeout(() => void look(), text ? 250 : 0);
    return () => {
      gone = true;
      clearTimeout(soon);
    };
  }, [text, page]);
  const changed = (person: Person) =>
    setList(
      (old) =>
        old && { ...old, people: old.people.map((one) => (one.id === person.id ? person : one)) },
    );
  return (
    <section className="card">
      <input
        type="search"
        autoComplete="off"
        aria-label={words.find}
        placeholder={words.find}
        maxLength={80}
        value={text}
        onChange={(event) => setAsked({ text: event.target.value, page: 0 })}
      />
      <Trouble failed={failed} />
      <p className="small" role="status">
        {list && words.found.replace("{n}", String(list.total))}
      </p>
      <ul className="rows">
        {list?.people.map((person) => (
          <Account key={person.id} person={person} me={me} onChange={changed} />
        ))}
      </ul>
      {list && list.people.length < list.total && (
        <button type="button" className="quiet" onClick={() => setAsked({ text, page: page + 1 })}>
          {words.more}
        </button>
      )}
    </section>
  );
}

function Account({
  person,
  me,
  onChange,
}: {
  person: Person;
  me: Me;
  onChange: (person: Person) => void;
}) {
  const isMe = person.id === me.id;
  const words = useAccountWords();
  const date = useDate();
  const { busy, failed, run } = useTask();
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Fresh>();
  const change = (what: object) =>
    run(async () => {
      const answer = await ask<{ person: Person }>("PATCH", `people/${person.id}`, what);
      setFresh(undefined);
      onChange(answer.person);
    });
  const about = (
    <>
      <b>
        <bdi>{person.name}</bdi>
      </b>
      <span className="kind">
        <bdi>{person.known}</bdi> · {words[`role-${person.role}`]}
        {isMe && ` · ${words.you}`}
        {person.archived && ` · ${words.archivedSince.replace("{date}", date(person.archived))}`}
      </span>
    </>
  );
  // The own account has a part of its own, and those of super administrators are only for their like.
  if (isMe || !mayManage(me.role, person.role)) return <li>{about}</li>;
  return (
    <li>
      <button type="button" className="person" aria-expanded={open} onClick={() => setOpen(!open)}>
        {about}
      </button>
      {open && (
        <div className="change">
          {person.archived ? (
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => void change({ archived: false })}
            >
              {words.bringBack}
            </button>
          ) : (
            <>
              <Form onSend={(form) => void change(read(form, "role"))}>
                <RoleField key={person.role} initial={person.role} by={me.role} />
                <div className="actions">
                  <button disabled={busy}>{words.save}</button>
                </div>
              </Form>
              {person.kind === "local" && (
                <button
                  type="button"
                  className="quiet"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const link = await ask<NewLink>("POST", "links", {
                        kind: "password",
                        person: person.id,
                      });
                      setFresh({ ...link, name: person.name });
                    })
                  }
                >
                  {words.passwordLink}
                </button>
              )}
              {fresh && <FreshLink key={fresh.id} fresh={fresh} />}
              <Twice
                first={words.archive}
                sure={words.archiveSure}
                busy={busy}
                onSure={() => void change({ archived: true })}
              />
            </>
          )}
          <Trouble failed={failed} />
        </div>
      )}
    </li>
  );
}
