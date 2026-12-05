const bottleHeight = 150;

const bottles = [
  { id: "malt", shape: "round", liquid: "#a8601c" },
  { id: "brandy", shape: "flask", liquid: "#9c4f15" },
  { id: "gin", shape: "apothecary", liquid: "#e9e2cf" },
  { id: "rum", shape: "round", liquid: "#7a3510" },
  { id: "cognac", shape: "square", liquid: "#8f4510" },
] as const;

const outlines = {
  round: "M38 8h24v26c0 8 22 14 22 36v118c0 6-4 10-10 10H26c-6 0-10-4-10-10V70c0-22 22-28 22-36z",
  square: "M36 8h28v30c0 4 20 6 20 14v136c0 6-4 10-10 10H26c-6 0-10-4-10-10V52c0-8 20-10 20-14z",
  flask: "M40 6h20v34c0 6 30 18 30 46v100c0 7-5 12-12 12H22c-7 0-12-5-12-12V86c0-28 30-40 30-46z",
  apothecary: "M34 14h32v18c0 6 24 10 24 30v126c0 6-4 10-10 10H20c-6 0-10-4-10-10V62c0-20 24-24 24-30z",
} as const;

export function BottleShelf() {
  return (
    <div
      aria-hidden="true"
      className="relative flex max-w-full items-end gap-1 px-2.5 after:absolute after:inset-x-[10%] after:bottom-0 after:h-0.75 after:rounded-sm after:bg-linear-to-r after:from-transparent after:via-[#c48a3d] after:to-transparent after:shadow-[0_0_22px_var(--color-glow)]"
    >
      {bottles.map((bottle) => (
        <svg
          key={bottle.id}
          viewBox="0 0 100 200"
          width={Math.round(bottleHeight * 0.42)}
          height={bottleHeight}
          className="block h-auto min-w-0 drop-shadow-[0_6px_12px_rgb(0_0_0/0.4)]"
        >
          <clipPath id={`landing-bottle-${bottle.id}`}>
            <path d={outlines[bottle.shape]} />
          </clipPath>
          <path d={outlines[bottle.shape]} fill="rgb(255 240 215 / 0.16)" />
          <g clipPath={`url(#landing-bottle-${bottle.id})`}>
            <rect x="0" y="70" width="100" height="130" fill={bottle.liquid} opacity="0.85" />
            <rect x="18" y="104" width="64" height="52" rx="2" fill="#efe3cb" />
            <rect x="26" y="114" width="48" height="4" fill="#5a3a1a" opacity="0.7" />
            <rect x="30" y="124" width="40" height="8" fill="#2a1a0c" opacity="0.85" />
          </g>
          <rect x="36" y="0" width="28" height="14" rx="2" fill="#2b1a0e" />
        </svg>
      ))}
    </div>
  );
}
