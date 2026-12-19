/** [kibrisfile] Logo işareti: gerilmiş file gözleri, ortadaki göz dolu (korunan alan). */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="kf-mark-clip">
          <rect width="64" height="64" rx="14" />
        </clipPath>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0E2B33" />
      <g clipPath="url(#kf-mark-clip)" stroke="#F3F5F2" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M-8 8 56 72M-8 -24 88 72M8 -8 72 56M-8 40 24 72M40 -8 72 24" />
        <path d="M72 8 8 72M72 -24 -24 72M56 -8 -8 56M72 40 40 72M24 -8 -8 24" />
      </g>
      <path d="M32 16 48 32 32 48 16 32Z" fill="#FF6B1A" />
    </svg>
  );
}

export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`kf-logo${onDark ? " kf-logo--dark" : ""}`}>
      <LogoMark size={38} />
      <span className="kf-logo-text">
        <span className="kf-logo-name">Kıbrıs File</span>
        <span className="kf-logo-sub">ANB Güvenlik Sistemleri</span>
      </span>
    </span>
  );
}
