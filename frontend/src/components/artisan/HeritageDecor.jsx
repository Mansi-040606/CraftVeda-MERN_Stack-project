// WHERE USED: ArtisanShell (page mandalas, sidebar block-print, palace
// silhouette, nav icons) and ArtisanDashboard (card watermarks, hero corners).
// HOW USED: purely decorative inline SVGs. Every component is aria-hidden,
// takes only a `className` (plus `cutout` where a silhouette needs window
// shapes), and must never carry text, links or other interactive content.

/* Round mandala medallion — concentric rings, 16 outer petals, 8 inner petals. */
export function Mandala({ className = '' }) {
  const outer = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const inner = Array.from({ length: 8 }, (_, i) => i * 45);
  const dots = Array.from({ length: 16 }, (_, i) => i * 22.5 + 11.25);

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="100" cy="100" r="95" />
        <circle cx="100" cy="100" r="87" strokeDasharray="2 6" />
        <circle cx="100" cy="100" r="58" />
        <circle cx="100" cy="100" r="24" />
        {outer.map((a) => (
          <path
            key={a}
            d="M100 100C114 76 114 48 100 26C86 48 86 76 100 100Z"
            transform={`rotate(${a} 100 100)`}
          />
        ))}
        {inner.map((a) => (
          <path
            key={a}
            d="M100 80C107 68 107 56 100 46C93 56 93 68 100 80Z"
            transform={`rotate(${a} 100 100)`}
          />
        ))}
        {dots.map((a) => (
          <circle key={a} cx="100" cy="15" r="2.6" transform={`rotate(${a} 100 100)`} />
        ))}
      </g>
      <circle cx="100" cy="100" r="7" fill="currentColor" />
    </svg>
  );
}

/* Square rangoli — nested diamonds, dashed ring and lotus petals. */
export function Rangoli({ className = '' }) {
  const petals = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="32" y="32" width="136" height="136" rx="10" />
        <rect x="32" y="32" width="136" height="136" rx="10" transform="rotate(45 100 100)" />
        <circle cx="100" cy="100" r="52" />
        <circle cx="100" cy="100" r="34" strokeDasharray="4 6" />
        {petals.map((a) => (
          <path
            key={a}
            d="M100 48C110 64 110 78 100 92C90 78 90 64 100 48Z"
            transform={`rotate(${a} 100 100)`}
          />
        ))}
        <path d="M14 14h16M14 14v16M186 14h-16M186 14v16M14 186h16M14 186v-16M186 186h-16M186 186v-16" />
      </g>
      <circle cx="100" cy="100" r="6" fill="currentColor" />
      <g fill="currentColor">
        <circle cx="14" cy="14" r="3.5" />
        <circle cx="186" cy="14" r="3.5" />
        <circle cx="14" cy="186" r="3.5" />
        <circle cx="186" cy="186" r="3.5" />
      </g>
    </svg>
  );
}

/* Paisley (buta) — stroked curl with three inner seeds. */
export function Paisley({ className = '' }) {
  return (
    <svg viewBox="0 0 100 120" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <path d="M62 16C86 38 88 76 66 96C44 116 12 108 8 84C4 62 20 42 42 44C58 46 66 60 60 72C55 82 42 84 36 76" />
        <path d="M62 16C53 26 49 36 49 47" strokeWidth="3.5" />
      </g>
      <g fill="currentColor">
        <circle cx="55" cy="60" r="4" />
        <circle cx="45" cy="73" r="2.8" />
        <circle cx="68" cy="46" r="2.8" />
      </g>
    </svg>
  );
}

/* Botanical sprig — curved stem with paired leaves, for stat-card corners. */
export function FloralSprig({ className = '' }) {
  const leaves = [
    [22, 58, -104],
    [33, 47, -42],
    [43, 38, -112],
    [54, 28, -36],
    [63, 19, -108],
  ];

  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true" focusable="false">
      <path
        d="M10 72C26 58 42 42 70 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {leaves.map(([x, y, a]) => (
        <path
          key={`${x}-${y}`}
          d="M0 0C5-8 14-8 18 0C14 8 5 8 0 0Z"
          fill="currentColor"
          transform={`translate(${x} ${y}) rotate(${a})`}
        />
      ))}
    </svg>
  );
}

/* Arch cut-out used as a window inside the palace silhouette. */
function archPath(x, y, w, h) {
  const r = w / 2;
  return `M${x} ${y + h}V${y + r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h}Z`;
}

/* Haveli skyline — domes, chhatris, jharokha windows and minarets.
   `cutout` must match the surface behind the silhouette so the windows read. */
export function PalaceSilhouette({ className = '', cutout = '#1E4630' }) {
  const windows = [
    archPath(66, 108, 14, 32),
    archPath(88, 108, 14, 32),
    archPath(110, 108, 14, 32),
    archPath(186, 96, 18, 44),
    archPath(214, 96, 18, 44),
    archPath(242, 96, 18, 44),
    archPath(356, 108, 14, 32),
    archPath(378, 108, 14, 32),
    archPath(400, 108, 14, 32),
    archPath(28, 104, 10, 36),
    archPath(442, 104, 10, 36),
  ];

  return (
    <svg viewBox="0 0 480 140" className={className} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        {/* minarets */}
        <path d="M18 60h12v80H18z" />
        <path d="M16 60c0-9 14-9 14 0z" />
        <path d="M23 44l1 8h-2z" />
        <path d="M450 60h12v80h-12z" />
        <path d="M448 60c0-9 14-9 14 0z" />
        <path d="M455 44l1 8h-2z" />

        {/* left wing + chhatri */}
        <path d="M44 96h84v44H44z" />
        <path d="M118 96V82h26v14z" />
        <path d="M116 82c0-11 30-11 30 0z" />

        {/* central block + dome */}
        <path d="M160 80h160v60H160z" />
        <path d="M186 80c0-30 108-30 108 0z" />
        <path d="M238 34l2 14h-4z" />
        <path d="M240 26v10" stroke="currentColor" strokeWidth="3" />

        {/* right wing + chhatri */}
        <path d="M352 96h84v44h-84z" />
        <path d="M338 96V82h26v14z" />
        <path d="M336 82c0-11 30-11 30 0z" />

        {/* ground line */}
        <path d="M0 136h480v4H0z" />
      </g>
      <g fill={cutout}>
        {windows.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/* Small stroke icons for the artisan sidebar navigation. */
const ICON_PATHS = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  products: (
    <>
      <path d="M4.5 8h15l-1.2 12.5H5.7L4.5 8z" />
      <path d="M9 8V6.2a3 3 0 0 1 6 0V8" />
    </>
  ),
  orders: (
    <>
      <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2v-17z" />
      <path d="M9 8.5h6M9 12.5h6" />
    </>
  ),
  workshops: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2-1 1.4-2-.6-1 .3-2 1.5-2H17a4 4 0 0 0 4-4c0-5-4-9-9-9z" />
      <circle cx="8" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="10" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.5" r="3.7" />
      <path d="M5 20c1.5-3.6 4-5.4 7-5.4s5.5 1.8 7 5.4" />
    </>
  ),
};

export function NavIcon({ name, className = '' }) {
  const paths = ICON_PATHS[name];
  if (!paths) return null;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {paths}
    </svg>
  );
}

export default Mandala;
