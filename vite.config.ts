import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The preview proxy serves the dev server under https://3000-<suffix> and
// forwards Host: <port>-<sandbox id>.<domain>. Extend Vite's host allowlist
// only in preview mode so ordinary development keeps its defaults.
const previewMode = process.env.BASE44_PREVIEW_MODE === '1';
const sandboxDomain = process.env.BASE44_SANDBOX_HOST_DOMAIN;

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: previewMode && sandboxDomain ? ['.' + sandboxDomain] : undefined,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
