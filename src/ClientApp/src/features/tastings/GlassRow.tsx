import { useId } from "react";
import type { DramTone } from "./dramTone";

export type GlassState = "empty" | "full" | "lastDrop" | "filling";

const bowl = "M13 2c1 9-7 15-7 27 0 11 7 17 14 17s14-6 14-17C34 17 26 11 27 2z";
const stemAndFoot = "M20 46v9M11 60c0-3 5-5 9-5s9 2 9 5z";

const toneClasses = {
  1: "[--tone:var(--color-dram-1)]",
  2: "[--tone:var(--color-dram-2)]",
  3: "[--tone:var(--color-dram-3)]",
  4: "[--tone:var(--color-dram-4)]",
  5: "[--tone:var(--color-dram-5)]",
} as const;

const glow =
  "[filter:drop-shadow(0_0_6px_color-mix(in_srgb,var(--tone)_65%,transparent))_drop-shadow(0_8px_16px_var(--tone))]";

const liquidLevels = {
  empty: "[transform:translateY(46px)]",
  full: "[transform:translateY(0px)]",
  lastDrop: "[transform:translateY(15px)]",
  filling: "[transform:translateY(10px)] motion-safe:animate-glass-fill",
} as const;

function Liquid({ state, delay }: { state: GlassState; delay: number | undefined }) {
  const id = useId();
  return (
    <>
      <defs>
        <clipPath id={`${id}bowl`}>
          <path d={bowl} />
        </clipPath>
        <linearGradient id={`${id}body`}>
          <stop stopColor="var(--tone)" stopOpacity="0.7" />
          <stop offset="0.45" stopColor="var(--tone)" />
          <stop offset="1" stopColor="var(--tone)" stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={`${id}light`}>
          <stop stopColor="#fff3d8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff3d8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id}bowl)`}>
        <g
          className={`transition-transform duration-900 ease-settle motion-reduce:transition-none ${liquidLevels[state]}`}
          style={delay === undefined ? undefined : { animationDelay: `${delay}s` }}
        >
          <rect y="25" width="40" height="24" fill={`url(#${id}body)`} />
          <ellipse cx="22" cy="39" rx="11" ry="7" fill={`url(#${id}light)`} />
          <ellipse cx="20" cy="25" rx="14.5" ry="1.7" fill="#fff3d8" opacity="0.55" />
        </g>
      </g>
    </>
  );
}

interface GlassProps {
  tone: DramTone;
  state: GlassState;
  height: number;
  delay?: number;
}

export function Glass({ tone, state, height, delay }: GlassProps) {
  const empty = state === "empty";
  return (
    <svg
      aria-hidden="true"
      data-state={state}
      viewBox="0 0 40 64"
      width={height * 0.625}
      height={height}
      className={`block h-auto max-w-full min-w-0 overflow-visible ${toneClasses[tone]} ${state === "full" || state === "filling" ? glow : ""}`}
    >
      <path d={bowl} fill="rgb(255 240 215 / 0.05)" />
      <Liquid state={state} delay={delay} />
      <path
        d={`${bowl}${stemAndFoot}`}
        fill="none"
        className={empty ? "stroke-muted/55" : "stroke-amber-hi/80"}
        strokeWidth={height <= 40 ? 2 : 1.3}
        strokeLinejoin="round"
      />
      <path
        d="M10 24c-1 6 0 11 3 15"
        fill="none"
        stroke="#fff"
        strokeOpacity={empty ? 0.12 : 0.35}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const rowClasses = "flex items-end justify-center gap-[min(6vw,1.625rem)]";

export function GlassRow({ tones }: { tones: readonly DramTone[] }) {
  return (
    <div className={`relative px-4 pb-3 ${rowClasses}`}>
      {tones.map((tone, index) => (
        <Glass key={index} tone={tone} state="full" height={78} />
      ))}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-brass to-transparent"
      />
    </div>
  );
}

function toneOfTheEvening(index: number, count: number): DramTone {
  const tones = [1, 2, 3, 4, 5] as const;
  return tones[Math.round((index * 4) / Math.max(count - 1, 1))] ?? 1;
}

export function WaitingGlasses({ count }: { count: number }) {
  return (
    <div className={`relative isolate py-4 ${rowClasses}`}>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -inset-y-14 -z-10 bg-radial-[closest-side] from-amber/28 to-transparent motion-safe:animate-autofill-breathe"
      />
      {Array.from({ length: count }, (_, index) => (
        <Glass
          key={index}
          tone={toneOfTheEvening(index, count)}
          state="filling"
          height={104}
          delay={(index * 12) / 10}
        />
      ))}
    </div>
  );
}
