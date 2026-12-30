import { useEffect, useState } from "react";
import {
  mayManage,
  ROLES,
  type Me,
  type NewLink,
  type Person,
  type Role,
} from "../../data/account.ts";
import { ask, type Failed } from "../../data/server.ts";
import {
  Actions,
  Badge,
  Bones,
  Button,
  Card,
  Empty,
  Field,
  Select,
  Small,
} from "../kit/basics.tsx";
import { Dialog, isSure, useClose } from "../kit/Dialog.tsx";
import { Face } from "../kit/Face.tsx";
import {
  Form,
  read,
  Trouble,
  understood,
  useAccountWords,
  useDate,
  useTask,
} from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";
import { whileLoading } from "../router.tsx";
import { FreshLink } from "./Links.tsx";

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
  const [open, setOpen] = useState<string>();
  useEffect(() => {
    let gone = false;
    const look = () =>
      whileLoading(
        ask<List>("GET", `people?${new URLSearchParams({ text, page: String(page) }).toString()}`),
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
        (error: unknown) => gone || setFailed(understood(error)),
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
  const chosen = list?.people.find(({ id }) => id === open);
  return (
    <>
      <Field
        label={words.find}
        type="search"
        autoComplete="off"
        required={false}
        maxLength={80}
        value={text}
        onChange={(event) => setAsked({ text: event.target.value, page: 0 })}
      />
      <Trouble failed={failed} />
      <Small role="status" className="mb-3 min-h-5 text-ink">
        {list && words.found.replace("{n}", String(list.total))}
      </Small>
      {!list && !failed && <Bones label={words.asking} />}
      {list?.people.length === 0 && <Empty>{words.nobody}</Empty>}
      <ul className="grid grid-cols-1 gap-2.5">
        {list?.people.map((person) => (
          <Row
            key={person.id}
            person={person}
            isMe={person.id === me.id}
            // The own account has a part of its own, and those of super administrators are only for their like.
            {...(person.id !== me.id &&
              mayManage(me.role, person.role) && { onOpen: () => setOpen(person.id) })}
          />
        ))}
      </ul>
      {list && list.people.length < list.total && (
        <Actions className="justify-center">
          <Button look="quiet" onClick={() => setAsked({ text, page: page + 1 })}>
            {words.more}
          </Button>
        </Actions>
      )}
      {chosen && (
        <Dialog title={chosen.name} onClose={() => setOpen(undefined)}>
          <Change person={chosen} me={me} onChange={changed} />
        </Dialog>
      )}
    </>
  );
}

function Row({ person, isMe, onOpen }: { person: Person; isMe: boolean; onOpen?: () => void }) {
  const words = useAccountWords();
  const date = useDate();
  const about = (
    <>
      <Face name={person.name} face={person.face} />
      <span className="min-w-0 grow">
        <b className="block truncate">
          <bdi>{person.name}</bdi> {isMe && <span className="text-soft">({words.you})</span>}
        </b>
        <span className="block truncate text-sm text-soft">
          <bdi>{person.known}</bdi>
          {person.public && ` · ${words.isPublic}`}
          {person.archived && ` · ${words.archivedSince.replace("{date}", date(person.archived))}`}
        </span>
      </span>
      <Badge tone={person.archived ? "dark" : "plain"}>{words[`role-${person.role}`]}</Badge>
    </>
  );
  const row =
    "person flex w-full items-center gap-3 rounded-card bg-paper p-3.5 text-start shadow-card";
  return (
    <li className="widget">
      {onOpen ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={onOpen}
          className={`${row} transition duration-200 ease-soft hover:-translate-y-0.5 hover:shadow-lift`}
        >
          {about}
        </button>
      ) : (
        <div className={row}>{about}</div>
      )}
    </li>
  );
}

function Change({
  person,
  me,
  onChange,
}: {
  person: Person;
  me: Me;
  onChange: (person: Person) => void;
}) {
  const words = useAccountWords();
  const close = useClose();
  const { busy, failed, run } = useTask();
  const [fresh, setFresh] = useState<NewLink>();
  const change = (what: object) =>
    run(async () => {
      const answer = await ask<{ person: Person }>("PATCH", `people/${person.id}`, what);
      setFresh(undefined);
      onChange(answer.person);
      tell(words.saved);
      close();
    });
  const face = person.face && (
    <Card className="mb-4 flex flex-wrap items-center gap-4">
      <Face name={person.name} face={person.face} className="size-20 text-3xl" />
      <Button
        look="quiet"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const answer = await ask<{ person: Person }>("DELETE", `people/${person.id}/face`);
            onChange(answer.person);
            tell(words.saved);
          })
        }
      >
        {words.faceRemove}
      </Button>
    </Card>
  );
  const archive = async () => {
    const sure = await isSure({
      title: `${words.archive}: ${person.name}`,
      text: words.archiveOther,
      sure: words.archiveSure,
      danger: true,
    });
    if (sure) await change({ archived: true });
  };
  if (person.archived)
    return (
      <>
        {face}
        <p>{words.isArchived}</p>
        <Trouble failed={failed} />
        <Actions>
          <Button busy={busy} onClick={() => void change({ archived: false })}>
            {words.bringBack}
          </Button>
        </Actions>
      </>
    );
  return (
    <>
      {face}
      <Form onSend={(form) => void change(read(form, "role"))}>
        <RoleField key={person.role} initial={person.role} by={me.role} />
        <Button type="submit" busy={busy}>
          {words.save}
        </Button>
      </Form>
      {fresh && <FreshLink fresh={fresh} name={person.name} />}
      <Trouble failed={failed} />
      <Actions className="border-t border-line pt-4">
        {person.kind === "local" && (
          <Button
            look="quiet"
            disabled={busy}
            onClick={() =>
              void run(async () =>
                setFresh(
                  await ask<NewLink>("POST", "links", { kind: "password", person: person.id }),
                ),
              )
            }
          >
            {words.passwordLink}
          </Button>
        )}
        <Button
          look="bare"
          disabled={busy}
          className="ms-auto text-alarm"
          onClick={() => void archive()}
        >
          {words.archive}
        </Button>
      </Actions>
    </>
  );
}

/** Only the roles that `by` may give. */
export function RoleField({ initial, by }: { initial: Role; by: Role }) {
  const words = useAccountWords();
  return (
    <Select label={words.role} name="role" defaultValue={initial}>
      {ROLES.filter((role) => mayManage(by, role)).map((role) => (
        <option key={role} value={role}>
          {words[`role-${role}`]}
        </option>
      ))}
    </Select>
  );
}
