import { lazy, Suspense, useEffect } from "react";

const PAGES: Record<string, ReturnType<typeof lazy>> = {
  "/dev/compare": lazy(() => import("./compare/ComparePage.tsx")),
  "/dev/landmark": lazy(() => import("./landmark/LandmarkPage.tsx")),
  "/dev/map": lazy(() => import("./map/MapPage.tsx")),
};

/** Pages for building the town. They exist only under `npm run dev`. */
export default function DevPages() {
  useEffect(() => {
    const cover = document.getElementById("cover");
    if (cover) cover.hidden = true;
  }, []);
  const Page = PAGES[location.pathname.replace(/\/$/, "")];
  if (Page)
    return (
      <Suspense>
        <Page />
      </Suspense>
    );
  return (
    <ul>
      {Object.keys(PAGES).map((path) => (
        <li key={path}>
          <a href={path}>{path}</a>
        </li>
      ))}
    </ul>
  );
}
