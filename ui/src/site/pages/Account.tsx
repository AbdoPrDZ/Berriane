import { useEffect, useState } from "react";
import type { LinkFor, Me, Session } from "../../data/account.ts";
import { ask, asFailed, Failed } from "../../data/server.ts";
import { signedIn, takeLink, useAccount, useLink, whoAmI } from "../../store/account.ts";
import { useWords } from "../../store/texts.ts";
import { Actions, Bone, Button, Card, Field, Small } from "../kit/basics.tsx";
import {
  Form,
  NewPassword,
  NewUsername,
  read,
  Trouble,
  useAccountWords,
  Username,
  useTask,
} from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";
import { Heading } from "../Layout.tsx";
import { addressOf, go, whileLoading } from "../router.tsx";

/** Signing in, and answering an invitation. Whoever is signed in goes on to the dashboard. */
export function Account() {
  const { account } = useWords();
  const words = useAccountWords();
  const { state } = useAccount();
  const secret = useLink((link) => link.secret);
  useEffect(() => {
    takeLink();
    // Somebody opens a link in a page that is there already.
    addEventListener("hashchange", takeLink);
    return () => removeEventListener("hashchange", takeLink);
  }, []);
  const goesOn = state === "in" && !secret;
  useEffect(() => {
    if (goesOn) go(addressOf("dashboard"), { replace: true });
  }, [goesOn]);
  return (
    <main className="mx-auto w-full max-w-md pb-12">
      <Heading>{account}</Heading>
      <Card>
        {state === "asking" || goesOn ? (
          <div role="status" className="grid gap-3">
            <span className="sr-only">{words.asking}</span>
            <Bone className="h-5 w-4/5" />
            <Bone className="h-11" />
            <Bone className="h-11" />
          </div>
        ) : state === "off" ? (
          <NotReached />
        ) : secret ? (
          <UseLink key={secret} secret={secret} />
        ) : (
          <SignIn />
        )}
      </Card>
    </main>
  );
}

export function NotReached() {
  const { tryAgain } = useWords();
  const words = useAccountWords();
  const { busy, run } = useTask();
  return (
    <>
      <p role="alert">{words.off}</p>
      <Actions>
        <Button busy={busy} onClick={() => void run(whoAmI)}>
          {tryAgain}
        </Button>
      </Actions>
    </>
  );
}

function SignIn() {
  const words = useAccountWords();
  const google = useAccount((account) => account.google);
  const { busy, failed, run } = useTask();
  return (
    <div className="animate-rise">
      <p>{words.intro}</p>
      {google && <WithGoogle google={google} />}
      <h2 className="mt-6 border-t border-line pt-5 text-lg text-brick">{words.local}</h2>
      <Form
        onSend={(form) =>
          void run(async () =>
            signedIn(
              await ask<{ me: Me }>("POST", "session/local", read(form, "username", "password")),
            ),
          )
        }
      >
        <Username />
        <Field
          label={words.password}
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={200}
        />
        <Trouble failed={failed} />
        <Button type="submit" busy={busy} className="w-full">
          {words.signIn}
        </Button>
      </Form>
      <Small className="mt-3">{words.localNote}</Small>
      <details className="mt-4 border-t border-line pt-4">
        <summary className="font-semibold text-brick">{words.data}</summary>
        <Small className="mt-2">
          {words.dataNote} {google && words.dataGoogle}
        </Small>
      </details>
    </div>
  );
}

function WithGoogle({ google }: { google: NonNullable<Session["google"]> }) {
  const words = useAccountWords();
  const { busy, failed, run } = useTask();
  /** What opens the window. `null` when the scripts did not come. */
  const [open, setOpen] = useState<{ window: () => Promise<string | undefined> } | null>();
  useEffect(() => {
    let gone = false;
    import("../google.ts")
      .then(({ readyGoogle }) => readyGoogle(google))
      .then(
        (window) => gone || setOpen({ window }),
        (error: unknown) => {
          console.warn(error);
          if (!gone) setOpen(null);
        },
      );
    return () => {
      gone = true;
    };
  }, [google]);
  const enter = async () => {
    const proof = await open!.window();
    if (proof) signedIn(await ask<{ me: Me }>("POST", "session/google", { proof }));
  };
  return (
    <>
      <Button
        busy={busy || open === undefined}
        disabled={!open}
        className="mt-4 w-full"
        onClick={() => void run(enter)}
      >
        {words.google}
      </Button>
      <Trouble failed={open === null ? new Failed("google") : failed} />
    </>
  );
}

const forget = () => useLink.setState({ secret: undefined });

/** What somebody sees who opened an invitation, or a link for a new password. */
function UseLink({ secret }: { secret: string }) {
  const words = useAccountWords();
  const [link, setLink] = useState<LinkFor | Failed>();
  const { busy, failed, run } = useTask();
  useEffect(() => {
    let gone = false;
    whileLoading(ask<LinkFor>("POST", "links/check", { secret })).then(
      (one) => gone || setLink(one),
      (error: unknown) => gone || setLink(asFailed(error)),
    );
    return () => {
      gone = true;
    };
  }, [secret]);

  if (!link) return <Bone className="h-40" />;
  if (link instanceof Failed)
    return (
      <>
        <Trouble failed={link} />
        <NotNow />
      </>
    );
  const send = (given: object) =>
    run(async () => {
      const { me } = await ask<{ me: Me }>("POST", "links/use", {
        kind: link.kind,
        secret,
        ...given,
      });
      signedIn({ me });
      forget();
      tell(words.welcome.replace("{name}", me.name));
    });
  if (link.kind === "password")
    return (
      <div className="animate-rise">
        <h2 className="text-xl text-brick">{words.reset.replace("{name}", link.username)}</h2>
        <p>{words.resetNote}</p>
        <Form onSend={(form) => void send(read(form, "password"))}>
          {/* So a password manager knows whose password it is. */}
          <input hidden readOnly autoComplete="username" value={link.username} />
          <NewPassword />
          <Trouble failed={failed} />
          <Actions>
            <Button type="submit" busy={busy}>
              {words.savePassword}
            </Button>
            <NotNow />
          </Actions>
        </Form>
      </div>
    );
  return (
    <div className="animate-rise">
      <p>{words.welcomeNote.replace("{role}", words[`role-${link.role}`])}</p>
      <Form onSend={(form) => void send(read(form, "name", "username", "password"))}>
        <Field
          label={words.shownName}
          name="name"
          autoComplete="name"
          maxLength={80}
          defaultValue={link.name}
          dir="auto"
        />
        <NewUsername />
        <NewPassword />
        <Trouble failed={failed} />
        <Actions>
          <Button type="submit" busy={busy}>
            {words.create}
          </Button>
          <NotNow />
        </Actions>
      </Form>
      <Small className="mt-4">{words.dataNote}</Small>
    </div>
  );
}

function NotNow() {
  const words = useAccountWords();
  return (
    <Button look="quiet" onClick={forget}>
      {words.notNow}
    </Button>
  );
}
