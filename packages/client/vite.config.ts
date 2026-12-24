import path from 'path';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import { defineConfig } from 'vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [dts({ rollupTypes: true }), react()],
  build: {
    lib: {
      entry: [path.resolve(import.meta.dirname, 'src/index.ts')],
      name: 'PloneRESTAPIClient',
    },
    rollupOptions: {
      external: ['react', 'react-dom', '@tanstack/react-query', 'zod'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          '@tanstack/react-query': 'reactQuery',
          zod: 'zod',
          'query-string': 'queryString',
        },
      },
    },
  },
});
