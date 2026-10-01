import { useEffect, useState } from 'react'
import { getPublicConfig, type PublicConfig } from './api'

export function usePublicConfig() {
  const [config, setConfig] = useState<PublicConfig | null>(null)

  useEffect(() => {
    let cancelled = false
    getPublicConfig()
      .then((value) => {
        if (!cancelled) setConfig(value)
      })
      .catch(() => {
        if (!cancelled) {
          setConfig({
            socialProviders: [],
            demoAccess: false,
            demo: null,
            agentServiceEnabled: false,
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return config
}
