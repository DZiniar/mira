export type SocialProvider = 'google' | 'github'

export type DemoCredentials = {
  email: string
  password: string
}

export type PublicConfig = {
  socialProviders: SocialProvider[]
  demoAccess: boolean
  demo: DemoCredentials | null
}

const apiBase = import.meta.env.VITE_API_URL ?? ''

let cached: Promise<PublicConfig> | null = null

export function getPublicConfig(): Promise<PublicConfig> {
  cached ??= fetch(`${apiBase}/api/config`)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Config request failed: ${response.status}`)
      }
      return response.json() as Promise<PublicConfig>
    })
    .catch((error: unknown) => {
      cached = null
      throw error
    })

  return cached
}
