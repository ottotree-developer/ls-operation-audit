/* LS Operation Audit app mark: a small ink tile with a clipboard-and-tick glyph. */
export function LsOpsMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#37352F" />
      <rect x="9" y="8" width="14" height="17.5" rx="2.6" fill="none" stroke="#fff" strokeWidth="2" />
      <rect x="12.5" y="5.6" width="7" height="4.4" rx="1.4" fill="#fff" />
      <path d="M12.6 17.2l2.6 2.6 4.8-5.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
