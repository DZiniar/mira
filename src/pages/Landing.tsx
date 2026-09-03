import { useState } from 'react'
import { LandingHeader } from '../components/LandingHeader'
import { EarlyAccessDialog } from '../components/EarlyAccessDialog'
import { LandingFooter } from '../components/LandingFooter'
import { Hero } from '../sections/Hero'
import { Features } from '../sections/Features'
import { HowItWorks } from '../sections/HowItWorks'
import { Faq } from '../sections/Faq'
import { CtaBand } from '../sections/CtaBand'

export function Landing() {
  const [isEarlyAccessOpen, setIsEarlyAccessOpen] = useState(false)

  const openEarlyAccess = () => setIsEarlyAccessOpen(true)
  const closeEarlyAccess = () => setIsEarlyAccessOpen(false)

  return (
    <>
      <LandingHeader onStart={openEarlyAccess} />
      <main>
        <Hero onStart={openEarlyAccess} />
        <Features />
        <HowItWorks />
        <Faq />
        <CtaBand onStart={openEarlyAccess} />
      </main>
      <LandingFooter />
      <EarlyAccessDialog
        open={isEarlyAccessOpen}
        onClose={closeEarlyAccess}
      />
    </>
  )
}
