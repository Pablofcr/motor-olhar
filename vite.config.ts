import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vitest/config';

// base relativa: funciona tanto em / (dev) quanto em /motor-olhar/ (GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'https' ? [basicSsl()] : [],
  server: { host: mode === 'https' ? true : undefined },
  build: { target: 'es2022' },
  test: { include: ['tests/unit/**/*.test.ts'] },
}));
