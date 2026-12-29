import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { devApi } from './scripts/devApi.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
});
