/**
 * Se ejecuta antes de cada archivo de pruebas (`setupFilesAfterEnv` en
 * `jest.config.cjs`).
 *
 * Agrega a `expect` los comparadores de React Testing Library para el DOM,
 * como `toBeInTheDocument()` o `toHaveTextContent()`. Se importa la variante
 * para `@jest/globals`, porque las pruebas importan `expect` desde ahí.
 */
import '@testing-library/jest-dom/jest-globals'
