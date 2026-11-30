/**
 * Configuración de Jest + React Testing Library.
 *
 * Es .cjs porque package.json declara "type": "module".
 *
 * - ts-jest compila TypeScript y JSX a CommonJS solo para las pruebas.
 *   No revisa tipos (es más rápido); los tipos se revisan con `npm run lint`.
 * - jsdom simula el navegador (document, window, localStorage).
 * - `config/env` se reemplaza por `config/env.jest.ts`, porque Jest no
 *   entiende `import.meta.env` de Vite.
 *
 * @type {import('jest').Config}
 */
module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
          module: 'commonjs',
          moduleResolution: 'node',
          esModuleInterop: true,
          isolatedModules: true,
        },
      },
    ],
  },
  moduleNameMapper: {
    // '../config/env', '../../config/env', './config/env'...
    '^(\\.{1,2}/)+config/env$': '<rootDir>/src/config/env.jest.ts',
    '\\.css$': 'identity-obj-proxy',
  },
}
