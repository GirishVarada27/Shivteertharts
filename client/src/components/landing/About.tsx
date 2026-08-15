import { ScrollReveal } from './ScrollReveal'

export function About() {
  return (
    <section id="about" className="bg-brand-cream px-6 py-20">
      <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
        <ScrollReveal>
          <div className="flex aspect-[4/5] w-full max-w-sm items-center justify-center overflow-hidden rounded-2xl bg-brand-teal/10 shadow-lg">
            {/* Founder photo placeholder — swap in a real photo */}
            <span className="font-display text-brand-teal/40">Founder photo</span>
          </div>
        </ScrollReveal>
        <ScrollReveal delay={0.15}>
          <p className="font-display text-sm font-semibold tracking-[0.3em] text-brand-gold-dark uppercase">
            About Shivteerth Art
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold text-brand-ink">
            Where Creativity Comes to Life
          </h2>
          {/* Placeholder bio copy — replace with Swatee's actual bio */}
          <p className="mt-4 leading-relaxed text-brand-ink/80">
            Hi, I'm Swatee, the founder of Shivteerth Art. What started as a personal love for
            painting grew into a small studio where I get to share that joy with others. I
            believe everyone has a creative spark, and my workshops are built around a simple
            idea: come as a beginner, leave with a piece you're proud of, and a little more
            confidence in your own hands.
          </p>
          <p className="mt-4 leading-relaxed text-brand-ink/80">
            Every session is small, unhurried, and full of warmth — because art should feel like
            coming home to yourself.
          </p>
        </ScrollReveal>
      </div>
    </section>
  )
}
