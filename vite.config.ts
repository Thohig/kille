import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

// GitHub Pages serverar projektet under /<repo-namn>/.
// Workflowen sätter VITE_BASE från repots namn; lokalt används '/kille/'.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/kille/',
  plugins: [preact()],
  // Bordstjänsten (npm run bord:build) packas till en enda fil med ws inuti, så att servern
  // bara behöver Node och ingen node_modules.
  ssr: { noExternal: true, target: 'node' },
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
    // Fuzztesterna spelar hundratals partier och kan bli långsamma på en belastad dator.
    testTimeout: 60_000,
  },
});
