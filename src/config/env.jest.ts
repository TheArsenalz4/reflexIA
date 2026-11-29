/**
 * @module config/env.jest
 *
 * Reemplazo de `env.ts` en las pruebas (Jest no entiende `import.meta`).
 * `jest.config.cjs` lo usa en lugar de `env.ts` mediante `moduleNameMapper`.
 *
 * Lee `process.env` en cada acceso, así una prueba puede cambiar una
 * variable antes de usarla:
 *
 *     process.env.VITE_API_URL = 'http://api.test/api'
 */

export const env = {
  get apiUrl(): string | undefined {
    return process.env.VITE_API_URL
  },
  get openRouterApiKey(): string | undefined {
    return process.env.VITE_OPENROUTER_API_KEY
  },
  get firebase() {
    return {
      apiKey: process.env.VITE_FIREBASE_API_KEY,
      authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.VITE_FIREBASE_APP_ID,
    }
  },
  /** Las pruebas se comportan como el build de producción. */
  get isDev(): boolean {
    return false
  },
}
