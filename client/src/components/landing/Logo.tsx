// Hand-built approximation of the Shivteerth Art mark (circular "S" + lotus
// + paintbrush) from the flyer reference — geometric shapes, not a traced
// reproduction. Could not be visually proofed in this environment (no
// browser/image-rendering tool available here); check proportions live and
// swap in a real vector export of the logo if one exists.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="Shivteerth Art logo">
      <defs>
        <linearGradient id="logo-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f0d78c" />
          <stop offset="55%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#a8842a" />
        </linearGradient>
        <linearGradient id="logo-lotus" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f0a6d6" />
          <stop offset="100%" stopColor="#d6339a" />
        </linearGradient>
      </defs>

      {/* Ring, open where the paintbrush emerges */}
      <circle
        cx="100"
        cy="104"
        r="80"
        fill="none"
        stroke="url(#logo-gold)"
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="80 20"
        transform="rotate(-42 100 104)"
      />

      {/* Leaves, behind the lotus */}
      <ellipse cx="48" cy="167" rx="7" ry="18" fill="#4a7c3f" transform="rotate(-55 48 167)" />
      <ellipse cx="98" cy="172" rx="7" ry="18" fill="#5a8f4a" transform="rotate(45 98 172)" />

      {/* S, rendered in the display serif so it inherits real letterform quality */}
      <text
        x="98"
        y="168"
        textAnchor="middle"
        fontFamily="'Playfair Display', ui-serif, Georgia, serif"
        fontWeight={700}
        fontSize="148"
        fill="url(#logo-gold)"
      >
        S
      </text>

      {/* Lotus, layered over the base of the S */}
      <g transform="translate(70,150)">
        {[0, -32, 32, -60, 60].map((angle) => (
          <ellipse
            key={angle}
            cx="0"
            cy="-13"
            rx="7"
            ry="15"
            fill="url(#logo-lotus)"
            transform={`rotate(${angle})`}
          />
        ))}
        <ellipse cx="0" cy="-5" rx="8" ry="9" fill="#f6c6e3" />
      </g>

      {/* Paintbrush, diagonal off the top-right of the ring */}
      <g transform="rotate(-38 150 55)">
        <rect x="146" y="18" width="7" height="62" rx="3.5" fill="url(#logo-gold)" />
        <rect x="144" y="78" width="11" height="9" rx="2" fill="#8a6a1a" />
        <path d="M149.5,6 Q157,17 149.5,32 Q142,17 149.5,6 Z" fill="url(#logo-gold)" />
      </g>
    </svg>
  )
}
