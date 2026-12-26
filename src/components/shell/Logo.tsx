export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
        <rect width="24" height="24" rx="7" fill="#12966a" />
        <path d="M5.5 15.5l4-4.5 3.5 2.5 5.5-6.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {compact ? <span className="sr-only">TradeOS</span> : <span className="text-xl font-bold tracking-tight">TradeOS</span>}
    </span>
  );
}
