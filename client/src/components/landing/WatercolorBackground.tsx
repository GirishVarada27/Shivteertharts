// Soft blurred color blobs simulating a watercolor wash — pure CSS, no
// image assets, so it stays fast on mobile. Parent must be `position:
// relative`; this fills it and sits behind the real content.
export function WatercolorBackground({ className }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className ?? ''}`}
      aria-hidden="true"
    >
      <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-brand-magenta/40 blur-3xl" />
      <div className="absolute top-10 -right-32 h-[28rem] w-[28rem] rounded-full bg-brand-orange/30 blur-3xl" />
      <div className="absolute bottom-[-6rem] left-1/4 h-80 w-80 rounded-full bg-brand-purple/35 blur-3xl" />
      <div className="absolute right-1/4 bottom-0 h-72 w-72 rounded-full bg-brand-gold/25 blur-3xl" />
    </div>
  )
}
