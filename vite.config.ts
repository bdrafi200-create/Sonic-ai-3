import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Sandbox/preview overrides are gated on BASE44_PREVIEW_MODE === '1' so the
 * shared configuration keeps its original behaviour everywhere else.
 */
const previewMode = process.env.BASE44_PREVIEW_MODE === '1';
const sandboxDomain = process.env.BASE44_SANDBOX_HOST_DOMAIN;
const publicSuffix = process.env.BASE44_PUBLIC_HOST_SUFFIX;

const allowedHosts = previewMode
  ? [
      ...(sandboxDomain ? [`.${sandboxDomain}`] : []),
      ...(publicSuffix ? [`3000-${publicSuffix}`] : []),
      'localhost',
      '127.0.0.1',
    ]
  : undefined;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts,
    // Polling keeps file watching reliable over bind mounts.
    watch: { usePolling: previewMode, interval: 300 },
  },
  preview: { host: '0.0.0.0', port: 3000 },
});
