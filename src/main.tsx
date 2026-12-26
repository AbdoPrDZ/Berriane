import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./base.css";
import "./style.css";

// The build leaves this out, and everything behind it.
const DevPages = import.meta.env.DEV ? lazy(() => import("./dev/DevPages.tsx")) : undefined;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {DevPages && location.pathname.startsWith("/dev") ? (
      <Suspense>
        <DevPages />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
