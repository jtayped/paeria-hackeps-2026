/** The game's coin, a snail shell that sits in text at 1em; the amount beside it carries the word "caragols". */
export function Caragol({ size = "1em", className }: { size?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={`inline-block shrink-0 align-[-0.15em] ${className ?? ""}`}>
      <path d="M4.6 13.4L2.6 7.8M5.4 13l1.4-6" stroke="#1f6e5f" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="2.5" cy="7" r="1.7" fill="#1f6e5f" />
      <circle cx="6.9" cy="6.2" r="1.7" fill="#1f6e5f" />
      <path d="M21.2 20H7.6Q5 20 5 16.6V14" fill="none" stroke="#42b69f" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14.6" cy="10.4" r="8.6" fill="#e8901c" />
      <circle cx="14.6" cy="10.4" r="6.9" fill="#ffd23f" />
      <path d="M11.4 13a.6.6 0 0 1 1.2 0a3 3 0 0 1-6 0a5.4 5.4 0 0 1 10.8 0" transform="translate(4.5 3.1) scale(.84)" fill="none" stroke="#8a4510" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
