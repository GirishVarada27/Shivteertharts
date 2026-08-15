import { ScrollReveal } from './ScrollReveal'

const POINTS = [
  { icon: '👥', label: 'Small Batches', accentClassName: 'bg-brand-navy' },
  { icon: '🎨', label: 'Step-by-Step Guidance', accentClassName: 'bg-brand-gold-dark' },
  { icon: '✨', label: 'Quality Materials', accentClassName: 'bg-brand-magenta' },
  { icon: '🤝', label: 'Friendly Environment', accentClassName: 'bg-brand-orange' },
  { icon: '🌱', label: 'Beginner-Friendly', accentClassName: 'bg-brand-purple' },
]

export function WhyUs() {
  return (
    <section id="why-us" className="bg-white px-6 py-20">
      <div className="mx-auto max-w-5xl text-center">
        <ScrollReveal>
          <p className="font-display text-sm font-semibold tracking-[0.3em] text-brand-gold-dark uppercase">
            Why Shivteerth Art
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold text-brand-ink">
            A Studio Built Around You
          </h2>
        </ScrollReveal>
        <div className="mt-12 grid grid-cols-2 gap-8 sm:grid-cols-3 md:grid-cols-5">
          {POINTS.map((point, i) => (
            <ScrollReveal key={point.label} delay={i * 0.08}>
              <div className="flex flex-col items-center gap-3">
                <span
                  className={`flex h-16 w-16 items-center justify-center rounded-full text-2xl text-white ${point.accentClassName}`}
                >
                  {point.icon}
                </span>
                <p className="text-sm font-medium text-brand-ink">{point.label}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
