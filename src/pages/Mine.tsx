import { useState } from "react";
import type { Me } from "../data/account.ts";
import { ask } from "../data/server.ts";
import { signedIn, signedOut } from "../store/account.ts";
import { Field, Form, read, Trouble, Twice, useAccountWords, useTask, YourData } from "./parts.tsx";

/** The own account. */
export function Mine({ me }: { me: Me }) {
  const words = useAccountWords();
  const name = useTask();
  const leaving = useTask();
  const [saved, setSaved] = useState(false);
  return (
    <div className="beside">
      <section className="card">
        <p className="kind">
          <bdi>{me.known}</bdi> · {words[`role-${me.role}`]}
        </p>
        <Form
          onSend={(form) =>
            void name.run(async () => {
              setSaved(false);
              signedIn(await ask<{ me: Me }>("PATCH", "me", read(form, "name")));
              setSaved(true);
            })
          }
        >
          <Field
            label={words.shownName}
            name="name"
            autoComplete="name"
            maxLength={80}
            defaultValue={me.name}
            dir="auto"
            onInput={() => setSaved(false)}
          />
          <Trouble failed={name.failed} />
          <div className="actions">
            <button disabled={name.busy}>{words.save}</button>
            <span role="status">{saved && words.saved}</span>
          </div>
        </Form>
      </section>
      <section className="card">
        <YourData google={me.kind === "google"} />
        <Twice
          first={words.archiveMine}
          note={words.archiveNote}
          sure={words.archiveSure}
          busy={leaving.busy}
          onSure={() =>
            void leaving.run(async () => {
              await ask("POST", "me/archive");
              signedOut();
            })
          }
        />
        <Trouble failed={leaving.failed} />
      </section>
    </div>
  );
}
