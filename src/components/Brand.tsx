// The Cura mark: an open ring (the "C") with a voice waveform inside it.
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="cura-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <path d="M25.5 9.2A12 12 0 1 0 25.5 22.8" fill="none" stroke="url(#cura-mark)" strokeWidth="3.2" strokeLinecap="round" />
      <g stroke="var(--saffron)" strokeWidth="2.4" strokeLinecap="round">
        <line x1="11" y1="13.5" x2="11" y2="18.5" />
        <line x1="15" y1="10.5" x2="15" y2="21.5" />
        <line x1="19" y1="13" x2="19" y2="19" />
        <line x1="23" y1="15" x2="23" y2="17" />
      </g>
    </svg>
  );
}

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={size} />
      <span className="text-[1.6rem] leading-none font-semibold tracking-[-0.04em]" style={{ fontSize: size * 0.86 }}>
        cura
      </span>
    </span>
  );
}
