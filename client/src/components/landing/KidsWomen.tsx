import { ScrollReveal } from './ScrollReveal'

const KIDS_POINTS = [
  'Weekend classes for ages 5–12',
  'Fun, mess-friendly projects — painting, clay & more',
  'Builds focus, confidence & fine motor skills',
  'Small batches for individual attention',
  'All materials included',
]

const WOMEN_POINTS = [
  'Pre-sketched canvas & all painting materials provided',
  'Step-by-step guidance — no experience needed',
  'A relaxed, friendly space to connect and create',
  'Light refreshments included',
  'Take home your own finished artwork',
]

function FeatureColumn({
  title,
  points,
  accentClassName,
}: {
  title: string
  points: string[]
  accentClassName: string
}) {
  return (
    <div className="rounded-2xl bg-white/5 p-8">
      <h3 className={`font-display text-2xl font-bold ${accentClassName}`}>{title}</h3>
      <ul className="mt-5 space-y-3">
        {points.map((point) => (
          <li key={point} className="flex gap-3 text-white/85">
            <span className="mt-1 text-brand-gold">✦</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function KidsWomen() {
  return (
    <section id="kids-women" className="bg-brand-teal-dark px-6 py-20">
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2">
        <ScrollReveal>
          <FeatureColumn title="For Kids" points={KIDS_POINTS} accentClassName="text-brand-orange" />
        </ScrollReveal>
        <ScrollReveal delay={0.15}>
          <FeatureColumn
            title="For Women"
            points={WOMEN_POINTS}
            accentClassName="text-brand-magenta"
          />
        </ScrollReveal>
      </div>
    </section>
  )
}
