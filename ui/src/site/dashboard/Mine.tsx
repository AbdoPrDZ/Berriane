import { FACE, type Me } from "../../data/account.ts";
import { ask, Failed, giveFace } from "../../data/server.ts";
import { signedIn, signedOut } from "../../store/account.ts";
import { shrink } from "../contribute/shrink.ts";
import {
  Actions,
  Badge,
  Button,
  Card,
  classes,
  Field,
  Small,
  Spinner,
  Title,
} from "../kit/basics.tsx";
import { isSure } from "../kit/Dialog.tsx";
import { Face } from "../kit/Face.tsx";
import { Form, read, Trouble, useAccountWords, useTask } from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";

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
          <span className="min-w-0 grow truncate">
            <bdi>{me.known}</bdi>
          </span>
          <Badge>{words[`role-${me.role}`]}</Badge>
        </div>
        <Picture me={me} />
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

/** The picture beside the name. Only the middle of a photograph is kept, as a square. */
function Picture({ me }: { me: Me }) {
  const words = useAccountWords();
  const { busy, failed, run } = useTask();
  const done = (answer: { me: Me }) => {
    signedIn(answer);
    tell(words.saved);
  };
  const give = (file: File) =>
    run(async () => {
      const small = await shrink(file, FACE, true).catch(() => {
        throw new Failed("file");
      });
      done(await giveFace(small));
    });
  return (
    <div className="my-4 border-y border-line py-4">
      <div className="flex flex-wrap items-center gap-4">
        <Face name={me.name} face={me.face} className="size-20 text-3xl" />
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          {/* The real field lies invisible over the button, so the keyboard and screen readers find it. */}
          <label
            aria-busy={busy}
            className={classes(
              "relative inline-flex min-h-11 items-center gap-2 rounded-field border border-line bg-white px-4 py-2 font-semibold transition hover:bg-sand",
              "focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-indigo",
              busy && "opacity-55",
            )}
          >
            {busy && <Spinner />}
            {me.face ? words.faceChange : words.faceAdd}
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              aria-label={me.face ? words.faceChange : words.faceAdd}
              aria-describedby="face-note"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void give(file);
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
          {me.face && (
            <Button
              look="bare"
              disabled={busy}
              onClick={() => void run(async () => done(await ask("DELETE", "me/face")))}
            >
              {words.faceRemove}
            </Button>
          )}
        </div>
      </div>
      <Trouble failed={failed} />
      <Small id="face-note" className="mt-2">
        {words.faceNote}
      </Small>
    </div>
  );
}
