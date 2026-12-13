/** Vaatika emblem: a jharokha arch framing a single leaf. */
export function BrandMark({ className = 'brand-mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 44V22C8 12 15 5 24 3c9 2 16 9 16 19v22z" fill="#b4532a" />
      <path d="M13 44V23c0-7 5-12 11-14 6 2 11 7 11 14v21z" fill="#f6efe3" />
      <path d="M24 40c0-9 0-15 7-21-1 9-3 14-7 21z" fill="#557553" />
      <path d="M24 40c0-7-1-12-6-16 0 7 2 11 6 16z" fill="#7c9a6f" />
      <path d="M24 40V27" stroke="#2f4a38" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="24" cy="12.5" r="1.6" fill="#c98a17" />
    </svg>
  );
}

export function Brand() {
  return (
    <a className="brand" href="#/">
      <BrandMark />
      <span>
        <span className="brand-name">Vaatika</span>
        <span className="brand-sub">वाटिका · garden ledger</span>
      </span>
    </a>
  );
}
