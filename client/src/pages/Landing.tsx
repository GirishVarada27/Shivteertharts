import { About } from '../components/landing/About'
import { GallerySection } from '../components/landing/GallerySection'
import { Hero } from '../components/landing/Hero'
import { KidsWomen } from '../components/landing/KidsWomen'
import { LandingFooter } from '../components/landing/LandingFooter'
import { LandingHeader } from '../components/landing/LandingHeader'
import { WhyUs } from '../components/landing/WhyUs'
import { WorkshopsPreview } from '../components/landing/WorkshopsPreview'

export function Landing() {
  return (
    <div>
      <LandingHeader />
      <Hero />
      <About />
      <KidsWomen />
      <GallerySection />
      <WhyUs />
      <WorkshopsPreview />
      <LandingFooter />
    </div>
  )
}
