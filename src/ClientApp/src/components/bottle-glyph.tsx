const outline = "M38 8h24v26c0 8 22 14 22 36v118c0 6-4 10-10 10H26c-6 0-10-4-10-10V70c0-22 22-28 22-36z";

export function BottleGlyph({ height }: { height: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 200"
      width={Math.round(height * 0.42)}
      height={height}
      className="block drop-shadow-[0_6px_12px_rgb(0_0_0/0.4)]"
    >
      <path d={outline} fill="rgb(255 240 215 / 0.16)" />
      <path d={outline} fill="none" stroke="rgb(226 162 76 / 0.45)" strokeWidth="2" />
    </svg>
  );
}
