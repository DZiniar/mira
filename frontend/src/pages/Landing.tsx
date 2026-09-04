import { useNavigate } from 'react-router-dom'
import { LandingHeader } from '../components/LandingHeader'
import { LandingFooter } from '../components/LandingFooter'
import { Hero } from '../sections/Hero'
import { Features } from '../sections/Features'
import { HowItWorks } from '../sections/HowItWorks'
import { Faq } from '../sections/Faq'
import { CtaBand } from '../sections/CtaBand'

export function Landing() {
  const navigate = useNavigate()
  const openSignUp = () => navigate('/signup')

  return (
    <>
      <LandingHeader />
      <main>
        <Hero onStart={openSignUp} />
        <Features />
        <HowItWorks />
        <Faq />
        <CtaBand onStart={openSignUp} />
      </main>
      <LandingFooter />
    </>
  )
}
