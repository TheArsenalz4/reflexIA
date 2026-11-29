/**
 * @module config/env
 *
 * Único lugar del frontend que lee las variables de entorno de Vite
 * (`import.meta.env`).
 *
 * - Cada variable se lee con su nombre completo escrito (`import.meta.env.VITE_API_URL`):
 *   Vite las reemplaza por su valor al compilar y no admite nombres dinámicos
 *   como `import.meta.env[nombre]`.
 * - Jest no entiende `import.meta`. En las pruebas, este módulo se reemplaza
 *   por `env.jest.ts` (ver `moduleNameMapper` en `jest.config.cjs`), que lee
 *   `process.env` y expone las mismas propiedades.
 *
 * Se usan *getters* para que el valor se lea al momento de usarlo.
 */

export const env = {
  /** Dirección base de la API de Django (por ejemplo, `http://localhost:8000/api`). */
  get apiUrl(): string | undefined {
    return import.meta.env.VITE_API_URL
  },
  /** API key de OpenRouter (HU-05). */
  get openRouterApiKey(): string | undefined {
    return import.meta.env.VITE_OPENROUTER_API_KEY
  },
  /** Configuración web de Firebase (Firestore, mientras se migra a la API). */
  get firebase() {
    return {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
      appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
    }
  },
  /** true con `npm run dev`; false en el build de producción. */
  get isDev(): boolean {
    return import.meta.env.DEV
  },
}
