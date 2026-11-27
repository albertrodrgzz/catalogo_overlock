import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/react/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'vendor-supabase';
          }
          if (
            id.includes('/src/pages/admin/') ||
            id.includes('/src/components/admin/') ||
            id.includes('browser-image-compression') ||
            id.includes('/src/services/imageStorage')
          ) {
            return 'admin-chunk';
          }
        },
      },
    },
  },
});
