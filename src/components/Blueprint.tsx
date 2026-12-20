import type { Ref } from "react";

function ArchGlyph() {
  return (
    <svg
      viewBox="0 0 60 60"
      className="mx-[0.02em] inline-block h-[0.74em] w-[0.74em] translate-y-[0.06em] align-baseline"
      aria-hidden="true"
    >
      <path
        d="M10 58 V34 C10 10 50 10 50 34 V48"
        fill="none"
        stroke="#0B0B0D"
        strokeWidth="14"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const COLUMNS = Array.from({ length: 9 }, (_, i) => 300 + i * 125);
const MULLIONS = Array.from({ length: 21 }, (_, i) => 260 + i * 54);
const REFLECTION = Array.from({ length: 9 }, (_, i) => 676 + i * 22);
const TICKS = [260, 520, 780, 1040, 1300];

/** Architectural elevation and water-court drafting lines, drawn over a translucent studio veil. */
function Drafting() {
  const line = { stroke: "#18191C", strokeWidth: 1.2, vectorEffect: "non-scaling-stroke" as const, fill: "none" };
  const faint = { ...line, strokeOpacity: 0.4, strokeWidth: 0.8 };
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <g {...line}>
        <path d="M0 640 H1600" />
        <path d="M200 408 H1400 V424 H200 Z" />
        <path d="M260 424 H1340 V640 H260 Z" />
        <path d="M520 300 H1080 V408 H520 Z" />
        <path d="M600 300 V250 H1000 V300" />
        {COLUMNS.map((x) => (
          <path key={x} d={`M${x} 424 V640`} />
        ))}
        <path d="M640 640 V540 A60 60 0 0 1 760 540 V640" />
        <path d="M200 664 H1400 V870 H200 Z" />
      </g>
      <g {...faint}>
        {MULLIONS.map((x) => (
          <path key={x} d={`M${x} 440 V624`} />
        ))}
        <path d="M260 532 H1340" />
        {REFLECTION.map((y, i) => (
          <path key={y} d={`M${240 + i * 10} ${y} H${1360 - i * 10}`} strokeDasharray="6 10" />
        ))}
        <path d="M800 200 V880" strokeDasharray="22 6 3 6" />
        <path d="M100 540 H1500" strokeDasharray="22 6 3 6" />
      </g>
      <g {...line}>
        <path d="M260 720 H1340 M260 708 V732 M1340 708 V732" transform="translate(0 160)" />
        {TICKS.map((x) => (
          <path key={x} d={`M${x} 872 l14 -14`} />
        ))}
      </g>
      <text x="800" y="866" textAnchor="middle" fontSize="15" letterSpacing="3" fill="#18191C" fillOpacity="0.7">
        126 000
      </text>
    </svg>
  );
}

export default function Blueprint({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} data-blueprint className="pointer-events-none absolute inset-0 z-10" style={{ opacity: 1 }}>
      <div className="absolute inset-0 bg-[#F4F2EC]/55" />
      <Drafting />
      <div className="absolute inset-x-0 top-[96px] px-5 md:top-[110px] md:px-9">
        <h1 className="max-w-[14ch] text-[clamp(2.6rem,7.2vw,8rem)] font-medium leading-[0.94] tracking-[-0.04em] text-[#18191C] md:max-w-none">
          <span className="block whitespace-nowrap">Shaping Spaces</span>
          <span className="block whitespace-nowrap">
            That
            <ArchGlyph />
            Endure
          </span>
        </h1>
        <p className="mt-4 text-[13px] font-medium uppercase tracking-[0.14em] text-[#33363c]">The Akler Residence</p>
      </div>
      <p className="absolute inset-x-0 bottom-24 flex flex-col items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[#33363c]">
        Scroll to explore
        <span className="block h-8 w-px bg-[#18191C]/50" />
      </p>
    </div>
  );
}
