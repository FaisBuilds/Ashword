import { HeroHeader } from "@/components/sections/hero-section-1-header"
import HeroSection from "@/components/sections/hero-section-1"
import { Features } from "@/components/sections/features-3"
import Pricing from "@/components/sections/pricing-1"
import FAQs from "@/components/sections/faqs-1"
import { MarqueeDemo } from "@/components/sections/marquee-1"
import CallToAction from "@/components/sections/call-to-action-1"
import Footer from "@/components/sections/footer-1"

export default function Home() {
  return (
    <>
      <HeroHeader />
      <HeroSection />
      <Features />
      <Pricing />
      <FAQs />
      <MarqueeDemo />
      <CallToAction />
      <Footer />
    </>
  )
}