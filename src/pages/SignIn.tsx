import { useEffect, useState } from "react";
import type { Me, Session } from "../data/account.ts";
import { ask, Failed } from "../data/server.ts";
import { signedIn, useAccount } from "../store/account.ts";
import {
  Field,
  Form,
  read,
  Trouble,
  useAccountWords,
  Username,
  useTask,
  YourData,
} from "./parts.tsx";

export function SignIn() {
  const words = useAccountWords();
  const google = useAccount((account) => account.google);
  const { busy, failed, run } = useTask();
  return (
    <>
      <p>{words.intro}</p>
      {google && <WithGoogle google={google} />}
      <h2>{words.local}</h2>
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
        <div className="actions">
          <button disabled={busy}>{words.signIn}</button>
        </div>
      </Form>
      <p className="small">{words.localNote}</p>
      <YourData google={google !== null} />
    </>
  );
}

function WithGoogle({ google }: { google: NonNullable<Session["google"]> }) {
  const words = useAccountWords();
  const { busy, failed, run } = useTask();
  /** What opens the window. `null` when the scripts did not come. */
  const [open, setOpen] = useState<{ window: () => Promise<string | undefined> } | null>();
  useEffect(() => {
    let gone = false;
    import("./google.ts")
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
      <div className="actions">
        <button
          type="button"
          className="wide"
          disabled={busy || !open}
          aria-busy={open === undefined}
          onClick={() => void run(enter)}
        >
          {words.google}
        </button>
      </div>
      <Trouble failed={open === null ? new Failed("google") : failed} />
    </>
  );
}
