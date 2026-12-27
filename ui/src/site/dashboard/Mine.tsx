import type { Me } from "../../data/account.ts";
import { ask } from "../../data/server.ts";
import { signedIn, signedOut } from "../../store/account.ts";
import { Actions, Badge, Button, Card, Field, Small, Title } from "../kit/basics.tsx";
import { isSure } from "../kit/Dialog.tsx";
import { Form, read, Trouble, useAccountWords, useTask } from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";
import { Face } from "../pages/Home.tsx";

/** The own account. */
export function Mine({ me }: { me: Me }) {
  const words = useAccountWords();
  const name = useTask();
  const seen = useTask({ loud: true });
  const leaving = useTask({ loud: true });
  const change = async (what: object) => {
    signedIn(await ask<{ me: Me }>("PATCH", "me", what));
    tell(words.saved);
  };
  const archive = async () => {
    const sure = await isSure({
      title: words.archiveMine,
      text: words.archiveNote,
      sure: words.archiveSure,
      danger: true,
    });
    if (!sure) return;
    await leaving.run(async () => {
      await ask("POST", "me/archive");
      signedOut();
      tell(words.goodbye);
    });
  };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card>
        <div className="flex items-center gap-3">
          <Face name={me.name} />
          <span className="min-w-0 grow truncate">
            <bdi>{me.known}</bdi>
          </span>
          <Badge>{words[`role-${me.role}`]}</Badge>
        </div>
        <Form onSend={(form) => void name.run(() => change(read(form, "name")))}>
          <Field
            label={words.shownName}
            name="name"
            autoComplete="name"
            maxLength={80}
            defaultValue={me.name}
            dir="auto"
          />
          <Trouble failed={name.failed} />
          <Button type="submit" busy={name.busy}>
            {words.save}
          </Button>
        </Form>
      </Card>
      <Card>
        <label className="flex items-center justify-between gap-4 text-lg font-semibold">
          {words.publicName}
          <input
            type="checkbox"
            role="switch"
            checked={me.public}
            disabled={seen.busy}
            aria-describedby="public-note"
            onChange={(event) => {
              const wanted = event.target.checked;
              void seen.run(() => change({ public: wanted }));
            }}
            className="relative h-8 w-14 flex-none appearance-none rounded-full bg-soft/50 transition duration-300 before:absolute before:start-1 before:top-1 before:size-6 before:rounded-full before:bg-white before:shadow-card before:transition-all before:duration-300 before:ease-soft checked:bg-leaf checked:before:start-7 disabled:opacity-60"
          />
        </label>
        <Small id="public-note" className="mt-2">
          {words.publicNote}
        </Small>
      </Card>
      <Card className="lg:col-span-2">
        <Title>{words.data}</Title>
        <Small>
          {words.dataNote} {me.kind === "google" && words.dataGoogle}
        </Small>
        <Actions>
          <Button look="quiet" busy={leaving.busy} onClick={() => void archive()}>
            {words.archiveMine}
          </Button>
        </Actions>
      </Card>
    </div>
  );
}
