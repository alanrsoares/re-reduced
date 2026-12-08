/**
 * The re-reduced mark — hexagonal signal ring around an isometric coral state core.
 * Inlined (not an <img>) so it renders crisp at any size and ignores basePath.
 * Nodes and spokes use `currentColor` so they adapt to light and dark chrome.
 */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="re-reduced"
    >
      <g stroke="currentColor" strokeOpacity="0.26" strokeWidth="1.5" strokeLinecap="round">
        <line x1="32" y1="13.5" x2="32" y2="19.5" />
        <line x1="48" y1="41.2" x2="43.5" y2="38.6" />
        <line x1="16" y1="41.2" x2="20.5" y2="38.6" />
      </g>
      <g stroke="#EF5C4C" strokeWidth="2.5" strokeLinecap="round">
        <line x1="36.8" y1="10.8" x2="48" y2="17.2" />
        <line x1="52.8" y1="25.5" x2="52.8" y2="38.5" />
        <line x1="48" y1="46.8" x2="36.8" y2="53.2" />
        <line x1="27.2" y1="53.2" x2="16" y2="46.8" />
        <line x1="11.2" y1="38.5" x2="11.2" y2="25.5" />
        <line x1="16" y1="17.2" x2="27.2" y2="10.8" />
      </g>
      <g fill="currentColor">
        <circle cx="32" cy="8" r="3.75" />
        <circle cx="52.78" cy="20" r="3.75" />
        <circle cx="52.78" cy="44" r="3.75" />
        <circle cx="32" cy="56" r="3.75" />
        <circle cx="11.22" cy="44" r="3.75" />
        <circle cx="11.22" cy="20" r="3.75" />
      </g>
      <polygon points="32,20.5 42.5,26.25 32,32 21.5,26.25" fill="#FF7A6B" />
      <polygon points="21.5,26.25 32,32 32,43.5 21.5,37.75" fill="#EF5C4C" />
      <polygon points="42.5,26.25 32,32 32,43.5 42.5,37.75" fill="#C93B2B" />
    </svg>
  );
}
