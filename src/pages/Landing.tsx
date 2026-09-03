import { useState } from 'react'
import { LandingHeader } from '../components/LandingHeader'
import { AuthDialog, type AuthMode } from '../components/AuthDialog'
import { LandingFooter } from '../components/LandingFooter'
import { Hero } from '../sections/Hero'
import { Features } from '../sections/Features'
import { HowItWorks } from '../sections/HowItWorks'
import { Faq } from '../sections/Faq'
import { CtaBand } from '../sections/CtaBand'

export function Landing() {
  const [auth, setAuth] = useState<{ open: boolean; mode: AuthMode }>({
    open: false,
    mode: 'signup',
  })

  const openAuth = (mode: AuthMode) => setAuth({ open: true, mode })
  const closeAuth = () => setAuth((current) => ({ ...current, open: false }))

  return (
    <>
      <LandingHeader
        onSignIn={() => openAuth('signin')}
        onSignUp={() => openAuth('signup')}
      />
      <main>
        <Hero onStart={() => openAuth('signup')} />
        <Features />
        <HowItWorks />
        <Faq />
        <CtaBand onStart={() => openAuth('signup')} />
      </main>
      <LandingFooter />
      <AuthDialog
        key={`${auth.mode}-${String(auth.open)}`}
        open={auth.open}
        mode={auth.mode}
        onClose={closeAuth}
      />
    </>
  )
}
