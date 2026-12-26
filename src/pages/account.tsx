import { useEffect } from "react";
import { takeLink, useAccount, useLink, whoAmI } from "../store/account.ts";
import { useWords } from "../store/texts.ts";
import { NotReached, useAccountWords } from "./parts.tsx";
import { begin, Heading, Top } from "./Shell.tsx";
import { SignIn } from "./SignIn.tsx";
import { UseLink } from "./UseLink.tsx";

/** Signing in, and answering an invitation. Whoever is signed in goes on to the dashboard. */
function AccountPage() {
  const { account } = useWords();
  const words = useAccountWords();
  const { state } = useAccount();
  const secret = useLink((link) => link.secret);
  useEffect(() => {
    void whoAmI();
    // Somebody opens a link in a page that is there already.
    addEventListener("hashchange", takeLink);
    return () => removeEventListener("hashchange", takeLink);
  }, []);
  const goesOn = state === "in" && !secret;
  useEffect(() => {
    if (goesOn) location.replace("../dashboard/");
  }, [goesOn]);
  return (
    <>
      <Top />
      <main className="narrow card">
        <Heading>{account}</Heading>
        {state === "asking" || goesOn ? (
          <p role="status">{words.asking}</p>
        ) : state === "off" ? (
          <NotReached />
        ) : secret ? (
          <UseLink key={secret} secret={secret} />
        ) : (
          <SignIn />
        )}
      </main>
    </>
  );
}

begin(<AccountPage />);
