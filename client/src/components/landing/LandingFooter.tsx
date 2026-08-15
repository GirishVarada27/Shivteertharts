import { Logo } from './Logo'

export function LandingFooter() {
  return (
    <footer className="bg-brand-navy px-6 py-10 text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-2">
          <Logo className="h-10 w-10" />
          <span className="font-display text-lg font-bold text-brand-gold">Shivteerth Art</span>
        </div>
        <div className="flex flex-col gap-2 text-sm text-white/85 sm:flex-row sm:gap-6">
          <a
            href="https://wa.me/971582146007"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-brand-gold"
          >
            WhatsApp: +971 582 146 007
          </a>
          <a
            href="https://instagram.com/shivteerthart"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-brand-gold"
          >
            @shivteerthart
          </a>
          <span>Discovery Gardens, Dubai, UAE</span>
        </div>
      </div>
      <p className="mt-8 text-center text-xs text-white/50">
        © {new Date().getFullYear()} Shivteerth Art. All rights reserved.
      </p>
    </footer>
  )
}
