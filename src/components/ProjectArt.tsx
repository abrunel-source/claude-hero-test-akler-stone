import type { Project } from "@/lib/projects";

/** Lossless inline SVG architectural renders, one per featured project. */
export default function ProjectArt({ id, className }: { id: Project["id"]; className?: string }) {
  const gid = `sky-${id}`;
  return (
    <svg
      viewBox="0 0 320 240"
      className={className}
      role="img"
      aria-label={`Architectural render of ${id}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          {id === "kloof" && (
            <>
              <stop offset="0" stopColor="#8FB4D6" />
              <stop offset="1" stopColor="#DCE8F1" />
            </>
          )}
          {id === "aarau" && (
            <>
              <stop offset="0" stopColor="#C9D3DA" />
              <stop offset="1" stopColor="#EEF0EE" />
            </>
          )}
          {id === "bantry" && (
            <>
              <stop offset="0" stopColor="#F0C9A4" />
              <stop offset="1" stopColor="#F6E8D6" />
            </>
          )}
        </linearGradient>
      </defs>
      <rect width="320" height="240" fill={`url(#${gid})`} />

      {id === "kloof" && (
        <g>
          <path d="M0 170 L110 120 L210 150 L320 100 V240 H0Z" fill="#7C8A78" />
          <path d="M0 200 L130 160 L240 185 L320 150 V240 H0Z" fill="#5E6C5B" />
          <rect x="60" y="116" width="170" height="10" fill="#E9EAEC" />
          <rect x="80" y="126" width="130" height="30" fill="#BFD7EA" opacity="0.9" />
          <rect x="95" y="156" width="190" height="9" fill="#D9DBDE" />
          <rect x="115" y="165" width="140" height="28" fill="#A9C9E0" opacity="0.9" />
          <rect x="130" y="193" width="170" height="8" fill="#CFD2D6" />
          <g stroke="#2A2D33" strokeWidth="1" opacity="0.6">
            <path d="M110 126 V156 M140 126 V156 M170 126 V156 M145 165 V193 M180 165 V193 M215 165 V193" />
          </g>
        </g>
      )}

      {id === "aarau" && (
        <g>
          <rect y="190" width="320" height="50" fill="#9FA89A" />
          <rect x="30" y="80" width="100" height="110" fill="#C79A66" />
          <rect x="130" y="100" width="70" height="90" fill="#B98B58" />
          <rect x="200" y="70" width="90" height="120" fill="#CFA573" />
          <g fill="#2F3B44" opacity="0.85">
            <rect x="42" y="94" width="22" height="30" />
            <rect x="76" y="94" width="22" height="30" />
            <rect x="42" y="140" width="22" height="30" />
            <rect x="76" y="140" width="22" height="30" />
            <rect x="142" y="116" width="20" height="26" />
            <rect x="170" y="116" width="20" height="26" />
            <rect x="212" y="86" width="22" height="30" />
            <rect x="248" y="86" width="22" height="30" />
            <rect x="212" y="132" width="22" height="30" />
            <rect x="248" y="132" width="22" height="30" />
          </g>
          <g stroke="#8E6A40" strokeWidth="1" opacity="0.7">
            <path d="M30 105 H130 M30 130 H130 M30 155 H130 M200 95 H290 M200 120 H290 M200 145 H290" />
          </g>
          <circle cx="165" cy="176" r="9" fill="#5F7A55" />
        </g>
      )}

      {id === "bantry" && (
        <g>
          <path d="M0 175 Q80 160 160 170 T320 165 V240 H0Z" fill="#D8C7AA" />
          <rect x="50" y="110" width="220" height="80" fill="#E9E1D3" />
          <rect x="50" y="102" width="220" height="10" fill="#8F8A82" />
          <rect x="120" y="128" width="80" height="62" fill="#C9BFAE" />
          <rect x="132" y="140" width="56" height="50" fill="#2F3A42" opacity="0.8" />
          <g fill="#2F3A42" opacity="0.85">
            <rect x="64" y="128" width="40" height="32" />
            <rect x="216" y="128" width="40" height="32" />
          </g>
          <path d="M0 215 Q80 200 160 208 T320 204 V240 H0Z" fill="#6E8DA8" opacity="0.6" />
          <circle cx="262" cy="58" r="16" fill="#FBE3B8" />
        </g>
      )}
    </svg>
  );
}
