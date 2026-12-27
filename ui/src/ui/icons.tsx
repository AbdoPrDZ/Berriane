/** Simple signs for buttons. Their words stand beside them, or in `aria-label`. */
const PATHS = {
  overview: "M3 18l6-9 4 5 3-4 5 8zM17 6.5a1.5 1.5 0 1 0 .01 0",
  walk: "M13 4.5a1.6 1.6 0 1 0 .01 0M9 21l2.5-6-2-3 1-4.5 3 1.5 2.5 2.5M9.5 9L6.5 12M12 14.5l3 2.5.5 4",
  fly: "M3 13l18-9-6 16-4-6zM11 14l10-10",
  eyes: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 .01 0",
  places: "M10.5 4a6.5 6.5 0 1 0 .01 0M15.5 15.5L21 21",
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  evidence: "M12 3a9 9 0 1 0 .01 0M9.2 9.3a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2.9-1.2 1.9M12 17v.2",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.8a2.2 2.2 0 1 0 .01 0M8 14.8a2.2 2.2 0 1 0 .01 0",
  about: "M12 3a9 9 0 1 0 .01 0M12 11v6M12 7.5v.2",
  account: "M12 4.5a3.7 3.7 0 1 0 .01 0M4.5 20c.6-4 3.4-6 7.5-6s6.900 2 7.5 6",
  contribute: "M12 5v14M5 12h14M12 3a9 9 0 1 0 .01 0",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  home: "M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-6h4v6",
  menu: "M4 7h16M4 12h16M4 17h16",
  leave: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4",
  close: "M5 5l14 14M19 5L5 19",
} as const;
export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden focusable="false">
    <path d={PATHS[name]} />
  </svg>
);
