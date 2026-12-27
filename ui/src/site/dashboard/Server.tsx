import type { Me } from "../../data/account.ts";
import type { PublicNumbers } from "../../data/public.ts";
import { ask } from "../../data/server.ts";
import { Actions, Bones, Button, Card, Field } from "../kit/basics.tsx";
import { ServerNow } from "../kit/ServerNow.tsx";
import { Form, read, Trouble, useAccountWords, useAsked, useTask } from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";

/** How the server is, as everybody sees it. Super administrators say until when it is paid. */
export function Server({ me }: { me: Me }) {
  const words = useAccountWords();
  const { found, failed, again } = useAsked<PublicNumbers>("public");
  const { busy, failed: notSaved, run } = useTask();
  if (!found) return failed ? <Trouble failed={failed} /> : <Bones label={words.asking} />;
  const { server } = found;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card>
        <ServerNow server={server} />
      </Card>
      {me.role === "super-admin" && (
        <Card>
          <Form
            onSend={(form) =>
              void run(async () => {
                const { day } = read(form, "day");
                await ask("PATCH", "server", { paidUntil: day || null });
                await again();
                tell(words.saved);
              })
            }
          >
            <Field
              // Begins anew with what the server says.
              key={server.paidUntil}
              label={words.paidUntil}
              hint={words.serverNote}
              name="day"
              type="date"
              required={false}
              defaultValue={server.paidUntil ?? ""}
            />
            <Trouble failed={notSaved} />
            <Actions>
              <Button type="submit" busy={busy}>
                {words.save}
              </Button>
            </Actions>
          </Form>
        </Card>
      )}
    </div>
  );
}
