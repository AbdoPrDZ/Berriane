import { create } from "zustand";
import type { Me, Session } from "../data/account.ts";
import { fromRoot } from "../data/root.ts";
import { ask } from "../data/server.ts";

interface Account {
  /** `off`: the server cannot be reached. */
  state: "asking" | "off" | "out" | "in";
  me: Me | undefined;
  google: Session["google"];
}

export const useAccount = create<Account>(() => ({ state: "asking", me: undefined, google: null }));

export async function whoAmI() {
  try {
    const { me, google } = await ask<Session>("GET", "session");
    useAccount.setState({ state: me ? "in" : "out", me: me ?? undefined, google });
  } catch {
    useAccount.setState({ state: "off" });
  }
}
export const signedIn = ({ me }: { me: Me }) => useAccount.setState({ state: "in", me });
export const signedOut = () => useAccount.setState({ state: "out", me: undefined });

/** The secret of an invitation, or of a link for a new password. */
export const useLink = create<{ secret: string | undefined }>(() => ({ secret: undefined }));

/** Takes it out of the address at once, so it stays neither on the screen nor in the history. */
export function takeLink() {
  const secret = /^#link=([\w-]{43})$/.exec(location.hash)?.[1];
  if (!secret) return;
  history.replaceState(history.state, "", location.pathname + location.search);
  useLink.setState({ secret });
}
takeLink();

export const linkAddress = (secret: string) => fromRoot(`account/#link=${secret}`).href;
