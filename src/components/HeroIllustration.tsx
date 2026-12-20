export function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 420 300"
      fill="none"
      aria-hidden="true"
      className="mx-auto h-auto w-full max-w-[380px] select-none"
    >
      {/* Subtle geometric backdrop frame */}
      <rect
        x="16"
        y="16"
        width="388"
        height="268"
        rx="28"
        fill="var(--raised)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      {/* Top accent band */}
      <rect x="136" y="16" width="148" height="5" rx="2.5" fill="var(--accent)" />

      {/* Radiating signal waves from the open book */}
      <path
        d="M150 96 C174 72, 246 72, 270 96"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.35"
      />
      <path
        d="M124 76 C162 42, 258 42, 296 76"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="6 8"
        opacity="0.55"
      />
      <path
        d="M174 114 C190 100, 230 100, 246 114"
        stroke="var(--accent)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Airplane-mode / offline chip floating top-end */}
      <g transform="translate(274 36)">
        <rect
          width="106"
          height="36"
          rx="18"
          fill="var(--surface)"
          stroke="var(--accent-border)"
          strokeWidth="1.5"
        />
        <circle cx="20" cy="18" r="8" fill="var(--accent)" />
        {/* Stylized airplane silhouette */}
        <path
          d="M16.5 18.2 L23.5 18.2 M20.5 15 L23.5 18.2 L20.5 21.4"
          stroke="var(--on-accent)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="36" y="13" width="38" height="4" rx="2" fill="var(--ink)" />
        <rect
          x="36"
          y="21"
          width="52"
          height="3"
          rx="1.5"
          fill="var(--muted)"
          opacity="0.65"
        />
      </g>

      {/* Saved locally badge floating top-start */}
      <g transform="translate(40 48)">
        <rect
          width="88"
          height="34"
          rx="17"
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth="1.5"
        />
        <circle cx="19" cy="17" r="7" fill="var(--success-bg)" stroke="var(--success-border)" strokeWidth="1.5" />
        <path
          d="M15.8 17.2 L18 19.4 L22.4 14.8"
          stroke="var(--success-ink)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="33" y="14.5" width="40" height="5" rx="2.5" fill="var(--ink)" opacity="0.85" />
      </g>

      {/* Open book base */}
      <g transform="translate(76 128)">
        {/* Left page */}
        <path
          d="M134 26 C100 10, 48 8, 12 22 L12 116 C48 102, 100 104, 134 120 Z"
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Right page */}
        <path
          d="M134 26 C168 10, 220 8, 256 22 L256 116 C220 102, 168 104, 134 120 Z"
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Book spine highlight */}
        <line
          x1="134"
          y1="26"
          x2="134"
          y2="120"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Left page content lines */}
        <rect x="34" y="42" width="74" height="7" rx="3.5" fill="var(--accent)" />
        <rect x="34" y="59" width="64" height="5" rx="2.5" fill="var(--muted)" opacity="0.55" />
        <rect x="34" y="72" width="78" height="5" rx="2.5" fill="var(--muted)" opacity="0.4" />
        <rect x="34" y="85" width="52" height="5" rx="2.5" fill="var(--muted)" opacity="0.4" />

        {/* Right page video player card */}
        <rect
          x="154"
          y="36"
          width="82"
          height="52"
          rx="10"
          fill="var(--bg)"
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        <circle cx="195" cy="62" r="14" fill="var(--accent)" />
        <polygon points="191,55 203,62 191,69" fill="var(--on-accent)" />

        {/* Progress track on right page */}
        <rect x="154" y="96" width="82" height="5" rx="2.5" fill="var(--raised)" />
        <rect x="154" y="96" width="52" height="5" rx="2.5" fill="var(--accent)" />
      </g>

      {/* Subtle accent dots */}
      <circle cx="56" cy="242" r="4" fill="var(--accent)" opacity="0.8" />
      <circle cx="364" cy="236" r="5" fill="var(--accent)" opacity="0.55" />
      <circle cx="348" cy="252" r="2.5" fill="var(--ink)" opacity="0.3" />
    </svg>
  );
}
