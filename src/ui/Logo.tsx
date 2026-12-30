/** Three loaves stacked like servers in a rack, each one longer than the one above. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect x="9" y="2" width="14" height="8" rx="4" fill="currentColor" />
      <rect x="5" y="12" width="22" height="8" rx="4" fill="currentColor" />
      <rect x="1" y="22" width="30" height="8" rx="4" fill="currentColor" />
      <path
        d="M15 7.9l2-3.8M11.5 17.9l2-3.8M18.5 17.9l2-3.8M8 27.9l2-3.8M15 27.9l2-3.8M22 27.9l2-3.8"
        stroke="var(--mark-cut)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
