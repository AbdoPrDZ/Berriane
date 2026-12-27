import { TIFINAGH } from "../../store/languages.ts";

/** The old minaret before the sun, in a diamond of the zarbiya. The same drawing is ui/public/icon.svg: change both together. */
const Mark = ({ className }: { className?: string }) => (
  <svg viewBox="2 2 60 60" className={className} aria-hidden>
    <clipPath id="logo">
      <rect x="11" y="11" width="42" height="42" rx="7" transform="rotate(45 32 32)" />
    </clipPath>
    <g clipPath="url(#logo)">
      <path fill="#a3182b" d="M0 0h64v64H0z" />
      <circle
        cx="32"
        cy="29"
        r="14.5"
        fill="#e3a23a"
        className="transition-transform duration-1000 ease-spring group-hover:-translate-y-1.5"
      />
      <path
        fill="#fffcf5"
        d="M22.800 47 27 20.500V10.200c0-.9 1.100-1.200 1.500-.4.900 1.900 2 2.700 3.500 2.700s2.600-.8 3.500-2.700c.4-.8 1.500-.5 1.500.4v10.300L41.200 47z"
      />
      <path fill="#a3182b" d="M30.400 20.600a1.600 1.600 0 0 1 3.200 0v4.200h-3.200z" />
      <path fill="#47681f" d="M0 45.500h64v4H0z" />
      <path fill="#fffcf5" d="M0 49.500h64V51H0z" />
      <path fill="#e3a23a" d="M0 51h64v4H0z" />
      <path fill="#fffcf5" d="M0 55h64v1.500H0z" />
    </g>
  </svg>
);

/** The sign and the name, in the language of the page, and under it in Tifinagh. */
export const Logo = ({ name }: { name: string }) => (
  <span className="group flex items-center gap-2.5">
    <Mark className="size-11 flex-none" />
    <span className="grid gap-1 leading-none">
      <span className="text-[1.45rem] leading-none font-semibold whitespace-nowrap">{name}</span>
      <span
        aria-hidden
        lang="ber"
        dir="ltr"
        className="font-tifinagh text-[0.82rem] leading-none tracking-wider whitespace-nowrap text-[#e3a23a]"
      >
        {TIFINAGH}
      </span>
    </span>
  </span>
);
