import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { ScrollReveal } from './ScrollReveal'
import { WatercolorBackground } from './WatercolorBackground'

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-brand-teal px-6 py-24 text-center sm:py-32">
      <WatercolorBackground />
      <div className="relative mx-auto max-w-3xl">
        <ScrollReveal>
          <Logo className="mx-auto h-28 w-28 sm:h-36 sm:w-36" />
          <h1 className="mt-4 font-display text-5xl font-bold tracking-wide text-brand-gold sm:text-7xl">
            SHIVTEERTH
          </h1>
          <p className="mt-1 font-display text-xl tracking-[0.4em] text-brand-gold sm:text-2xl">
            ART
          </p>
          <div className="mx-auto mt-4 flex max-w-xs items-center gap-3 text-brand-gold">
            <span className="h-px flex-1 bg-brand-gold/60" />
            <span className="h-1.5 w-1.5 rotate-45 bg-brand-gold" />
            <span className="h-px flex-1 bg-brand-gold/60" />
          </div>
          <p className="mt-6 font-script text-3xl text-white sm:text-4xl">
            Creating Art. Inspiring Creativity.
          </p>
          <div className="mx-auto mt-4 flex max-w-xs items-center gap-3 text-brand-gold">
            <span className="h-px flex-1 bg-brand-gold/60" />
            <span aria-hidden="true">♥</span>
            <span className="h-px flex-1 bg-brand-gold/60" />
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              to="/workshops"
              className="rounded-full bg-brand-gold px-8 py-3 font-semibold tracking-wide text-brand-navy transition hover:bg-brand-gold-light"
            >
              Browse Workshops
            </Link>
            <a
              href="#gallery"
              className="rounded-full border-2 border-brand-gold px-8 py-3 font-semibold tracking-wide text-brand-gold transition hover:bg-brand-gold/10"
            >
              See Our Work
            </a>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
