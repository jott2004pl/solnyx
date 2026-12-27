export default function SolnyxIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="sxi-glow" cx="44%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sxi-sun" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#ea580c" />
        </radialGradient>
        <linearGradient id="sxi-moon" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        <linearGradient id="sxi-hor" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f97316" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="29" r="22" fill="url(#sxi-glow)" />
      <circle cx="28" cy="29" r="11.5" fill="url(#sxi-sun)" />
      <path d="M 33.5,17.2 A 12,12 0 1,1 33.5,40.8 A 9.6,12.2 0 0,0 33.5,17.2 Z" fill="url(#sxi-moon)" />
      <path d="M 9,45.5 Q 32,37 55,45.5" stroke="url(#sxi-hor)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
