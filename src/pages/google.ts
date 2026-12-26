// Only the window of Google. Who somebody is here, our own server decides.

import { FirebaseError, initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  inMemoryPersistence,
  initializeAuth,
  signInWithPopup,
  signOut,
  type PopupRedirectResolver,
} from "firebase/auth";
import type { Session } from "../data/account.ts";
import { Failed } from "../data/server.ts";

const CLOSED = ["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"];

/**
 * Firebase loads the scripts of Google before the first click only in Safari and on telephones. A slow line needs many
 * seconds for them, and then no browser opens a window any more. So it is told to do the same everywhere.
 */
class Early extends (browserPopupRedirectResolver as unknown as new () => object) {
  get _shouldInitProactively() {
    return true;
  }
}

/** Gets everything ready, and gives back what the button does: the proof, or nothing if somebody closed the window. */
export async function readyGoogle({ project, key }: NonNullable<Session["google"]>) {
  const app = initializeApp(
    { projectId: project, apiKey: key, authDomain: `${project}.firebaseapp.com` },
    crypto.randomUUID(),
  );
  // Nothing stays in the browser: our own session takes over.
  const auth = initializeAuth(app, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: Early as unknown as PopupRedirectResolver,
  });
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await auth.authStateReady();
  return async (): Promise<string | undefined> => {
    try {
      const { user } = await signInWithPopup(auth, provider);
      const proof = await user.getIdToken();
      await signOut(auth);
      return proof;
    } catch (error) {
      if (!(error instanceof FirebaseError)) throw error;
      if (CLOSED.includes(error.code)) return undefined;
      console.warn(error.code);
      throw new Failed(error.code === "auth/popup-blocked" ? "popup" : "google");
    }
  };
}
